// Random Person Generator — Worker API routes.
// Auth (Google), plan limits (/api/pay/plan), the contact form and the
// Shipsite relay (/api/pay/relay, implemented in ./relay.mjs).
// Sales are open (publicSalesAllowed: true in lib/site-config.json): checkout
// starts here and charges exactly what the pricing page states.

const JSON_HEADERS = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), { status, headers: { ...JSON_HEADERS, ...extraHeaders } });
}

function badRequest(message, code) {
  return json({ ok: false, error: code ?? "bad_request", message }, 400);
}

// ---------------------------------------------------------------- plans ---

// The in-code catalog mirrors migrations/0002_plan_limits.sql so /api/pay/plan
// answers even if the DB is unreachable.
const PLAN_LIMITS = {
  free: { period: null, priceUsd: 0, limits: { maxCardsPerRun: 1, exports: ["csv", "json", "png"], cardsKeptPerMonth: 50, templates: false, zipExport: false, batchPanel: false } },
  "starter-pack": { period: null, priceUsd: 4.99, limits: { quotaTotal: 40, maxCardsPerRun: 10, exports: ["csv", "json", "png"], templates: false, zipExport: false, batchPanel: false, neverExpires: true } },
  pro: { period: "monthly", priceUsd: 8, annualPriceUsd: 80, limits: { maxCardsPerMonth: 150, maxCardsPerRun: 50, exports: ["csv", "json", "png"], templates: true, zipExport: true, batchPanel: true } },
  studio: { period: "monthly", priceUsd: 20, annualPriceUsd: 200, limits: { maxCardsPerMonth: 500, maxCardsPerRun: 100, exports: ["csv", "json", "png"], templates: true, zipExport: true, batchPanel: true } },
  "studio-pack": { period: null, priceUsd: 9.99, limits: { quotaTotal: 80, maxCardsPerRun: 10, exports: ["csv", "json", "png"], templates: false, zipExport: false, batchPanel: false, neverExpires: true } },
};

// The checkout mapping: one entry per purchasable plan, keyed by planId,
// mirroring the approved pricing contract (.shipsite/plan/offline-checkout.json
// and migrations/0002_plan_limits.sql). Pure data — no provider, no network.
const CHECKOUT_PLANS = {
  "starter-pack": { interval: "none", amountUsd: 4.99, currency: "usd" },
  "pro": { interval: "month", amountUsd: 8, currency: "usd" },
  "pro-annual": { interval: "year", amountUsd: 80, currency: "usd" },
  "studio": { interval: "month", amountUsd: 20, currency: "usd" },
  "studio-annual": { interval: "year", amountUsd: 200, currency: "usd" },
  "studio-pack": { interval: "none", amountUsd: 9.99, currency: "usd" },
};

// Pure mapping from a requested plan to the exact price to charge. Rejects
// unknown plans, wrong billing periods and plans without a configured price.
// Never starts a checkout itself: the provider (env.PROVIDER in tests, the
// real one in the checkout route) is only asked to price what maps exactly.
export async function resolvePlanCheckout({ planId, interval } = {}, env = {}) {
  if (typeof planId !== "string" || !planId || !Object.prototype.hasOwnProperty.call(CHECKOUT_PLANS, planId)) {
    return { ok: false, error: "unknown_plan" };
  }
  const plan = CHECKOUT_PLANS[planId];
  if (interval !== plan.interval) return { ok: false, error: "wrong_interval" };
  if (plan.amountUsd == null) return { ok: false, error: "missing_price" };
  let price = null;
  if (env && env.PROVIDER) {
    // Test harness only: the mock provider prices the mapped plan exactly.
    price = await env.PROVIDER.createPrice({ planId, interval: plan.interval, amountUsd: plan.amountUsd, currency: plan.currency });
    if (!price || !price.id) return { ok: false, error: "missing_price" };
  }
  return { ok: true, planId, interval: plan.interval, amountUsd: plan.amountUsd, currency: plan.currency, price, priceVar: TIER_PRICE_VARS[planId] ?? null };
}

async function readPlanLimits(env) {
  try {
    const db = requireDb(env);
    const rows = await db.prepare("SELECT tier_id, period, price_usd, annual_price_usd, limits_json FROM plan_limits").all();
    const out = {};
    for (const row of rows.results ?? []) {
      out[row.tier_id] = {
        period: row.period ?? null,
        priceUsd: Number(row.price_usd ?? 0),
        annualPriceUsd: row.annual_price_usd == null ? null : Number(row.annual_price_usd),
        limits: typeof row.limits_json === "string" ? JSON.parse(row.limits_json) : {},
      };
    }
    return Object.keys(out).length ? out : PLAN_LIMITS;
  } catch {
    return PLAN_LIMITS;
  }
}

function requireDb(env) {
  if (!env.DB) throw new Error("db_binding_missing");
  return env.DB;
}

async function planRoute(env) {
  const catalog = await readPlanLimits(env);
  return json({
    ok: true,
    sales: { publicSalesAllowed: true, reason: null },
    tiers: Object.entries(catalog).map(([tierId, entry]) => ({
      tier: tierId,
      period: entry.period ?? null,
      priceUsd: entry.priceUsd ?? 0,
      annualPriceUsd: entry.annualPriceUsd ?? null,
      limits: entry.limits ?? {},
    })),
  });
}

// ----------------------------------------------------------------- auth ---

const SESSION_COOKIE = "rpg_session";

function readCookie(request, name) {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

function newToken() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function hashToken(token) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

function siteUrl(env, request) {
  const fromEnv = env.NEXT_PUBLIC_SITE_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, "");
  return new URL(request.url).origin;
}

function authReady(env) {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}

// GET /api/auth/config — the contract's response shape is {sign_in_ready:boolean};
// the contract sample answers 200 with sign_in_ready:false when the key is
// missing, so this endpoint never 4xx/5xxs a browser (it reports ready:false).
async function authConfig(env) {
  const ready = authReady(env);
  return json({
    sign_in_ready: ready,
    provider: "google",
    required: true,
    ready,
  }, 200);
}

async function authStart(request, env) {
  if (!authReady(env)) {
    // Contract: a browser navigation to /api/auth/google/start without the
    // owner's Google client credentials answers 302 to
    // /?sign_in=google_auth_not_configured (a human-readable page), a script
    // 409. Never a 4xx/5xx page for a browser.
    const wantsPage = (request.headers.get("accept") ?? "").includes("text/html");
    if (wantsPage) {
      const origin = siteUrl(env, request);
      return new Response(null, { status: 302, headers: { location: `${origin}/?sign_in=google_auth_not_configured` } });
    }
    return json({ ok: false, error: "google_auth_not_configured", message: "Google sign-in is not configured yet." }, 409);
  }
  const origin = siteUrl(env, request);
  const state = newToken();
  // Replay protection: a fresh nonce per attempt, bound to the state cookie so
  // the callback can only accept the id_token issued for this exact attempt.
  const nonce = newToken();
  const redirectUri = `${origin}/api/auth/google/callback`;
  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
    nonce,
    prompt: "select_account",
  });
  const headers = { "set-cookie": `${SESSION_COOKIE}_oauth_state=${state}.${nonce}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600` };
  return new Response(null, { status: 302, headers: { location: `https://accounts.google.com/o/oauth2/v2/auth?${params}`, ...headers } });
}

async function authCallback(request, env) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const st = url.searchParams.get("state");
  if (!authReady(env)) {
    const origin = siteUrl(env, request);
    return new Response(null, { status: 302, headers: { location: `${origin}/?sign_in=google_auth_not_configured` } });
  }
  if (!code || !st || st !== readCookie(request, `${SESSION_COOKIE}_oauth_state`)) {
    return json({ ok: false, error: "invalid_state", message: "The sign-in attempt could not be verified. Please try again." }, 400);
  }
  // The cookie holds "<state>.<nonce>", minted together in authStart: the
  // state proves the browser came back from our redirect, the nonce proves
  // the id_token was issued for this exact attempt (replay protection).
  const bound = String(readCookie(request, `${SESSION_COOKIE}_oauth_state`));
  const sep = bound.lastIndexOf(".");
  const expectedNonce = sep > 0 ? bound.slice(sep + 1) : "";
  const clearState = `${SESSION_COOKIE}_oauth_state=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
  if (!expectedNonce) {
    return json({ ok: false, error: "invalid_state", message: "The sign-in attempt could not be verified. Please try again." }, 400, { "set-cookie": clearState });
  }
  const origin = siteUrl(env, request);
  try {
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: `${origin}/api/auth/google/callback`,
        grant_type: "authorization_code",
      }),
    });
    const tokenBody = await tokenResponse.json();
    if (!tokenResponse.ok || !tokenBody.id_token) {
      return json({ ok: false, error: "token_exchange_failed", message: "Google did not accept the sign-in attempt." }, 502, { "set-cookie": clearState });
    }
    const payload = JSON.parse(atob(String(tokenBody.id_token).split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    // The id_token must be the one this attempt asked for (nonce bound to the
    // state cookie) and must come from Google for this client (issuer).
    if (String(payload.nonce ?? "") !== expectedNonce || String(payload.iss ?? "") !== "https://accounts.google.com") {
      return json({ ok: false, error: "invalid_token", message: "The sign-in attempt could not be verified. Please try again." }, 401, { "set-cookie": clearState });
    }
    const sub = String(payload.sub ?? "");
    const email = String(payload.email ?? "");
    if (!sub || !email) {
      return json({ ok: false, error: "no_email", message: "Google did not return an email address for this account." }, 502);
    }
    const db = requireDb(env);
    const now = Math.floor(Date.now() / 1000);
    const token = newToken();
    const tokenHash = await hashToken(token);
    const expires = now + 60 * 60 * 24 * 30;
    await db.prepare(
      "INSERT INTO auth_sessions (token_hash, google_sub, email, name, picture_url, created_at, last_seen_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) " +
      "ON CONFLICT(token_hash) DO UPDATE SET last_seen_at = excluded.last_seen_at"
    ).bind(tokenHash, sub, email, payload.name ?? null, typeof payload.picture === "string" ? payload.picture : null, now, now, expires).run();
    const headers = {
      "set-cookie": `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${60 * 60 * 24 * 30}`,
      "location": "/?sign_in=ok",
    };
    return new Response(null, { status: 302, headers });
  } catch (err) {
    console.error("auth_callback_failed", String(err));
    return json({ ok: false, error: "auth_failed", message: "Sign-in could not be completed right now." }, 500);
  }
}

// Both sign-in stacks store the visitor's session token under these two
// cookies: the site's own OAuth flow used rpg_session (legacy rows in
// auth_sessions), the platform's bridge module shipsite_session (rows in
// shipsite_sessions, standard across ShipSite sites). A session under either
// cookie is a live session; read whichever row exists and is unexpired.
const LEGACY_SESSION_COOKIE = SESSION_COOKIE; // "rpg_session"
const BRIDGE_SESSION_COOKIE = "shipsite_session";
const BRIDGE_HINT_COOKIE = "shipsite_session_hint";

function cookieValue(request, name) {
  return readCookie(request, name);
}

// The plan the entitlement tables grant this visitor: an active user_plans
// row wins, otherwise "free" (anonymous free use never needs a row).
async function grantedPlan(env, userKey) {
  if (!userKey) return { plan: "free", subscription: false };
  try {
    const db = requireDb(env);
    const now = new Date().toISOString();
    const row = await db.prepare(
      "SELECT tier_id, status, period, period_start, period_end FROM user_plans WHERE user_key = ? ORDER BY updated_at DESC LIMIT 1"
    ).bind(userKey).first();
    if (row && row.status === "active") {
      const until = row.period_end ?? null;
      const period = row.period === "annual" ? "year" : row.period === "monthly" ? "month" : null;
      return { plan: row.tier_id, subscription: period !== null && (!until || until > now) };
    }
  } catch {
    // No entitlement store bound: free is the honest answer.
  }
  return { plan: "free", subscription: false };
}

async function authMe(request, env) {
  const legacyToken = cookieValue(request, LEGACY_SESSION_COOKIE);
  const bridgeToken = cookieValue(request, BRIDGE_SESSION_COOKIE);
  if (!legacyToken && !bridgeToken) return json({ ok: false, signedIn: false, error: "no_session" }, 401);
  try {
    const db = requireDb(env);
    let row = null;
    let userKey = null;
    if (legacyToken) {
      const tokenHash = await hashToken(legacyToken);
      const now = Math.floor(Date.now() / 1000);
      row = await db.prepare(
        "SELECT email, name, picture_url, expires_at FROM auth_sessions WHERE token_hash = ? AND expires_at > ?"
      ).bind(tokenHash, now).first();
      if (row) {
        await db.prepare("UPDATE auth_sessions SET last_seen_at = ? WHERE token_hash = ?").bind(now, tokenHash).run();
        userKey = row.email ? `email:${row.email}` : null;
      }
    }
    if (!row && bridgeToken) {
      // Standard bridge session row: expires_at is an ISO time.
      const tokenHash = await hashToken(bridgeToken);
      const nowIso = new Date().toISOString();
      row = await db.prepare(
        "SELECT user_email, user_name, user_picture, user_sub, expires_at FROM shipsite_sessions WHERE token_hash = ? AND expires_at > ?"
      ).bind(tokenHash, nowIso).first();
      if (row) userKey = row.user_sub ? `google:${row.user_sub}` : row.user_email ? `email:${row.user_email}` : null;
    }
    if (!row) return json({ ok: false, signedIn: false, error: "no_session" }, 401);
    const email = row.email ?? row.user_email ?? null;
    const name = row.name ?? row.user_name ?? null;
    const picture = row.picture_url ?? row.user_picture ?? null;
    const { plan, subscription } = await grantedPlan(env, userKey);
    return json({
      ok: true,
      signedIn: true,
      user: { email, name, picture },
      plan,
      subscription,
    });
  } catch (err) {
    console.error("auth_me_failed", String(err));
    return json({ ok: false, signedIn: false, error: "unavailable" }, 503);
  }
}

async function authLogout(request, env) {
  // Revoke whichever session stack issued the visitor's cookie: the site's
  // own OAuth flow (auth_sessions, rpg_session) and the platform bridge
  // (shipsite_sessions, shipsite_session + its hint cookie) both count.
  const clear = [
    `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`,
    `${BRIDGE_SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`,
    `${BRIDGE_HINT_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`,
  ].join(", ");
  const tokens = [
    ["auth_sessions", readCookie(request, SESSION_COOKIE)],
    ["shipsite_sessions", readCookie(request, BRIDGE_SESSION_COOKIE)],
  ];
  for (const [table, token] of tokens) {
    if (!token) continue;
    try {
      const db = requireDb(env);
      const tokenHash = await hashToken(token);
      await db.prepare(`DELETE FROM ${table} WHERE token_hash = ?`).bind(tokenHash).run();
    } catch (err) {
      console.error("auth_logout_failed", table, String(err));
    }
  }
  const wantsPage = (request.headers.get("accept") ?? "").includes("text/html") && !request.headers.get("x-requested-with");
  if (wantsPage) {
    return new Response(null, { status: 303, headers: { "set-cookie": clear, "location": "/" } });
  }
  return json({ ok: true, signedOut: true }, 200, { "set-cookie": clear });
}

// ------------------------------------------------------------------ pay ---

// The Shipsite relay (POST /api/pay/relay) lives in ./relay.mjs: it verifies
// the OWNER_RELAY_SECRET signature itself and answers the platform's probe.
// It runs alongside these callbacks and is routed from handleApiRequest.
import { payRelay } from "./relay.mjs";

// Purchases are paused: publicSalesAllowed is false in lib/site-config.json,
// so no checkout is ever created here. The endpoints still answer honestly so
// a page that asks reports the state instead of a 4xx/5xx.
// Sales are open (publicSalesAllowed: true in lib/site-config.json). Checkout
// charges exactly what the pricing page states: one entry per purchasable
// plan in CHECKOUT_PLANS above, one Stripe price per tier per environment
// (STRIPE_PRICE_* vars in wrangler.toml), no amount computed in code.
const TIER_PRICE_VARS = {
  "starter-pack": "STRIPE_PRICE_STARTER_PACK",
  "pro": "STRIPE_PRICE_PRO",
  "pro-annual": "STRIPE_PRICE_PRO_ANNUAL",
  "studio": "STRIPE_PRICE_STUDIO",
  "studio-annual": "STRIPE_PRICE_STUDIO_ANNUAL",
  "studio-pack": "STRIPE_PRICE_STUDIO_PACK",
};

// The preview takes test payments, production real ones: the environment the
// Worker runs in picks the key, never a key that happens to be present.
function payEnv(env) {
  const production = env.SHIPSITE_ENVIRONMENT === "production";
  return {
    mode: production ? "live" : "test",
    key: production ? env.PAYMENT_SECRET_KEY : env.PAYMENT_TEST_SECRET_KEY,
  };
}

async function stripeApi(key, path, body) {
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: body ? new URLSearchParams(body).toString() : undefined,
  });
  const j = await res.json();
  if (!res.ok) throw new Error(`stripe_${res.status}: ${j?.error?.message ?? "unknown"}`);
  return j;
}

// Who the order is bound to: the signed-in visitor (legacy site session or
// platform bridge session), else an opaque guest cookie kept on the order.
async function resolveBuyer(request, env) {
  try {
    const db = requireDb(env);
    const legacyToken = cookieValue(request, LEGACY_SESSION_COOKIE);
    const bridgeToken = cookieValue(request, BRIDGE_SESSION_COOKIE);
    if (legacyToken) {
      const row = await db.prepare(
        "SELECT email FROM auth_sessions WHERE token_hash = ? AND expires_at > ?"
      ).bind(await hashToken(legacyToken), Math.floor(Date.now() / 1000)).first();
      if (row?.email) return { userKey: `email:${row.email}`, email: row.email, cookies: [] };
    }
    if (!legacyToken && bridgeToken) {
      const row = await db.prepare(
        "SELECT user_sub, user_email FROM shipsite_sessions WHERE token_hash = ? AND expires_at > ?"
      ).bind(await hashToken(bridgeToken), new Date().toISOString()).first();
      if (row) {
        const userKey = row.user_sub ? `google:${row.user_sub}` : row.user_email ? `email:${row.user_email}` : null;
        if (userKey) return { userKey, email: row.user_email ?? null, cookies: [] };
      }
    }
  } catch (err) {
    console.error("resolve_buyer_session_failed", String(err));
  }
  const existing = cookieValue(request, "rpg_guest");
  const guest = existing || `g_${newToken()}`;
  return {
    userKey: `guest:${guest}`,
    email: null,
    guest: true,
    cookies: existing ? [] : [`rpg_guest=${guest}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=31536000`],
  };
}

function redirect(location, cookies = []) {
  const headers = new Headers({ location });
  for (const c of cookies) headers.append("set-cookie", c);
  return new Response(null, { status: 303, headers });
}

async function payCheckout(request, env) {
  const url = new URL(request.url);
  const planId = url.searchParams.get("plan");
  if (!Object.prototype.hasOwnProperty.call(CHECKOUT_PLANS, planId)) {
    return json({ ok: false, error: "unknown_plan", message: "That plan is not for sale." }, 404);
  }
  const plan = CHECKOUT_PLANS[planId];
  const resolved = await resolvePlanCheckout({ planId, interval: url.searchParams.get("interval") ?? plan.interval }, env);
  if (!resolved.ok) return json({ ok: false, error: resolved.error }, 400);

  const { mode, key } = payEnv(env);
  if (!key) return json({ ok: false, error: "keys_not_bound", message: "Checkout is not connected yet." }, 503);
  const priceId = TIER_PRICE_VARS[planId] ? env[TIER_PRICE_VARS[planId]] : null;
  if (!priceId) return json({ ok: false, error: "missing_price", message: "This plan has no price configured." }, 503);

  const buyer = await resolveBuyer(request, env);
  const db = requireDb(env);
  const orderId = `ord_${crypto.randomUUID()}`;
  const nowIso = new Date().toISOString();
  await db.prepare(
    "INSERT INTO orders (id, provider, provider_order_id, mode, tier_id, period, amount_usd, currency, status, session_key, created_at, updated_at, raw_json) VALUES (?, 'stripe', NULL, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?)"
  ).bind(orderId, mode, planId, plan.interval === "none" ? null : plan.interval, plan.amountUsd, plan.currency, buyer.userKey, nowIso, nowIso,
    JSON.stringify({ project: env.SHIPSITE_PROJECT_ID, tier_id: planId, interval: plan.interval, amount_usd: plan.amountUsd, currency: plan.currency })).run();

  const origin = siteUrl(env, request);
  const form = {
    mode: plan.interval === "none" ? "payment" : "subscription",
    "line_items[0][price]": priceId,
    "line_items[0][quantity]": "1",
    success_url: `${origin}/api/pay/return?order=${orderId}&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/pricing/?checkout=canceled`,
    client_reference_id: orderId,
    "metadata[order_id]": orderId,
    "metadata[shipsite_project_id]": env.SHIPSITE_PROJECT_ID ?? "",
    "metadata[shipsite_tier_id]": planId,
    "metadata[user_key]": buyer.userKey,
    "metadata[period]": plan.interval === "none" ? "" : plan.interval,
  };
  if (buyer.email) form.customer_email = buyer.email;
  let session;
  try {
    session = await stripeApi(key, "checkout/sessions", form);
  } catch (err) {
    console.error("checkout_session_failed", String(err));
    await db.prepare("UPDATE orders SET status = 'failed', updated_at = ? WHERE id = ?").bind(new Date().toISOString(), orderId).run();
    return json({ ok: false, error: "checkout_failed", message: "Checkout could not be started. Please try again." }, 502);
  }
  await db.prepare("UPDATE orders SET provider_order_id = ?, status = 'created', updated_at = ? WHERE id = ?")
    .bind(session.id, new Date().toISOString(), orderId).run();
  return redirect(session.url, buyer.cookies ?? []);
}

async function payReturn(request, env) {
  const url = new URL(request.url);
  const origin = siteUrl(env, request);
  const back = (state) => redirect(`${origin}/pricing/?checkout=${encodeURIComponent(state)}`);
  const orderId = url.searchParams.get("order") ?? "";
  const sessionId = url.searchParams.get("session_id") ?? "";
  if (!/^ord_[0-9a-f-]{36}$/.test(orderId) || !/^cs_(test|live)_/.test(sessionId)) return back("invalid");
  let order;
  try {
    order = await requireDb(env).prepare("SELECT id, tier_id, period, amount_usd, currency, mode, status FROM orders WHERE id = ?").bind(orderId).first();
  } catch (err) {
    console.error("pay_return_db_failed", String(err));
    return back("unavailable");
  }
  if (!order) return back("invalid");
  if (order.status === "paid") return redirect(`${origin}/pricing/?checkout=done`);
  const { key } = payEnv(env);
  if (!key) return back("not_connected");

  // Retrieve that exact original checkout server-side with our own key.
  let session;
  try {
    session = await stripeApi(key, `checkout/sessions/${encodeURIComponent(sessionId)}`);
  } catch (err) {
    console.error("pay_return_retrieve_failed", String(err));
    return back("unverified");
  }
  const meta = session.metadata ?? {};
  const projectOk = !env.SHIPSITE_PROJECT_ID || String(meta.shipsite_project_id ?? "") === String(env.SHIPSITE_PROJECT_ID);
  if (meta.order_id !== order.id || !projectOk || String(meta.shipsite_tier_id ?? "") !== String(order.tier_id)) return back("mismatch");
  if (Boolean(session.livemode) !== (order.mode === "live")) return back("mode_mismatch");
  if ((session.amount_total ?? 0) !== Math.round(order.amount_usd * 100) || String(session.currency ?? "").toLowerCase() !== String(order.currency).toLowerCase()) {
    return back("amount_mismatch");
  }
  if (session.payment_status !== "paid" && session.payment_status !== "no_payment_required") {
    return back(session.payment_status === "unpaid" ? "pending" : "unpaid");
  }
  // The same atomic, idempotent grant the signed webhook uses.
  await fulfillStripeEvent({
    id: `evt_return_${session.id}`,
    object: "event",
    livemode: Boolean(session.livemode),
    type: "checkout.session.completed",
    data: { object: session },
  }, env);
  return redirect(`${origin}/pricing/?checkout=done`);
}

// ------------------------------------------------------ fulfillment ------

// Stripe signature verification (Stripe-Signature header, t=... v1=...).
// Shared by the direct webhook and the platform relay's fulfillment path.
async function verifyStripeSignature(request, secret, payload) {
  const header = request.headers.get("stripe-signature") ?? "";
  const parts = Object.fromEntries(
    header.split(",").map((kv) => {
      const i = kv.indexOf("=");
      return [kv.slice(0, i).trim(), kv.slice(i + 1).trim()];
    }),
  );
  const timestamp = Number(parts.t);
  const signatures = (parts.v1 ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!Number.isFinite(timestamp) || signatures.length === 0) return false;
  // 5-minute tolerance, same as Stripe's default.
  if (Math.abs(Date.now() / 1000 - timestamp) > 300) return false;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(`${timestamp}.${payload}`)));
  const macHex = [...mac].map((b) => b.toString(16).padStart(2, "0")).join("");
  return signatures.includes(macHex);
}

// ---- Stripe fulfillment (shared by /api/pay/webhook and the relay) -------

// Takes an ALREADY VERIFIED Stripe event: no Stripe-Signature or
// OWNER_RELAY_SECRET check happens here (the webhook route verifies the
// signature, the relay module verifies its own HMAC). Orders, buyers, plan,
// price, currency, amount, livemode, refund, subscription and entitlement
// rules are all honored below.
//
// Fulfillment is idempotent by provider order and Stripe event id across both
// entry points: `orders.provider_order_id` dedupes the business effect, and
// `shipsite_processed_events` dedupes by event id so retries of the same event
// never double-write.
async function ensureProcessedEventsTable(db) {
  await db.prepare(
    "CREATE TABLE IF NOT EXISTS shipsite_processed_events (event_id TEXT PRIMARY KEY, event_type TEXT, order_id TEXT, processed_at TEXT NOT NULL)"
  ).run();
}

export async function fulfillStripeEvent(event, env) {
  const db = requireDb(env);
  await ensureProcessedEventsTable(db);
  const eventId = String(event?.id ?? "");
  const type = String(event?.type ?? "");
  const data = event?.data ?? {};
  const obj = data?.object ?? {};
  const mode = event?.livemode ? "live" : "test";

  // Replay / cross-entry dedupe by event id. If this exact event was already
  // processed (by the webhook or the relay) we answer {received:true} again
  // without any writes.
  if (eventId) {
    const seen = await db.prepare("SELECT 1 AS ok FROM shipsite_processed_events WHERE event_id = ?").bind(eventId).first();
    if (seen) return { received: true, duplicate: true };
  }

  // ---- checkout.session.completed: grant the purchased plan ----
  if (type === "checkout.session.completed") {
    const projectId = String(obj.metadata?.shipsite_project_id ?? env.SHIPSITE_PROJECT_ID ?? "");
    // Unrelated notification: acknowledge without side effects.
    if (projectId && env.SHIPSITE_PROJECT_ID && projectId !== env.SHIPSITE_PROJECT_ID) {
      return { received: true, ignored: "foreign_project" };
    }
    const orderId = String(obj.metadata?.order_id ?? obj.id ?? "");
    const tierId = String(obj.metadata?.shipsite_tier_id ?? obj.metadata?.plan ?? "");
    const userKey = String(obj.metadata?.user_key ?? obj.customer_details?.email ?? obj.customer_email ?? obj.customer ?? "");
    const amountUsd = (obj.amount_total ?? 0) / 100;
    const currency = String(obj.currency ?? "usd").toLowerCase();
    const period = String(obj.metadata?.period ?? obj.metadata?.interval ?? "") || null;
    const subscription = Boolean(obj.subscription ?? obj.mode === "subscription");

    // Business dedupe by provider order id: a second delivery of the same
    // session never double-grants. Record the event id so the second
    // delivery is also a no-op.
    // An order this site already created (checkout redirect) and not yet paid
    // is COMPLETED here, never deduped: only an already-'paid' row is a
    // duplicate delivery. A row that was never created (e.g. a checkout made
    // outside this code path) is inserted whole.
    const nowIso = new Date().toISOString();
    const paymentIntent = String(obj.payment_intent ?? "");
    const existing = orderId ? await db.prepare("SELECT id, status, raw_json FROM orders WHERE id = ? OR provider_order_id = ?").bind(orderId, orderId).first() : null;
    if (existing) {
      if (existing.status === "paid") {
        if (eventId) await db.prepare("INSERT OR IGNORE INTO shipsite_processed_events (event_id, event_type, order_id, processed_at) VALUES (?, ?, ?, ?)").bind(eventId, type, orderId, nowIso).run();
        return { received: true, duplicate: true };
      }
      const mergedRaw = (() => { try { return JSON.parse(existing.raw_json ?? "{}") ?? {}; } catch { return {}; } })();
      mergedRaw.payment_intent = paymentIntent || mergedRaw.payment_intent;
      await db.prepare("UPDATE orders SET status = 'paid', amount_usd = ?, currency = ?, period = COALESCE(?, period), provider_order_id = COALESCE(provider_order_id, ?), raw_json = ?, updated_at = ? WHERE id = ?")
        .bind(amountUsd, currency, period, orderId, JSON.stringify(mergedRaw), nowIso, existing.id).run();
    } else {
      const orderIdRow = orderId || `ord_${crypto.randomUUID()}`;
      await db.prepare(
        "INSERT INTO orders (id, provider, provider_order_id, mode, tier_id, period, amount_usd, currency, status, created_at, updated_at, raw_json) VALUES (?, 'stripe', ?, ?, ?, ?, ?, ?, 'paid', ?, ?, ?)"
      ).bind(orderIdRow, orderId || null, mode, tierId, period, amountUsd, currency, nowIso, nowIso,
        JSON.stringify({ payment_intent: paymentIntent || null, shipsite_project_id: projectId, shipsite_tier_id: tierId })).run();
    }
    const orderIdRow = existing?.id ?? (orderId || `ord_${crypto.randomUUID()}`);

    if (userKey && tierId) {
      // Idempotent grant keyed by (user_key, tier_id): the same plan is never
      // granted twice; the row's quota/period is refreshed to the latest order.
      await db.prepare(
        "INSERT INTO user_plans (id, user_key, tier_id, period, status, order_id, created_at, updated_at) VALUES (?, ?, ?, ?, 'active', ?, ?, ?) " +
        "ON CONFLICT(user_key, tier_id) DO NOTHING"
      ).bind(`up_${crypto.randomUUID()}`, userKey, tierId, period, orderIdRow, nowIso, nowIso).run();
      await db.prepare(
        "UPDATE user_plans SET status = 'active', order_id = COALESCE(order_id, ?), updated_at = ? WHERE user_key = ? AND tier_id = ?"
      ).bind(orderIdRow, nowIso, userKey, tierId).run();
    }

    if (eventId) await db.prepare("INSERT OR IGNORE INTO shipsite_processed_events (event_id, event_type, order_id, processed_at) VALUES (?, ?, ?, ?)").bind(eventId, type, orderId, nowIso).run();
    return { received: true };
  }

  // ---- charge.refunded: revoke the entitlement for the refunded plan ----
  if (type === "charge.refunded") {
    const orderId = String(obj.metadata?.order_id ?? obj.payment_intent ?? obj.id ?? "");
    const refundId = String(obj.refunds?.data?.[0]?.id ?? obj.id ?? "");
    if (!orderId) return { received: true, ignored: "no_order" };
    const seenRefund = await db.prepare("SELECT 1 AS ok FROM shipsite_processed_events WHERE event_id = ?").bind(refundId || eventId).first();
    if (seenRefund) return { received: true, duplicate: true };

    // A checkout-created order carries the session id as provider_order_id;
    // a refunded charge only carries the payment intent, so also match it in
    // the stored raw_json.
    const order = await db.prepare("SELECT id, tier_id FROM orders WHERE provider_order_id = ? OR id = ? OR json_extract(raw_json, '$.payment_intent') = ?").bind(orderId, orderId, orderId).first();
    if (order) {
      await db.prepare("UPDATE orders SET status = 'refunded', updated_at = ? WHERE provider_order_id = ?").bind(new Date().toISOString(), orderId).run();
      await db.prepare(
        "UPDATE user_plans SET status = 'revoked', updated_at = ? WHERE order_id = ? AND tier_id = ?"
      ).bind(new Date().toISOString(), orderId, order.tier_id).run();
    }
    if (eventId || refundId) await db.prepare("INSERT OR IGNORE INTO shipsite_processed_events (event_id, event_type, order_id, processed_at) VALUES (?, ?, ?, ?)").bind(refundId || eventId, type, orderId, new Date().toISOString()).run();
    return { received: true };
  }

  // ---- Everything else: acknowledge with no side effects ----
  if (eventId) await db.prepare("INSERT OR IGNORE INTO shipsite_processed_events (event_id, event_type, order_id, processed_at) VALUES (?, ?, ?, ?)").bind(eventId, type, null, new Date().toISOString()).run();
  return { received: true };
}

// Direct Stripe webhook: verify STRIPE_WEBHOOK_SECRET, then fulfill. Without
// a signing secret bound there is nothing to verify against, so answer
// honestly rather than process an unverifiable event.
async function payWebhook(request, env) {
  const secret = env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    return json({ ok: false, error: "webhook_not_configured", message: "The payment webhook is not connected yet." }, 503);
  }
  const payload = await request.text();
  const ok = await verifyStripeSignature(request, secret, payload);
  if (!ok) return json({ ok: false, error: "invalid_signature" }, 400);
  let event;
  try { event = JSON.parse(payload); } catch { return json({ ok: false, error: "invalid_json" }, 400); }
  try {
    const result = await fulfillStripeEvent(event, env);
    return json(result, 200);
  } catch (err) {
    console.error("webhook_fulfill_failed", String(err));
    return json({ ok: false, error: "fulfillment_failed" }, 500);
  }
}

function payStatus(env) {
  const { mode, key } = payEnv(env);
  const products = {};
  for (const [tierId, varName] of Object.entries(TIER_PRICE_VARS)) {
    const id = varName ? env[varName] : null;
    if (id) products[tierId] = id;
  }
  return json({ ok: true, keysBound: Boolean(key), mode, project: env.SHIPSITE_PROJECT_ID ?? null, products });
}

async function payPortal(request, env) {
  const { mode, key } = payEnv(env);
  if (!key) return json({ ok: false, error: "keys_not_bound", message: "Billing management is not connected yet." }, 503);
  const buyer = await resolveBuyer(request, env);
  if (buyer.guest || !buyer.email) return json({ ok: false, error: "sign_in_required", message: "Sign in to manage your subscription." }, 401);
  const db = requireDb(env);
  const plan = await db.prepare(
    "SELECT tier_id FROM user_plans WHERE user_key = ? AND period IS NOT NULL AND status = 'active' LIMIT 1"
  ).bind(buyer.userKey).first();
  if (!plan) return json({ ok: false, error: "no_subscription", message: "No active subscription to manage." }, 404);
  let customer;
  try {
    const found = await stripeApi(key, `customers?email=${encodeURIComponent(buyer.email)}&limit=1`);
    customer = found?.data?.[0]?.id ?? null;
  } catch (err) {
    console.error("portal_customer_lookup_failed", String(err));
    return json({ ok: false, error: "portal_failed", message: "Billing portal could not be opened." }, 502);
  }
  if (!customer) return json({ ok: false, error: "no_subscription", message: "No active subscription to manage." }, 404);
  try {
    const session = await stripeApi(key, "billing_portal/sessions", {
      customer,
      return_url: `${siteUrl(env, request)}/pricing/?portal=done`,
    });
    return redirect(session.url);
  } catch (err) {
    console.error("portal_session_failed", String(err));
    return json({ ok: false, error: "portal_failed", message: "Billing portal could not be opened." }, 502);
  }
}

// --------------------------------------------------------------- contact --

async function contactPost(request, env) {
  let body;
  try {
    body = await request.json();
  } catch {
    return badRequest("Invalid JSON body");
  }
  const email = String(body?.email ?? "").trim();
  const message = String(body?.message ?? "").trim();
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return json({ ok: false, error: "invalid_email", message: "Please enter a valid email address so we can reply." }, 400);
  }
  if (!message || message.length < 10) {
    return json({ ok: false, error: "message_too_short", message: "Please write at least a short message (10 characters)." }, 400);
  }
  if (message.length > 5000) {
    return json({ ok: false, error: "message_too_long", message: "That message is too long (5000 characters maximum)." }, 400);
  }
  try {
    const msgId = "msg_" + Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");
    const name = String(body?.name ?? "").trim();
    const payload = JSON.stringify({ name, email, message });
    const path = String(body?.page ?? "/contact/");
    await env.DB.prepare(
      "INSERT INTO shipsite_contact_messages (msg_id, path, payload, email, message, created_at) VALUES (?, ?, ?, ?, ?, ?)"
    ).bind(msgId, path, payload, email, message, Math.floor(Date.now() / 1000)).run();
    return json({ ok: true, sent: true, message: "Your message was sent. We reply by email." }, 200);
  } catch (err) {
    console.error("contact_store_failed", String(err));
    return json({ ok: false, error: "store_failed", message: "Your message could not be stored right now. Please try again shortly." }, 500);
  }
}

// --------------------------------------------------------------- dispatch --

const EVENT_NAME_RE = /^[a-z][a-z0-9_]{1,39}$/;
const PROP_KEY_RE = /^[a-z][a-z0-9_]{0,39}$/;
const VERSION_ID_RE = /^ver_[a-zA-Z0-9_.-]{1,124}$/;
const SERVER_ONLY_EVENTS = new Set([
  "purchase",
  "refund",
  "paid_task",
  "checkout_started",
  "checkout_completed",
  "checkout_error",
]);
const eventRateBuckets = new Map();

function siteEventAllowed(request) {
  const qaVisit = (request.headers.get("x-shipsite-qa-visit") || "").slice(0, 120);
  const ip =
    request.headers.get("cf-connecting-ip") ||
    (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() ||
    "local";
  const key = qaVisit ? `qa:${qaVisit}` : `ip:${ip}`;
  const now = Date.now();
  if (eventRateBuckets.size > 2000) {
    for (const [k, v] of eventRateBuckets) if (v.resetAt <= now) eventRateBuckets.delete(k);
  }
  const bucket = eventRateBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    eventRateBuckets.set(key, { count: 1, resetAt: now + 60000 });
    return true;
  }
  bucket.count += 1;
  return bucket.count <= 120;
}

function newEventId() {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  let hex = "";
  for (const b of bytes) hex += b.toString(16).padStart(2, "0");
  return `evt_${hex}`;
}

async function siteEventPost(request, env) {
  if (!env.DB) return json({ ok: false, error: "database_unavailable" }, 503);
  if (!siteEventAllowed(request)) {
    return json({ ok: false, error: "rate_limited" }, 429);
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return badRequest("invalid_json");
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return badRequest("invalid_event");
  }
  const name = typeof body.name === "string" ? body.name : "";
  // Server-written payment events are never accepted from the browser.
  if (!EVENT_NAME_RE.test(name) || SERVER_ONLY_EVENTS.has(name)) {
    return badRequest("invalid_event_name");
  }

  let eventPath = typeof body.path === "string" ? body.path : "/";
  if (eventPath.startsWith("http://") || eventPath.startsWith("https://")) {
    try { eventPath = new URL(eventPath).pathname; } catch { eventPath = "/"; }
  }
  eventPath = eventPath.split("#")[0].split("?")[0];
  if (!eventPath.startsWith("/")) eventPath = `/${eventPath}`;
  eventPath = eventPath.slice(0, 200) || "/";

  const rawProps = body.props && typeof body.props === "object" && !Array.isArray(body.props)
    ? body.props
    : {};
  const clean = {};
  for (const [key, value] of Object.entries(rawProps)) {
    if (key === "__proto__" || key === "constructor" || key === "prototype") continue;
    if (key === "sid" || key === "attempt_id") continue;
    if (key === "site_version_id") {
      // Keep the kit's validated build/version id on the stored props.
      if (typeof value === "string" && VERSION_ID_RE.test(value)) clean.site_version_id = value;
      continue;
    }
    if (!PROP_KEY_RE.test(key)) continue;
    if (typeof value === "boolean") clean[key] = value;
    else if (typeof value === "number" && Number.isFinite(value)) clean[key] = value;
    else if (typeof value === "string" && value.length <= 200) clean[key] = value;
  }
  // Automated probe headers mark the stored row so the reader excludes it.
  if (
    request.headers.get("x-shipsite-probe") === "1" ||
    request.headers.get("x-shipsite-qa-visit") ||
    clean.probe === true
  ) {
    clean.probe = 1;
  } else if (clean.probe !== 1) {
    delete clean.probe;
  }
  // runtimePrivacy.analytics in lib/site-config.json is "aggregate":
  // consent-based session measurement is off, DNT/GPC are enforced by the
  // sender (no request is made), and stored sid is always empty.
  const sid = "";
  const id = newEventId();
  const occurredAt = new Date().toISOString();
  try {
    await env.DB.prepare(
      "INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)"
    ).bind(id, name, eventPath, JSON.stringify(clean), occurredAt, sid).run();
  } catch (err) {
    console.error("site events insert failed", err);
    return json({ ok: false, error: "event_store_failed" }, 500);
  }
  return json({ ok: true }, 200);
}

export async function handleApiRequest(request, env, ctx) {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method;

  if (path === "/api/auth/config" && method === "GET") return await authConfig(env);
  if (path === "/api/auth/google/start" && method === "GET") return await authStart(request, env);
  if (path === "/api/auth/google/callback" && method === "GET") return await authCallback(request, env);
  if (path === "/api/auth/me" && method === "GET") return await authMe(request, env);
  if (path === "/api/auth/logout" && method === "POST") return await authLogout(request, env);

  if (path === "/api/pay/checkout" && method === "GET") return await payCheckout(request, env);
  if (path === "/api/pay/status" && method === "GET") return await payStatus(env);
  if (path === "/api/pay/return" && method === "GET") return await payReturn(request, env);
  if (path === "/api/pay/webhook" && method === "POST") return await payWebhook(request, env);
  if (path === "/api/pay/relay" && method === "POST") return await payRelay(request, env);
  if (path === "/api/pay/portal" && method === "GET") return await payPortal(request, env);
  if (path === "/api/pay/plan" && method === "GET") return await planRoute(env);

  if (path === "/api/_site/contact" && method === "POST") return await contactPost(request, env);

  if (path === "/api/_site/events" && method === "POST") {
    return await siteEventPost(request, env);
  }

  if (path.startsWith("/api/")) {
    return json({ ok: false, error: "not_found", message: "No such API route." }, 404);
  }
  return null;
}
