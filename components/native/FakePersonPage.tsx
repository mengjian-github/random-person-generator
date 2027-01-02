"use client";

// The /fake-person-generator landing page. The worked example is not copy:
// it runs the site's real profile engine (lib/profile-card.ts) live on a
// fixed seed and verifies the run by generating the same seed twice and
// comparing the results, so the fields shown always match what the home
// tool returns for that seed. The seed differs from the homepage examples
// (harbour-14 in the worked example, arrivals-desk-01 in the tool).

import { useMemo } from "react";
import type { PageContent } from "@/lib/content";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { generateProfiles, type Profile } from "@/lib/profile-card";

const EXAMPLE_SEED = "paperclip-31";

function svgDataUri(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

// Render the copy's common [label](href) form as anchors; anything else as
// plain text, matching the other pages' prose handling.
function Body({ text }: { text: string }) {
  const blocks = String(text ?? "").split(/\n\n+/);
  return (
    <>
      {blocks.map((block, bi) => {
        const parts = block.split(/(\[[^\]]+\]\([^)\s]+\))/g);
        return (
          <p key={bi}>
            {parts.map((part, i) => {
              const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part);
              if (!link) return part;
              return (
                <a key={i} href={link[2]} data-prose-link="">
                  {link[1]}
                </a>
              );
            })}
          </p>
        );
      })}
    </>
  );
}

function ExampleCard({ profile }: { profile: Profile }) {
  return (
    <article className="rp-card">
      <div className="rp-card-avatar" aria-hidden="true">
        <img
          className="rp-avatar-img"
          src={svgDataUri(profile.avatar_svg)}
          alt=""
          width={128}
          height={128}
        />
      </div>
      <div className="rp-card-body">
        <p className="rp-card-name">{profile.name}</p>
        <p className="rp-card-meta">
          {profile.age_band}, {profile.occupation}
        </p>
        <ul className="rp-chips">
          {profile.interests.map((interest) => (
            <li key={interest} className="rp-chip">
              {interest}
            </li>
          ))}
        </ul>
        <p className="rp-card-bio">{profile.bio}</p>
        <p className="rp-card-fine">
          {profile.email} — ID {profile.id} — seed {profile.seed}
        </p>
      </div>
    </article>
  );
}

export default function FakePersonPage({ content }: { content: PageContent }) {
  const sections = content.sections.filter(
    (s): s is Extract<PageContent["sections"][number], { title: string }> => "title" in s,
  );

  // Real engine run on the page's own seed, checked by a second run.
  const { profile, verified } = useMemo(() => {
    const a = generateProfiles(EXAMPLE_SEED, 1);
    const b = generateProfiles(EXAMPLE_SEED, 1);
    return {
      profile: a[0],
      verified: JSON.stringify(a) === JSON.stringify(b),
    };
  }, []);

  return (
    <>
      <SiteHeader route="/fake-person-generator/" />
      <main id="main">
        <section className="rp-hero rp-section-tight">
          <div className="rp-shell">
            <h1 className="rp-hero-title">{content.h1}</h1>
            {content.heroText ? <p className="rp-hero-lede">{content.heroText}</p> : null}
            <div className="rp-hero-links">
              <a className="ss-primary rp-cta" href="/#tool">
                Open the generator
              </a>
            </div>
          </div>
        </section>

        {sections.map((section) => (
          <section
            key={section.id}
            id={section.id}
            className={section.id === "worked-example" ? "rp-section rp-section-alt" : "rp-section"}
          >
            <div className="rp-shell">
              <h2>{section.title}</h2>
              {section.body ? (
                <div className="rp-reading">
                  <Body text={section.body} />
                </div>
              ) : null}
              {section.id === "worked-example" ? (
                <div className="rp-example" data-example="fake-person">
                  <ExampleCard profile={profile} />
                  <p className="rp-verified" data-example-verified={verified ? "yes" : "no"}>
                    {verified
                      ? `Checked: the engine ran the seed "${EXAMPLE_SEED}" twice and returned the same person both times — ${profile.name}, ${profile.age_band}, ${profile.occupation}, ${profile.email}, with the illustrated avatar above. Type the same seed into the home tool and these fields come back identically.`
                      : "The two runs did not match — reload the page to verify the example again."}
                  </p>
                </div>
              ) : null}
              {section.id === "limits" && section.items?.length ? (
                <ul className="rp-points">
                  {section.items.map((item) => (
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

        {content.faq && content.faq.length > 0 ? (
          <section id="faq" className="rp-section">
            <div className="rp-shell">
              <h2>Questions people ask</h2>
              <dl className="rp-faq">
                {content.faq.map((item) => (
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
              Ready for your card? <a href="/#tool">Open the generator</a>, type any seed, and the
              same fake person comes back every time.
            </p>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
