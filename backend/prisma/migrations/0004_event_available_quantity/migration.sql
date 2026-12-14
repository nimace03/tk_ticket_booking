ALTER TABLE "Event"
    ADD COLUMN "availableQuantity" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "Event"
    ADD CONSTRAINT "Event_availableQuantity_nonnegative" CHECK ("availableQuantity" >= 0);
