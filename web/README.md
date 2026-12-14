# Music Festival ticket booking

A responsive React + TypeScript + Vite frontend for a concert ticket-booking flow. Plain CSS keeps the dependency footprint small. Availability and booking outcomes are server-authoritative.

## Requirements

- Node.js `20.19+` (or `22.12+` / `24+`)
- npm `10+`

## Run

```bash
npm install
npm run dev
```

Set `VITE_API_BASE_URL` in `.env` to the backend origin. The event catalog and booking flow are loaded from the backend; the backend seed supplies the default event for local development.

## API expectations

- `GET /api/event` returns the default event with its ticket tiers, prices, and current availability.
- `GET /api/events` returns an array of events.
- `GET /api/events/:eventId/tickets` returns `{ event, tiers }`; tier prices are in cents and availability is server-authoritative.
- `POST /api/bookings` accepts `{ eventId, items: [{ tierId, quantity }], idempotencyKey }`; the client maps the backend's cent-based response into the UI model.

The client creates one idempotency key per booking attempt and reuses it if the same request is retried. A changed selection should start a new attempt. HTTP 409 refreshes availability, while user-facing errors intentionally avoid leaking server internals.

## Verify

```bash
npm run build
npm test
```
