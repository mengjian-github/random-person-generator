import type { PageContent, PageTable } from "@/lib/content";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import CharacterNameTool from "./CharacterNameTool";
import CharacterNameExample from "./CharacterNameExample";

type Section = PageContent["sections"][number];
type SectionTable = PageTable;

function Table({ table }: { table: SectionTable }) {
  return (
    <div className="rp-table-wrap ss-scroll">
      <table className="rp-table">
        {table.caption ? <caption>{table.caption}</caption> : null}
        <thead>
          <tr>
            {table.columns.map((column) => (
              <th key={column} scope="col">{column}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, index) => (
            <tr key={index}>
              {row.cells.map((cell, cellIndex) =>
                cellIndex === 0 ? <th key={cellIndex} scope="row">{cell}</th> : <td key={cellIndex}>{renderCopy(cell)}</td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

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
  // Approved copy carries markdown-style links and paragraph breaks; render
  // [label](href) as anchors and split on blank lines into paragraphs.
  const paragraphs = String(text ?? "")
    .split(/\n\n+/)
    .filter((part) => part.trim().length > 0);
  return (
    <>
      {paragraphs.map((paragraph, index) => (
        <p key={index}>{renderCopy(paragraph)}</p>
      ))}
    </>
  );
}

export default function CharacterNamePage({ content }: { content: PageContent }) {
  const sections = content.sections.filter((s): s is Extract<Section, { title: string }> => "title" in s);
  const faq = faqItems(content);

  return (
    <>
      <SiteHeader route="/character-name-generator/" />
      <main className="rp-name-page" id="main">
        <section className="rp-hero rp-section-tight">
          <div className="rp-shell">
            <h1 className="rp-hero-title">{content.h1}</h1>
            {/* One short hint after the H1, then the tool (rework decision). */}
            <p className="rp-hero-hint">{renderCopy(content.heroText)}</p>
            <div id="tool">
              <CharacterNameTool />
              <CharacterNameExample />
            </div>
          </div>
        </section>

        {sections.map((section) => (
          <section key={section.id} id={section.id} className="rp-section">
            <div className="rp-shell">
              <h2>{section.title}</h2>
              {section.body ? (
                <div className="rp-reading">
                  <Body text={section.body} />
                </div>
              ) : null}
              {section.table ? <Table table={section.table} /> : null}
              {section.items?.length ? (
                <ul className="rp-points">
                  {(section.items ?? []).map((item) => (
                    <li key={item.title}>
                      <strong>{item.title}</strong>
                      <Body text={item.body} />
                    </li>
                  ))}
                </ul>
              ) : null}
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

        {/* One short closing section whose action links back to the tool. */}
        <section className="rp-section rp-section-tight">
          <div className="rp-shell">
            <p className="rp-closing">
              Ready to build your cast? <a href="#tool">Generate character names</a> — a batch of up to ten is one press away.
            </p>
            <p className="rp-closing">
              Need the full profile that goes with the name? <a href="/compare/">Random Person Generator vs Fake Face Generator</a> shows what a complete card adds.
            </p>
          </div>
        </section>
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
