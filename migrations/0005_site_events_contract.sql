-- Platform reader contract for shipsite_events (owner-accounts.md "Events"):
--   id TEXT PRIMARY KEY ("evt_" + 16 lowercase hex), name TEXT, path TEXT,
--   props TEXT (JSON object), occurred_at TEXT (Worker ISO time), sid TEXT.
-- The original 0003 schema used an INTEGER rowid, props_json and created_at, so
-- rows landed in D1 but the reader found no entrances. 0003 stays untouched.
-- Rows written under the old schema are preserved untouched in
-- shipsite_events_legacy: no drop, no delete and no historical backfill of
-- invented ids or timestamps.
ALTER TABLE shipsite_events RENAME TO shipsite_events_legacy;

CREATE TABLE shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT NOT NULL DEFAULT '',
  props TEXT NOT NULL DEFAULT '{}',
  occurred_at TEXT NOT NULL,
  sid TEXT NOT NULL DEFAULT ''
);
CREATE INDEX idx_shipsite_events_occurred_at ON shipsite_events (occurred_at);
CREATE INDEX idx_shipsite_events_name_occurred_at ON shipsite_events (name, occurred_at);
