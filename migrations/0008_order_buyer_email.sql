-- Store the buyer's checkout email on paid orders so a guest purchase can be
-- restored later to a verified Google/email sign-in on another device.
ALTER TABLE orders ADD COLUMN buyer_email TEXT;
CREATE INDEX IF NOT EXISTS idx_orders_buyer_email ON orders(buyer_email, status);
-- Orders whose session_key already bound the verified checkout email.
UPDATE orders SET buyer_email = lower(substr(session_key, 7))
WHERE buyer_email IS NULL AND status = 'paid' AND session_key LIKE 'email:%';
