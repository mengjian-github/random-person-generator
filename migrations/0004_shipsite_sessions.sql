-- Standard session rows written by lib/shipsite-auth.mjs (the platform's
-- OAuth bridge module) and read by the site's /api/auth/me and
-- /api/auth/logout: id, token_hash = SHA-256 hex of the shipsite_session
-- cookie token, user_sub, user_email, expires_at as an ISO time.
-- lib/shipsite-auth.mjs also creates this table if it is missing (its own
-- ensureTables), so an applied migration and the module agree.
CREATE TABLE IF NOT EXISTS shipsite_sessions (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL,
  user_sub TEXT NOT NULL,
  user_email TEXT,
  user_name TEXT,
  user_picture TEXT,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_shipsite_sessions_token ON shipsite_sessions(token_hash);
CREATE INDEX IF NOT EXISTS idx_shipsite_sessions_sub ON shipsite_sessions(user_sub);
