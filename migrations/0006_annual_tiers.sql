-- Annual subscription tiers: one purchasable plan per tier/period, mirroring
-- CHECKOUT_PLANS in backend/api.mjs (pro-annual $80/year, studio-annual $200/year).
ALTER TABLE plan_limits ADD COLUMN annual_price_usd REAL;
INSERT INTO plan_limits (tier_id, period, price_usd, annual_price_usd, limits_json) VALUES
  ('pro-annual', 'annual', 80, NULL, '{"maxCardsPerMonth":150,"maxCardsPerRun":50,"exports":["csv","json","png"],"templates":true,"zipExport":true,"batchPanel":true}'),
  ('studio-annual', 'annual', 200, NULL, '{"maxCardsPerMonth":500,"maxCardsPerRun":100,"exports":["csv","json","png"],"templates":true,"zipExport":true,"batchPanel":true}');
