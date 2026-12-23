// Site's own real-use test: drives every control a visitor can use on the
// deployed preview, checks downloads' bytes, the contact form, phone width.
import { chromium, webkit } from "playwright";
import { mkdirSync, readFileSync } from "node:fs";

const URL = process.env.SHIPSITE_URL || "http://localhost:4173/";
const BROWSER = process.env.SHIPSITE_BROWSER || "chromium";
const results = { controls: [], downloads: [], share: undefined, overflow: [], consoleErrors: [], failedRequests: [] };

function ok(name, cond, detail) {
  results.controls.push({ name, ok: !!cond, detail });
  if (!cond) process.exitCode = 1;
}

async function main() {
  const browserType = BROWSER === "webkit" ? webkit : chromium;
  const browser = await browserType.launch();
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    ...(browserType.name() === "chromium" ? { isMobile: false } : {}),
  });
  const page = await context.newPage();
  page.on("console", (m) => {
    if (m.type() === "error" && !m.text().includes("Report Only") && !m.text().includes("report-only"))
      results.consoleErrors.push(m.text().slice(0, 200));
  });
  page.on("requestfailed", (r) => {
    if (r.url().startsWith(URL)) results.failedRequests.push(r.url().slice(0, 200));
  });
  page.on("response", (r) => {
    if (r.url().startsWith(URL) && r.status() >= 400) results.failedRequests.push(`${r.status()} ${r.url().slice(0, 180)}`);
  });

  // --- Home page: the tool ---
  await page.goto(URL, { waitUntil: "networkidle" });
  ok("home loads", await page.locator("h1").first().textContent().then((t) => t.includes("Random Person Generator")), "h1");
  const tool = page.locator('[data-tool="profile-card-generator"]');
  ok("tool present", (await tool.count()) === 1, "data-tool root");

  // Arrival card shows a real person before any input
  const name0 = await page.locator(".rp-card-name").first().textContent();
  ok("arrival card", name0 && name0.trim().length > 2, `name: ${name0}`);

  // Count select: pick 6, keyboard + mouse
  await page.selectOption("#pcg-count", "6");
  // Seed input
  await page.fill("#pcg-seed", "verify-live-seed-1");
  await page.click("#pcg-generate");
  await page.waitForSelector('.rp-card[data-verify], .rp-card', { timeout: 5000 });
  await page.waitForTimeout(300);
  const cards = await page.locator(".rp-card").count();
  ok("generate 6 cards", cards === 6, `count=${cards}`);
  const state = await tool.getAttribute("data-tool-state");
  ok("tool state success", state === "success", state);

  // Seed reproducibility: same seed → same first name
  await page.fill("#pcg-seed", "verify-live-seed-1");
  await page.click("#pcg-generate");
  await page.waitForTimeout(300);
  const name1 = await page.locator(".rp-card-name").first().textContent();
  await page.click("#pcg-generate"); // reroll with different implied nothing — same seed should give same
  await page.waitForTimeout(300);
  const name2 = await page.locator(".rp-card-name").first().textContent();
  ok("seed reproduces", name1 === name2, `${name1} vs ${name2}`);

  // JSON output non-empty and valid
  const jsonText = await page.locator("#pcg-json-output").textContent();
  let parsed = null;
  try { parsed = JSON.parse(jsonText); } catch {}
  ok("json output", Array.isArray(parsed) && parsed.length === 6 && parsed[0].name, `array len ${parsed?.length}`);

  // Copy JSON (clipboard permission in Chromium)
  await page.click("#pcg-copy");
  await page.waitForTimeout(200);
  const copyLabel = await page.locator("#pcg-copy").textContent();
  ok("copy button", copyLabel.trim().length > 0, copyLabel.trim());

  // Downloads: CSV, JSON, PNG — check first bytes
  mkdirSync(".cache/dl", { recursive: true });
  const downloads = [
    ["csv", "#pcg-csv", "people-", ["name,age_band"]],
    ["json", "#pcg-json", "people-", ["\"seed\""]],
    ["png", "#pcg-png", "avatar-", ["\x89PNG"]],
  ];
  for (const [name, sel, prefix, starts] of downloads) {
    const [dl] = await Promise.all([
      page.waitForEvent("download", { timeout: 10000 }),
      page.click(sel),
    ]);
    const path = `.cache/dl/${name}-${dl.suggestedFilename()}`;
    await dl.saveAs(path);
    const buf = readFileSync(path);
    const match = starts.some((s) => buf.toString("latin1").includes(s));
    results.downloads.push({ name, ok: match && buf.length > 100, type: buf.toString("latin1", 0, 8).replace(/\n/g, " "), bytes: buf.length });
    if (!match || buf.length < 100) process.exitCode = 1;
    ok(`download ${name}`, match && buf.length > 100 && dl.suggestedFilename().startsWith(prefix), `${buf.length} bytes`);
  }

  // First screen fits at 1440x900 after a run
  const fits = await page.evaluate(() => {
    const els = [document.querySelector("#pcg-generate"), document.querySelector("#pcg-count"), document.querySelector(".rp-card")];
    return els.every((el) => el && el.getBoundingClientRect().bottom <= window.innerHeight + 2);
  });
  ok("first screen fits", fits, "controls+result within 900px");

  // --- Pricing ---
  await page.goto(new URL("/pricing/", URL).href, { waitUntil: "networkidle" });
  const checkoutLinks = await page.locator("a[data-shipsite-checkout]").count();
  ok("pricing checkout links", checkoutLinks >= 2, `links=${checkoutLinks}`);
  const planOk = await page.evaluate(async () => {
    const r = await fetch("/api/pay/plan");
    const j = await r.json();
    return !!(j.plans && Object.keys(j.plans).length >= 2);
  });
  ok("pay/plan serves tiers", planOk, "plans>=2");

  // --- Contact form ---
  await page.goto(new URL("/contact/", URL).href, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "verify@example.com");
  await page.fill('textarea[name="message"]', "Verify-live test message. Please ignore.");
  await Promise.all([
    page.waitForResponse((r) => r.url().includes("/api/_site/contact") && r.status() < 500, { timeout: 15000 }),
    page.click('form[data-shipsite-contact] button[type="submit"]'),
  ]);
  const status = await page.locator('[data-shipsite-status]').textContent();
  ok("contact stored", /stored|sent|received|thank/i.test(status), status.trim().slice(0, 80));

  // --- Every internal page answers ---
  for (const p of ["privacy/", "terms/", "cookies/", "refund/"]) {
    const resp = await page.goto(new URL(p, URL).href, { waitUntil: "domcontentloaded" });
    ok(`page ${p}`, resp.status() === 200, `status ${resp.status()}`);
  }

  // --- Phone 390: core flow without desktop niceties ---
  const phone = await context.browser().newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const pp = await phone.newPage();
  await pp.goto(URL, { waitUntil: "networkidle" });
  await pp.selectOption("#pcg-count", "3");
  await pp.fill("#pcg-seed", "phone-seed-9");
  await pp.click("#pcg-generate");
  await pp.waitForTimeout(400);
  const pCards = await pp.locator(".rp-card").count();
  ok("phone generate", pCards === 3, `cards=${pCards}`);
  const overflow = await pp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (overflow > 2) results.overflow.push(`home +${overflow}px`);
  ok("phone no overflow", overflow <= 2, `${overflow}px`);
  const toolVisible = await pp.evaluate(() => {
    const el = document.querySelector('[data-tool="profile-card-generator"]');
    const r = el.getBoundingClientRect();
    return r.top < window.innerHeight && r.height > 100;
  });
  ok("phone tool on first screen", toolVisible, "");
  await phone.close();

  await browser.close();

  results.consoleErrors = results.consoleErrors.slice(0, 10);
  results.failedRequests = results.failedRequests.slice(0, 10);
  ok("no console errors", results.consoleErrors.length === 0, results.consoleErrors.join(" | ").slice(0, 150));
  ok("no failed requests", results.failedRequests.length === 0, results.failedRequests.join(" | ").slice(0, 150));
  console.log("VERIFY_LIVE " + JSON.stringify(results));
  process.exit(process.exitCode || 0);
}

main().catch((e) => { console.error("FATAL", e); process.exit(1); });
