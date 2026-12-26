// The words the site's own code writes, in every language the site serves.
//
// Page copy lives in content/*.json. Everything else a visitor reads comes
// from here: a tool's labels, buttons, placeholders, progress and result
// states, error messages and their fixes, aria-labels, the header's and the
// footer's own words. A component never writes a sentence inline.
//
// How a page uses it: the page (a server component) knows its language
// (the resolved locale's code, or siteConfig.language) and passes
// `uiStringsFor(language)` to its "use client" tool as a prop; the tool
// renders `t.someKey`. This module imports nothing, so a client component
// that does import it ships only these strings, never lib/site-config.json.
// A new language is then a data change: add its entry below and its pages
// under /{code}/, and no component changes.

/** Every string the site's code uses, in the primary language. */
const primary = {
  brandTagline: "Free fictional profile cards, generated in your browser",
  navHome: "Generate",
  navPricing: "Pricing",
  navContact: "Contact",
  navSkipToTool: "Skip to the generator",
  menuOpen: "Open menu",
  menuClose: "Close menu",
  toolCountLabel: "How many people",
  toolSeedLabel: "Seed",
  toolSeedPlaceholder: "Leave empty for a random person",
  toolSeedHint: "The same seed always makes the same person.",
  toolGenerateReady: "Generate {count} {count, plural, =1 {person} other {people}}",
  toolGenerateAgain: "Generate again",
  toolGenerateFirst: "Generate a person",
  toolSample: "Try a sample",
  toolCopyJson: "Copy JSON",
  toolDownloadCsv: "CSV",
  toolDownloadJson: "JSON",
  toolDownloadAvatar: "Avatar PNG",
  toolDownloadAllCsv: "Download all as CSV",
  toolDownloadAllJson: "Download all as JSON",
  toolCopied: "Copied",
  toolCopyFailed: "Copy failed — select the text and copy by hand.",
  toolPngFailed: "Could not draw the avatar image. Try again.",
  toolResultEmpty: "Press Generate and a profile card appears here.",
  toolJsonDetails: "Profile data (JSON)",
  toolPrivacyLine: "Runs entirely in your browser — nothing is uploaded, no account needed.",
  footerNote: "All people on this site are fictional and generated on the spot. Names, emails and pictures belong to no one.",
  footerBackToTool: "Generate a person now",
  contactFormTitle: "Send a message",
  contactFormEmailLabel: "Your email",
  contactFormEmailPlaceholder: "you@example.com",
  contactFormMessageLabel: "Message",
  contactFormMessagePlaceholder: "What can we help with?",
  contactFormSubmit: "Send message",
  contactFormSending: "Sending…",
  contactFormStored: "Message stored — we'll reply to {email}.",
  contactFormFailed: "That didn't go through. Please try again in a moment.",
} satisfies Record<string, string>;

export type UiStringKey = keyof typeof primary;
export type UiStrings = Record<UiStringKey, string>;

/** Each secondary language, keyed by its locale code ("es", "pt"). Written
 * for that market, not translated word for word: its examples, units and
 * genres are the ones its visitors know. A key left out shows the primary
 * text, which QA reports on that locale's pages. */
const translations: Record<string, Partial<UiStrings>> = {
};

/** The strings of one language, the primary text filling any key it lacks. */
export function uiStringsFor(language: string): UiStrings {
  const code = (language || "").trim().toLowerCase();
  const own = translations[code] ?? translations[code.split("-")[0]] ?? {};
  return { ...primary, ...own } as UiStrings;
}

/** Fill "{name}" slots: formatMessage(t.toolErrorTooLarge, { limit: "50 MB" }).
 * Also understands one ICU plural block per slot —
 * "{count, plural, =1 {person} other {people}}" — picking the "=1" branch
 * when the value is exactly 1 and the "other" branch otherwise, so a label
 * never prints the raw template. */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  const plural = template.replace(
    /\{(\w+),\s*plural,\s*=1\s*\{([^{}]*)\}\s*other\s*\{([^{}]*)\}\}/g,
    (_slot, name: string, one: string, other: string) =>
      name in values && Number(values[name]) === 1 ? one : other,
  );
  return plural.replace(/\{(\w+)\}/g, (slot, name: string) => (name in values ? String(values[name]) : slot));
}

/** A number as this language writes it (1,234.5 or 1.234,5). */
export function formatNumber(value: number, language: string, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(language || "en", options).format(value);
}

/** A price in its own currency, as this language writes it (R$ 29,90, 9,99 €). */
export function formatPrice(amount: number, currency: string, language: string): string {
  return new Intl.NumberFormat(language || "en", { style: "currency", currency }).format(amount);
}
