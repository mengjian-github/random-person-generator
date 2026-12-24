// Stripe fulfillment shared by /api/pay/webhook (secret-verified here) and
// /api/pay/relay (verified by the platform's handleShipsiteRelay in worker.mjs
// with OWNER_RELAY_SECRET). Both call fulfillStripeEvent with an ALREADY
// VERIFIED Stripe event: no Stripe-Signature or relay-secret check lives here.

import { ensureProjectSchema } from "./schema.mjs";

const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 1500;
const VALID_TIERS = new Set(["starter-pack", "pro", "pro-annual", "studio", "studio-annual", "studio-pack"]);
const VALID_PERIODS = new Set(["none", "month", "year"]);
// The pricing contract's exact mapping (read_plan pricing.md). A price id the
// Worker does not recognize never charges: plan lookup goes through here, never
// by the lowest or first price of a plan.
const PRICE_PLAN = Object.freeze({
  price_starter_pack_once: { plan: "starter-pack", period: "none" },
  price_pro_monthly: { plan: "pro", period: "month" },
  price_pro_yearly: { plan: "pro-annual", period: "year" },
  price_studio_monthly: { plan: "studio", period: "month" },
  price_studio_yearly: { plan: "studio-annual", period: "year" },
  price_studio_pack_once: { plan: "studio-pack", period: "none" },
});
const PERIOD_BY_PLAN = Object.freeze({
  "starter-pack": "none",
  pro: "month",
  "pro-annual": "year",
  studio: "month",
  "studio-annual": "year",
  "studio-pack": "none",
});
const PLAN_BY_PRICE = Object.freeze({
  "4.99": "starter-pack",
  "8": "pro",
  "80": "pro-annual",
  "20": "studio",
  "200": "studio-annual",
  "9.99": "studio-pack",
});
const EXPECTED_AMOUNT_USD = Object.freeze({
  "starter-pack": 4.99,
  pro: 8,
  "pro-annual": 80,
  studio: 20,
  "studio-annual": 200,
  "studio-pack": 9.99,
});

/** The plan and billing period a plan id stands for; null when unknown. */
export function planForId(planId) {
  if (typeof planId !== "string" || !VALID_TIERS.has(planId)) return null;
  return { plan: planId, period: PERIOD_BY_PLAN[planId] };
}

/** The plan a Stripe price id maps to; null when the price is not in the contract. */
export function planForPriceId(priceId) {
  if (typeof priceId !== "string" || !priceId) return null;
  const entry = PRICE_PLAN[priceId];
  return entry ? { plan: entry.plan, period: entry.period } : null;
}

/** The plan an approved contract amount maps to; null for any other amount. */
export function planForAmountUsd(amountUsd) {
  if (typeof amountUsd !== "number" || !Number.isFinite(amountUsd)) return null;
  const plan = PLAN_BY_PRICE[String(Math.round(amountUsd * 100) / 100)];
  if (!plan) return null;
  return { plan, period: PERIOD_BY_PLAN[plan] };
}

/** The USD amount the contract charges for a plan; null for an unknown plan. */
export function expectedAmountUsd(plan) {
  return Object.prototype.hasOwnProperty.call(EXPECTED_AMOUNT_USD, plan) ? EXPECTED_AMOUNT_USD[plan] : null;
}

function safeString(value) {
  return typeof value === "string" && value.length && value.length <= 400 ? value : null;
}

async function withRetry(fn) {
  let lastError = null;
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt += 1) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (attempt === MAX_RETRIES) throw error;
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    }
  }
  throw lastError;
}

async function stripeFetch(env, path, init = {}) {
  if (!env.STRIPE_SECRET_KEY) throw new Error("stripe_key_missing");
  const response = await fetch(`https://api.stripe.com${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`,
      "Content-Type": "application/x-www-form-urlencoded",
      ...(init.headers || {}),
    },
  });
  const text = await response.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = null; }
  if (!response.ok) {
    const message = (body && body.error && body.error.message) || text.slice(0, 200) || String(response.status);
    throw new Error(`stripe_${response.status}_${message}`);
  }
  return body;
}

async function stripeSession(env, sessionId) {
  if (!sessionId) return null;
  return withRetry(() => stripeFetch(env, `/v1/sessions/${encodeURIComponent(sessionId)}?expand[]=payment_intent`));
}

/**
 * Fulfill one ALREADY VERIFIED Stripe event: grant or revoke the entitlement
 * it describes, recording the order and the revenue events for this project.
 * Deduplicated by Stripe event id and by order/business effect across both
 * callers. Returns {received:true} only after the database writes commit;
 * throws (webhook) or returns false (relay) on any failure, so Stripe or the
 * platform retries it.
 */
export async function fulfillStripeEvent(event, env) {
  if (!event || typeof event !== "object" || typeof event.id !== "string" || !event.type) {
    return { received: false, error: "invalid_event" };
  }
  if (!env.DB || !env.STRIPE_SECRET_KEY) return { received: false, error: "stripe_not_configured" };
  await ensureProjectSchema(env.DB);
  const type = String(event.type);
  const live = event.livemode === true;
  const mode = live ? "live" : "test";

  const isSubscriptionEvent = type.startsWith("customer.subscription.");
  const isCheckoutEvent = type.startsWith("checkout.session.");
  if (!isSubscriptionEvent && !isCheckoutEvent) return { received: true, ignored: type };

  // 1. Stripe event id: never process the same event twice.
  const eventId = safeString(event.id);
  if (eventId) {
    const dup = await env.DB.prepare("SELECT 1 FROM shipsite_stripe_events WHERE event_id=? LIMIT 1").bind(eventId).first();
    if (dup) return { received: true, duplicate: true };
  }

  const object = event.data && typeof event.data.object === "object" && event.data.object ? event.data.object : null;
  if (!object) throw new Error("event_object_missing");

  // 2. Server-side lookup of the original checkout: a session id is not an
  //    order id, and metadata alone never grants. Never infer the buyer from
  //    the last pending row.
  const session = isCheckoutEvent ? object : (await stripeSession(env, safeString(object.metadata && object.metadata.checkout_session_id))) || null;
  const sessionStatus = safeString(session && session.status);
  const paymentStatus = safeString(session && session.payment_status);
  const paymentIntent = session && typeof session.payment_intent === "object" && session.payment_intent ? session.payment_intent : null;
  const subscription = session && typeof session.subscription === "object" && session.subscription ? session.subscription : null;
  const subscriptionStatus = safeString(subscription && subscription.status) || (isSubscriptionEvent ? safeString(object.status) : null);
  const subscriptionId = safeString(subscription && subscription.id) || (isSubscriptionEvent ? safeString(object.id) : null);
  const customerId = safeString(session && session.customer) || (isSubscriptionEvent ? safeString(object.customer) : null);
  const subscriptionCreatedMs = subscription && typeof subscription.created === "number" ? subscription.created * 1000
    : (isSubscriptionEvent && typeof object.created === "number" ? object.created * 1000 : null);
  const currentPeriodEndSec = subscription && typeof subscription.current_period_end === "number"
    ? subscription.current_period_end
    : (isSubscriptionEvent && typeof object.current_period_end === "number" ? object.current_period_end : null);

  const metadata = (session && typeof session.metadata === "object" && session.metadata) || {};
  const subscriptionMetadata = (subscription && typeof subscription.metadata === "object" && subscription.metadata) || {};
  const isSubscriptionMode = safeString(session && session.mode) === "subscription" || isSubscriptionEvent;

  const sessionId = safeString(session && session.id) || (isCheckoutEvent ? safeString(object.id) : null);
  const paymentIntentId = paymentIntent ? safeString(paymentIntent.id)
    : (typeof object.payment_intent === "string" ? safeString(object.payment_intent) : null)
      || (isCheckoutEvent && safeString(object.id) && sessionStatus === "complete"
        ? ((safeString(object.payment_intent) || (paymentStatus === "paid" && `pi_orphan_${String(object.id)}`))) : null);
  const refunded = paymentIntent && paymentIntent.amount_refunded > 0;
  const amountRefunded = paymentIntent && typeof paymentIntent.amount_refunded === "number" ? paymentIntent.amount_refunded : null;
  const isRefundEvent = type === "checkout.session.async_payment_failed" || Boolean(refunded);

  const projectMeta = safeString(metadata.shipsite_project_id) || safeString(subscriptionMetadata.shipsite_project_id);
  const projectOk = projectMeta && projectMeta === env.SHIPSITE_PROJECT_ID;
  const orderId = safeString(metadata.order_id) || safeString(subscriptionMetadata.order_id);
  const sessionIdRef = sessionId || paymentIntentId || subscriptionId;
  const digest = sessionIdRef
    ? await (async () => {
        const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${env.SHIPSITE_PROJECT_ID}:${mode}:${sessionIdRef}`));
        return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 24);
      })()
    : null;

  // 3. Resolve the plan from every signal the event carries — the contract
  //    price id, the explicit plan/tier id and the approved contract amount —
  //    and require them to agree. An explicitly named plan the contract does
  //    not know never charges, and a conflict between signals (price says
  //    month, tier says year) is rejected before anything is written.
  let resolvedPlan = null;
  const lineItems = session && session.line_items
    ? (Array.isArray(session.line_items) ? session.line_items
      : (Array.isArray(session.line_items.data) ? session.line_items.data : null))
    : null;
  const line = lineItems && lineItems.length ? lineItems[0] : null;
  const priceId = safeString(line && line.price && line.price.id) || safeString(metadata.price_id) || safeString(subscriptionMetadata.price_id);
  const amountUsd = line && line.price && typeof line.price.unit_amount === "number"
    ? line.price.unit_amount / 100
    : (typeof object.amount_total === "number" && object.amount_total > 0 ? object.amount_total / 100 : null);
  const explicitPlanId = safeString(metadata.plan_id) || safeString(subscriptionMetadata.plan_id) || safeString(metadata.shipsite_tier_id) || safeString(subscriptionMetadata.shipsite_tier_id);
  const fromPrice = priceId ? planForPriceId(priceId) : null;
  const fromPlanId = explicitPlanId ? planForId(explicitPlanId) : null;
  const fromAmount = typeof amountUsd === "number" ? planForAmountUsd(amountUsd) : null;
  if (explicitPlanId && !fromPlanId) throw new Error("plan_unresolved");
  const signals = [fromPrice, fromPlanId, fromAmount].filter(Boolean);
  if (signals.length) {
    const first = signals[0];
    for (const signal of signals) {
      if (signal.period !== first.period) throw new Error("period_mismatch");
      if (signal.plan !== first.plan) throw new Error("plan_mismatch");
    }
    resolvedPlan = first;
  }

  const isGrant = !isRefundEvent
    && (type === "checkout.session.completed"
      || (isSubscriptionEvent && (subscriptionStatus === "active" || subscriptionStatus === "trialing")));
  const isRevoke = isRefundEvent || (isSubscriptionEvent && ["canceled", "incomplete", "incomplete_expired", "unpaid"].includes(subscriptionStatus));

  // 4. Project and order: an unrelated notification is acknowledged with no
  //    side effects; conflicting project metadata is rejected.
  const orderRef = orderId || sessionIdRef;
  if (!orderRef) throw new Error("order_reference_missing");
  let order = null;
  if (orderRef) {
    order = await env.DB.prepare("SELECT id, project_id, buyer_sub, buyer_email, plan, amount_usd, currency, price_id, checkout_session_id, payment_intent_id, subscription_id, status, refunded, amount_refunded_usd, customer_id FROM site_orders WHERE order_ref=? LIMIT 1").bind(orderRef).first();
  }
  if (order) {
    if (String(order.project_id || "") !== env.SHIPSITE_PROJECT_ID) {
      // Another project's order: acknowledge, never touch this project's data.
      if (eventId) await env.DB.prepare("INSERT OR IGNORE INTO shipsite_stripe_events (event_id,event_type,order_ref,created_at) VALUES (?,?,?,?)").bind(eventId, type, orderId || sessionIdRef, new Date().toISOString()).run().catch(() => {});
      return { received: true, ignored: "foreign_order" };
    }
  }
  const storedPriceId = order ? safeString(order.price_id) : null;
  const storedPlan = order ? safeString(order.plan) : null;
  const hasStoredPlan = Boolean(storedPlan);
  if (hasStoredPlan && resolvedPlan && storedPlan !== resolvedPlan.plan) throw new Error("plan_mismatch");
  const plan = resolvedPlan || planForId(storedPlan || explicitPlanId || "");
  const expected = plan ? expectedAmountUsd(plan.plan) : null;
  const expectedPeriod = plan ? plan.period : null;
  const pricePeriod = priceId && PRICE_PLAN[priceId] ? PRICE_PLAN[priceId].period : null;
  if (pricePeriod && expectedPeriod && pricePeriod !== expectedPeriod) throw new Error("period_mismatch");
  if (hasStoredPlan && resolvedPlan && storedPlan !== resolvedPlan.plan) throw new Error("plan_mismatch");
  if (isGrant && !plan) throw new Error("plan_unresolved");
  if (isGrant && expected !== null && typeof amountUsd === "number") {
    const rounded = Math.round(amountUsd * 100) / 100;
    const expectedCents = Math.round(expected * 100);
    if (Math.abs(Math.round(rounded * 100) - expectedCents) > 1 && Math.abs(Math.round((order && Number(order.amount_usd) || 0) * 100) - expectedCents) > 1) {
      throw new Error("amount_mismatch");
    }
  }
  const currency = (safeString(session && session.currency) || safeString(object.currency) || "usd").toLowerCase();
  const storedCurrency = order ? safeString(order.currency) : null;
  if (storedCurrency && storedCurrency !== currency) throw new Error("currency_mismatch");
  const storedAmount = order && typeof Number(order.amount_usd) === "number" && Number(order.amount_usd) > 0 ? Number(order.amount_usd) : null;
  const chargedAmountUsd = typeof amountUsd === "number" && amountUsd > 0 ? amountUsd : storedAmount;

  // 5. Grant: only a settled payment (not a chargeable invoice) counts.
  const invoiceSettled = !isCheckoutEvent
    ? (typeof object.paid === "boolean" ? object.paid : paymentStatus === "paid")
    : paymentStatus === "paid";
  const chargeableInvoice = isSubscriptionEvent && (safeString(object.collection_method) === "charge_automatically" || safeString(object.collection_method) === "charge_automatically" || object.billing_reason === "subscription_create");
  if (isGrant && isSubscriptionEvent && !invoiceSettled && chargeableInvoice && subscriptionStatus !== "active" && subscriptionStatus !== "trialing") {
    return { received: true, deferred: "awaiting_payment" };
  }

  // 6. Order row: persist the opaque order before granting, keyed by project
  //    and order reference, unique on this project.
  const nowIso = new Date().toISOString();
  const buyerEmail = safeString(session && session.customer_details && session.customer_details.email)
    || safeString(metadata.buyer_email) || safeString(subscriptionMetadata.buyer_email) || (order ? safeString(order.buyer_email) : null);
  const buyerSub = safeString(metadata.buyer_sub) || safeString(subscriptionMetadata.buyer_sub) || (order ? safeString(order.buyer_sub) : null);
  const paymentIntentColumn = paymentIntentId || (order ? safeString(order.payment_intent_id) : null) || null;
  const subscriptionColumn = subscriptionId || (order ? safeString(order.subscription_id) : null) || null;
  const priceColumn = priceId || storedPriceId || null;
  const planColumn = (plan && plan.plan) || storedPlan || explicitPlanId || null;
  const amountColumn = chargedAmountUsd || storedAmount || expected || null;

  if (!order) {
    await env.DB.prepare(`INSERT INTO site_orders (project_id, order_ref, buyer_sub, buyer_email, plan, amount_usd, currency, price_id, checkout_session_id, payment_intent_id, subscription_id, status, created_at, updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(project_id, order_ref) DO NOTHING`)
      .bind(env.SHIPSITE_PROJECT_ID, orderRef, buyerSub, buyerEmail, planColumn, amountColumn, currency, priceColumn, sessionId, paymentIntentColumn, subscriptionColumn, isGrant ? "paid" : "pending", nowIso, nowIso).run();
    order = await env.DB.prepare("SELECT id, project_id, buyer_sub, buyer_email, plan, amount_usd, currency, price_id, checkout_session_id, payment_intent_id, subscription_id, status, refunded, amount_refunded_usd, customer_id FROM site_orders WHERE project_id=? AND order_ref=? LIMIT 1")
      .bind(env.SHIPSITE_PROJECT_ID, orderRef).first();
    if (!order) throw new Error("order_persist_failed");
    if (String(order.project_id || "") !== env.SHIPSITE_PROJECT_ID) throw new Error("project_mismatch");
  }

  // 7. Order/business-effect dedupe: one row per Stripe event id, and never
  //    grant or record the same order effect twice.
  if (eventId) {
    const dup = await env.DB.prepare("SELECT 1 FROM shipsite_stripe_events WHERE event_id=? LIMIT 1").bind(eventId).first();
    if (dup) return { received: true, duplicate: true };
  }
  const orderDup = await env.DB.prepare("SELECT 1 FROM shipsite_stripe_events WHERE order_ref=? AND event_type=? LIMIT 1").bind(orderRef, type).first();
  if (orderDup) return { received: true, duplicate: true };
  if (eventId) {
    const inserted = await env.DB.prepare("INSERT OR IGNORE INTO shipsite_stripe_events (event_id,event_type,order_ref,created_at) VALUES (?,?,?,?)")
      .bind(eventId, type, orderRef, nowIso).run();
    if (Number(inserted?.meta?.changes ?? 0) !== 1) return { received: true, duplicate: true };
  }

  // 8. Refund: record the refund and revoke the entitlement, keyed by refund id.
  if (isRefundEvent && amountRefunded !== null && amountRefunded > 0) {
    const refundRef = paymentIntentId ? `refund_${paymentIntentId}` : null;
    if (refundRef) {
      const already = await env.DB.prepare("SELECT 1 FROM site_refunds WHERE project_id=? AND refund_ref=? LIMIT 1").bind(env.SHIPSITE_PROJECT_ID, refundRef).first();
      if (!already) {
        await env.DB.prepare("INSERT INTO site_refunds (project_id, order_id, refund_ref, amount_usd, currency, created_at) VALUES (?,?,?,?,?,?)")
          .bind(env.SHIPSITE_PROJECT_ID, order.id, refundRef, amountRefunded / 100, currency, nowIso).run();
      }
    }
    await env.DB.prepare("UPDATE site_orders SET status='refunded', refunded=1, amount_refunded_usd=?, updated_at=? WHERE id=?")
      .bind(amountRefunded / 100, nowIso, order.id).run();
    if (subscriptionId) {
      await env.DB.prepare("UPDATE shipsite_plans SET status='revoked', current_period_end=?, updated_at=? WHERE project_id=? AND subscription_id=?")
        .bind(nowIso, nowIso, env.SHIPSITE_PROJECT_ID, subscriptionId).run();
    } else if (orderId) {
      await env.DB.prepare("UPDATE shipsite_plans SET status='revoked', current_period_end=?, updated_at=? WHERE project_id=? AND order_id=?")
        .bind(nowIso, nowIso, env.SHIPSITE_PROJECT_ID, orderId).run();
    }
    if (eventId) {
      await env.DB.prepare("INSERT OR IGNORE INTO shipsite_revenue_events (project_id, event_id, event_type, order_ref, order_id, amount_usd, currency, provider, livemode, kind, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
        .bind(env.SHIPSITE_PROJECT_ID, eventId, type, orderRef, order.id, amountRefunded / 100, currency, "stripe", live ? 1 : 0, "refund", nowIso).run().catch(() => {});
    }
    return { received: true, refund: true };
  }

  // 9. Grant or revoke the entitlement, unique on (project, subscription/order).
  const entitlementId = `sub_${(subscriptionColumn || orderId || orderRef).replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 80)}`;
  const periodEndIso = currentPeriodEndSec
    ? new Date(currentPeriodEndSec * 1000).toISOString()
    : (isGrant ? new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString() : nowIso);

  if (isGrant && plan) {
    const existing = await env.DB.prepare("SELECT id, status FROM shipsite_plans WHERE project_id=? AND (subscription_id=? OR order_id=?) LIMIT 1")
      .bind(env.SHIPSITE_PROJECT_ID, subscriptionColumn, orderId || orderRef).first();
    if (existing && String(existing.status) === "active") {
      // Already granted: only refresh the period when Stripe extends it.
      await env.DB.prepare("UPDATE shipsite_plans SET current_period_end=?, updated_at=? WHERE id=? AND (current_period_end IS NULL OR current_period_end<?)")
        .bind(periodEndIso, nowIso, existing.id, periodEndIso).run();
    } else if (existing) {
      await env.DB.prepare("UPDATE shipsite_plans SET status='active', buyer_email=?, current_period_end=?, updated_at=? WHERE id=?")
        .bind(buyerEmail, periodEndIso, nowIso, existing.id).run();
    } else {
      await env.DB.prepare(`INSERT INTO shipsite_plans (project_id, id, client_ref, buyer_sub, buyer_email, subscription_id, order_id, plan, amount_usd, currency, price_id, status, current_period_end, created_at, updated_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
        ON CONFLICT(project_id, id) DO NOTHING`)
        .bind(env.SHIPSITE_PROJECT_ID, entitlementId, orderId || orderRef, buyerSub, buyerEmail, subscriptionColumn, orderId || orderRef, plan.plan, amountColumn, currency, priceColumn, "active", periodEndIso, nowIso, nowIso).run();
    }
    await env.DB.prepare("UPDATE site_orders SET status='paid', plan=?, updated_at=? WHERE id=?")
      .bind(plan.plan, nowIso, order.id).run();
    if (eventId) {
      await env.DB.prepare("INSERT OR IGNORE INTO shipsite_revenue_events (project_id, event_id, event_type, order_ref, order_id, amount_usd, currency, provider, livemode, kind, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
        .bind(env.SHIPSITE_PROJECT_ID, eventId, type, orderRef, order.id, amountColumn, currency, "stripe", live ? 1 : 0, "purchase", nowIso).run().catch(() => {});
    }
    return { received: true, granted: plan.plan };
  }

  if (isRevoke) {
    if (subscriptionColumn) {
      await env.DB.prepare("UPDATE shipsite_plans SET status='revoked', current_period_end=?, updated_at=? WHERE project_id=? AND subscription_id=?")
        .bind(nowIso, nowIso, env.SHIPSITE_PROJECT_ID, subscriptionColumn).run();
    } else if (orderId) {
      await env.DB.prepare("UPDATE shipsite_plans SET status='revoked', current_period_end=?, updated_at=? WHERE project_id=? AND order_id=?")
        .bind(nowIso, nowIso, env.SHIPSITE_PROJECT_ID, orderId).run();
    }
    await env.DB.prepare("UPDATE site_orders SET status='refunded', refunded=1, updated_at=? WHERE id=? AND status<>'refunded'")
      .bind(nowIso, order.id).run();
    if (eventId) {
      await env.DB.prepare("INSERT OR IGNORE INTO shipsite_revenue_events (project_id, event_id, event_type, order_ref, order_id, amount_usd, currency, provider, livemode, kind, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
        .bind(env.SHIPSITE_PROJECT_ID, eventId, type, orderRef, order.id, amountRefunded !== null && amountRefunded > 0 ? amountRefunded / 100 : (amountColumn || 0), currency, "stripe", live ? 1 : 0, "refund", nowIso).run().catch(() => {});
    }
    return { received: true, revoked: true };
  }

  return { received: true };
}

export default fulfillStripeEvent;
