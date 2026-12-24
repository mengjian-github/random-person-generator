import type { PageContent } from "@/lib/content";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import ProfileTool from "./ProfileTool";

type Section = PageContent["sections"][number];
type FaqQA = { question: string; answer: string };

function faqItems(content: PageContent): FaqQA[] {
  const graph = ((content.schema as { "@graph"?: unknown[] })?.["@graph"] ?? []) as unknown[];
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

export default function RandomCharacterPage({ content }: { content: PageContent }) {
  const strings = uiStringsFor("en");
  const sections = content.sections.filter((s): s is Extract<Section, { title: string }> => "title" in s);
  const faq = faqItems(content);

  return (
    <>
      <SiteHeader route="/random-character-generator/" />
      <main id="main">
        <section className="rp-hero rp-section-tight">
          <div className="rp-shell">
            <h1 className="rp-hero-title">{content.h1}</h1>
            <p className="rp-hero-lede">{content.heroText}</p>
            <ProfileTool strings={strings} />
          </div>
        </section>

        {sections.map((section) => (
          <section key={section.id} id={section.id} className="rp-section">
            <div className="rp-shell">
              <h2>{section.title}</h2>
              {"items" in section ? (
                <ul className="rp-points">
                  {(section.items ?? []).map((item) => (
                    <li key={item.title}>
                      <strong>{item.title}</strong>
                      <Body text={item.body} />
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="rp-cols rp-cols-75">
                  <Body text={section.body} />
                </div>
              )}
            </div>
          </section>
        ))}

        {faq.length > 0 ? (
          <section id="faq" className="rp-section">
            <div className="rp-shell">
              <h2>Questions people ask</h2>
              <dl className="rp-faq">
                {faq.map((item) => (
                  <div key={item.question} className="rp-faq-item">
                    <dt>{item.question}</dt>
                    <dd>
                      <Body text={item.answer} />
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>
        ) : null}
      </main>
      <SiteFooter />
    </>
  );
}
