import { Fragment } from "react";
import pricing from "@/content/pricing.json";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import PlanCheckoutLink from "@/components/PlanCheckoutLink";
import BillingPortalLink from "@/components/BillingPortalLink";
import RestorePurchase from "@/components/RestorePurchase";
import { generateProfiles, type Profile } from "@/lib/profile-card";

// The example section promises "one real card the site's own generator
// produces from the fixed seed pricing-demo-01": the engine runs here so the
// section shows that actual card and batch preview table — the product's own
// result, never a stock photo (post-launch finding: a text-only stretch).
const SAMPLE_SEED = "pricing-demo-01";

function svgDataUri(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function SampleCard({ profile }: { profile: Profile }) {
  return (
    <article className="rp-card">
      <div className="rp-card-avatar" aria-hidden="true">
        <img
          className="rp-avatar-img"
          src={svgDataUri(profile.avatar_svg)}
          alt=""
          width={128}
          height={128}
        />
      </div>
      <div className="rp-card-body">
        <p className="rp-card-name">{profile.name}</p>
        <p className="rp-card-meta">
          {profile.age_band}, {profile.occupation}
        </p>
        <ul className="rp-chips">
          {profile.interests.map((interest) => (
            <li key={interest} className="rp-chip">
              {interest}
            </li>
          ))}
        </ul>
        <p className="rp-card-bio">{profile.bio}</p>
        <p className="rp-card-fine">
          {profile.email} — ID {profile.id} — seed {profile.seed}
        </p>
      </div>
    </article>
  );
}

type Section = (typeof pricing)["sections"][number];
type PlanItem = { title: string; body: string };

const SENTENCE_SPLIT = /(?<=[.!?])\s+(?=[A-Z0-9“])/;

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
        // A checkout link is a purchase entry point only when the backend
        // reports that plan's checkout can complete: the client component asks
        // GET /api/pay/plan and renders the buy link (with the platform's
        // checkout hook) only when ready, else a non-link "Coming soon" badge.
        const checkout = match?.[2].match(/^\/api\/pay\/checkout\?plan=([a-z0-9-]+)$/);
        return match ? (
          checkout ? (
            <PlanCheckoutLink key={pi} plan={checkout[1]} label={match[1]} />
          ) : (
            <a key={pi} href={match[2]}>{match[1]}</a>
          )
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
                      </li>
                    ))}
                  </ul>
                  {payment ? (
                    <div className="rp-prose-block rp-payment-note">
                      <h3>{payment.title}</h3>
                      <Body text={payment.body} />
                      <p>
                        <BillingPortalLink />
                      </p>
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
                      <div className="ss-scroll" role="region" aria-label="Scrollable table" tabIndex={0}>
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
          if (section.id === "example") {
            const sample = generateProfiles(SAMPLE_SEED, 1)[0];
            const batch = generateProfiles(SAMPLE_SEED, 3);
            return (
              <section key={section.id} id={section.id} className="rp-section">
                <div className="rp-shell rp-prose-block">
                  <h2>{section.title}</h2>
                  <Body text={section.body} />
                  {sample ? (
                    <div className="rp-grid-cards rp-example-grid">
                      <SampleCard profile={sample} />
                      <div className="ss-scroll" role="region" aria-label="Scrollable table" tabIndex={0}>
                        <table className="rp-table">
                          <caption className="rp-table-caption">
                            Batch preview from seed {SAMPLE_SEED} (first 3 of a paid batch)
                          </caption>
                          <thead>
                            <tr>
                              <th scope="col">Name</th>
                              <th scope="col">Age band</th>
                              <th scope="col">Occupation</th>
                            </tr>
                          </thead>
                          <tbody>
                            {batch.map((p) => (
                              <tr key={p.id}>
                                <th scope="row">{p.name}</th>
                                <td>{p.age_band}</td>
                                <td>{p.occupation}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ) : null}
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
