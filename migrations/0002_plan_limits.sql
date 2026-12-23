-- Seed the plan-limit catalog (one row per purchasable tier / period).
-- Composite key: one-off packs carry period = '' (never expires).
DROP TABLE IF EXISTS plan_limits;
CREATE TABLE plan_limits (
  tier_id TEXT NOT NULL,
  period TEXT NOT NULL DEFAULT '',
  price_usd REAL,
  limits_json TEXT NOT NULL,
  PRIMARY KEY (tier_id, period)
);
INSERT INTO plan_limits (tier_id, period, price_usd, limits_json) VALUES
  ('free', '', 0, '{"maxCardsPerRun":1,"exports":["csv","json","png"],"cardsKeptPerMonth":50,"templates":false,"zipExport":false,"batchPanel":false}'),
  ('starter-pack', '', 4.99, '{"quotaTotal":40,"maxCardsPerRun":10,"exports":["csv","json","png"],"templates":false,"zipExport":false,"batchPanel":false,"neverExpires":true}'),
  ('pro', 'monthly', 8, '{"maxCardsPerMonth":150,"maxCardsPerRun":50,"exports":["csv","json","png"],"templates":true,"zipExport":true,"batchPanel":true}'),
  ('pro', 'annual', 80, '{"maxCardsPerMonth":150,"maxCardsPerRun":50,"exports":["csv","json","png"],"templates":true,"zipExport":true,"batchPanel":true}'),
  ('studio', 'monthly', 20, '{"maxCardsPerMonth":500,"maxCardsPerRun":100,"exports":["csv","json","png"],"templates":true,"zipExport":true,"batchPanel":true}'),
  ('studio', 'annual', 200, '{"maxCardsPerMonth":500,"maxCardsPerRun":100,"exports":["csv","json","png"],"templates":true,"zipExport":true,"batchPanel":true}'),
  ('studio-pack', '', 9.99, '{"quotaTotal":80,"maxCardsPerRun":10,"exports":["csv","json","png"],"templates":false,"zipExport":false,"batchPanel":false,"neverExpires":true}');
