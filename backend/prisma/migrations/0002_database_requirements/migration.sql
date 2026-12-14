ALTER TABLE "Event" ALTER COLUMN "startsAt" TYPE TIMESTAMPTZ(3), ALTER COLUMN "createdAt" TYPE TIMESTAMPTZ(3);

ALTER TABLE "TicketTier"
    ALTER COLUMN "eventId" SET NOT NULL;

ALTER TABLE "TicketTier"
    ADD COLUMN "currency" TEXT NOT NULL DEFAULT 'USD', ADD COLUMN "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE "TicketTier"
    ADD CONSTRAINT "TicketTier_priceCents_nonnegative" CHECK ("priceCents" >= 0);

CREATE TABLE "Inventory"
(
    "tierId"            TEXT    NOT NULL,
    "totalQuantity"     INTEGER NOT NULL,
    "availableQuantity" INTEGER NOT NULL,
    "updatedAt"         TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Inventory_pkey" PRIMARY KEY ("tierId"),
    CONSTRAINT "Inventory_total_nonnegative" CHECK ("totalQuantity" >= 0),
    CONSTRAINT "Inventory_available_nonnegative" CHECK ("availableQuantity" >= 0),
    CONSTRAINT "Inventory_available_not_over_total" CHECK ("availableQuantity" <= "totalQuantity")
);

INSERT INTO "Inventory" ("tierId", "totalQuantity", "availableQuantity")

SELECT "id", "availableQuantity", "availableQuantity"
FROM "TicketTier";

ALTER TABLE "TicketTier" DROP COLUMN "availableQuantity";

ALTER TABLE "Inventory"
    ADD CONSTRAINT "Inventory_tierId_fkey" FOREIGN KEY ("tierId") REFERENCES "TicketTier" ("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Booking" ALTER COLUMN "createdAt" TYPE TIMESTAMPTZ(3), ADD COLUMN "currency" TEXT NOT NULL DEFAULT 'USD', ADD COLUMN "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE INDEX "Booking_eventId_createdAt_idx" ON "Booking" ("eventId", "createdAt");

ALTER TABLE "Booking"
    ADD CONSTRAINT "Booking_totalCents_nonnegative" CHECK ("totalCents" >= 0);

ALTER TABLE "BookingItem"
    ADD COLUMN "currency" TEXT NOT NULL DEFAULT 'USD', ADD COLUMN "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE "BookingItem"
    ADD CONSTRAINT "BookingItem_quantity_positive" CHECK ("quantity" > 0), ADD CONSTRAINT "BookingItem_unitPrice_nonnegative" CHECK ("unitPriceCents" >= 0), ADD CONSTRAINT "BookingItem_lineTotal_nonnegative" CHECK ("lineTotalCents" >= 0);

CREATE UNIQUE INDEX "BookingItem_bookingId_tierId_key" ON "BookingItem" ("bookingId", "tierId");

CREATE INDEX "BookingItem_bookingId_idx" ON "BookingItem" ("bookingId");

CREATE INDEX "BookingItem_tierId_idx" ON "BookingItem" ("tierId");

CREATE TABLE "IdempotencyKey"
(
    "id"             TEXT    NOT NULL,
    "key"            TEXT    NOT NULL,
    "requestHash"    TEXT    NOT NULL,
    "bookingId"      TEXT    NOT NULL,
    "responseStatus" INTEGER NOT NULL,
    "responseBody"   JSONB   NOT NULL,
    "createdAt"      TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt"      TIMESTAMPTZ(3),
    CONSTRAINT "IdempotencyKey_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "IdempotencyKey_key_key" ON "IdempotencyKey" ("key");

CREATE UNIQUE INDEX "IdempotencyKey_bookingId_key" ON "IdempotencyKey" ("bookingId");

ALTER TABLE "IdempotencyKey"
    ADD CONSTRAINT "IdempotencyKey_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
