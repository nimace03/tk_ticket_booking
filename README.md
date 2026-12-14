# Ticket Booking App

This project contains a React/Vite web client and an Nodes js, Express/Prisma backend for concert ticket booking.

## Preventing double-booking under race conditions

The backend treats PostgreSQL as the source of truth for ticket inventory. Booking creation is protected by several layers:

1. **Serializable transaction isolation**

   `POST /api/bookings` runs inside a Prisma transaction using PostgreSQL's `Serializable` isolation level. Concurrent transactions are therefore forced to behave as if they ran one at a time. PostgreSQL may abort a conflicting transaction with a serialization error; the API retries the complete transaction up to three times.

2. **Row locks before checking inventory**

   The transaction selects every requested inventory row with `FOR UPDATE`. The rows are locked in sorted ticket-tier ID order. This means competing requests cannot read and decrement the same inventory rows simultaneously, and the consistent lock order reduces deadlock risk.

3. **Check and decrement happen in the same transaction**

   After acquiring the locks, the API checks `availableQuantity` and then decrements it before committing. If there are not enough tickets, the transaction returns `409 INSUFFICIENT_INVENTORY` and no inventory change is committed. A successful booking and its inventory decrement commit atomically.

4. **Payment failure is rollback-safe**

   The simulated payment failure path restores inventory before the transaction completes and returns `402`. Since the entire operation is transactional, an unexpected failure also rolls back the booking and inventory update together.

## Running the project

See [`backend/README.md`](backend/README.md) for PostgreSQL setup and [`web/README.md`](web/README.md) for frontend setup.

Typical verification commands:

```bash
cd web
npm run build
npm test
```

