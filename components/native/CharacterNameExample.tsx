"use client";

// Editable worked example placed just below the character-name tool. It runs
// the real name engine on an editable seed and a reference seed side by side,
// checks two runs of the edited seed against each other, and prints real
// input/output differences rather than a pre-written answer.

import { useMemo, useState } from "react";
import { generateProfiles } from "@/lib/profile-card";

const REFERENCE_SEED = "harbour-14";
const EXAMPLE_SIZE = 4;

function namesFor(seed: string): string[] {
  return Array.from({ length: EXAMPLE_SIZE }, (_, index) => {
    return generateProfiles(`${seed}~0~${index}`, 1)[0]?.name ?? "";
  });
}

export default function CharacterNameExample() {
  const [draftSeed, setDraftSeed] = useState("quay-27");
  const [runSeed, setRunSeed] = useState("quay-27");

  const { referenceNames, editedNames, verified } = useMemo(() => {
    const effective = runSeed.trim() || REFERENCE_SEED;
    const a = namesFor(effective);
    const b = namesFor(effective);
    return {
      referenceNames: namesFor(REFERENCE_SEED),
      editedNames: a,
      verified: JSON.stringify(a) === JSON.stringify(b),
    };
  }, [runSeed]);

  const effectiveSeed = runSeed.trim() || REFERENCE_SEED;
  const differenceCount = editedNames.filter((name, index) => name !== referenceNames[index]).length;

  return (
    <div className="rp-example rp-cng-example" data-example="character-name-worked-example">
      <h3 className="rp-cng-example-title">Worked example: test a seed before you use it</h3>
      <p>
        Edit the seed below and press <strong>Run example</strong>. The left column always shows seed{" "}
        <code>{REFERENCE_SEED}</code> with four unlocked names; the right column shows what your seed produces
        for the same four slots.
      </p>
      <div className="rp-cng-example-controls">
        <label className="rp-field-label" htmlFor="cng-example-seed">
          Example seed
        </label>
        <input
          id="cng-example-seed"
          type="text"
          className="rp-input"
          value={draftSeed}
          onChange={(event) => setDraftSeed(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") setRunSeed(draftSeed);
          }}
        />
        <button
          type="button"
          className="rp-sample-btn"
          data-example-action="rerun"
          onClick={() => setRunSeed(draftSeed)}
        >
          Run example
        </button>
      </div>

      <p className="rp-verified" data-example-verified={verified ? "yes" : "no"}>
        {verified
          ? `Checked output: running seed “${effectiveSeed}” twice produced the identical four names ${editedNames.join(", ")}. Compared with reference seed “${REFERENCE_SEED}” (${referenceNames.join(", ")}), ${differenceCount} of ${EXAMPLE_SIZE} names differ.`
          : "The two runs did not match. Press Run example to check again."}
      </p>

      <div className="rp-table-wrap ss-scroll" role="region" aria-label="Scrollable table" tabIndex={0}>
        <table className="rp-table">
          <caption>
            Real output from the generator: slot 1 to {EXAMPLE_SIZE}, four names per run
          </caption>
          <thead>
            <tr>
              <th scope="col">Slot</th>
              <th scope="col">Reference seed “{REFERENCE_SEED}”</th>
              <th scope="col">
                Your seed “{effectiveSeed}”
              </th>
            </tr>
          </thead>
          <tbody>
            {referenceNames.map((name, index) => (
              <tr key={index}>
                <th scope="row">Name {index + 1}</th>
                <td>{name}</td>
                <td>{editedNames[index]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="rp-cng-example-notes">
        <h3>Limitations</h3>
        <ul className="rp-points">
          <li>
            <strong>Names only, no meaning check.</strong> Output is a first name and a last name drawn from local
            word lists. It does not check whether a name belongs to a real celebrity, a historical figure or an existing
            fictional hero, so search any shortlisted name before you publish.
          </li>
          <li>
            <strong>A seed reproduces unlocked slots.</strong> If you locked two names in the tool above and then re-roll
            with a seed, the locked names stay put; re-entering the seed on a fresh list (or after Unlock all) is what
            reproduces the full batch.
          </li>
        </ul>
        <h3>Troubleshooting</h3>
        <ul className="rp-points">
          <li>
            <strong>A seed brought back different names:</strong> check for trailing spaces or different capitalisation,
            and check whether slots are still locked. Use Unlock all, paste the exact seed, then press Generate names.
          </li>
          <li>
            <strong>Copy list did nothing:</strong> the browser blocked clipboard access for this tab. Allow clipboard
            permission or use the CSV or JSON download, which does not need clipboard access.
          </li>
        </ul>
      </div>
    </div>
  );
}
