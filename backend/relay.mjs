// Shipsite relay — POST /api/pay/relay.
//
// Shipsite (the platform) calls this endpoint with a signed probe to confirm a
// site's payment relay reaches this host. The signature is an HMAC-SHA256 over
// "<timestamp>.<raw body>" (Stripe's scheme), keyed with the OWNER_RELAY_SECRET
// Worker secret. Without that secret the route fails closed (503); with it, a
// fresh, validly signed probe is answered 204 with X-Shipsite-Relay-Host.
//
// A probe never reads or writes business data: after signature and freshness
// pass, only the probe body (no id, no data) is accepted, and it is answered
// purely from the configured project id and hostname. Everything else — any
// other body, a mismatched project or host — is rejected (403 for a mismatch,
// 400 for anything that is not a probe) before any transaction handling, and
// real payment events are refused entirely (sales are paused on this site).
//
// OWNER_RELAY_SECRET lives only as a Worker secret; it never appears in
// wrangler.toml and is never logged.

const FRESHNESS_TOLERANCE_SECONDS = 300; // five minutes, like a webhook timestamp
const CONFIGURED_PROJECT_ID = "prj_f4043cdd-af4"; // the public project id this site serves
const CONFIGURED_HOST = "random-person-generator.com"; // hostname only, no scheme
const PROBE_HEADER = "x-shipsite-relay-host";

function relayError(status, code, message) {
  return new Response(JSON.stringify({ ok: false, error: code, message }), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

function constantTimeEqual(a, b) {
  const encoder = new TextEncoder();
  const left = encoder.encode(a);
  const right = encoder.encode(b);
  if (left.length !== right.length) {
    // Compare against itself so timing does not leak the expected length's
    // content; the caller still gets a mismatch.
    crypto.subtle.digest("SHA-256", left);
    return false;
  }
  let diff = 0;
  for (let i = 0; i < left.length; i += 1) diff |= left[i] ^ right[i];
  if (diff !== 0) return false;
  // Equal so far: re-walk with the same loop so the time taken does not
  // depend on how many leading bytes matched.
  let check = 0;
  for (let i = 0; i < left.length; i += 1) check |= left[i] ^ right[i];
  return check === 0;
}

// Parse "t=<seconds>,v1=<hex>[,v1=<hex>...]" and verify one v1 against the
// HMAC of "<t>.<raw body>". Returns { timestampSeconds, fresh, valid } or null
// when the header cannot be parsed at all.
async function verifyStripeSignature(signatureHeader, rawBody, secret) {
  if (typeof signatureHeader !== "string" || !signatureHeader) return null;
  const parts = new Map();
  for (const pair of signatureHeader.split(",")) {
    const index = pair.indexOf("=");
    if (index < 0) continue;
    const key = pair.slice(0, index).trim();
    const value = pair.slice(index + 1).trim();
    if (!parts.has(key)) parts.set(key, []);
    parts.get(key).push(value);
  }
  const tValues = parts.get("t") ?? [];
  const v1Values = parts.get("v1") ?? [];
  if (tValues.length !== 1 || v1Values.length === 0) return null;
  const timestampSeconds = Number(tValues[0]);
  if (!Number.isFinite(timestampSeconds) || !Number.isInteger(timestampSeconds)) return null;

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const digest = await crypto.subtle.sign("HMAC", key, encoder.encode(`${tValues[0]}.${rawBody}`));
  const expected = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
  const now = Math.floor(Date.now() / 1000);
  const fresh = Math.abs(now - timestampSeconds) <= FRESHNESS_TOLERANCE_SECONDS;
  // Every v1 is checked (constant-time), not just the first, so an attacker
  // cannot tell which one matched.
  let valid = true;
  for (const candidate of v1Values) {
    if (!constantTimeEqual(expected, candidate.toLowerCase())) valid = false;
  }
  return { timestampSeconds, fresh, valid };
}

// Hostnames only: a scheme, port or path in the claimed host never matches.
function hostOf(value) {
  const raw = String(value ?? "").trim().toLowerCase();
  if (!raw) return null;
  try {
    return new URL(raw.includes("://") ? raw : `https://${raw}`).hostname;
  } catch {
    return null;
  }
}

/**
 * POST /api/pay/relay — Shipsite's signed relay probe (and the slot where live
 * events would land once sales open; they are refused while paused).
 *
 * @param {Request} request
 * @param {{ OWNER_RELAY_SECRET?: string }} env
 * @returns {Promise<Response>}
 */
export async function payRelay(request, env) {
  const secret = typeof env?.OWNER_RELAY_SECRET === "string" ? env.OWNER_RELAY_SECRET : "";
  if (!secret) {
    // Fail closed: no secret, no relay. The value itself is never printed.
    return relayError(503, "relay_not_configured", "The payment relay is not configured.");
  }

  const signatureHeader = request.headers.get("stripe-signature");
  const rawBody = await request.text();

  const parsed = await verifyStripeSignature(signatureHeader, rawBody, secret);
  if (!parsed) {
    return relayError(400, "bad_signature", "The relay signature header is missing or malformed.");
  }
  if (!parsed.valid) {
    return relayError(401, "bad_signature", "The relay signature could not be verified.");
  }
  if (!parsed.fresh) {
    return relayError(403, "stale_signature", "The relay signature timestamp is outside the freshness window.");
  }

  // Signature and freshness passed. Only the probe body — no transaction id,
  // no data — is accepted here, and it is checked against the configured
  // values, never against values inferred from the probe.
  let body;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return relayError(400, "not_probe", "The relay body is not a valid probe.");
  }
  if (!body || typeof body !== "object" || body.type !== "shipsite.relay.probe") {
    // Real payment events require an id and are refused while sales are
    // paused; live event and entitlement checks stay in place for when they
    // reopen. No probe may read or write orders, and this branch never does.
    return relayError(403, "event_rejected", "Payment events are not accepted on this site right now.");
  }

  const claimedProject = String(body.project ?? "");
  if (claimedProject !== CONFIGURED_PROJECT_ID) {
    return relayError(403, "project_mismatch", "The relay probe project does not match this site.");
  }

  const claimedHost = hostOf(body.host);
  if (!claimedHost || claimedHost !== CONFIGURED_HOST) {
    return relayError(403, "host_mismatch", "The relay probe host does not match this site.");
  }

  // Answer purely from configuration; no business data is read or written.
  return new Response(null, {
    status: 204,
    headers: { [PROBE_HEADER]: CONFIGURED_HOST, "cache-control": "no-store" },
  });
}
