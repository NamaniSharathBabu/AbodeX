-- StayFinder PostgreSQL GiST Range Exclusion Constraint
-- Guarantees zero overlapping non-cancelled reservations on half-open [checkIn, checkOut)
-- intervals at the database storage engine level (even under concurrent connections).
-- Apply with: psql "$DATABASE_URL" -f prisma/migrations/add_booking_exclusion_constraint.sql

CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "Booking"
  DROP CONSTRAINT IF EXISTS booking_no_overlap_active;

ALTER TABLE "Booking"
  ADD CONSTRAINT booking_no_overlap_active
  EXCLUDE USING gist (
    "propertyId" WITH =,
    daterange(("checkIn")::date, ("checkOut")::date, '[)') WITH &&
  )
  WHERE (status <> 'CANCELLED');
