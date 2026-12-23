import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import content from "@/content/character-name-generator.json";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";

type Section = (typeof content)["sections"][number];
type Item = { title: string; body: string };
type Faq = { question: string; answer: string };
type Cta = { label: string; href: string; primary: boolean };

type Style = "classic" | "modern" | "fantasy" | "literary";
type Tone = "nordic" | "slavic" | "mediterranean" | "celtic" | "east-asian" | "west-african" | "arabic" | "anglo";

const STYLE_OPTIONS: { value: Style; label: string }[] = [
  { value: "classic", label: "Classic" },
  { value: "modern", label: "Modern" },
  { value: "fantasy", label: "Fantasy" },
  { value: "literary", label: "Literary" },
];

const TONE_OPTIONS: { value: Tone; label: string }[] = [
  { value: "nordic", label: "Nordic" },
  { value: "slavic", label: "Slavic" },
  { value: "mediterranean", label: "Mediterranean" },
  { value: "celtic", label: "Celtic" },
  { value: "east-asian", label: "East Asian" },
  { value: "west-african", label: "West African" },
  { value: "arabic", label: "Arabic" },
  { value: "anglo", label: "Anglo" },
];

type NameEntry = { name: string; style: Style; tone: Tone; syllables: number };

const GIVEN_NAMES: NameEntry[] = [
  // classic
  { name: "Anders", style: "classic", tone: "nordic", syllables: 2 },
  { name: "Sigrid", style: "classic", tone: "nordic", syllables: 2 },
  { name: "Ingrid", style: "classic", tone: "nordic", syllables: 2 },
  { name: "Lars", style: "classic", tone: "nordic", syllables: 1 },
  { name: "Runa", style: "classic", tone: "nordic", syllables: 2 },
  { name: "Emeric", style: "classic", tone: "slavic", syllables: 3 },
  { name: "Petra", style: "classic", tone: "slavic", syllables: 2 },
  { name: "Dario", style: "classic", tone: "mediterranean", syllables: 3 },
  { name: "Lucia", style: "classic", tone: "mediterranean", syllables: 3 },
  { name: "Declan", style: "classic", tone: "celtic", syllables: 2 },
  { name: "Bronwen", style: "classic", tone: "celtic", syllables: 2 },
  { name: "Hana", style: "classic", tone: "east-asian", syllables: 2 },
  { name: "Kenji", style: "classic", tone: "east-asian", syllables: 2 },
  { name: "Kofi", style: "classic", tone: "west-african", syllables: 2 },
  { name: "Amara", style: "classic", tone: "west-african", syllables: 3 },
  { name: "Nadim", style: "classic", tone: "arabic", syllables: 2 },
  { name: "Leila", style: "classic", tone: "arabic", syllables: 2 },
  { name: "Edmund", style: "classic", tone: "anglo", syllables: 2 },
  { name: "Clara", style: "classic", tone: "anglo", syllables: 2 },
  // modern
  { name: "Runa", style: "modern", tone: "nordic", syllables: 2 },
  { name: "Emil", style: "modern", tone: "nordic", syllables: 2 },
  { name: "Zara", style: "modern", tone: "slavic", syllables: 2 },
  { name: "Ivo", style: "modern", tone: "slavic", syllables: 2 },
  { name: "Nico", style: "modern", tone: "mediterranean", syllables: 2 },
  { name: "Elena", style: "modern", tone: "mediterranean", syllables: 3 },
  { name: "Ciaran", style: "modern", tone: "celtic", syllables: 2 },
  { name: "Maeve", style: "modern", tone: "celtic", syllables: 1 },
  { name: "Mei", style: "modern", tone: "east-asian", syllables: 1 },
  { name: "Sora", style: "modern", tone: "east-asian", syllables: 2 },
  { name: "Ada", style: "modern", tone: "west-african", syllables: 2 },
  { name: "Chidi", style: "modern", tone: "west-african", syllables: 2 },
  { name: "Rami", style: "modern", tone: "arabic", syllables: 2 },
  { name: "Noor", style: "modern", tone: "arabic", syllables: 1 },
  { name: "Sasha", style: "modern", tone: "anglo", syllables: 2 },
  { name: "Robin", style: "modern", tone: "anglo", syllables: 2 },
  // fantasy
  { name: "Freydis", style: "fantasy", tone: "nordic", syllables: 3 },
  { name: "Torvald", style: "fantasy", tone: "nordic", syllables: 2 },
  { name: "Vanya", style: "fantasy", tone: "slavic", syllables: 3 },
  { name: "Kazimir", style: "fantasy", tone: "slavic", syllables: 3 },
  { name: "Isolde", style: "fantasy", tone: "mediterranean", syllables: 3 },
  { name: "Theron", style: "fantasy", tone: "mediterranean", syllables: 2 },
  { name: "Aisling", style: "fantasy", tone: "celtic", syllables: 2 },
  { name: "Bran", style: "fantasy", tone: "celtic", syllables: 1 },
  { name: "Ren", style: "fantasy", tone: "east-asian", syllables: 1 },
  { name: "Akira", style: "fantasy", tone: "east-asian", syllables: 3 },
  { name: "Sable", style: "fantasy", tone: "west-african", syllables: 2 },
  { name: "Osei", style: "fantasy", tone: "west-african", syllables: 2 },
  { name: "Zahra", style: "fantasy", tone: "arabic", syllables: 2 },
  { name: "Kareem", style: "fantasy", tone: "arabic", syllables: 2 },
  { name: "Wren", style: "fantasy", tone: "anglo", syllables: 1 },
  { name: "Rowan", style: "fantasy", tone: "anglo", syllables: 2 },
  // literary
  { name: "Ingrid", style: "literary", tone: "nordic", syllables: 2 },
  { name: "Halvor", style: "literary", tone: "nordic", syllables: 2 },
  { name: "Sigrid", style: "literary", tone: "slavic", syllables: 2 },
  { name: "Lidia", style: "literary", tone: "slavic", syllables: 3 },
  { name: "Petra", style: "literary", tone: "mediterranean", syllables: 2 },
  { name: "Marco", style: "literary", tone: "mediterranean", syllables: 2 },
  { name: "Sorley", style: "literary", tone: "celtic", syllables: 2 },
  { name: "Niamh", style: "literary", tone: "celtic", syllables: 1 },
  { name: "Hana", style: "literary", tone: "east-asian", syllables: 2 },
  { name: "Yuna", style: "literary", tone: "east-asian", syllables: 2 },
  { name: "Emil", style: "literary", tone: "west-african", syllables: 2 },
  { name: "Zola", style: "literary", tone: "west-african", syllables: 2 },
  { name: "Hana", style: "literary", tone: "arabic", syllables: 2 },
  { name: "Samir", style: "literary", tone: "arabic", syllables: 2 },
  { name: "Hana", style: "literary", tone: "anglo", syllables: 2 },
  { name: "Sorrell", style: "literary", tone: "anglo", syllables: 2 },
];

const SURNAMES: NameEntry[] = [
  { name: "Halvorsen", style: "classic", tone: "nordic", syllables: 3 },
  { name: "Aalberg", style: "classic", tone: "nordic", syllables: 2 },
  { name: "Ellingsen", style: "classic", tone: "nordic", syllables: 3 },
  { name: "Bakke", style: "classic", tone: "nordic", syllables: 2 },
  { name: "Nordvik", style: "classic", tone: "nordic", syllables: 3 },
  { name: "Kvam", style: "classic", tone: "nordic", syllables: 1 },
  { name: "Lindqvist", style: "classic", tone: "slavic", syllables: 3 },
  { name: "Volkov", style: "classic", tone: "slavic", syllables: 2 },
  { name: "Sorrell", style: "classic", tone: "slavic", syllables: 2 },
  { name: "Marchetti", style: "classic", tone: "mediterranean", syllables: 4 },
  { name: "Ferrari", style: "classic", tone: "mediterranean", syllables: 3 },
  { name: "Duffy", style: "classic", tone: "celtic", syllables: 2 },
  { name: "Kavanagh", style: "classic", tone: "celtic", syllables: 3 },
  { name: "Nakamura", style: "classic", tone: "east-asian", syllables: 4 },
  { name: "Sato", style: "classic", tone: "east-asian", syllables: 2 },
  { name: "Okafor", style: "classic", tone: "west-african", syllables: 3 },
  { name: "Diallo", style: "classic", tone: "west-african", syllables: 3 },
  { name: "Haddad", style: "classic", tone: "arabic", syllables: 2 },
  { name: "Nasser", style: "classic", tone: "arabic", syllables: 2 },
  { name: "Whitfield", style: "classic", tone: "anglo", syllables: 3 },
  { name: "Ashcroft", style: "classic", tone: "anglo", syllables: 2 },

  { name: "Vik", style: "modern", tone: "nordic", syllables: 1 },
  { name: "Sund", style: "modern", tone: "nordic", syllables: 1 },
  { name: "Petrov", style: "modern", tone: "slavic", syllables: 2 },
  { name: "Varga", style: "modern", tone: "slavic", syllables: 2 },
  { name: "Ricci", style: "modern", tone: "mediterranean", syllables: 2 },
  { name: "Bianchi", style: "modern", tone: "mediterranean", syllables: 3 },
  { name: "Gallagher", style: "modern", tone: "celtic", syllables: 3 },
  { name: "Doyle", style: "modern", tone: "celtic", syllables: 1 },
  { name: "Watanabe", style: "modern", tone: "east-asian", syllables: 4 },
  { name: "Ito", style: "modern", tone: "east-asian", syllables: 2 },
  { name: "Mensah", style: "modern", tone: "west-african", syllables: 2 },
  { name: "Adeyemi", style: "modern", tone: "west-african", syllables: 3 },
  { name: "Rahman", style: "modern", tone: "arabic", syllables: 2 },
  { name: "Salim", style: "modern", tone: "arabic", syllables: 2 },
  { name: "Hale", style: "modern", tone: "anglo", syllables: 1 },
  { name: "Morrison", style: "modern", tone: "anglo", syllables: 3 },

  { name: "Bjornsen", style: "fantasy", tone: "nordic", syllables: 3 },
  { name: "Storn", style: "fantasy", tone: "nordic", syllables: 1 },
  { name: "Morozov", style: "fantasy", tone: "slavic", syllables: 3 },
  { name: "Zdravko", style: "fantasy", tone: "slavic", syllables: 3 },
  { name: "Valente", style: "fantasy", tone: "mediterranean", syllables: 3 },
  { name: "Corvus", style: "fantasy", tone: "mediterranean", syllables: 2 },
  { name: "MacTire", style: "fantasy", tone: "celtic", syllables: 3 },
  { name: "Ruadh", style: "fantasy", tone: "celtic", syllables: 1 },
  { name: "Shirogane", style: "fantasy", tone: "east-asian", syllables: 4 },
  { name: "Takeshi", style: "fantasy", tone: "east-asian", syllables: 3 },
  { name: "Amadi", style: "fantasy", tone: "west-african", syllables: 3 },
  { name: "Kamau", style: "fantasy", tone: "west-african", syllables: 3 },
  { name: "Al-Fayed", style: "fantasy", tone: "arabic", syllables: 2 },
  { name: "Qadir", style: "fantasy", tone: "arabic", syllables: 2 },
  { name: "Thornbury", style: "fantasy", tone: "anglo", syllables: 3 },
  { name: "Ravencourt", style: "fantasy", tone: "anglo", syllables: 3 },

  { name: "Halvorsen", style: "literary", tone: "nordic", syllables: 3 },
  { name: "Lund", style: "literary", tone: "nordic", syllables: 1 },
  { name: "Marchenko", style: "literary", tone: "slavic", syllables: 3 },
  { name: "Dubois", style: "literary", tone: "slavic", syllables: 2 },
  { name: "Lindqvist", style: "literary", tone: "mediterranean", syllables: 3 },
  { name: "Vespucci", style: "literary", tone: "mediterranean", syllables: 3 },
  { name: "Kavanagh", style: "literary", tone: "celtic", syllables: 3 },
  { name: "Doyle", style: "literary", tone: "celtic", syllables: 1 },
  { name: "Nakamura", style: "literary", tone: "east-asian", syllables: 4 },
  { name: "Sorrell", style: "literary", tone: "east-asian", syllables: 2 },
  { name: "Okafor", style: "literary", tone: "west-african", syllables: 3 },
  { name: "Achebe", style: "literary", tone: "west-african", syllables: 3 },
  { name: "Haddad", style: "literary", tone: "arabic", syllables: 2 },
  { name: "Ferrari", style: "literary", tone: "arabic", syllables: 3 },
  { name: "Ellingsen", style: "literary", tone: "anglo", syllables: 3 },
  { name: "Ashcroft", style: "literary", tone: "anglo", syllables: 2 },
];

function hashSeed(value: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < value.length; i += 1) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Pairing = { given: string; surname: string; seed: string };

function drawPool(names: NameEntry[], style: Style, tone: Tone): NameEntry[] {
  let pool = names.filter((entry) => entry.style === style && entry.tone === tone);
  if (pool.length < 2) pool = names.filter((entry) => entry.style === style);
  if (pool.length < 2) pool = names.filter((entry) => entry.tone === tone);
  if (pool.length < 2) pool = names;
  return pool;
}

function drawPairings(style: Style, tone: Tone, count: number, seedString?: string): Pairing[] {
  const seed = seedString ?? `${Date.now()}-${Math.random()}`;
  const random = mulberry32(hashSeed(seed));
  const givenPool = drawPool(GIVEN_NAMES, style, tone);
  const surnamePool = drawPool(SURNAMES, style, tone);
  const pairs: Pairing[] = [];
  for (let i = 0; i < count; i += 1) {
    const given = givenPool[Math.floor(random() * givenPool.length)];
    // Syllable rhythm: pair a short given name with a longer surname.
    const target = given.syllables >= 2 ? 1 : 3;
    const ranked = [...surnamePool].sort(
      (a, b) => Math.abs(a.syllables - target) - Math.abs(b.syllables - target),
    );
    const top = ranked.slice(0, Math.max(3, Math.ceil(ranked.length / 2)));
    const surname = top[Math.floor(random() * top.length)];
    pairs.push({ given: given.name, surname: surname.name, seed });
  }
  return pairs;
}

function Body({ text }: { text: string }) {
  const paragraphs = text.split(/\n+/).filter(Boolean);
  return (
    <>
      {paragraphs.map((paragraph, i) => {
        const parts = paragraph.split(/(\[[^\]]+\]\([^)]+\))/g);
        return (
          <p key={i}>
            {parts.map((part, j) => {
              const match = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
              if (match) return <a key={j} href={match[2]}>{match[1]}</a>;
              return part;
            })}
          </p>
        );
      })}
    </>
  );
}

function ItemCard({ item }: { item: Item }) {
  return (
    <li className="rp-tile">
      <h3>{item.title}</h3>
      <Body text={item.body} />
    </li>
  );
}

type NameRowProps = {
  pair: Pairing;
  onCopy: (pair: Pairing) => void;
  copiedSeed: string | null;
};

function NameRow({ pair, onCopy, copiedSeed }: NameRowProps) {
  return (
    <li className="cng-name-row">
      <div className="cng-name-pair">
        <span className="cng-given">{pair.given}</span>
        <span className="cng-surname">{pair.surname}</span>
      </div>
      <div className="cng-name-meta">
        <span className="cng-seed">seed {pair.seed}</span>
        <button
          type="button"
          className="ss-secondary rp-copy-btn"
          onClick={() => onCopy(pair)}
        >
          {copiedSeed === pair.seed ? "Copied" : "Copy"}
        </button>
      </div>
    </li>
  );
}

function ToolPanel() {
  const [style, setStyle] = useState<Style>("literary");
  const [tone, setTone] = useState<Tone>("nordic");
  const [count, setCount] = useState(1);
  const [seed, setSeed] = useState<string | null>(null);
  const [pairs, setPairs] = useState<Pairing[]>([]);
  const [copiedSeed, setCopiedSeed] = useState<string | null>(null);
  const [allCopied, setAllCopied] = useState(false);
  const outputRef = useRef<HTMLDivElement>(null);

  const generate = useCallback(
    (nextStyle: Style, nextTone: Tone, nextCount: number, nextSeed?: string) => {
      const newSeed = nextSeed ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const drawn = drawPairings(nextStyle, nextTone, nextCount, newSeed);
      setSeed(newSeed);
      setPairs(drawn);
      setCopiedSeed(null);
      setAllCopied(false);
    },
    [],
  );

  const copyOne = useCallback((pair: Pairing) => {
    const text = `${pair.given} ${pair.surname}`;
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(text).then(() => {
        setCopiedSeed(pair.seed);
        window.setTimeout(() => setCopiedSeed(null), 1600);
      });
    }
  }, []);

  const copyAll = useCallback(() => {
    const text = pairs.map((p) => `${p.given} ${p.surname}`).join("\n");
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(text).then(() => {
        setAllCopied(true);
        window.setTimeout(() => setAllCopied(false), 1600);
      });
    }
  }, [pairs]);

  const resultText = useMemo(
    () => pairs.map((p) => `${p.given} ${p.surname}`).join("\n"),
    [pairs],
  );

  return (
    <div className="rp-tool cng-tool" ref={outputRef} data-tool-output="character-name-generator">
      <div className="cng-controls">
        <label className="cng-field">
          <span className="cng-field-label">Style</span>
          <select
            className="cng-select"
            value={style}
            onChange={(e) => {
              const next = e.target.value as Style;
              setStyle(next);
              generate(next, tone, count);
            }}
          >
            {STYLE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </label>
        <label className="cng-field">
          <span className="cng-field-label">Naming tone</span>
          <select
            className="cng-select"
            value={tone}
            onChange={(e) => {
              const next = e.target.value as Tone;
              setTone(next);
              generate(style, next, count);
            }}
          >
            {TONE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </label>
        <label className="cng-field">
          <span className="cng-field-label">Names</span>
          <select
            className="cng-select"
            value={count}
            onChange={(e) => {
              const next = Number(e.target.value);
              setCount(next);
              generate(style, tone, next);
            }}
          >
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="ss-primary rp-cta cng-generate"
          onClick={() => generate(style, tone, count)}
        >
          Generate another name
        </button>
      </div>

      {pairs.length > 0 ? (
        <div className="cng-result">
          <ul className="cng-name-list">
            {pairs.map((pair, i) => (
              <NameRow
                key={`${pair.seed}-${i}`}
                pair={pair}
                onCopy={copyOne}
                copiedSeed={copiedSeed}
              />
            ))}
          </ul>
          <div className="cng-result-actions">
            <button type="button" className="ss-secondary rp-copy-btn" onClick={copyAll}>
              {allCopied ? "Copied all" : "Copy all names"}
            </button>
            {seed ? <span className="cng-seed">seed {seed}</span> : null}
          </div>
          <p className="cng-sr-only" aria-live="polite">
            {pairs.length > 0 ? `${pairs.length} name${pairs.length === 1 ? "" : "s"} generated.` : ""}
          </p>
        </div>
      ) : (
        <div className="cng-empty">
          <p>Pick a style and a tone, then press Generate another name. Nothing is stored or sent away.</p>
        </div>
      )}
    </div>
  );
}

export default function CharacterNameGeneratorPage() {
  const byId = Object.fromEntries(
    content.sections.map((s) => [s.id, s]),
  ) as Record<string, Section>;
  const faq = (content as { faq?: Faq[] }).faq ?? [];
  const ctas = (content as { ctas?: Cta[] }).ctas ?? [];

  const toolSection = byId["tool"];
  const samplesSection = byId["samples"];
  const howSection = byId["how-it-works"];
  const scopeSection = byId["scope"];
  const faqSection = byId["faq"];
  const ctaSection = byId["cta"];

  return (
    <>
      <SiteHeader route="/character-name-generator/" />
      <main id="main">
        <section className="rp-section-tight">
          <div className="rp-shell rp-page-head">
            <h1>{content.h1}</h1>
            <p className="rp-lede">{content.heroText}</p>
            {ctas.length > 0 ? (
              <div className="rp-cta-row">
                {ctas.map((cta) => (
                  <a
                    key={cta.href + cta.label}
                    className={cta.primary ? "ss-primary rp-cta" : "ss-secondary rp-cta"}
                    href={cta.href}
                  >
                    {cta.label}
                  </a>
                ))}
              </div>
            ) : null}
          </div>
        </section>

        <section id="tool" className="rp-section rp-section-alt">
          <div className="rp-shell">
            <h2>{toolSection?.title ?? "Generate a character name"}</h2>
            {toolSection?.body ? <Body text={toolSection.body} /> : null}
            <ToolPanel />
            {toolSection?.items && toolSection.items.length > 0 ? (
              <ul className="rp-grid-cards">
                {toolSection.items.map((item: Item) => (
                  <ItemCard key={item.title} item={item} />
                ))}
              </ul>
            ) : null}
          </div>
        </section>

        {samplesSection ? (
          <section id={samplesSection.id} className="rp-section">
            <div className="rp-shell">
              <h2>{samplesSection.title}</h2>
              {samplesSection.body ? <Body text={samplesSection.body} /> : null}
              <ul className="rp-grid-cards">
                {samplesSection.items?.map((item: Item) => (
                  <ItemCard key={item.title} item={item} />
                ))}
              </ul>
            </div>
          </section>
        ) : null}

        {howSection ? (
          <section id={howSection.id} className="rp-section rp-section-alt">
            <div className="rp-shell rp-prose-block">
              <h2>{howSection.title}</h2>
              {howSection.body ? <Body text={howSection.body} /> : null}
            </div>
          </section>
        ) : null}

        {scopeSection ? (
          <section id={scopeSection.id} className="rp-section">
            <div className="rp-shell rp-prose-block">
              <h2>{scopeSection.title}</h2>
              {scopeSection.body ? <Body text={scopeSection.body} /> : null}
            </div>
          </section>
        ) : null}

        {faqSection ? (
          <section id={faqSection.id} className="rp-section rp-section-alt">
            <div className="rp-shell rp-prose-block">
              <h2>{faqSection.title}</h2>
              {faqSection.body ? <Body text={faqSection.body} /> : null}
              {faq.length > 0 ? (
                <dl className="rp-faq">
                  {faq.map((item) => (
                    <div key={item.question} className="rp-faq-item">
                      <dt>{item.question}</dt>
                      <dd><Body text={item.answer} /></dd>
                    </div>
                  ))}
                </dl>
              ) : null}
            </div>
          </section>
        ) : null}

        {ctaSection ? (
          <section id={ctaSection.id} className="rp-section">
            <div className="rp-shell rp-prose-block">
              <h2>{ctaSection.title}</h2>
              {ctaSection.body ? <Body text={ctaSection.body} /> : null}
            </div>
          </section>
        ) : null}

        <section className="rp-closing">
          <div className="rp-shell rp-closing-inner">
            <h2>Names only, or a whole profile.</h2>
            <a className="ss-primary rp-cta" href="/">Back to the generator</a>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
