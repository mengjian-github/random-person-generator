import type { ReactNode } from "react";
import type { PageContent } from "@/lib/content";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";

type Section = PageContent["sections"][number];
type TitledSection = Extract<Section, { title: string }>;

const KNOWN_ROUTE = /\/(?:random-character-generator|character-name-generator|random-username-generator|compare|pricing)\//;
const ROUTE_SPLIT = /(\/(?:random-character-generator|character-name-generator|random-username-generator|compare|pricing)\/)/g;

function renderCopy(value: string, prefix = "c"): ReactNode[] {
  const text = String(value ?? "");
  const chunks = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\))/g);
  return chunks.flatMap((chunk, index): ReactNode[] => {
    const key = `${prefix}-${index}`;
    const bold = /^\*\*([^*]+)\*\*$/.exec(chunk);
    if (bold) return [<strong key={key}>{bold[1]}</strong>];
    const code = /^`([^`]+)`$/.exec(chunk);
    if (code) return [<code key={key}>{code[1]}</code>];
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(chunk);
    if (link) {
      const label = link[1];
      const href = link[2];
      if (href.startsWith("https://")) {
        return [<a key={key} href={href} data-prose-link="" rel="nofollow noopener" target="_blank">{label}</a>];
      }
      return [<a key={key} href={href} data-prose-link="">{label}</a>];
    }
    return chunk.split(ROUTE_SPLIT).map((part, partIndex) =>
      KNOWN_ROUTE.test(part) && part.startsWith("/") && part.endsWith("/") ? (
        <a key={`${key}-${partIndex}`} href={part} data-prose-link="">{part}</a>
      ) : (
        part
      ),
    );
  });
}

function splitRow(line: string): string[] {
  return line.replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => cell.trim());
}

function PipeTable({ lines }: { lines: string[] }) {
  const header = splitRow(lines[0]);
  const bodyLines = lines.filter((line, index) => index > 0 && !/^\|[\s:|-]+\|$/.test(line));
  return (
    <div className="rp-table-wrap ss-scroll" role="region" aria-label="Scrollable table" tabIndex={0}>
      <table className="rp-table">
        <thead>
          <tr>
            {header.map((cell, index) => (
              <th key={index} scope="col">{renderCopy(cell, `th-${index}`)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {bodyLines.map((line, rowIndex) => {
            const cells = splitRow(line);
            return (
              <tr key={rowIndex}>
                {cells.map((cell, cellIndex) =>
                  cellIndex === 0 ? (
                    <th key={cellIndex} scope="row">{renderCopy(cell, `rh-${rowIndex}`)}</th>
                  ) : (
                    <td key={cellIndex}>{renderCopy(cell, `td-${rowIndex}-${cellIndex}`)}</td>
                  ),
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Body({ text }: { text: string }) {
  const blocks = String(text ?? "")
    .split(/\n\n+/)
    .map((block) => block.trim())
    .filter(Boolean);
  return (
    <>
      {blocks.map((block, index) => {
        const lines = block.split("\n").map((line) => line.trim()).filter(Boolean);
        if (lines.length >= 2 && lines.every((line) => line.startsWith("|") && line.endsWith("|"))) {
          return <PipeTable key={index} lines={lines} />;
        }
        return <p key={index}>{renderCopy(block, `blk-${index}`)}</p>;
      })}
    </>
  );
}

export default function ComparePage({ content }: { content: PageContent }) {
  const sections = content.sections.filter((s): s is TitledSection => "title" in s);
  const faq = content.faq ?? [];
  const ctas = content.ctas ?? [];
  let altIndex = 0;

  return (
    <>
      <SiteHeader route="/compare/" />
      <main id="main">
        <section className="rp-hero rp-section-tight">
          <div className="rp-shell">
            <h1 className="rp-hero-title">{renderCopy(content.h1, "h1")}</h1>
            {content.heroText ? <p className="rp-hero-lede">{renderCopy(content.heroText, "lede")}</p> : null}
            {ctas.length > 0 ? (
              <div className="rp-hero-links">
                {ctas.map((cta) => (
                  <a
                    key={cta.href}
                    className={cta.primary ? "ss-primary rp-cta" : "rp-cta-link"}
                    href={cta.href}
                  >
                    {cta.label}
                  </a>
                ))}
              </div>
            ) : null}
          </div>
        </section>

        {sections.map((section) => {
          const className = altIndex % 2 === 1 ? "rp-section rp-section-alt" : "rp-section";
          altIndex += 1;
          return (
            <section key={section.id} id={section.id} className={className}>
              <div className="rp-shell">
                <h2>{renderCopy(section.title, `${section.id}-h`)}</h2>
                {section.body ? <Body text={section.body} /> : null}
                {section.items && section.items.length > 0 ? (
                  <ul className="rp-points">
                    {section.items.map((item, itemIndex) => (
                      <li key={item.title}>
                        <strong>{renderCopy(item.title, `${section.id}-i${itemIndex}`)}</strong>
                        <Body text={item.body} />
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </section>
          );
        })}

        {faq.length > 0 ? (
          <section id="faq" className="rp-section">
            <div className="rp-shell">
              <h2>Questions people ask</h2>
              <div className="rp-faq">
                {faq.map((item) => (
                  <details key={item.question} className="rp-faq-item" open>
                    <summary>{item.question}</summary>
                    <Body text={item.answer} />
                  </details>
                ))}
              </div>
              <p className="rp-closing-entry">
                Ready to see the checked card yourself?{" "}
                <a href="/#tool">Open the generator with seed harbour-14</a>.
              </p>
              <p className="rp-closing-entry">
                Writing a character by hand? The{" "}
                <a href="/character-profile-template/">character profile template</a> gives the
                blank sheet to copy and the harbour-14 card filled in.
              </p>
              <p className="rp-closing-entry">
                Keep comparing on the tool pages: try the{" "}
                <a href="/random-character-generator/">random character generator</a>{" "}
                for seeds and profile cards, or the{" "}
                <a href="/character-name-generator/">character name generator</a>{" "}
                when you only need names.
              </p>
            </div>
          </section>
        ) : null}
      </main>
      <SiteFooter />
    </>
  );
}
