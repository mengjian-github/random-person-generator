"use client";

// Dedicated character-name generator: 1-10 original names at a time, lock
// favourites, re-roll the rest, seed reproduction, and copy / CSV / JSON export.
// Names come from the site's own deterministic name engine, so a seed always
// returns the same names for the same slot and round.

import { useMemo, useState } from "react";
import { generateProfiles, randomSeed } from "@/lib/profile-card";

type Slot = { name: string; locked: boolean };

const MAX_SLOTS = 10;

function nameForSlot(seed: string, round: number, index: number): string {
  return generateProfiles(`${seed}~${round}~${index}`, 1)[0]?.name ?? "";
}

function buildSlots(seed: string, round: number, previous: Slot[]): Slot[] {
  return Array.from({ length: MAX_SLOTS }, (_, index) => {
    const prior = previous[index];
    if (prior?.locked && prior.name) return prior;
    return { name: nameForSlot(seed, round, index), locked: false };
  });
}

function triggerDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function CharacterNameTool() {
  const initialSeed = "harbour-14";
  const [seedInput, setSeedInput] = useState("");
  const [activeSeed, setActiveSeed] = useState(initialSeed);
  const [round, setRound] = useState(0);
  const [count, setCount] = useState(5);
  const [slots, setSlots] = useState<Slot[]>(() => buildSlots(initialSeed, 0, []));
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  const visible = slots.slice(0, count);
  const lockedCount = visible.filter((slot) => slot.locked).length;

  const plainList = useMemo(() => visible.map((slot) => slot.name).join("\n"), [visible]);

  function runGenerate(nextSeedRaw?: string) {
    setError("");
    setCopied(false);
    const typed = (nextSeedRaw ?? seedInput).trim();
    if (typed && typed !== activeSeed) {
      setActiveSeed(typed);
      setRound(0);
      setSlots((prev) => buildSlots(typed, 0, prev));
      return;
    }
    if (!typed) {
      const fresh = randomSeed();
      setSeedInput(fresh);
      setActiveSeed(fresh);
      setRound(0);
      setSlots((prev) => buildSlots(fresh, 0, prev));
      return;
    }
    const nextRound = round + 1;
    setRound(nextRound);
    setSlots((prev) => buildSlots(activeSeed, nextRound, prev));
  }

  function toggleLock(index: number) {
    setSlots((prev) =>
      prev.map((slot, slotIndex) => (slotIndex === index ? { ...slot, locked: !slot.locked } : slot))
    );
  }

  function unlockAll() {
    setSlots((prev) => prev.map((slot) => ({ ...slot, locked: false })));
  }

  async function copyList() {
    setError("");
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(plainList);
      } else {
        throw new Error("clipboard_unavailable");
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setError("Clipboard access was blocked by the browser. Use CSV or JSON download instead.");
    }
  }

  function downloadCsv() {
    const escapeCell = (value: string | number | boolean) => {
      const text = String(value);
      return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    };
    const rows = [
      ["position", "name", "locked", "seed"],
      ...visible.map((slot, index) => [index + 1, slot.name, slot.locked ? "yes" : "no", activeSeed]),
    ];
    triggerDownload(
      `character-names-${activeSeed}.csv`,
      rows.map((row) => row.map(escapeCell).join(",")).join("\n"),
      "text/csv;charset=utf-8"
    );
  }

  function downloadJson() {
    const payload = {
      seed: activeSeed,
      round,
      count,
      names: visible.map((slot) => ({ name: slot.name, locked: slot.locked })),
    };
    triggerDownload(
      `character-names-${activeSeed}.json`,
      JSON.stringify(payload, null, 2),
      "application/json"
    );
  }

  return (
    <div className="rp-tool" data-tool="character-name-generator">
      <div className="rp-tool-panel rp-cng-panel">
        <div className="rp-cng-controls">
          <div className="rp-field">
            <label className="rp-field-label" htmlFor="cng-count">
              Names per batch
            </label>
            <select
              id="cng-count"
              className="rp-select"
              value={count}
              onChange={(event) => setCount(Math.min(10, Math.max(1, Number(event.target.value) || 1)))}
            >
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? "name" : "names"}
                </option>
              ))}
            </select>
          </div>

          <div className="rp-field rp-cng-seed-field">
            <label className="rp-field-label" htmlFor="cng-seed">
              Seed
            </label>
            <input
              id="cng-seed"
              type="text"
              className="rp-input"
              value={seedInput}
              placeholder="Blank for a fresh seed, or type one to repeat"
              onChange={(event) => {
                setSeedInput(event.target.value);
                setCopied(false);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") runGenerate();
              }}
            />
          </div>

          <div className="rp-cng-actions">
            <button
              type="button"
              className="rp-generate ss-primary"
              data-tool-action="generate"
              onClick={() => runGenerate()}
            >
              Generate names
            </button>
            <button
              type="button"
              className="rp-sample-btn"
              data-tool-action="sample-seed"
              onClick={() => {
                setSeedInput("quay-27");
                setActiveSeed("quay-27");
                setRound(0);
                setSlots((prev) => buildSlots("quay-27", 0, prev));
              }}
            >
              Try seed quay-27
            </button>
          </div>
        </div>
        <p className="rp-hint rp-cng-hint">
          Type a seed to reproduce its list, or leave the seed blank and press Generate names for a fresh one.
          Pressing Generate names again with the same seed re-rolls every unlocked name.{" "}
          <button type="button" className="rp-inline-btn" onClick={() => runGenerate("harbour-14")}>
            Use sample seed harbour-14
          </button>
        </p>

        <div className="rp-cng-results-head">
          <p className="rp-cng-seed-line">
            List seed: <code data-tool-seed>{activeSeed}</code> · round {round + 1}
            {lockedCount > 0 ? ` · ${lockedCount} locked` : ""}
          </p>
          {lockedCount > 0 ? (
            <button type="button" className="rp-inline-btn" onClick={unlockAll}>
              Unlock all
            </button>
          ) : null}
        </div>

        <ol className="rp-cng-list" data-tool-output="" aria-live="polite">
          {visible.map((slot, index) => (
            <li key={index} className={`rp-cng-row${slot.locked ? " rp-cng-row--locked" : ""}`} data-locked={slot.locked}>
              <span className="rp-cng-pos" aria-hidden="true">
                {index + 1}
              </span>
              <span className="rp-cng-name">{slot.name}</span>
              <button
                type="button"
                className={`rp-lock-btn${slot.locked ? " rp-lock-btn--active" : ""}`}
                aria-pressed={slot.locked}
                aria-label={slot.locked ? `Unlock ${slot.name}` : `Lock ${slot.name}`}
                onClick={() => toggleLock(index)}
              >
                {slot.locked ? "Locked" : "Lock"}
              </button>
            </li>
          ))}
        </ol>

        <div className="rp-exports" role="group" aria-label="Export this name list" data-export-state="ready">
          <button type="button" className="rp-export-btn" data-tool-action="copy-list" onClick={copyList}>
            {copied ? "Copied list" : "Copy list"}
          </button>
          <button type="button" className="rp-export-btn" data-tool-action="download-csv" onClick={downloadCsv}>
            CSV
          </button>
          <button type="button" className="rp-export-btn" data-tool-action="download-json" onClick={downloadJson}>
            JSON
          </button>
        </div>
        {error ? (
          <p className="rp-error" role="alert">
            {error}
          </p>
        ) : null}
        <p className="rp-privacy">Everything runs in your browser. Nothing you type is uploaded.</p>
      </div>
    </div>
  );
}
