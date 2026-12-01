-- PropertyNestHomes: store the plan for pending promotion payments.
-- Safe to run more than once.

ALTER TABLE payments
ADD COLUMN IF NOT EXISTS promotion_plan VARCHAR(30);
