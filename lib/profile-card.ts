// The profile-card-generator engine: one pure, deterministic function that
// turns a seed into a complete fictional adult profile plus an original
// flat-vector SVG avatar. Nothing here touches the DOM except the two export
// helpers at the bottom, so the same code runs in the browser (the tool) and
// in Node checks.

export type Profile = {
  id: string;
  seed: string;
  name: string;
  age_band: string;
  occupation: string;
  interests: string[];
  bio: string;
  email: string;
  avatar_svg: string;
};

export const COUNT_MIN = 1;
export const COUNT_MAX = 10;

// FNV-1a 32-bit. Any input string becomes one integer, so a seed a visitor
// types ("harbor-77") drives every later draw.
function hashSeed(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

// mulberry32: a small, well-distributed PRNG. Deterministic for a seed, which
// is the contract (same seed → same person, avatar included).
function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T>(rng: () => number, list: readonly T[]): T =>
  list[Math.floor(rng() * list.length) % list.length];

const FIRST_NAMES = [
  "Mara", "Tobias", "Ines", "Ravi", "June", "Oskar", "Delia", "Hugo",
  "Nadia", "Felix", "Priya", "Emil", "Clara", "Yusuf", "Wren", "Levi",
  "Sofia", "Anders", "Iris", "Dario", "Hana", "Mateo", "Lena", "Omar",
] as const;

const LAST_NAMES = [
  "Vance", "Okonkwo", "Lindqvist", "Marchetti", "Haddad", "Byrne",
  "Sato", "Alvarez", "Kirby", "Nwosu", "Ferrari", "Berg", "Quinn",
  "Duarte", "Halvorsen", "Rahman", "Kovac", "Silva", "Ito", "Brennan",
] as const;

const AGE_BANDS = [
  "early 20s", "mid 20s", "late 20s", "early 30s", "mid 30s",
  "late 30s", "early 40s", "mid 40s", "late 40s", "early 50s",
] as const;

const OCCUPATIONS = [
  "archivist", "bicycle courier", "ceramicist", "database administrator",
  "ecologist", "film editor", "grain analyst", "harbour pilot",
  "instrument technician", "jeweller", "kite repairer", "linotype operator",
  "museum registrar", "night baker", "orchid breeder", "paralegal",
  "quarry surveyor", "radio host", "sawmill foreman", "tile setter",
  "upholsterer", "veterinary nurse", "watchmaker", "xenolinguist tutor",
] as const;

const INTERESTS = [
  "canal boats", "chess problems", "field recordings", "grapefruit",
  "hand-drawn maps", "indoor herb gardens", "jazz vinyl", "kayaking",
  "letterpress", "mineral collections", "night photography", "origami",
  "podcast editing", "quilt making", "rock climbing", "sourdough",
  "tram spotting", "urban foraging", "violin making", "weaving",
  "woodblock printing", "yarn dyeing", "zoological illustration",
] as const;

const BIO_TEMPLATES = [
  (o: string, i1: string, i2: string) =>
    `A ${o} who keeps a notebook of ${i1} and spends most Sundays ${i2}.`,
  (o: string, i1: string, i2: string) =>
    `Works as a ${o}; at home the ${i1} come first, ${i2} second.`,
  (o: string, i1: string, i2: string) =>
    `${cap(o)} by trade, ${i1} by habit, ${i2} whenever the weather allows.`,
  (o: string, i1: string, i2: string) =>
    `Spends the working week as a ${o} and the weekend ${i2}, with ${i1} never far away.`,
] as const;

function cap(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function slug(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function emailFor(name: string): string {
  const local = slug(name).replace(/-/g, "") || "person";
  return `${local}@example.com`;
}

const SKIN_TONES = ["#F0D3B4", "#E3B48C", "#C98D62", "#A56B45", "#7E4E31"] as const;
const HAIR_COLORS = ["#2B2320", "#4A362A", "#7A5230", "#B08A46", "#8B8579"] as const;
const SHIRT_COLORS = ["#2447E6", "#1E2A52", "#3F7A4B", "#A8462B", "#6B4FA8", "#B08A2B"] as const;

/**
 * One flat-vector avatar. Solid fills only, inside a 128×128 box. Every
 * feature is chosen from the same draws that fill the profile, so a
 * reproducible seed reproduces the picture exactly.
 */
function avatarSvg(index: number, skin: string, hair: string, shirt: string): string {
  const hairStyle = index % 3; // 0 short, 1 bun, 2 long
  const glasses = index % 4 === 3;
  const brows = index % 2 === 0;
  const bun = hairStyle === 1 ? `<circle cx="64" cy="28" r="11" fill="${hair}"/>` : "";
  const longHair =
    hairStyle === 2
      ? `<path d="M30 92c0-24 13-40 34-40s34 16 34 40h-14V70c0-11-9-18-20-18s-20 7-20 18v22z" fill="${hair}"/>`
      : "";
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128" role="img" aria-label="Illustrated avatar">`,
    `<rect width="128" height="128" fill="#EAE2CC"/>`,
    `<path d="M14 128c4-24 24-40 50-40s46 16 50 40z" fill="${shirt}"/>`,
    `<rect x="56" y="78" width="16" height="16" rx="6" fill="${skin}"/>`,
    `<rect x="36" y="32" width="56" height="60" rx="26" fill="${skin}"/>`,
    `<path d="M36 58c0-17 12-28 28-28s28 11 28 28v2H36z" fill="${hair}"/>`,
    bun,
    longHair,
    brows
      ? `<rect x="47" y="53" width="12" height="4" rx="2" fill="${hair}"/><rect x="69" y="53" width="12" height="4" rx="2" fill="${hair}"/>`
      : "",
    glasses
      ? `<rect x="43" y="59" width="17" height="12" rx="5" fill="none" stroke="#20242C" stroke-width="3"/><rect x="68" y="59" width="17" height="12" rx="5" fill="none" stroke="#20242C" stroke-width="3"/><rect x="60" y="64" width="8" height="3" fill="#20242C"/>`
      : "",
    `<circle cx="52" cy="65" r="3.5" fill="#20242C"/><circle cx="76" cy="65" r="3.5" fill="#20242C"/>`,
    `<path d="M56 80c4 4 12 4 16 0" fill="none" stroke="#20242C" stroke-width="3" stroke-linecap="round"/>`,
    `</svg>`,
  ].join("");
}

/** The one person a seed and an index describe. */
function profileForSeed(seed: string, index: number): Profile {
  const rng = makeRng(hashSeed(`${seed}#${index}`));
  const first = pick(rng, FIRST_NAMES);
  const last = pick(rng, LAST_NAMES);
  const name = `${first} ${last}`;
  const occupation = pick(rng, OCCUPATIONS);
  const ageBand = pick(rng, AGE_BANDS);
  const interestA = pick(rng, INTERESTS);
  let interestB = pick(rng, INTERESTS);
  while (interestB === interestA) interestB = pick(rng, INTERESTS);
  let interestC = pick(rng, INTERESTS);
  while (interestC === interestA || interestC === interestB) interestC = pick(rng, INTERESTS);
  const bio = pick(rng, BIO_TEMPLATES)(occupation, interestA, interestB);
  const skin = pick(rng, SKIN_TONES);
  const hair = pick(rng, HAIR_COLORS);
  const shirt = pick(rng, SHIRT_COLORS);
  return {
    id: `pcg-${slug(seed)}-${index + 1}`,
    seed,
    name,
    age_band: ageBand,
    occupation,
    interests: [interestA, interestB, interestC],
    bio,
    email: emailFor(name),
    avatar_svg: avatarSvg(index, skin, hair, shirt),
  };
}

/** A batch of count profiles from one seed. Order is fixed: index 0 first. */
export function generateProfiles(seed: string, count: number): Profile[] {
  const n = Math.min(COUNT_MAX, Math.max(COUNT_MIN, Math.floor(count) || 1));
  const list: Profile[] = [];
  for (let i = 0; i < n; i += 1) list.push(profileForSeed(seed, i));
  return list;
}

/** A short, typeable seed. Never empty. */
export function randomSeed(): string {
  const words = ["harbor", "lantern", "meridian", "thistle", "cobble", "willow", "quarry", "beacon"];
  const word = words[Math.floor(Math.random() * words.length)];
  const num = 10 + Math.floor(Math.random() * 90);
  return `${word}-${num}`;
}

const csvCell = (value: string): string =>
  /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;

export function profilesToCsv(profiles: Profile[]): string {
  const header = "id,name,age_band,occupation,interests,bio,email,seed";
  const rows = profiles.map((p) =>
    [p.id, p.name, p.age_band, p.occupation, p.interests.join("; "), p.bio, p.email, p.seed]
      .map(csvCell)
      .join(","),
  );
  return [header, ...rows].join("\n");
}

export function profilesToJson(profiles: Profile[]): string {
  return JSON.stringify({ seed: profiles[0]?.seed ?? "", count: profiles.length, profiles }, null, 2);
}

/**
 * Rasterise an avatar SVG to a square PNG through an off-screen canvas.
 * Runs in the browser; rejects with a message the caller can show.
 */
export function avatarToPngBlob(svg: string, size = 512): Promise<Blob> {
  return new Promise((resolve, reject) => {
    try {
      const img = new Image();
      const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
      img.onload = () => {
        try {
          const canvas = document.createElement("canvas");
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext("2d");
          if (!ctx) throw new Error("canvas_unavailable");
          ctx.drawImage(img, 0, 0, size, size);
          canvas.toBlob((blob) => {
            URL.revokeObjectURL(url);
            if (blob) resolve(blob);
            else reject(new Error("png_encode_failed"));
          }, "image/png");
        } catch (error) {
          URL.revokeObjectURL(url);
          reject(error instanceof Error ? error : new Error("png_encode_failed"));
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("avatar_render_failed"));
      };
      img.src = url;
    } catch (error) {
      reject(error instanceof Error ? error : new Error("avatar_render_failed"));
    }
  });
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
