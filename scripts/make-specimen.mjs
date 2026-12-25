// Builds public/images/specimen-cards.png — three real generated profile cards
// from lib/profile-card.ts, composed into one SVG and rasterised with sharp.
// Run: node scripts/make-specimen.mjs
import { build } from "esbuild";
import { mkdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const outfile = ".cache/spec/profile-card.mjs";
mkdirSync(".cache/spec", { recursive: true });
await build({
  entryPoints: ["lib/profile-card.ts"],
  bundle: true,
  format: "esm",
  outfile,
});
const { generateProfiles } = await import(`../${outfile}`);

const esc = (s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function bioLines(text, width) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = "";
  for (const word of words) {
    if ((line + " " + word).trim().length > width) {
      if (line) lines.push(line.trim());
      line = word;
    } else {
      line = (line + " " + word).trim();
    }
    if (lines.length === 3) break;
  }
  if (line && lines.length < 3) lines.push(line.trim());
  return lines;
}

const CARD_W = 560;
const CARD_H = 760;
const GAP = 40;
const PAD = 36;
const W = CARD_W * 3 + GAP * 2 + PAD * 2;
const H = CARD_H + PAD * 2 + 40;

const seeds = ["harbor-77", "larch-42", "basin-19"];
const cardSvgs = seeds.map((seed, i) => {
  const p = generateProfiles(seed, 1)[0];
  const x = PAD + i * (CARD_W + GAP);
  const y = PAD;
  const avatar = p.avatar_svg.replace(
    /^<svg [^>]*>/,
    `<svg x="${x + CARD_W / 2 - 96}" y="${y + 48}" width="192" height="192" role="img" aria-label="Illustrated avatar">`
  );
  const label = (text, ty, opts = {}) =>
    `<text x="${x + 32}" y="${ty}"${opts.includes("font-family") ? "" : ' font-family="Georgia, serif"'}${opts.includes("fill=") ? "" : ' fill="#1f2933"'}${opts}>${esc(text)}</text>`;
  return `
  <g>
    <rect x="${x}" y="${y}" width="${CARD_W}" height="${CARD_H}" rx="16" fill="#fdfcf8" stroke="#d9d2c5"/>
    ${avatar}
    ${label(p.name, y + 300, ' font-size="30" font-weight="bold"')}
    ${label(`${p.age_band} · ${p.occupation}`, y + 336, ' font-size="17" fill="#6b7280"')}
    ${label("Interests", y + 392, ' font-size="13" letter-spacing="2" fill="#9a8f7d"')}
    ${label(p.interests.join(", "), y + 418, ' font-size="16"')}
    ${label("Bio", y + 468, ' font-size="13" letter-spacing="2" fill="#9a8f7d"')}
    <text x="${x + 32}" y="${y + 502}" font-family="Georgia, serif" font-size="15" fill="#1f2933">${bioLines(p.bio, 44)
      .map((line, li) => `<tspan x="${x + 32}" dy="${li === 0 ? 0 : 22}">${esc(line)}</tspan>`)
      .join("")}</text>
    ${label("Email", y + 636, ' font-size="13" letter-spacing="2" fill="#9a8f7d"')}
    ${label(p.email, y + 662, ' font-size="16" font-family="monospace"')}
    ${label(`seed: ${p.seed}`, y + 716, ' font-size="14" fill="#6b7280" font-family="monospace"')}
  </g>`;
});

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="#f3efe6"/>
  <text x="${W / 2}" y="${PAD + 22}" text-anchor="middle" font-family="Georgia, serif" font-size="22" fill="#3d3a33">Three generated profile cards, each from its own seed</text>
  <g transform="translate(0,40)">${cardSvgs.join("")}</g>
</svg>`;

writeFileSync(".cache/spec/specimen.svg", svg);
await sharp(Buffer.from(svg), { density: 144 })
  .resize({ width: 1920, withoutEnlargement: false })
  .png({ compressionLevel: 9 })
  .toFile("public/images/specimen-cards.png");
console.log("wrote public/images/specimen-cards.png");
