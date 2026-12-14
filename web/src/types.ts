export type TicketTier = {
    id: string;
    name: string;
    description: string;
    price: number;
    available: number;
    accent: string
}
export type EventDetails = {
    id: string;
    name: string;
    date: string;
    availableQuantity: number;
    venue: string;
    location: string;
    description: string;
    tiers: TicketTier[]
}
export type BookingItem = { tierId: string; tierName: string; quantity: number; unitPrice: number }
export type BookingResponse = {
    bookingReference: string;
    status: string;
    eventName: string;
    items: BookingItem[];
    total: number;
    createdAt?: string
}
export type ApiEvent = { id: string; name: string; startsAt: string; availableQuantity: number }
export type ApiEventDetails = {
    event: ApiEvent & { availableQuantity: number; venue: string; location: string; description: string };
    tiers: Array<{
        tierId: string;
        tierName: string;
        description: string;
        unitPriceCents: number;
        unitPriceUsd: string;
        availableQuantity: number;
        accent: string
    }>
}
export type ApiBookingResponse = {
    bookingId: string;
    status: string;
    currency: string;
    eventName: string;
    items: Array<{
        tierId: string;
        tierName: string;
        quantity: number;
        unitPriceCents: number;
        lineTotalCents: number
    }>;
    totalCents: number;
    createdAt: string
}
