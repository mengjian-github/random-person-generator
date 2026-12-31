import home from "@/content/home.json";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import ProfileTool from "./ProfileTool";
import ProfileExample from "./ProfileExample";

type Section = (typeof home)["sections"][number];
type FaqQA = { question: string; answer: string };

// Table cells carry the same markdown-style links as prose; render them
// inline without wrapping paragraphs.
function ProseCell({ text }: { text: string }) {
  const chunks = String(text ?? "").split(/(\[[^\]]+\]\([^)\s]+\))/g);
  return (
    <>
      {chunks.map((chunk, index) => {
        const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(chunk);
        if (!link) return chunk;
        const href = link[2];
        if (href.startsWith("https://")) {
          return (
            <a key={index} href={href} rel="nofollow noopener" target="_blank">
              {link[1]}
            </a>
          );
        }
        return (
          <a key={index} href={href}>
            {link[1]}
          </a>
        );
      })}
    </>
  );
}

function faqItems(): FaqQA[] {
  const graph = (home.schema as { "@graph"?: unknown[] })["@graph"] ?? [];
  const faq = graph.find((node) => (node as { "@type"?: string })["@type"] === "FAQPage") as
    | { mainEntity?: { name?: string; acceptedAnswer?: { text?: string } }[] }
    | undefined;
  return (faq?.mainEntity ?? []).map((q) => ({
    question: q.name ?? "",
    answer: q.acceptedAnswer?.text ?? "",
  }));
}

function Body({ text, className }: { text: string; className?: string }) {
  // Approved copy separates paragraphs with a blank line; render each as its
  // own <p> so paragraphs keep breathing room. It also carries occasional
  // markdown-style links; render the common [label](href) form as anchors,
  // everything else as plain text.
  const paragraphs = text.split(/\n\n+/);
  return (
    <>
      {paragraphs.map((paragraph, pi) => {
        const parts = paragraph.split(/(\[[^\]]+\]\([^)]+\))/g);
        return (
          <p key={pi} className={className}>
            {parts.map((part, i) => {
              const match = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
              if (match) {
                return (
                  <a key={i} href={match[2]}>
                    {match[1]}
                  </a>
                );
              }
              return part.split(/(\d{1,2} [A-Za-z]+ \d{4})/g).map((piece, j) => {
                if (/^\d{1,2} [A-Za-z]+ \d{4}$/.test(piece)) {
                  const ms = Date.parse(piece);
                  if (!Number.isNaN(ms)) {
                    return <time key={j} dateTime={new Date(ms).toISOString().slice(0, 10)}>{piece}</time>;
                  }
                }
                return piece;
              });
            })}
          </p>
        );
      })}
    </>
  );
}

function Tiles({ items }: { items: { title: string; body: string }[] }) {
  return (
    <ul className="rp-grid-cards">
      {items.map((item) => (
        <li key={item.title} className="rp-tile">
          <h3>{item.title}</h3>
          <Body text={item.body} />
        </li>
      ))}
    </ul>
  );
}

function Steps({ section }: { section: Extract<Section, { steps: unknown }> }) {
  return (
    <ol className="rp-steps">
      {section.steps.map((step) => (
        <li key={step.title}>
          <h3>{step.title}</h3>
          <Body text={step.body} />
        </li>
      ))}
    </ol>
  );
}

export default function HomePage() {
  const strings = uiStringsFor("en");
  const byId = Object.fromEntries(home.sections.map((s) => [s.id, s])) as Record<string, Section>;
  const faq = faqItems();

  return (
    <>
      <SiteHeader route="/" />
      <main id="main">
        <section className="rp-hero">
          <div className="site-edge">
            <h1>{home.h1}</h1>
            {/* One short hint after the H1 (owner rule): what to press and
                what comes back, before any other copy. */}
            <p className="rp-hero-hint">{home.heroHint}</p>
            <ProfileTool strings={strings} />
            <div className="rp-hero-links">
              {home.ctas.map((cta) => (
                <a
                  key={cta.label}
                  className={cta.primary ? "rp-btn rp-btn-primary" : "rp-btn rp-btn-secondary"} data-shipsite-cta=""
                  href={cta.href}
                >
                  {cta.label}
                </a>
              ))}
            </div>
            {/* The lede sits under the tool: the first screen carries the
                tool and the start action, the explanation follows it. */}
            <p className="rp-lede rp-hero-lede">{home.heroText}</p>
          </div>
        </section>

        {(["answer", "example", "seed-repro", "exports", "differences", "use-cases", "limits-troubleshooting", "faq"] as const).map(
          (id, index) => {
            const section = byId[id];
            if (!section || !("title" in section)) return null;
            return (
              <section
                key={section.id}
                id={section.id}
                className={index % 2 === 1 ? "rp-section rp-section-alt" : "rp-section"}
              >
                <div className="site-edge">
                  <h2>{section.title}</h2>
                  {section.id === "seed-repro" && "steps" in section ? (
                    <>
                      {/* In-page target for links to /#how-it-works. */}
                      <span id="how-it-works" className="rp-anchor" aria-hidden="true" />
                      <Body text={section.body} className="rp-prose" />
                      <Steps section={section as Extract<Section, { steps: unknown }>} />
                    </>
                  ) : section.id === "exports" && "table" in section ? (
                    <>
                      <Body text={section.body} className="rp-prose" />
                      <div className="ss-scroll" role="region" aria-label="Scrollable table" tabIndex={0}>
                        <table className="rp-table">
                          <thead>
                            <tr>
                              {(section as Extract<Section, { table: { head: string[]; rows: string[][] } }>).table.head.map(
                                (cell) => (
                                  <th key={cell} scope="col">
                                    {cell}
                                  </th>
                                ),
                              )}
                            </tr>
                          </thead>
                          <tbody>
                            {(section as Extract<Section, { table: { head: string[]; rows: string[][] } }>).table.rows.map(
                              (row, ri) => (
                                <tr key={ri}>
                                  {row.map((cell, ci) =>
                                    ci === 0 ? <th key={ci} scope="row">{cell}</th> : <td key={ci}>{cell}</td>,
                                  )}
                                </tr>
                              ),
                            )}
                          </tbody>
                        </table>
                      </div>
                    </>
                  ) : section.id === "differences" && section.table ? (
                    <>
                      <Body text={section.body} className="rp-prose" />
                      <div className="ss-scroll" role="region" aria-label="Scrollable table" tabIndex={0}>
                        <table className="rp-table">
                          <thead>
                            <tr>
                              {section.table.head!.map((cell) => (
                                <th key={cell} scope="col">
                                  {cell}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {section.table.rows.map((row, ri) => (
                              <tr key={ri}>
                                {row.map((cell, ci) =>
                                  ci === 0 ? (
                                    <th key={ci} scope="row">{cell}</th>
                                  ) : (
                                    <td key={ci}><ProseCell text={cell} /></td>
                                  ),
                                )}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  ) : section.id === "use-cases" && "items" in section ? (
                    <>
                      <Body text={section.body} className="rp-prose" />
                      <Tiles
                        items={
                          (section.items ?? []) as { title: string; body: string }[]
                        }
                      />
                    </>
                  ) : section.id === "faq" ? (
                    <>
                      <Body text={section.body} className="rp-prose" />
                      <div className="rp-faq">
                        {faq.map((item) => (
                          <details key={item.question} className="rp-faq-item">
                            <summary>{item.question}</summary>
                            <Body text={item.answer} />
                          </details>
                        ))}
                      </div>
                    </>
                  ) : section.id === "limits-troubleshooting" && "table" in section && section.table ? (
                    <>
                      <Body text={section.body} className="rp-prose" />
                      <div className="ss-scroll" role="region" aria-label="Scrollable table" tabIndex={0}>
                        <table className="rp-table">
                          <thead>
                            <tr>
                              {(section.table as { columns: string[] }).columns.map((col) => (
                                <th key={col} scope="col">{col}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {(section.table as { rows: { cells: string[] }[] }).rows.map((row, ri) => (
                              <tr key={ri}>
                                {row.cells.map((cell, ci) =>
                                  ci === 0 ? <th key={ci} scope="row">{cell}</th> : <td key={ci}><ProseCell text={cell} /></td>,
                                )}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  ) : section.id === "example" ? (
                    <>
                      <Body text={section.body} className="rp-prose" />
                      <ProfileExample />
                    </>
                  ) : (
                    <>
                      <Body text={section.body} className="rp-prose" />
                      {"items" in section ? (
                        <Tiles
                          items={
                            ((section.items ?? []) as { title: string; body: string }[])
                          }
                        />
                      ) : null}
                    </>
                  )}
                </div>
              </section>
            );
          },
        )}

        {(() => {
          const closing = byId.closing;
          if (!closing || !("title" in closing)) return null;
          return (
            <section id="closing" className="rp-closing">
              <div className="site-edge rp-closing-inner">
                <h2>{closing.title}</h2>
                <Body text={closing.body} />
                <a className="rp-btn rp-btn-primary" href="#tool" data-shipsite-cta="">
                  {closing.items?.[0]?.title ?? strings.footerBackToTool}
                </a>
              </div>
            </section>
          );
        })()}
      </main>
      <SiteFooter />
    </>
  );
}
