import contact from "@/content/contact.json";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import ContactForm from "./ContactForm";

type Section = (typeof contact)["sections"][number];

function Body({ text }: { text: string }) {
  const parts = text.split(/(\[[^\]]+\]\([^)]+\))/g);
  return (
    <p>
      {parts.map((part, i) => {
        const match = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
        if (match) return <a key={i} href={match[2]}>{match[1]}</a>;
        return part;
      })}
    </p>
  );
}

export default function ContactPage() {
  const byId = Object.fromEntries(contact.sections.map((s) => [s.id, s])) as Record<string, Section>;

  return (
    <>
      <SiteHeader route="/contact/" />
      <main id="main">
        <section className="rp-section-tight">
          <div className="rp-shell page-head">
            <h1>{contact.h1}</h1>
            <p className="rp-lede">{contact.heroText}</p>
          </div>
        </section>

        {/* The form is where the eye lands: message first, guidance beside it. */}
        <section className="rp-section rp-section-tight">
          <div className="rp-shell rp-cols rp-cols-75">
            <div>
              <h2>Write to us</h2>
              <ContactForm />
            </div>
            <aside id="what-to-write" className="rp-aside rp-anchor">
              <h3>{byId["what-to-write"]?.title}</h3>
              <Body text={byId["what-to-write"]?.body} />
              <ul className="rp-points">
                {(byId["what-to-write"]?.items ?? []).map((item) => (
                  <li key={item.title}>
                    <strong>{item.title}</strong>
                    <Body text={item.body} />
                  </li>
                ))}
              </ul>
            </aside>
          </div>
        </section>

        {(["what-to-include", "what-we-cannot-help-with"] as const).map((id) => {
          const section = byId[id];
          if (!section) return null;
          return (
            <section key={section.id} id={section.id} className="rp-section">
              <div className="rp-shell rp-prose-block">
                <h2>{section.title}</h2>
                <Body text={section.body} />
              </div>
            </section>
          );
        })}

        {(() => {
          const faq = (contact as { faq?: { question: string; answer: string }[] }).faq ?? [];
          if (faq.length === 0) return null;
          return (
            <section id="faq" className="rp-section rp-section-alt">
              <div className="rp-shell rp-prose-block">
                <h2>Questions about this form</h2>
                <dl className="rp-faq">
                  {faq.map((item) => (
                    <div key={item.question} className="rp-faq-item">
                      <dt>{item.question}</dt>
                      <dd><Body text={item.answer} /></dd>
                    </div>
                  ))}
                </dl>
              </div>
            </section>
          );
        })()}

        <section className="rp-closing">
          <div className="rp-shell rp-closing-inner">
            {contact.ctas.map((cta) =>
              cta.primary ? (
                <a key={cta.label} className="ss-primary rp-cta" href={cta.href}>{cta.label}</a>
              ) : (
                <a key={cta.label} className="rp-cta-link" href={cta.href}>{cta.label}</a>
              ),
            )}
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
