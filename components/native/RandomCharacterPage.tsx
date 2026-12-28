import type { PageContent, PageTable } from "@/lib/content";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import ProfileTool from "./ProfileTool";
import ProfileExample from "./ProfileExample";

type Section = PageContent["sections"][number];
type TitledSection = Extract<Section, { title: string }>;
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
                cellIndex === 0 ? <th key={cellIndex} scope="row">{cell}</th> : <td key={cellIndex}>{cell}</td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Top-level h2 sections in the exact order the page promises; the smaller
// supporting blocks render as h3 sub-sections inside their parent h2 block so
// the page's h2 outline stays clean and ordered.
const PAGE_ORDER: { id: string; subs?: string[] }[] = [
  { id: "what-a-profile-includes" },
  { id: "worked-example", subs: ["worked-example-steps", "worked-example-verify"] },
  { id: "fiction-tabletop-mockups", subs: ["writers-and-gamemasters"] },
  { id: "seeds" },
  { id: "exports" },
  { id: "limits" },
  { id: "closing" },
];

function SectionContent({ section }: { section: TitledSection }) {
  return (
    <>
      {section.body ? <Body text={section.body} /> : null}
      {section.table ? <Table table={section.table} /> : null}
      {section.id === "worked-example" ? <ProfileExample /> : null}
      {section.items && section.items.length > 0 ? (
        <ul className="rp-points">
          {section.items.map((item) => (
            <li key={item.title}>
              <strong>{item.title}</strong>
              <Body text={item.body} />
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}

export default function RandomCharacterPage({ content }: { content: PageContent }) {
  const strings = uiStringsFor("en");
  const sections = content.sections.filter((s): s is TitledSection => "title" in s);
  const byId = Object.fromEntries(sections.map((s) => [s.id, s])) as Record<string, TitledSection>;
  const faq = faqItems(content);
  const heroHint = (content as PageContent & { heroHint?: string }).heroHint;
  let altIndex = 0;

  return (
    <>
      <SiteHeader route="/random-character-generator/" />
      <main id="main">
        <section className="rp-hero rp-section-tight">
          <div className="rp-shell">
            <h1 className="rp-hero-title">{content.h1}</h1>
            {heroHint ? <p className="rp-hero-hint">{heroHint}</p> : null}
            <ProfileTool strings={strings} />
            <p className="rp-hero-lede">{renderCopy(content.heroText)}</p>
          </div>
        </section>

        {PAGE_ORDER.map(({ id, subs }) => {
          const section = byId[id];
          if (!section) return null;
          const className = altIndex % 2 === 1 ? "rp-section rp-section-alt" : "rp-section";
          altIndex += 1;
          const subSections = (subs ?? []).map((subId) => byId[subId]).filter(Boolean);
          return (
            <section key={section.id} id={section.id} className={className}>
              <div className="rp-shell">
                <h2>{section.title}</h2>
                <SectionContent section={section} />
                {subSections.map((sub) => (
                  <div key={sub.id} id={sub.id} className="rp-subsection">
                    <h3>{sub.title}</h3>
                    <SectionContent section={sub} />
                  </div>
                ))}
                {id === "closing" ? (
                  <>
                    <p className="rp-closing-action">
                      <a className="rp-cta" href="#tool">Generate a character</a>
                    </p>
                    <p className="rp-closing-entry">
                      Only need a handle — for a login, a mock-up or a pen name? The{" "}
                      <a href="/random-username-generator/">Random Username Generator</a> composes a
                      readable username from the same seeded engine, reproducible from its seed.
                    </p>
                    <p className="rp-closing-entry">
                      Deciding between an illustrated avatar and a photo face tool?{" "}
                      <a href="/compare/">Random Person Generator vs Fake Face Generator</a> compares
                      what each one actually returns.
                    </p>
                  </>
                ) : null}
              </div>
            </section>
          );
        })}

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
              <p className="rp-closing-entry">
                Ready to build a cast? <a href="#tool">Generate a character</a> with your own seed above.
              </p>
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
