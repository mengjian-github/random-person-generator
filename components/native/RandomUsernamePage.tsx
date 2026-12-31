import type { PageContent } from "@/lib/content";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import UsernameTool from "./UsernameTool";

type Section = PageContent["sections"][number];
type FaqQA = { question: string; answer: string };

function faqItems(content: PageContent): FaqQA[] {
  const faq = (content as { faq?: FaqQA[] }).faq ?? [];
  return faq;
}

// The approved copy carries occasional markdown-style links; render the
// common [label](href) form as anchors, everything else as plain text.
function Body({ text }: { text: string }) {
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

// Keep every sentence and inline link intact when a long section is one block.
function paragraphs(text: string): string[] {
  if (text.length < 560) return [text];
  const parts: string[] = [];
  let line = "";
  for (const chunk of text.split(/\s+(?=[A-Z])/)) {
    if (line.length >= 290 && /[.!?]$/.test(line)) {
      parts.push(line);
      line = "";
    }
    line += (line ? " " : "") + chunk;
  }
  if (line.length < 115 && parts.length) parts[parts.length - 1] += " " + line;
  else parts.push(line);
  return parts;
}

export default function RandomUsernamePage({ content }: { content: PageContent }) {
  const sections = content.sections.filter((s): s is Extract<Section, { title: string }> => "title" in s);
  const faq = faqItems(content);

  return (
    <>
      <SiteHeader route="/random-username-generator/" />
      <main className="rp-name-page" id="main">
        <section className="rp-hero rp-section-tight">
          <div className="rp-shell">
            <h1 className="rp-hero-title">{content.h1}</h1>
            <UsernameTool />
            <p className="rp-hero-lede">{renderCopy(content.heroText)}</p>
          </div>
        </section>

        {sections.map((section) => (
          <section key={section.id} id={section.id} className="rp-section">
            <div className="rp-shell">
              <h2>{section.title}</h2>
              {section.items?.length ? (
                <>
                  {section.body ? (
                    <div className="rp-reading">
                      {paragraphs(section.body).map((text, i) => <Body key={i} text={text} />)}
                    </div>
                  ) : null}
                  <ul className="rp-points">
                  {(section.items ?? []).map((item) => (
                    <li key={item.title}>
                      <strong>{item.title}</strong>
                      <Body text={item.body} />
                    </li>
                  ))}
                  </ul>
                </>
              ) : (
                <div className="rp-reading">
                  {paragraphs(section.body).map((text, i) => <Body key={i} text={text} />)}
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

        <section className="rp-section rp-section-tight">
          <div className="rp-shell">
            <p className="rp-closing">
              Building the whole character, not just the handle? The <a href="/character-profile-template/">character profile template</a> gives a fillable sheet and a filled example.
            </p>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
