-- Random Person Generator: core tables (auth, orders, saved-plan state, contact, plan limits).
CREATE TABLE IF NOT EXISTS auth_sessions (
  id TEXT PRIMARY KEY,
  token_hash TEXT UNIQUE NOT NULL,
  google_sub TEXT NOT NULL,
  email TEXT NOT NULL,
  name TEXT,
  picture_url TEXT,
  created_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS auth_sessions_google_idx ON auth_sessions(google_sub);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  provider_order_id TEXT UNIQUE,
  mode TEXT NOT NULL,
  tier_id TEXT NOT NULL,
  period TEXT,
  amount_usd REAL NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  status TEXT NOT NULL DEFAULT 'pending',
  session_key TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  raw_json TEXT
);
CREATE INDEX IF NOT EXISTS orders_session_idx ON orders(session_key);

CREATE TABLE IF NOT EXISTS user_plans (
  id TEXT PRIMARY KEY,
  user_key TEXT NOT NULL,
  tier_id TEXT NOT NULL,
  period TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  quota_total INTEGER,
  quota_used INTEGER NOT NULL DEFAULT 0,
  period_start TEXT,
  period_end TEXT,
  order_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS user_plans_user_idx ON user_plans(user_key);

CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL,
  message TEXT NOT NULL,
  name TEXT,
  page TEXT,
  ip_hash TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS contact_ip_idx ON shipsite_contact_messages(ip_hash, created_at);

CREATE TABLE IF NOT EXISTS plan_limits (
  tier_id TEXT PRIMARY KEY,
  period TEXT,
  price_usd REAL,
  limits_json TEXT NOT NULL
);
