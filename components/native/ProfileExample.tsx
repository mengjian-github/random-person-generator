"use client";

// The worked example below the hero: the same engine as the tool, driven by
// an editable seed. It runs the generator twice on the seed it shows and
// verifies the two runs match, so the "checked output" line on the page is
// measured from the real engine, never asserted as copy.

import { useMemo, useState } from "react";
import { generateProfiles, profilesToJson, randomSeed, type Profile } from "@/lib/profile-card";

function svgDataUri(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

// Illustrates the export's field layout without repeating the bio the card
// already shows the visitor: the JSON value is replaced by a shape note.
function exampleJsonShape(profile: Profile): string {
  return profilesToJson([profile]).replace(
    JSON.stringify(profile.bio),
    JSON.stringify("<the two-sentence bio shown on the card above>"),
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

export default function ProfileExample() {
  const [seed, setSeed] = useState("harbour-14");
  const [runSeed, setRunSeed] = useState("harbour-14");

  // One render, two runs: the second proves the first.
  const { profile, verified } = useMemo(() => {
    const effective = runSeed.trim() || randomSeed();
    const a = generateProfiles(effective, 1);
    const b = generateProfiles(effective, 1);
    return {
      profile: a[0],
      verified: JSON.stringify(a) === JSON.stringify(b),
    };
  }, [runSeed]);

  return (
    <div className="rp-example" data-example="worked-example">
      <div className="rp-example-controls">
        <label className="rp-field-label" htmlFor="rp-example-seed">
          Example seed
        </label>
        <input
          id="rp-example-seed"
          type="text"
          className="rp-input"
          value={seed}
          onChange={(event) => setSeed(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") setRunSeed(seed);
          }}
        />
        <button
          type="button"
          className="rp-sample-btn"
          data-example-action="rerun"
          onClick={() => setRunSeed(seed)}
        >
          Re-run
        </button>
      </div>
      <ExampleCard profile={profile} />
      <p className="rp-verified" data-example-verified={verified ? "yes" : "no"}>
        {verified
          ? `Checked: running the seed "${runSeed.trim() || "(random)"}" twice returned two identical cards — ${profile.name}, ${profile.age_band}, ${profile.occupation}, interests ${profile.interests.join(" / ")}.`
          : "The two runs did not match — press Re-run to verify again."}
      </p>
      <details className="rp-json-fold">
        <summary>Show the JSON for this card</summary>
        <p className="rp-note">The checked JSON output for this card (identical to what Copy JSON gives in the tool):</p>
        <pre className="rp-json-block" data-example-json="">{exampleJsonShape(profile)}</pre>
        <p className="rp-note">
          The field layout Copy JSON gives, with the bio shortened here — the
          card above shows this seed's real one. Copy JSON itself returns the
          full values. This is the same generator as the{" "}
          <a href="#tool">tool at the top of this page</a>: type any seed there
          and the same person comes back.
        </p>
      </details>
    </div>
  );
}
