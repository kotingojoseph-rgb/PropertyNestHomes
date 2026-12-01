-- PropertyNestHomes: promotion currency support
-- Existing promotions default to NGN.
-- Safe to run more than once.

ALTER TABLE property_promotions
ADD COLUMN IF NOT EXISTS currency VARCHAR(3) NOT NULL DEFAULT 'NGN';
