# Concert ticket booking backend

Node.js/TypeScript REST API using PostgreSQL and Prisma. Inventory is the database source of truth: `Inventory.availableQuantity` is constrained to be non-negative and never greater than `totalQuantity`; ticket tiers contain catalog/pricing data only.

## Requirements

- Node.js `20.x` LTS recommended (`18+` is supported by the backend dependencies)
- npm `9+`
- PostgreSQL `14+`

## Folder structure

```text
backend/
├── prisma/
│   ├── migrations/       # Versioned database migrations
│   ├── schema.prisma     # Prisma models and database connection config
│   └── seed.ts            # Development/sample event and inventory data
├── src/
│   ├── app.ts            # Express app and REST API endpoints
│   ├── db.ts             # PostgreSQL connection pool
│   └── server.ts         # HTTP server entry point
├── .env.example          # Database configuration template
├── package.json           # Scripts and dependencies
└── tsconfig.json          # TypeScript compiler configuration
```

## Initial Prisma setup

From the `backend` directory:

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create a PostgreSQL database named `ticket_booking` and copy the environment template:

   ```bash
   cp .env.example .env
   ```

   On Windows PowerShell, use `Copy-Item .env.example .env` instead. Set `DATABASE_URL` in `.env`; the default expects PostgreSQL on `localhost:5432` with user `postgres` and password `postgres`.

3. Generate the Prisma client:

   ```bash
   npm run prisma:generate
   ```

4. Apply the committed migrations:

   ```bash
   npm run prisma:migrate
   ```

5. Insert the sample event, ticket tiers, and inventory:

   ```bash
   npm run prisma:seed
   ```

When changing `schema.prisma` during development, create a new migration with `npx prisma migrate dev --name describe_the_change`, then regenerate the client if needed. Do not edit an already-applied migration; add a new migration instead.

## Run

1. Make sure PostgreSQL is running and complete the [initial Prisma setup](#initial-prisma-setup).
2. After the Prisma setup is complete, start the backend in development with:

   ```bash
   npm run dev
   ```

   Prisma setup commands are only required again when the database schema or seed data needs to be updated. For a production build, use `npm run build` followed by `npm start`.

## API endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/health` | Checks API and PostgreSQL availability. Returns `200` when the database is ready, otherwise `503`. |
| `GET` | `/api/event` | Returns the first event with its ticket tiers, prices, and current availability. |
| `GET` | `/api/events` | Returns all events ordered by start time. |
| `GET` | `/api/events/:eventId/tickets` | Returns one event and its ticket tiers, prices, and current available quantities. |
| `POST` | `/api/bookings` | Creates a booking and atomically reserves the requested inventory. |
| `GET` | `/api/bookings/:bookingId` | Returns a previously created booking and its ticket items. |

### Create a booking

Request:

```json
{
  "eventId": "music-festival-2026",
  "items": [
    { "tierId": "vip-tier", "quantity": 2 }
  ],
  "idempotencyKey": "checkout-request-123"
}
```

Successful bookings return `201` with `bookingId`, `status`, item price snapshots, `totalCents`, `currency`, and `createdAt`.

Possible booking errors include:

- `400 VALIDATION_ERROR` for invalid input
- `404 TIER_NOT_FOUND` when a tier does not belong to the event
- `409 INSUFFICIENT_INVENTORY` when tickets are no longer available
- `409 IDEMPOTENCY_KEY_REUSED` when a key is reused with a different request
- `402` when the deterministic payment-failure path is requested
