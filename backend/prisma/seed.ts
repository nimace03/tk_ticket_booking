import {PrismaClient} from '@prisma/client';
import {defaultEvent} from '../src/defaultEvent.js';

const prisma = new PrismaClient();

async function main() {
    const event = await prisma.event.upsert({
        where: {id: defaultEvent.id},
        update: {name: defaultEvent.name, startsAt: defaultEvent.startsAt, availableQuantity: defaultEvent.tiers.reduce((sum, tier) => sum + tier.totalQuantity, 0), venue: defaultEvent.venue, location: defaultEvent.location, description: defaultEvent.description},
        create: {id: defaultEvent.id, name: defaultEvent.name, startsAt: defaultEvent.startsAt, availableQuantity: defaultEvent.tiers.reduce((sum, tier) => sum + tier.totalQuantity, 0), venue: defaultEvent.venue, location: defaultEvent.location, description: defaultEvent.description}
    });
    for (const tier of defaultEvent.tiers) {
        await prisma.ticketTier.upsert({
            where: {id: tier.id},
            update: {name: tier.name, description: tier.description, priceCents: tier.priceCents, accent: tier.accent, eventId: event.id},
            create: {id: tier.id, name: tier.name, description: tier.description, priceCents: tier.priceCents, accent: tier.accent, eventId: event.id}
        });
        await prisma.inventory.upsert({
            where: {tierId: tier.id},
            update: {totalQuantity: tier.totalQuantity, availableQuantity: tier.totalQuantity},
            create: {tierId: tier.id, totalQuantity: tier.totalQuantity, availableQuantity: tier.totalQuantity}
        });
    }
}

main().finally(() => prisma.$disconnect());
