import 'dotenv/config';
import express, {Request, Response, NextFunction} from 'express';
import cors from 'cors';
import {Prisma, PrismaClient, BookingStatus} from '@prisma/client';
import {z} from 'zod';
import {pool} from './db.js';

export const prisma = new PrismaClient();
const app = express();
app.use(cors());
app.use(express.json({limit: '32kb'}));

const bookingSchema = z.object({
    eventId: z.string().min(1).max(100),
    items: z.array(z.object({
        tierId: z.string().min(1).max(100),
        quantity: z.number().int().positive().max(Number(process.env.MAX_TICKETS_PER_ITEM ?? 10))
    })).min(1).max(20),
    idempotencyKey: z.string().min(8).max(200)
}).superRefine((value, ctx) => {
    if (new Set(value.items.map(i => i.tierId)).size !== value.items.length) ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Duplicate tier IDs are not allowed.'
    });
});
const includeItems = {items: {orderBy: {tierId: 'asc' as const}}, event: true};
type BookingWithItems = Prisma.BookingGetPayload<{ include: typeof includeItems }>;

function responseFor(booking: BookingWithItems) {
    return {
        bookingId: booking.id,
        status: booking.status.toLowerCase(),
        eventName: booking.event.name,
        currency: 'USD',
        items: booking.items.map(i => ({
            tierId: i.tierId,
            tierName: i.tierName,
            quantity: i.quantity,
            unitPriceCents: i.unitPriceCents,
            lineTotalCents: i.lineTotalCents
        })),
        totalCents: booking.totalCents,
        createdAt: booking.createdAt.toISOString()
    };
}

function fail(res: Response, status: number, code: string, message: string) {
    return res.status(status).json({error: {code, message}});
}

app.get('/health', async (_req, res) => {
    try {
        await pool.query('SELECT 1');
        res.json({status: 'ok', database: 'ready'});
    } catch {
        res.status(503).json({status: 'ok', database: 'unavailable'});
    }
});
app.get('/api/events', async (_req, res, next) => {
    try {
        res.json(await prisma.event.findMany({
            orderBy: {startsAt: 'asc'},
            select: {id: true, name: true, startsAt: true, availableQuantity: true}
        }));
    } catch (e) {
        next(e);
    }
});

async function eventDetails(eventId: string) {
    return prisma.event.findUnique({
        where: {id: eventId},
        include: {tiers: {orderBy: {id: 'asc'}, include: {inventory: true}}}
    });
}

function eventResponse(event: NonNullable<Awaited<ReturnType<typeof eventDetails>>>) {
    return {
        event: {id: event.id, name: event.name, startsAt: event.startsAt.toISOString(), availableQuantity: event.availableQuantity, venue: event.venue, location: event.location, description: event.description},
        tiers: event.tiers.map(t => ({
            tierId: t.id,
            tierName: t.name,
            description: t.description,
            unitPriceCents: t.priceCents,
            unitPriceUsd: (t.priceCents / 100).toFixed(2),
            availableQuantity: t.inventory?.availableQuantity ?? 0,
            accent: t.accent
        }))
    };
}

app.get('/api/event', async (_req, res, next) => {
    try {
        const event = await prisma.event.findFirst({orderBy: {startsAt: 'asc'}, include: {tiers: {orderBy: {id: 'asc'}, include: {inventory: true}}}});
        if (!event) return fail(res, 404, 'EVENT_NOT_FOUND', 'No concerts are available right now.');
        res.json(eventResponse(event));
    } catch (e) {
        next(e);
    }
});

app.get('/api/events/:eventId/tickets', async (req, res, next) => {
    try {
        const event = await eventDetails(req.params.eventId);
        if (!event) return fail(res, 404, 'EVENT_NOT_FOUND', 'Event was not found.');
        res.json(eventResponse(event));
    } catch (e) {
        next(e);
    }
});

async function findBooking(id: string) {
    return prisma.booking.findUnique({where: {id}, include: includeItems});
}

app.post('/api/bookings', async (req, res, next) => {
    const parsed = bookingSchema.safeParse(req.body);
    if (!parsed.success) return fail(res, 400, 'VALIDATION_ERROR', parsed.error.issues.map(i => i.message).join('; '));
    const input = parsed.data;
    const items = [...input.items].sort((a, b) => a.tierId.localeCompare(b.tierId));
    const paymentFailed = req.header('x-payment-outcome')?.toLowerCase() === 'failure' || req.body.paymentOutcome === 'failure';
    const normalized = JSON.stringify({eventId: input.eventId, items, paymentFailed});
    for (let attempt = 0; attempt < 3; attempt++) try {
        const booking = await prisma.$transaction(async tx => {
            const existing = await tx.booking.findUnique({
                where: {idempotencyKey: input.idempotencyKey},
                include: includeItems
            });
            if (existing) {
                if (existing.normalizedPayload !== normalized) throw new ApiError(409, 'IDEMPOTENCY_KEY_REUSED', 'The idempotency key was used with a different request.');
                return existing;
            }
            const eventRows = await tx.$queryRaw<Array<{availableQuantity: number}>>(Prisma.sql`SELECT "availableQuantity" FROM "Event" WHERE "id"=${input.eventId} FOR UPDATE`);
            if (eventRows.length === 0) throw new ApiError(404, 'EVENT_NOT_FOUND', 'Event was not found.');
            const requestedQuantity = items.reduce((sum, item) => sum + item.quantity, 0);
            if (requestedQuantity > eventRows[0].availableQuantity) throw new ApiError(409, 'INSUFFICIENT_INVENTORY', 'Not enough tickets are available for this event.');
            const ids = items.map(i => i.tierId);
            const rows = await tx.$queryRaw<Array<{
                id: string,
                eventId: string,
                name: string,
                priceCents: number,
                availableQuantity: number
            }>>(Prisma.sql`SELECT t."id", t."eventId", t."name", t."priceCents", i."availableQuantity" FROM "TicketTier" t JOIN "Inventory" i ON i."tierId"=t."id" WHERE t."id" IN (${Prisma.join(ids)}) ORDER BY t."id" FOR UPDATE OF i`);
            if (rows.length !== items.length || rows.some(r => r.eventId !== input.eventId)) throw new ApiError(404, 'TIER_NOT_FOUND', 'One or more ticket tiers do not belong to this event.');
            const byId = new Map(rows.map(r => [r.id, r]));
            if (items.some(i => i.quantity > (byId.get(i.tierId)?.availableQuantity ?? 0))) throw new ApiError(409, 'INSUFFICIENT_INVENTORY', 'Not enough tickets are available for one or more selected tiers.');
            const total = items.reduce((sum, i) => sum + i.quantity * (byId.get(i.tierId)!.priceCents), 0);
            const status = paymentFailed ? BookingStatus.FAILED : BookingStatus.CONFIRMED;
            await tx.$executeRaw(Prisma.sql`UPDATE "Event" SET "availableQuantity" = "availableQuantity" - ${requestedQuantity} WHERE "id"=${input.eventId}`);
            for (const item of items) await tx.$executeRaw(Prisma.sql`UPDATE "Inventory" SET "availableQuantity" = "availableQuantity" - ${item.quantity}, "updatedAt"=CURRENT_TIMESTAMP WHERE "tierId"=${item.tierId}`);
            const created = await tx.booking.create({
                data: {
                    eventId: input.eventId,
                    idempotencyKey: input.idempotencyKey,
                    normalizedPayload: normalized,
                    status,
                    totalCents: total,
                    items: {
                        create: items.map(i => {
                            const t = byId.get(i.tierId)!;
                            return {
                                tierId: t.id,
                                tierName: t.name,
                                quantity: i.quantity,
                                unitPriceCents: t.priceCents,
                                lineTotalCents: i.quantity * t.priceCents
                            };
                        })
                    }
                }, include: includeItems
            });
            // Payment is deliberately simulated inside this short transaction. Failure restores exactly once by this rollback-safe branch.
            if (paymentFailed) for (const item of items) await tx.$executeRaw(Prisma.sql`UPDATE "Inventory" SET "availableQuantity" = "availableQuantity" + ${item.quantity}, "updatedAt"=CURRENT_TIMESTAMP WHERE "tierId"=${item.tierId}`);
            if (paymentFailed) await tx.$executeRaw(Prisma.sql`UPDATE "Event" SET "availableQuantity" = "availableQuantity" + ${requestedQuantity} WHERE "id"=${input.eventId}`);
            await tx.idempotencyKey.create({
                data: {
                    key: input.idempotencyKey,
                    requestHash: normalized,
                    bookingId: created.id,
                    responseStatus: paymentFailed ? 402 : 201,
                    responseBody: responseFor(created)
                }
            });
            return created;
        }, {isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 5000, timeout: 10000});
        return res.status(booking.status === BookingStatus.FAILED ? 402 : 201).json(responseFor(booking));
    } catch (e) {
        if (e instanceof ApiError) return fail(res, e.status, e.code, e.message);
        if (e instanceof Prisma.PrismaClientKnownRequestError && (e.code === 'P2034' || e.code === 'P2002') && attempt < 2) {
            await new Promise(r => setTimeout(r, 25 * (attempt + 1)));
            continue;
        }
        return next(e);
    }
});

app.get('/api/bookings/:bookingId', async (req, res, next) => {
    try {
        const booking = await findBooking(req.params.bookingId);
        if (!booking) return fail(res, 404, 'BOOKING_NOT_FOUND', 'Booking was not found.');
        res.json(responseFor(booking));
    } catch (e) {
        next(e);
    }
});

class ApiError extends Error {
    constructor(public status: number, public code: string, message: string) {
        super(message);
    }
}

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error(err);
    if (err instanceof Prisma.PrismaClientKnownRequestError) return fail(res, 500, 'DATABASE_ERROR', 'A database error occurred.');
    return fail(res, 500, 'INTERNAL_ERROR', 'An unexpected error occurred.');
});
export default app;
