-- One business, many outlets (cafés).
-- Availability can differ per outlet, promos can target an outlet, and staff
-- can be assigned to one.

CREATE TABLE menu_availability (
  cafe_id TEXT NOT NULL REFERENCES cafes(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
  available INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (cafe_id, item_id)
);

ALTER TABLE promos ADD COLUMN cafe_id TEXT REFERENCES cafes(id);
ALTER TABLE users ADD COLUMN cafe_id TEXT REFERENCES cafes(id);

CREATE INDEX promos_cafe ON promos(cafe_id);
CREATE INDEX users_cafe ON users(cafe_id);
