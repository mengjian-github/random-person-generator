// Server-only trial_task settlement for the Random Person Generator
// (project prj_f4043cdd-af4, platform measurement contract).
//
// A trial_task row is written into shipsite_events once per logical job, by
// SERVER code that holds reliable evidence of that job: an actual entitlement
// reservation it performed (including packs) and an actual usable delivery or
// failure. This module is never imported by, called from or reachable from a
// browser: /api/_site/events rejects the name "trial_task"
// (SERVER_ONLY_EVENTS in backend/api.mjs) and nothing in app/ sends it.
//
// Fields, all read from the server evidence at hand, never inferred from the
// lane, page claims, price or the visitor's current plan:
//   access       "free" | "paid"  — from the entitlement actually reserved
//   outcome      "ok" | "error"   — "ok" only for a usable delivery
//   cost_micros  integer          — actual total USD millionths, retries included
//   allowance    integer|null     — free allowance limit per 30 days (free only)
//   hit          0|1|null         — 1 once per account reaching that allowance
//   covered_from ISO string|null  — only since continuous complete measurement
//                                   under this policy; null while any gap exists
// Anything unknown is null. No new uploads, personal data, billing, quota,
// delay or permission changes are involved; consent and opt-out are respected
// because this writes no session id (sid stays empty) and no visitor identity.

const PROJECT_ID = "prj_f4043cdd-af4";

function hex(bytes) {
  let out = "";
  for (const b of bytes) out += b.toString(16).padStart(2, "0");
  return out;
}

/**
 * "evs_" + first 16 lowercase hex of SHA-256 over the UTF-8 JSON array
 * ["trial_task", projectId, stableJobId]. Deterministic, so a replay of the
 * same logical job collides with the row already written (INSERT OR IGNORE).
 */
export async function trialTaskEventId({ projectId = PROJECT_ID, stableJobId }) {
  if (typeof stableJobId !== "string" || !stableJobId) throw new Error("stable_job_id_required");
  const material = JSON.stringify(["trial_task", projectId, stableJobId]);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(material));
  return `evs_${hex(new Uint8Array(digest)).slice(0, 16)}`;
}

function cleanIso(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(value) ? value : null;
}

/**
 * Settle one logical job. `evidence` comes from the server path that actually
 * reserved the entitlement and delivered the result — never from a browser
 * payload. Returns { ok, id, ignored } and never throws for a data problem:
 * an unusable settlement is refused (the gap is reported, no row is invented).
 */
export async function recordTrialTask(env, {
  projectId = PROJECT_ID,
  stableJobId,
  access,        // "free" | "paid" — from the entitlement actually reserved (packs included)
  outcome,       // "ok" only for a usable delivery, "error" otherwise
  costMicros = null, // actual total USD millionths including retries
  allowance = null,  // free tier: allowance limit per 30 days
  hit = null,        // 1 once per account reaching the free allowance, else 0
  coveredFrom = null, // ISO only since continuous complete measurement under this policy
}) {
  if (!env || !env.DB) return { ok: false, reason: "db_binding_missing" };
  if (typeof stableJobId !== "string" || !stableJobId) return { ok: false, reason: "stable_job_id_required" };
  if (access !== "free" && access !== "paid") return { ok: false, reason: "access_unknown" };
  if (outcome !== "ok" && outcome !== "error") return { ok: false, reason: "outcome_unknown" };
  const cost = costMicros == null ? null : Math.round(Number(costMicros));
  if (cost != null && !(Number.isFinite(cost) && cost >= 0)) return { ok: false, reason: "cost_micros_invalid" };
  const allowanceValue = allowance == null ? null : Math.round(Number(allowance));
  if (allowanceValue != null && !(Number.isFinite(allowanceValue) && allowanceValue >= 0)) return { ok: false, reason: "allowance_invalid" };
  const hitValue = hit == null ? null : hit === true || hit === 1 ? 1 : hit === false || hit === 0 ? 0 : null;
  if (access !== "free") {
    // allowance and hit describe the free allowance only.
    if (allowanceValue != null || hitValue != null) return { ok: false, reason: "allowance_only_for_free" };
  }
  const covered = cleanIso(coveredFrom);
  if (coveredFrom != null && !covered) return { ok: false, reason: "covered_from_invalid" };

  const id = await trialTaskEventId({ projectId, stableJobId });
  const props = {
    project_id: projectId,
    access,
    outcome,
    cost_micros: cost,
    allowance: access === "free" ? allowanceValue : null,
    hit: access === "free" ? hitValue : null,
    covered_from: covered,
  };
  try {
    await env.DB.prepare(
      "INSERT OR IGNORE INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, 'trial_task', '/', ?, ?, '')"
    )
      .bind(id, JSON.stringify(props), new Date().toISOString())
      .run();
    return { ok: true, id };
  } catch (err) {
    console.error("trial_task_settlement_failed", String(err));
    return { ok: false, reason: "event_store_failed" };
  }
}
