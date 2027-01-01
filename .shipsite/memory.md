# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
- 2027-01-01 · Profile cards keep the original line breaks between labelled fields, so Email begins on a new line after the bio. — owner's words: "Keep the original line breaks between labelled fields in profile cards so Email starts on the next line after the bio." — examples, not rules: Email starts on the next line after the bio — why: The operator wants the labelled fields to stay clearly separated in the generated profile cards. (from owner)
- 2026-12-27 · 按既定流程仅做小范围修复，保留本站的品牌、语言、路径、功能、权益与数据，不改部署与后台配置。 — owner's words: "仅按指定版本原文件做下述小范围修复。保留原品牌、语言、页面路径、内链、SEO、无障碍、登录、定价、支付、权益、数据、统计、API、安全头及既有功能。不要改部署及后台配置。" — examples, not rules: 只应用这四份已验文件; 保留旧稿及其他页面、生成规则、权益与数据 — why: 操作员要求本轮只修指定问题，其余原样保留。 (from owner)
- 2026-12-26 · Keep the site's brand, language, page paths, pricing entry and all existing features (seed, examples, paid quantity limits, CSV/JSON/PNG export) while applying this fix. — owner's words: "仅按当前项目正式源代码做下述小范围修复。保留原品牌、语言、页面路径、内链、SEO、无障碍、登录、定价、支付、权益、数据、统计、API、安全头及既有功能。" — why: The operator explicitly scoped the change to a small fix on current source while preserving everything already built. (from owner)
- 2026-12-25 · In the Random Person Generator site's worker.mjs, mount the platform's unified Google sign-in bridge and verified Stripe relay modules alongside the site's fulfillment logic, without creating pages or changing pricing, a — owner's words: "Mount the platform unified Google sign-in bridge and verified Stripe relay modules in worker.mjs on the current code (exact provided files), sharing the site fulfillment logic; never create pages or change pricing, and set the verified isolated preview and production D1 bindings and worker-first API handling in wrangler.toml." — examples, not rules: never create pages; change pricing — why: The operator wants the platform's shared auth, payments, and deployment modules wired into this site's existing code. (from owner)

## Never do
_(none yet)_

## Product decisions
_(none yet)_

## Open issues
- 2026-12-29 · QA keeps finding: site-outcome:checkout-manage-missing: the site sells a subscription and its pricing page offers no way to manage or cancel it, on the page or in its menus (a control marked data-shipsite-billing-portal  — why: it blocked 2 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 2×] (from run_712cf2f8-95d-infra-qa)
- 2026-12-23 · Random Person Generator 本站本轮无法渲染草稿：站长关闭了 Cloudflare 浏览器额度（owner_browser_held），render_draft 直接报 owner_browser_unavailable。 why: 2026-12 设计轮实测；设计契约已改用 check_design + self_check_draft（不耗渲染）完成验证，首页草稿已存在但未经浏览器截图确认，构建后 QA 需在真机 (from run_9eefda9c-162-design)

## Lessons
- 2027-01-01 · the primary keyword stays between 1% and 3% and appears no more than once per sentence — why: QA sent it back on /character-profile-template/ (from copy agent)
