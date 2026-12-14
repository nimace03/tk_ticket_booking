export const defaultEvent = {
    id: 'music-festival-2026',
    name: 'Music Festival',
    startsAt: new Date('2026-08-16T18:00:00Z'),
    venue: 'Harbor Grounds',
    location: 'Brooklyn, NY',
    description: 'A one-day celebration of the sounds shaping tomorrow. Three stages, one unforgettable night.',
    tiers: [
        {id: 'vip', name: 'VIP', description: 'All-access experience + artist lounge', priceCents: 10000, totalQuantity: 18, accent: 'coral'},
        {id: 'front-row', name: 'Front Row', description: 'Close to the stage, close to the action', priceCents: 5000, totalQuantity: 42, accent: 'yellow'},
        {id: 'ga', name: 'General Admission', description: 'Good vibes from every angle', priceCents: 1000, totalQuantity: 156, accent: 'mint'}
    ]
} as const;
