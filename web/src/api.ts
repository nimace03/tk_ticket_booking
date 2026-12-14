import type {ApiBookingResponse, ApiEventDetails, BookingResponse, EventDetails} from './types'

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? ''

async function request<T>(path: string, init?: RequestInit): Promise<T> {
    const response = await fetch(`${API_BASE}${path}`, {headers: {'Content-Type': 'application/json'}, ...init})
    if (!response.ok) {
        const body = await response.json().catch(() => ({})) as {
            message?: string;
            error?: string | { message?: string }
        }
        const message = typeof body.error === 'object' ? body.error.message : body.message ?? body.error
        const error = new Error(message ?? 'Something went wrong. Please try again.') as Error & { status?: number }
        error.status = response.status
        throw error
    }
    return response.json() as Promise<T>
}

export async function getEvent(): Promise<EventDetails> {
    const details = await request<ApiEventDetails>('/api/event')
    return {
        id: details.event.id,
        name: details.event.name,
        date: new Intl.DateTimeFormat('en-US', {dateStyle: 'full'}).format(new Date(details.event.startsAt)),
        availableQuantity: details.event.availableQuantity,
        venue: details.event.venue,
        location: details.event.location,
        description: details.event.description,
        tiers: details.tiers.map((tier, index) => ({
            id: tier.tierId,
            name: tier.tierName,
            description: tier.description,
            price: tier.unitPriceCents / 100,
            available: tier.availableQuantity,
            accent: tier.accent || ['coral', 'yellow', 'mint'][index % 3]
        })),
    }
}

export async function createBooking(eventId: string, items: {
    tierId: string;
    quantity: number
}[], idempotencyKey: string): Promise<BookingResponse> {
    const booking = await request<ApiBookingResponse>('/api/bookings', {
        method: 'POST',
        body: JSON.stringify({eventId, items, idempotencyKey})
    })
    return {
        bookingReference: booking.bookingId,
        status: booking.status,
        eventName: booking.eventName,
        items: booking.items.map((item) => ({...item, unitPrice: item.unitPriceCents / 100})),
        total: booking.totalCents / 100,
        createdAt: booking.createdAt
    }
}

