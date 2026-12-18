-- One deployment serves many café businesses ("tenants"). Each tenant owns
-- its branches, menu, offers and team; orders and tables belong to a branch.

CREATE TABLE tenants (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL
);

INSERT INTO tenants (id, name, slug, created_at) VALUES
  ('roast-co', 'Roast & Co.', 'roast-co', '2026-01-05T09:00:00.000Z'),
  ('harbor-coffee', 'Harbor Coffee', 'harbor-coffee', '2026-01-05T09:00:00.000Z');

ALTER TABLE cafes ADD COLUMN tenant_id TEXT REFERENCES tenants(id);
UPDATE cafes SET tenant_id = 'roast-co';

ALTER TABLE menu_items ADD COLUMN tenant_id TEXT REFERENCES tenants(id);
UPDATE menu_items SET tenant_id = 'roast-co';

ALTER TABLE promos ADD COLUMN tenant_id TEXT REFERENCES tenants(id);
UPDATE promos SET tenant_id = 'roast-co';

ALTER TABLE users ADD COLUMN tenant_id TEXT REFERENCES tenants(id);
UPDATE users SET tenant_id = 'roast-co' WHERE role IN ('staff', 'admin');

CREATE INDEX cafes_tenant ON cafes(tenant_id);
CREATE INDEX menu_items_tenant ON menu_items(tenant_id);
CREATE INDEX users_tenant ON users(tenant_id);

-- A second business proves isolation in the demo and the tests.
INSERT INTO cafes (id, name, address, distance, open_until, tint, sort_order, tenant_id)
VALUES ('harbor-1', 'Harbor 1', 'Pier 7 · Open until 9 pm', '3.2 km', '9 pm', '#DFE6D3', 10, 'harbor-coffee');

INSERT INTO dining_tables (id, cafe_id, label, seats, qr_token, active, created_at) VALUES
  ('harbor-1-table-1', 'harbor-1', 'Table 1', 2, 'harbor-1-table-1', 1, '2026-01-05T09:00:00.000Z'),
  ('harbor-1-table-2', 'harbor-1', 'Table 2', 4, 'harbor-1-table-2', 1, '2026-01-05T09:00:00.000Z');

INSERT INTO menu_items
  (id, name, description, price, category, illustration, rating, reviews, minutes, tint, active, sort_order, tenant_id)
VALUES
  ('harbor-flat-white', 'Harbor Flat White', 'Their own roast with velvety milk.', 250, 'Hot', 'cup', 4.7, 41, 4, '#ECDCC2', 1, 1, 'harbor-coffee'),
  ('harbor-croissant', 'Harbor Croissant', 'Baked at the pier every morning.', 160, 'Bakery', 'croi', 4.8, 33, 2, '#DFE6D3', 1, 2, 'harbor-coffee');

-- Harbor's own team member. Password: Password123!
INSERT INTO users
  (id, email, name, password_hash, role, points, tier, coffee_stamps, created_at, tenant_id)
VALUES
  ('user-harbor-staff', 'harbor@roastco.app', 'Hana Harbor', 'pbkdf2$210000$CKUmeUl92+AvPjJzlcqTzg==$B4dG+0II/EoXtUWniy9HP1g88yOMa0E09mRU/V7OVJE=', 'staff', 0, 'Bronze', 0, '2026-01-05T09:00:00.000Z', 'harbor-coffee');

-- Platform admin: the SaaS operator who oversees every tenant. It is a flag
-- on top of the admin role (SQLite cannot extend the role CHECK in place).
ALTER TABLE users ADD COLUMN platform_admin INTEGER NOT NULL DEFAULT 0;

-- Password: Password123!
INSERT INTO users
  (id, email, name, password_hash, role, points, tier, coffee_stamps, created_at, tenant_id, platform_admin)
VALUES
  ('user-platform', 'platform@roastco.app', 'Pat Platform', 'pbkdf2$210000$K0tLhwGpFt4g6bbV55DcJw==$Iu8uomIOOccadN16oFWwp79AEhRK0rcamrHjJ30f84Y=', 'admin', 0, 'Bronze', 0, '2026-01-05T09:00:00.000Z', NULL, 1);
