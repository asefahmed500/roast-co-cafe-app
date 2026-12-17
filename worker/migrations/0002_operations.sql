-- Restaurant operations: payment tracking, kitchen timestamps, order notes,
-- loyalty redemption and staff accounts.

ALTER TABLE users ADD COLUMN active INTEGER NOT NULL DEFAULT 1;

ALTER TABLE orders ADD COLUMN note TEXT;
ALTER TABLE orders ADD COLUMN started_at TEXT;
ALTER TABLE orders ADD COLUMN ready_at TEXT;
ALTER TABLE orders ADD COLUMN paid_at TEXT;
ALTER TABLE orders ADD COLUMN redeem_points INTEGER NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN points_discount INTEGER NOT NULL DEFAULT 0;

CREATE INDEX orders_status_created ON orders(status, created_at);
