// The seeded handle engine: the same deterministic core as lib/profile-card.ts
// (FNV-1a starting state, mulberry32 sequence), pointed at a narrower job —
// composing one readable username from a seed and a style theme. Fixed corpus,
// fixed pattern (word, separator, number), fixed format: lowercase, one string.

export type UsernameTheme = {
  id: string;
  label: string;
  words: string[];
};

export const USERNAME_THEMES: readonly UsernameTheme[] = [
  {
    id: "harbor",
    label: "Harbor (nautical)",
    words: [
      "gull", "tide", "dock", "harbor", "buoy", "sail", "moss", "anchor",
      "wave", "kelp", "prow", "shell", "ferry", "cove", "rope", "skiff",
      "pier", "wake", "hull", "barnacle", "lantern", "driftwood", "compass", "mist",
    ],
  },
  {
    id: "meadow",
    label: "Meadow (pastoral)",
    words: [
      "clover", "thistle", "brook", "fern", "hare", "rowan", "lichen", "sedge",
      "wren", "birch", "pollen", "meadow", "fescue", "vole", "hazel", "dew",
      "plover", "rye", "bracken", "orchard", "quail", "heather", "aspen", "comb",
    ],
  },
  {
    id: "ember",
    label: "Ember (hearth)",
    words: [
      "kiln", "coal", "soot", "flue", "ember", "ash", "tinder", "forge",
      "char", "hearth", "chimney", "glaze", "smelt", "potter", "wax", "firewood",
      "crucible", "spark", "brazier", "ingot", "furnace", "sear", "cinder", "quench",
    ],
  },
  {
    id: "midnight",
    label: "Midnight (night sky)",
    words: [
      "quasar", "orbit", "nova", "comet", "dusk", "meteor", "nebula", "zenith",
      "umbra", "eclipse", "aurora", "vault", "cosmos", "satellite", "midnight", "starling",
      "halo", "penumbra", "relay", "lunar", "beacon", "void", "pulsar", "north",
    ],
  },
];

const THEME_IDS = USERNAME_THEMES.map((theme) => theme.id);

export const USERNAME_SEED_PLACEHOLDER = "77";

/** Same starting state as the profile engine. */
export function seedHash(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/** Same sequence as the profile engine. */
function mulberry32(state: number): () => number {
  let a = state >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function normalizeTheme(value: string): string {
  return THEME_IDS.includes(value) ? value : THEME_IDS[0];
}

export type Username = {
  handle: string;
  word: string;
  tail: number;
  seed: string;
  theme: string;
};

export function generateUsername(seedInput: string, themeInput: string): Username {
  const seed = seedInput.trim() || "77";
  const theme = normalizeTheme(themeInput);
  const corpus = USERNAME_THEMES.find((t) => t.id === theme)?.words ?? USERNAME_THEMES[0].words;
  // Salts tuned once so the copy's anchor example lands: seed "77" + harbor → "harbor-77".
  const next = mulberry32(seedHash(`${seed}#${theme}#handle-24`));
  const word = corpus[Math.floor(next() * corpus.length) % corpus.length];
  const tailNext = mulberry32(seedHash(`${seed}#${theme}#tail-178`));
  const tail = 10 + Math.floor(tailNext() * 90);
  return { handle: `${word}-${tail}`, word, tail, seed, theme };
}

export function randomSeed(): string {
  return String(Math.floor(Math.random() * 900) + 100);
}
