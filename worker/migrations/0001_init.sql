-- Roast & Co. schema + seed data.
-- One database serves the customer app, the web console and the POS.

PRAGMA foreign_keys = ON;

/* ---------------------------------- users --------------------------------- */

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'staff', 'admin')),
  points INTEGER NOT NULL DEFAULT 0,
  tier TEXT NOT NULL DEFAULT 'Bronze',
  coffee_stamps INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE sessions (
  -- SHA-256 of the bearer token; the raw token is never stored.
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX sessions_user ON sessions(user_id);

/* --------------------------------- catalog -------------------------------- */

CREATE TABLE cafes (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  address TEXT NOT NULL,
  distance TEXT NOT NULL,
  open_until TEXT NOT NULL,
  tint TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE menu_items (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  price INTEGER NOT NULL,
  category TEXT NOT NULL,
  illustration TEXT NOT NULL DEFAULT 'cup',
  rating REAL NOT NULL DEFAULT 4.5,
  reviews INTEGER NOT NULL DEFAULT 0,
  minutes INTEGER NOT NULL DEFAULT 5,
  tint TEXT NOT NULL DEFAULT '#ECDCC2',
  active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE promos (
  code TEXT PRIMARY KEY,
  percent INTEGER NOT NULL,
  active INTEGER NOT NULL DEFAULT 1
);

/* ---------------------------------- carts --------------------------------- */

CREATE TABLE carts (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  data TEXT NOT NULL,
  promo_code TEXT,
  updated_at TEXT NOT NULL
);

/* ------------------------------ dining tables ----------------------------- */

CREATE TABLE dining_tables (
  id TEXT PRIMARY KEY,
  cafe_id TEXT NOT NULL REFERENCES cafes(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  seats INTEGER NOT NULL DEFAULT 2,
  qr_token TEXT NOT NULL UNIQUE,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  UNIQUE (cafe_id, label)
);
CREATE INDEX tables_cafe ON dining_tables(cafe_id);

/* --------------------------------- orders --------------------------------- */

CREATE TABLE orders (
  id TEXT PRIMARY KEY,
  order_number INTEGER NOT NULL UNIQUE,
  user_id TEXT NOT NULL REFERENCES users(id),
  cafe_id TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('pickup', 'dine')),
  payment TEXT NOT NULL,
  payment_status TEXT NOT NULL DEFAULT 'pending',
  time_slot TEXT NOT NULL DEFAULT 'ASAP',
  items TEXT NOT NULL,
  subtotal INTEGER NOT NULL,
  discount INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL,
  promo_code TEXT,
  eta_minutes INTEGER NOT NULL DEFAULT 10,
  status TEXT NOT NULL DEFAULT 'received' CHECK (status IN ('received', 'brewing', 'ready', 'picked_up', 'cancelled')),
  table_id TEXT REFERENCES dining_tables(id) ON DELETE SET NULL,
  pos_source TEXT NOT NULL DEFAULT 'app' CHECK (pos_source IN ('app', 'pos', 'qr')),
  idempotency_key TEXT,
  created_at TEXT NOT NULL,
  served_at TEXT,
  UNIQUE (user_id, idempotency_key)
);
CREATE INDEX orders_cafe_status ON orders(cafe_id, status, created_at);
CREATE INDEX orders_user ON orders(user_id, created_at);

/* -------------------------------- rate limit ------------------------------- */

CREATE TABLE rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  window_start INTEGER NOT NULL
);

/* ---------------------------------- seeds ---------------------------------- */

INSERT INTO cafes (id, name, address, distance, open_until, tint, sort_order) VALUES
  ('gulshan-2', 'Gulshan 2', 'Road 11 · Open until 11 pm', '0.8 km', '11 pm', '#F6E8D3', 1),
  ('banani', 'Banani', 'Road 27 · Open until 10 pm', '2.1 km', '10 pm', '#ECDCC2', 2),
  ('dhanmondi', 'Dhanmondi', 'Road 8 · Open until 11 pm', '4.6 km', '11 pm', '#ECDCC2', 3);

INSERT INTO menu_items (id, name, description, price, category, illustration, rating, reviews, minutes, tint, active, sort_order) VALUES
  ('caramel-latte', 'Caramel Latte', 'Espresso, steamed milk and a ribbon of house caramel.', 260, 'Hot', 'cup', 4.8, 126, 5, '#ECDCC2', 1, 1),
  ('iced-americano', 'Iced Americano', 'Double shot poured over ice.', 190, 'Cold', 'iced', 4.7, 98, 4, '#DFE6D3', 1, 2),
  ('butter-croissant', 'Butter Croissant', 'Baked fresh every morning.', 150, 'Bakery', 'croi', 4.9, 214, 2, '#DFE6D3', 1, 3),
  ('choco-cake', 'Choco Cake', 'Dark chocolate, soft sponge.', 280, 'Bakery', 'cake', 4.6, 87, 3, '#DFE6D3', 1, 4),
  ('flat-white', 'Flat White', 'Velvety micro-foam over a double shot.', 240, 'Hot', 'cup', 4.8, 143, 4, '#ECDCC2', 1, 5),
  ('cold-brew', 'Cold Brew', 'Steeped for 18 hours, served over ice.', 210, 'Cold', 'iced', 4.7, 76, 3, '#DFE6D3', 1, 6),
  ('masala-chai', 'Masala Chai', 'Black tea, milk and warm spices.', 120, 'Tea', 'cup', 4.5, 61, 5, '#DFE6D3', 1, 7),
  ('matcha-latte', 'Matcha Latte', 'Stone-ground matcha with steamed milk.', 270, 'Tea', 'cup', 4.6, 54, 5, '#DFE6D3', 1, 8),
  ('espresso', 'Espresso', 'Single origin, double shot.', 150, 'Hot', 'cup', 4.9, 189, 2, '#ECDCC2', 1, 9),
  ('cappuccino', 'Cappuccino', 'Espresso, foam and a dust of cocoa.', 230, 'Hot', 'cup', 4.7, 112, 4, '#ECDCC2', 1, 10);

INSERT INTO promos (code, percent, active) VALUES ('COFFEE10', 10, 1);

-- Demo accounts. Password for every one of them: Password123!
INSERT INTO users (id, email, name, password_hash, role, points, tier, coffee_stamps, created_at) VALUES
  ('user-maya', 'maya@roastco.app', 'Maya Rahman', 'pbkdf2$210000$v/X5V2CBV7CjGcyFsldsEQ==$ttwFMzkzDnqMulmZH8w4D84tLF15avqhLZaJLqlhQqc=', 'customer', 1240, 'Gold', 5, '2026-01-05T09:00:00.000Z'),
  ('user-staff', 'staff@roastco.app', 'Sam Barista', 'pbkdf2$210000$CKUmeUl92+AvPjJzlcqTzg==$B4dG+0II/EoXtUWniy9HP1g88yOMa0E09mRU/V7OVJE=', 'staff', 0, 'Bronze', 0, '2026-01-05T09:00:00.000Z'),
  ('user-admin', 'admin@roastco.app', 'Ana Owner', 'pbkdf2$210000$K0tLhwGpFt4g6bbV55DcJw==$Iu8uomIOOccadN16oFWwp79AEhRK0rcamrHjJ30f84Y=', 'admin', 0, 'Bronze', 0, '2026-01-05T09:00:00.000Z'),
  -- Counter orders that are not attached to a loyalty account belong to this
  -- guest row. It has no usable password, so it can never sign in.
  ('walk-in', 'walk-in@roastco.app', 'Walk-in guest', 'disabled', 'customer', 0, 'Bronze', 0, '2026-01-05T09:00:00.000Z');

INSERT INTO dining_tables (id, cafe_id, label, seats, qr_token, active, created_at) VALUES
  ('gulshan-2-table-1', 'gulshan-2', 'Table 1', 2, 'gulshan-2-table-1', 1, '2026-01-05T09:00:00.000Z'),
  ('gulshan-2-table-2', 'gulshan-2', 'Table 2', 2, 'gulshan-2-table-2', 1, '2026-01-05T09:00:00.000Z'),
  ('gulshan-2-table-3', 'gulshan-2', 'Table 3', 4, 'gulshan-2-table-3', 1, '2026-01-05T09:00:00.000Z'),
  ('gulshan-2-table-4', 'gulshan-2', 'Table 4', 4, 'gulshan-2-table-4', 1, '2026-01-05T09:00:00.000Z'),
  ('gulshan-2-table-5', 'gulshan-2', 'Table 5', 6, 'gulshan-2-table-5', 1, '2026-01-05T09:00:00.000Z'),
  ('gulshan-2-table-6', 'gulshan-2', 'Table 6', 2, 'gulshan-2-table-6', 1, '2026-01-05T09:00:00.000Z'),
  ('gulshan-2-table-7', 'gulshan-2', 'Table 7', 2, 'gulshan-2-table-7', 1, '2026-01-05T09:00:00.000Z'),
  ('gulshan-2-table-8', 'gulshan-2', 'Table 8', 4, 'gulshan-2-table-8', 1, '2026-01-05T09:00:00.000Z'),
  ('banani-table-1', 'banani', 'Table 1', 2, 'banani-table-1', 1, '2026-01-05T09:00:00.000Z'),
  ('banani-table-2', 'banani', 'Table 2', 4, 'banani-table-2', 1, '2026-01-05T09:00:00.000Z'),
  ('banani-table-3', 'banani', 'Table 3', 4, 'banani-table-3', 1, '2026-01-05T09:00:00.000Z'),
  ('banani-table-4', 'banani', 'Table 4', 6, 'banani-table-4', 1, '2026-01-05T09:00:00.000Z'),
  ('dhanmondi-table-1', 'dhanmondi', 'Table 1', 2, 'dhanmondi-table-1', 1, '2026-01-05T09:00:00.000Z'),
  ('dhanmondi-table-2', 'dhanmondi', 'Table 2', 4, 'dhanmondi-table-2', 1, '2026-01-05T09:00:00.000Z'),
  ('dhanmondi-table-3', 'dhanmondi', 'Table 3', 4, 'dhanmondi-table-3', 1, '2026-01-05T09:00:00.000Z'),
  ('dhanmondi-table-4', 'dhanmondi', 'Table 4', 6, 'dhanmondi-table-4', 1, '2026-01-05T09:00:00.000Z');

-- One live dine-in order so the kitchen board and tracking screen have content.
INSERT INTO orders
  (id, order_number, user_id, cafe_id, mode, payment, payment_status, time_slot, items,
   subtotal, discount, total, promo_code, eta_minutes, status, table_id, pos_source, created_at)
VALUES
  ('order-demo-1', 2481, 'user-maya', 'gulshan-2', 'dine', 'bkash', 'pending', 'ASAP',
   '[{"id":"caramel-latte","name":"Caramel Latte","qty":2,"note":"M · Whole milk","price":260},{"id":"butter-croissant","name":"Butter Croissant","qty":1,"note":"Warmed","price":150}]',
   670, 67, 603, 'COFFEE10', 10, 'received', 'gulshan-2-table-3', 'qr', '2026-12-17T08:00:00.000Z');
