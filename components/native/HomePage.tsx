import home from "@/content/home.json";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import ProfileTool from "./ProfileTool";

type Section = (typeof home)["sections"][number];
type FaqQA = { question: string; answer: string };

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

function Body({ text }: { text: string }) {
  // Approved copy carries occasional markdown-style links; render the common
  // [label](href) form as anchors, everything else as plain text.
  const parts = text.split(/(\[[^\]]+\]\([^)]+\))/g);
  return (
    <p>
      {parts.map((part, i) => {
        const match = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
        if (match) {
          return (
            <a key={i} href={match[2]}>
              {match[1]}
            </a>
          );
        }
        return part;
      })}
    </p>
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
        <section className="rp-hero rp-section-tight">
          <div className="rp-shell">
            <h1 className="rp-hero-title">{home.h1}</h1>
            <ProfileTool strings={strings} />
            <div className="rp-hero-ctas">
              {home.ctas.map((cta) =>
                cta.primary ? (
                  <a key={cta.label} className="ss-primary rp-cta" href={cta.href}>
                    {cta.label}
                  </a>
                ) : (
                  <a key={cta.label} className="rp-cta-link" href={cta.href}>
                    {cta.label}
                  </a>
                ),
              )}
            </div>
            {/* The lede sits under the tool: the first screen carries the
                tool and the start action, the explanation follows it. */}
            <p className="rp-hero-lede">{home.heroText}</p>
          </div>
        </section>

        {(["tool", "how-it-works", "differences", "use-cases", "faq"] as const).map((id) => {
          const section = byId[id];
          if (!section || !("title" in section)) return null;
          return (
            <section key={section.id} id={section.id} className="rp-section">
              <div className="rp-shell">
                <h2>{section.title}</h2>
                {section.id === "how-it-works" && "steps" in section ? (
                  <div className="rp-cols rp-cols-75">
                    <div>
                      <Body text={section.body} />
                      <Steps section={section as Extract<Section, { steps: unknown }> } />
                    </div>
                    <aside className="rp-aside">
                      <h3>{(byId.differences as { title?: string }).title ?? ""}</h3>
                      <ul className="rp-points">
                        {(
                          (byId.differences as { items?: { title: string; body: string }[] }).items ?? []
                        ).map((item) => (
                          <li key={item.title}>
                            <strong>{item.title}</strong>
                            <Body text={item.body} />
                          </li>
                        ))}
                      </ul>
                    </aside>
                  </div>
                ) : section.id === "use-cases" ? (
                  <>
                    <Body text={section.body} />
                    <ul className="rp-grid-cards">
                      {(
                        ("items" in section ? section.items : []) as
                          | { title: string; body: string }[]
                          | undefined
                      )
                        ?.map((item) => (
                        <li key={item.title} className="rp-tile">
                          <h3>{item.title}</h3>
                          <Body text={item.body} />
                        </li>
                      ))}
                    </ul>
                  </>
                ) : section.id === "faq" ? (
                  <>
                    <Body text={section.body} />
                    <dl className="rp-faq">
                      {faq.map((item) => (
                        <div key={item.question} className="rp-faq-item">
                          <dt>{item.question}</dt>
                          <dd><Body text={item.answer} /></dd>
                        </div>
                      ))}
                    </dl>
                  </>
                ) : (
                  <Body text={section.body} />
                )}
              </div>
            </section>
          );
        })}

        {(() => {
          const closing = byId.closing;
          if (!closing || !("title" in closing)) return null;
          return (
            <section className="rp-closing">
              <div className="rp-shell rp-closing-inner">
                <h2>{closing.title}</h2>
                <Body text={closing.body} />
                <a className="ss-primary rp-cta" href="#tool">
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
