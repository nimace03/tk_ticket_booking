CREATE TYPE "BookingStatus" AS ENUM ('PENDING','CONFIRMED','FAILED');

CREATE TABLE "Event"
(
    "id"        TEXT         NOT NULL,
    "name"      TEXT         NOT NULL,
    "startsAt"  TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Event_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "TicketTier"
(
    "id"                TEXT    NOT NULL,
    "eventId"           TEXT    NOT NULL,
    "name"              TEXT    NOT NULL,
    "priceCents"        INTEGER NOT NULL,
    "availableQuantity" INTEGER NOT NULL,
    CONSTRAINT "TicketTier_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Booking"
(
    "id"                TEXT            NOT NULL,
    "eventId"           TEXT            NOT NULL,
    "idempotencyKey"    TEXT            NOT NULL,
    "normalizedPayload" TEXT            NOT NULL,
    "status"            "BookingStatus" NOT NULL,
    "totalCents"        INTEGER         NOT NULL,
    "createdAt"         TIMESTAMP(3)    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Booking_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BookingItem"
(
    "id"             TEXT    NOT NULL,
    "bookingId"      TEXT    NOT NULL,
    "tierId"         TEXT    NOT NULL,
    "tierName"       TEXT    NOT NULL,
    "quantity"       INTEGER NOT NULL,
    "unitPriceCents" INTEGER NOT NULL,
    "lineTotalCents" INTEGER NOT NULL,
    CONSTRAINT "BookingItem_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "TicketTier_eventId_name_key" ON "TicketTier" ("eventId", "name");

CREATE INDEX "TicketTier_eventId_idx" ON "TicketTier" ("eventId");

CREATE UNIQUE INDEX "Booking_idempotencyKey_key" ON "Booking" ("idempotencyKey");

ALTER TABLE "TicketTier"
    ADD CONSTRAINT "TicketTier_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event" ("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Booking"
    ADD CONSTRAINT "Booking_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event" ("id") ON UPDATE CASCADE;

ALTER TABLE "BookingItem"
    ADD CONSTRAINT "BookingItem_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking" ("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "BookingItem"
    ADD CONSTRAINT "BookingItem_tierId_fkey" FOREIGN KEY ("tierId") REFERENCES "TicketTier" ("id") ON UPDATE CASCADE;
