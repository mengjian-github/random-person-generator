import type { PageContent } from "@/lib/content";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import ProfileTool from "./ProfileTool";

type Section = PageContent["sections"][number];

// /random-username-generator/ renders the approved copy in
// content/random-username-generator.json as it is, on the same family layout
// as /character-name-generator/: the same header, footer, hero with the shared
// generator card, sections and FAQ. The only additions are structural.
export default function UsernamePage({ content }: { content: PageContent }) {
  const sections = content.sections.filter((s): s is Extract<Section, { title: string }> => "title" in s);
  const faq = faqItems(content);

  return (
    <>
      <SiteHeader route="/random-username-generator/" />
      <main id="main">
        <section className="rp-hero rp-section-tight">
          <div className="rp-shell">
            <h1 className="rp-hero-title">{content.h1}</h1>
            <ProfileTool strings={uiStringsFor("en")} />
            <p className="rp-hero-lede">{renderCopy(content.heroText)}</p>
          </div>
        </section>

        {sections.map((section) => (
          <section key={section.id} id={section.id} className="rp-section">
            <div className="rp-shell">
              <h2>{section.title}</h2>
              <div className="rp-cols rp-cols-75">
                <Blocks text={section.body} />
              </div>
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

function faqItems(content: PageContent): { question: string; answer: string }[] {
  const raw = content.faq;
  if (Array.isArray(raw)) {
    return (raw as { question?: unknown; answer?: unknown }[]).map((item) => ({
      question: String(item.question ?? ""),
      answer: String(item.answer ?? ""),
    }));
  }
  const graph = ((content.schema as { "@graph"?: unknown[] })?.["@graph"] ?? []) as unknown[];
  const faqNode = graph.find((node) => (node as { "@type"?: string })["@type"] === "FAQPage") as
    | { mainEntity?: { name?: string; acceptedAnswer?: { text?: string } }[] }
    | undefined;
  return (faqNode?.mainEntity ?? []).map((q) => ({
    question: q.name ?? "",
    answer: q.acceptedAnswer?.text ?? "",
  }));
}

// Inline copy: the approved text carries **bold**, `code` and [label](href).
function inline(text: string, keyBase: string) {
  const chunks = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\))/g);
  return chunks.map((chunk, index) => {
    const key = `${keyBase}-${index}`;
    const bold = /^\*\*([^*]+)\*\*$/.exec(chunk);
    if (bold) return <strong key={key}>{bold[1]}</strong>;
    const code = /^`([^`]+)`$/.exec(chunk);
    if (code) return <code key={key}>{code[1]}</code>;
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(chunk);
    if (link) return <a key={key} href={link[2]}>{link[1]}</a>;
    return chunk;
  });
}

// Block copy: paragraphs separated by blank lines, plus "- " bullets and
// "1. " numbered steps where the approved copy uses them.
function Blocks({ text }: { text: string }) {
  const blocks = String(text ?? "").split(/\n\n+/);
  return (
    <>
      {blocks.map((block, i) => {
        const lines = block.split("\n").filter((line) => line.trim() !== "");
        if (lines.length > 1 && lines.every((line) => /^- /.test(line.trim()))) {
          return (
            <ul key={i} className="rp-points">
              {lines.map((line, j) => (
                <li key={j}>{inline(line.trim().replace(/^- /, ""), `${i}-${j}`)}</li>
              ))}
            </ul>
          );
        }
        const ordered = lines.length > 1 && lines.every((line) => /^\d+\. /.test(line.trim()));
        if (ordered) {
          return (
            <ol key={i}>
              {lines.map((line, j) => (
                <li key={j}>{inline(line.trim().replace(/^\d+\. /, ""), `${i}-${j}`)}</li>
              ))}
            </ol>
          );
        }
        return <Body key={i} text={block} />;
      })}
    </>
  );
}

function Body({ text }: { text: string }) {
  return <p>{inline(String(text ?? ""), "b")}</p>;
}

