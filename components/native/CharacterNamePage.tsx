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

export default function CharacterNamePage({ content }: { content: PageContent }) {
  const strings = uiStringsFor("en");
  const sections = content.sections.filter((s): s is Extract<Section, { title: string }> => "title" in s);
  const faq = faqItems(content);

  return (
    <>
      <SiteHeader route="/character-name-generator/" />
      <main className="rp-name-page" id="main">
        <section className="rp-hero rp-section-tight">
          <div className="rp-shell">
            <h1 className="rp-hero-title">{content.h1}</h1>
            <ProfileTool strings={strings} />
            {/* The lede belongs under the tool (post-launch finding). */}
            <p className="rp-hero-lede">{renderCopy(content.heroText)}</p>
          </div>
        </section>

        {sections.map((section) => (
          <section key={section.id} id={section.id} className="rp-section">
            <div className="rp-shell">
              <h2>{section.title}</h2>
              {section.items?.length ? (
                <ul className="rp-points">
                  {(section.items ?? []).map((item) => (
                    <li key={item.title}>
                      <strong>{item.title}</strong>
                      <Body text={item.body} />
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="rp-reading">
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


function renderCopy(value: string) {
  const text = String(value ?? "");
  const chunks = text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g);
  return chunks.map((chunk, index) => {
    const bold = /^\*\*([^*]+)\*\*$/.exec(chunk);
    if (bold) return <strong key={index}>{bold[1]}</strong>;
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(chunk);
    if (!link) return chunk;
    const label = link[1];
    const href = link[2];
    if (href.startsWith("https://")) {
      return <a key={index} href={href} data-prose-link="" rel="nofollow noopener" target="_blank">{label}</a>;
    }
    return <a key={index} href={href} data-prose-link="">{label}</a>;
  });
}
