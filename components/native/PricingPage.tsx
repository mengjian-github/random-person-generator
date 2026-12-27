import { Fragment } from "react";
import pricing from "@/content/pricing.json";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";

type Section = (typeof pricing)["sections"][number];
type PlanItem = { title: string; body: string };

const SENTENCE_SPLIT = /(?<=[.!?])\s+(?=[A-Z0-9“])/;

// Every tier for sale has its own checkout link, right in its card. The href
// goes to the Worker's checkout route, which charges the exact amount the
// card states (one Stripe price per tier per environment).
const CHECKOUT_TIERS: { match: RegExp; tier: string; label: string }[] = [
  { match: /^Starter Pack/, tier: "starter-pack", label: "Get Starter Pack" },
  { match: /^Pro yearly/, tier: "pro-annual", label: "Get Pro yearly" },
  { match: /^Pro/, tier: "pro", label: "Get Pro" },
  { match: /^Studio yearly/, tier: "studio-annual", label: "Get Studio yearly" },
  { match: /^Studio Pack/, tier: "studio-pack", label: "Get Studio Pack" },
  { match: /^Studio/, tier: "studio", label: "Get Studio" },
];

function checkoutTier(title: string) {
  return CHECKOUT_TIERS.find((entry) => entry.match.test(title));
}

function Body({ text }: { text: string }) {
  const parts = text.split(/(\[[^\]]+\]\([^)]+\))/g);
  const lead: string[] = [];
  let i = 0;
  // Only a run of link-only parts at the very start is a lead; a link that
  // shows up inside a sentence stays in place and renders as an anchor.
  while (i < parts.length && /^\[[^\]]+\]\([^)]+\)$/.test(parts[i])) {
    lead.push(parts[i]);
    i += 1;
  }
  const restText = parts.slice(i).join("").replace(/^:\s*/, "");
  const sentences = restText.split(SENTENCE_SPLIT).filter(Boolean);
  // In a plan card the copy is read as a wall: one sentence per line, with
  // spacing between, so each line can be scanned on its own (post-launch
  // finding). The plan copy's bold phrase leads already carry [label](href),
  // rendered as anchors (post-launch finding), never as raw bracket syntax.
  const lines = lead.length > 0 ? [lead.join(""), ...sentences] : sentences;
  return (
    <ul className="rp-sentences">
      {lines.map((line, li) => (
        <li key={li}>
          <Line text={line} />
        </li>
      ))}
    </ul>
  );
}

function Line({ text }: { text: string }) {
  const parts = text.split(/(\[[^\]]+\]\([^)]+\))/g);
  return (
    <>
      {parts.map((part, pi) => {
        const match = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
        return match ? (
          <a key={pi} href={match[2]}>{match[1]}</a>
        ) : (
          <Fragment key={pi}>{part}</Fragment>
        );
      })}
    </>
  );
}

type ComparisonTable = { caption: string; columns: string[]; rows: { cells: string[] }[] };
function formatDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  return `${d} ${months[(m ?? 1) - 1]} ${y}`;
}

export default function PricingPage() {
  const byId = Object.fromEntries(pricing.sections.map((s) => [s.id, s])) as Record<string, Section>;
  const faq = (pricing as { faq?: { question: string; answer: string }[] }).faq ?? [];
  const comparison = byId["comparison"] as { table?: ComparisonTable & { lastCheckedAt?: string } } | undefined;
  const updatedAt = comparison?.table?.lastCheckedAt ?? "2026-12-24";

  return (
    <>
      <SiteHeader route="/pricing/" />
      <main id="main">
        <section className="rp-section-tight">
          <div className="rp-shell page-head">
            <h1 className="text-display">{pricing.h1}</h1>
            <p className="rp-lede">{pricing.heroText}</p>
            <p className="rp-updated">Prices last updated on {formatDate(updatedAt)}.</p>
          </div>
        </section>

        {pricing.sections.map((section) => {
          if (section.id === "plans") {
            const items = (("items" in section ? section.items : []) as PlanItem[]) ?? [];
            const cards = items.filter((item) => item.title !== "Payment");
            const payment = items.find((item) => item.title === "Payment");
            return (
              <section key={section.id} id={section.id} className="rp-section">
                <div className="rp-shell">
                  <h2>{section.title}</h2>
                  <Body text={section.body} />
                  <ul className="rp-grid-cards rp-plan-grid">
                    {cards.map((item) => (
                      <li key={item.title} className="rp-tile rp-plan-card">
                        <h3>{item.title}</h3>
                        <Body text={item.body} />
                        {(() => {
                          const tier = checkoutTier(item.title);
                          return tier ? (
                            <p className="rp-plan-cta">
                              <a className="ss-primary rp-cta" href={`/api/pay/checkout?plan=${tier.tier}`} data-shipsite-checkout data-product={tier.tier}>{tier.label}</a>
                            </p>
                          ) : null;
                        })()}
                      </li>
                    ))}
                  </ul>
                  {payment ? (
                    <div className="rp-prose-block rp-payment-note">
                      <h3>{payment.title}</h3>
                      <Body text={payment.body} />
                    </div>
                  ) : null}
                </div>
              </section>
            );
          }
          if (section.id === "comparison") {
            const table = (section as { table?: ComparisonTable }).table;
            return (
              <section key={section.id} id={section.id} className="rp-section rp-section-alt">
                <div className="rp-shell">
                  <h2>{section.title}</h2>
                  <Body text={section.body} />
                  {table ? (
                    <>
                      <div className="ss-scroll">
                        <table className="rp-table">
                          {table.caption ? <caption className="rp-table-caption">{table.caption}</caption> : null}
                          <thead>
                            <tr>{table.columns.map((h) => <th key={h} scope="col">{h}</th>)}</tr>
                          </thead>
                          <tbody>
                            {table.rows.map((row, ri) => (
                              <tr key={ri}>
                                {row.cells.map((cell, i) => (i === 0 ? <th key={i} scope="row">{cell}</th> : <td key={i}>{cell}</td>))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  ) : null}
                </div>
              </section>
            );
          }
          if (section.id === "faq") {
            return (
              <section key={section.id} id={section.id} className="rp-section">
                <div className="rp-shell rp-prose-block">
                  <h2>{section.title}</h2>
                  {faq.length > 0 ? (
                    <dl className="rp-faq">
                      {faq.map((item) => (
                        <div key={item.question} className="rp-faq-item">
                          <dt>{item.question}</dt>
                          <dd><Body text={item.answer} /></dd>
                        </div>
                      ))}
                    </dl>
                  ) : (
                    <Body text={section.body} />
                  )}
                </div>
              </section>
            );
          }
          return (
            <section key={section.id} id={section.id} className="rp-section">
              <div className="rp-shell rp-prose-block">
                <h2>{section.title}</h2>
                <Body text={section.body} />
              </div>
            </section>
          );
        })}

        <section className="rp-closing">
          <div className="rp-shell rp-closing-inner">
            <h2>Free cards stay free.</h2>
            <a className="ss-primary rp-cta" href="/">Back to the generator</a>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
