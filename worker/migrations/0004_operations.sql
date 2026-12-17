-- Operations: staff/admin roles, an explicit order lifecycle, dining tables
-- with QR menus, and POS order intake.

-- Team roles. Customers keep the default so existing accounts are unchanged.
ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'customer';

-- Orders now have a real, staff-driven status instead of a time-derived one,
-- plus the table they were placed at and where they came from.
ALTER TABLE orders ADD COLUMN status TEXT NOT NULL DEFAULT 'received';
ALTER TABLE orders ADD COLUMN table_id TEXT;
ALTER TABLE orders ADD COLUMN served_at TEXT;
ALTER TABLE orders ADD COLUMN pos_source TEXT NOT NULL DEFAULT 'app';

CREATE INDEX IF NOT EXISTS idx_orders_cafe_status ON orders(cafe_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_table ON orders(table_id);

-- Dining tables. Each has an unguessable-enough QR token that customers scan
-- to open the menu already tagged with their table.
CREATE TABLE IF NOT EXISTS dining_tables (
  id         TEXT PRIMARY KEY,
  cafe_id    TEXT NOT NULL REFERENCES cafes(id),
  label      TEXT NOT NULL,
  seats      INTEGER NOT NULL DEFAULT 2,
  qr_token   TEXT NOT NULL UNIQUE,
  active     INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tables_cafe ON dining_tables(cafe_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_tables_cafe_label ON dining_tables(cafe_id, label);

INSERT OR IGNORE INTO dining_tables (id, cafe_id, label, seats, qr_token, active, created_at) VALUES
  ('gulshan-2-t1', 'gulshan-2', 'Table 1', 2, 'g2-t1', 1, '2026-01-01T09:00:00.000Z'),
  ('gulshan-2-t2', 'gulshan-2', 'Table 2', 2, 'g2-t2', 1, '2026-01-01T09:00:00.000Z'),
  ('gulshan-2-t3', 'gulshan-2', 'Table 3', 4, 'g2-t3', 1, '2026-01-01T09:00:00.000Z'),
  ('gulshan-2-t4', 'gulshan-2', 'Table 4', 4, 'g2-t4', 1, '2026-01-01T09:00:00.000Z'),
  ('banani-t1', 'banani', 'Table 1', 2, 'bn-t1', 1, '2026-01-01T09:00:00.000Z'),
  ('banani-t2', 'banani', 'Table 2', 4, 'bn-t2', 1, '2026-01-01T09:00:00.000Z'),
  ('banani-t3', 'banani', 'Table 3', 4, 'bn-t3', 1, '2026-01-01T09:00:00.000Z'),
  ('dhanmondi-t1', 'dhanmondi', 'Table 1', 2, 'dh-t1', 1, '2026-01-01T09:00:00.000Z'),
  ('dhanmondi-t2', 'dhanmondi', 'Table 2', 4, 'dh-t2', 1, '2026-01-01T09:00:00.000Z');

-- Team accounts. CHANGE THESE PASSWORDS before production.
--   admin@roastco.app / Admin12345!
--   staff@roastco.app / Staff12345!
INSERT OR IGNORE INTO users (id, email, name, password_hash, points, tier, coffee_stamps, created_at, role) VALUES
  ('admin-user', 'admin@roastco.app', 'Amina Chowdhury',
   'pbkdf2$210000$ef870cfe1d7e5b5923b5dd769d111fe8$6e5891ae325dee1c62ff416aad1f9fbaad8554c862be60560c50643388fefd10',
   0, 'Bronze', 0, '2026-01-01T09:00:00.000Z', 'admin'),
  ('staff-user', 'staff@roastco.app', 'Rafi Islam',
   'pbkdf2$210000$40074ec0c275199ece191119730d1c03$9ee73a232663c3bfa2a7ed96e3587de242bb6e8eaa87e7fc8166b05daa1e0551',
   0, 'Bronze', 0, '2026-01-01T09:00:00.000Z', 'staff');

-- Anonymous counter customer for POS orders that have no customer account.
-- Its password hash is unusable, so it can never sign in.
INSERT OR IGNORE INTO users (id, email, name, password_hash, points, tier, coffee_stamps, created_at, role) VALUES
  ('walk-in', 'walk-in@roastco.local', 'Walk-in customer', '!', 0, 'Bronze', 0, '2026-01-01T09:00:00.000Z', 'customer');

-- Give the seeded demo order a richer, in-progress state.
UPDATE orders SET status = 'brewing' WHERE id = 'demo-order-1';
