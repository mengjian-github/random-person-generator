-- Earlier rounds added annual prices under tier_id 'pro' and 'studio', which
-- shadow the monthly rows when the catalog dedupes by tier_id. The annual
-- tiers live under their own ids ('pro-annual', 'studio-annual') per the
-- pricing contract, so remove the shadow rows.
DELETE FROM plan_limits WHERE period = 'annual' AND tier_id IN ('pro', 'studio');
