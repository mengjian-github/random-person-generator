// Shared document layout for the legal pages (privacy, terms, cookies,
// refund): a page head with the h1 and lead, then each approved section in
// content order as prose. Legal pages are documents, so they share one
// layout; every other page on this site is composed on its own.

import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";

type Cta = { label: string; href: string; primary?: boolean };
type Item = { title: string; body: string };
type Section = { id: string; title?: string; body?: string; items?: Item[] };
type Doc = {
  h1: string;
  heroText?: string;
  ctas?: Cta[];
  sections: Section[];
};

// Approved copy carries occasional markdown-style links; render the common
// [label](href) form as anchors, everything else as plain text.
export function MarkdownBody({ text, className }: { text: string; className?: string }) {
  const parts = text.split(/(\[[^\]]+\]\([^)]+\))/g);
  return (
    <p className={className}>
      {parts.map((part, i) => {
        const match = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
        if (match) {
          return (
            <Link key={i} href={match[2]}>
              {match[1]}
            </Link>
          );
        }
        return part;
      })}
    </p>
  );
}

export default function LegalDoc({ doc, route }: { doc: Doc; route: string }) {
  return (
    <>
      <SiteHeader route={route} />
      <main id="main">
        <div className="rp-shell page-head rp-doc-head">
          <h1>{doc.h1}</h1>
          {doc.heroText ? <MarkdownBody text={doc.heroText} className="rp-lede" /> : null}
          {doc.ctas?.length ? (
            <div className="rp-hero-links">
              {doc.ctas.map((cta) =>
                cta.primary ? (
                  <Link key={cta.label} className="rp-btn rp-btn-primary" href={cta.href}>
                    {cta.label}
                  </Link>
                ) : (
                  <Link key={cta.label} className="rp-cta-link" href={cta.href}>
                    {cta.label}
                  </Link>
                ),
              )}
            </div>
          ) : null}
        </div>
        <div className="rp-shell rp-doc-body">
          {doc.sections.map((section) => (
            <section key={section.id} id={section.id} className="prose-block">
              {section.title ? <h2>{section.title}</h2> : null}
              {section.body ? <MarkdownBody text={section.body} /> : null}
              {section.items?.length ? (
                <ul className="rp-list">
                  {section.items.map((item) => (
                    <li key={item.title}>
                      <strong>{item.title}</strong> — {item.body}
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ))}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

export type { Doc as LegalDocData };
