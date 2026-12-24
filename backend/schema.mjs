// Project schema shared by the API routes and the Stripe fulfillment module.
// One copy of every table this site's Worker creates: the API handlers and
// fulfillStripeEvent both ensure the same tables before writing, so a grant,
// a refund and a session row can never land on a half-created schema.
//
// Tables:
//   shipsite_sessions   — sign-in sessions (bridge auth module + site handler)
//   orders              — provider orders (legacy webhook fulfillment)
//   user_plans          — entitlements keyed by user_key (legacy)
//   shipsite_plans      — project-scoped entitlements keyed by user_sub
//   site_orders         — project-scoped orders (shared fulfillment)
//   site_refunds        — project-scoped refunds
//   shipsite_stripe_events   — Stripe event-id dedupe across webhook + relay
//   shipsite_processed_events — legacy event-id dedupe
//   shipsite_revenue_events  — revenue rows for Studio
//   shipsite_contact_messages, shipsite_events — analytics / contact

const QUERIES = [
  "CREATE TABLE IF NOT EXISTS shipsite_sessions (id TEXT PRIMARY KEY, token_hash TEXT UNIQUE, user_sub TEXT, user_email TEXT, user_name TEXT, user_picture TEXT, expires_at TEXT)",
  "CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, provider TEXT, provider_order_id TEXT, mode TEXT, tier_id TEXT, period TEXT, amount_usd REAL, currency TEXT, status TEXT, created_at TEXT, updated_at TEXT)",
  "CREATE TABLE IF NOT EXISTS user_plans (id TEXT PRIMARY KEY, user_key TEXT, tier_id TEXT, period TEXT, status TEXT, order_id TEXT, quota_used INTEGER, quota_period TEXT, created_at TEXT, updated_at TEXT)",
  "CREATE TABLE IF NOT EXISTS shipsite_plans (id TEXT PRIMARY KEY, user_sub TEXT, plan TEXT, period TEXT, status TEXT, order_ref TEXT, quota_used INTEGER, quota_period TEXT, starts_at TEXT, ends_at TEXT, created_at TEXT, updated_at TEXT)",
  "CREATE TABLE IF NOT EXISTS site_orders (id TEXT PRIMARY KEY, project_id TEXT, provider TEXT, order_ref TEXT, tier_id TEXT, period TEXT, amount_usd REAL, currency TEXT, price_id TEXT, checkout_session_id TEXT, payment_intent_id TEXT, subscription_id TEXT, customer_id TEXT, buyer_sub TEXT, buyer_email TEXT, mode TEXT, status TEXT, refunded INTEGER, amount_refunded_usd REAL, livemode INTEGER, metadata_json TEXT, created_at TEXT, updated_at TEXT)",
  "CREATE TABLE IF NOT EXISTS site_refunds (id TEXT PRIMARY KEY, project_id TEXT, order_ref TEXT, refund_id TEXT, amount_usd REAL, currency TEXT, reason TEXT, event_id TEXT, created_at TEXT)",
  "CREATE TABLE IF NOT EXISTS shipsite_stripe_events (event_id TEXT PRIMARY KEY, event_type TEXT, order_ref TEXT, created_at TEXT)",
  "CREATE TABLE IF NOT EXISTS shipsite_processed_events (event_id TEXT PRIMARY KEY, event_type TEXT, order_id TEXT, processed_at TEXT)",
  "CREATE TABLE IF NOT EXISTS shipsite_revenue_events (id TEXT PRIMARY KEY, project_id TEXT, provider TEXT, event TEXT, order_id TEXT, plan TEXT, period TEXT, amount_usd REAL, currency TEXT, livemode INTEGER, meta_json TEXT, created_at TEXT)",
  "CREATE TABLE IF NOT EXISTS shipsite_contact_messages (msg_id TEXT PRIMARY KEY, path TEXT, payload TEXT, email TEXT, message TEXT, created_at INTEGER)",
  "CREATE TABLE IF NOT EXISTS shipsite_events (name TEXT, path TEXT, props_json TEXT)",
];

export async function ensureProjectSchema(db) {
  for (const sql of QUERIES) {
    try {
      await db.prepare(sql).run();
    } catch (err) {
      console.error("schema_ensure_failed", sql.slice(0, 40), String(err));
      throw err;
    }
  }
}
