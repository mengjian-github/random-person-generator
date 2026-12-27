"use client";

// The username page's own instance of the site's seeded name engine
// (lib/username-handle.ts), presented in the site's tool components.
// No new engine, no server work: everything below composes one handle
// from a seed and a style theme, on the visitor's device.

import { useEffect, useRef, useState } from "react";
import { USERNAME_THEMES, generateUsername } from "@/lib/username-handle";

type ToolState = "idle" | "working" | "success";

export default function UsernameTool() {
  const [seed, setSeed] = useState("");
  const [theme, setTheme] = useState(USERNAME_THEMES[0].id);
  const [shown, setShown] = useState<{ handle: string; seed: string; theme: string } | null>(null);
  const [state, setState] = useState<ToolState>("idle");
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const revision = useRef(0);
  const waiting = useRef<ReturnType<typeof setTimeout> | null>(null);
  const usedSeed = seed.trim();

  useEffect(() => () => {
    ++revision.current;
    if (waiting.current !== null) clearTimeout(waiting.current);
    if (copiedTimer.current !== null) clearTimeout(copiedTimer.current);
  }, []);

  function reset() {
    ++revision.current;
    if (waiting.current !== null) clearTimeout(waiting.current);
    if (copiedTimer.current !== null) clearTimeout(copiedTimer.current);
    setState("idle");
    setShown(null);
    setCopied(false);
    setNotice(null);
  }

  function generate() {
    if (state === "working") return;
    const finalSeed = usedSeed || "77";
    reset();
    const ticket = revision.current;
    setState("working");
    waiting.current = setTimeout(() => {
      if (revision.current !== ticket) return;
      const result = generateUsername(finalSeed, theme);
      setShown({ handle: result.handle, seed: finalSeed, theme });
      setState("success");
    }, 60);
  }

  async function copyHandle() {
    if (!shown || state !== "success") return;
    const ticket = ++revision.current;
    if (copiedTimer.current !== null) clearTimeout(copiedTimer.current);
    setNotice(null);
    setCopied(false);
    try {
      await navigator.clipboard.writeText(shown.handle);
      if (revision.current !== ticket) return;
      setCopied(true);
      if (copiedTimer.current) clearTimeout(copiedTimer.current);
      copiedTimer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      if (revision.current !== ticket) return;
      setNotice("Copying failed — select the handle text instead.");
    }
  }

  return (
    <div
      className="rp-tool"
      id="tool"
      data-capability="username-generator"
      data-operation="generate"
      data-tool="username-generator"
      data-tool-state={state}
      data-state={state === "success" ? "success" : state}
    >
      <div className="rp-tool-panel">
        <div className={`rp-tool-grid${shown ? "" : " rp-tool-grid--idle"}`}>
          {shown ? (
            <div className="rp-tool-cards" aria-live="polite">
              <article className="rp-card">
                <div className="rp-card-body">
                  <p className="rp-card-name" data-tool-output data-username-handle={shown.handle}>
                    {shown.handle}
                  </p>
                  <p className="rp-card-meta">
                    seed {shown.seed} · {USERNAME_THEMES.find((t) => t.id === shown.theme)?.label ?? shown.theme} theme
                  </p>
                  <p className="rp-card-fine">
                    Same seed and theme later bring this exact handle back, on any device.
                  </p>
                  <div className="rp-exports" role="group" aria-label="Use this handle" data-export-state="ready">
                    <button
                      type="button"
                      id="ug-copy"
                      data-tool-action="copy-handle"
                      className="rp-export-btn"
                      onClick={copyHandle}
                    >
                      {copied ? "Copied!" : "Copy handle"}
                    </button>
                  </div>
                {notice ? (
                  <p className="rp-error" role="alert">
                    {notice}
                  </p>
                ) : null}
                </div>
              </article>
            </div>
          ) : null}
          <div className="rp-tool-controls">
            <div className="rp-field">
              <label className="rp-field-label" htmlFor="ug-seed">
                Seed number
              </label>
              <input
                id="ug-seed"
                data-tool-input="seed"
                type="text"
                inputMode="numeric"
                className="rp-input"
                placeholder="e.g. 77"
                value={seed}
                onChange={(event) => { reset(); setSeed(event.target.value); }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") generate();
                }}
              />
              <p className="rp-hint">Leave it empty to try the worked example, seed 77.</p>
            </div>
            <div className="rp-field">
              <label className="rp-field-label" htmlFor="ug-theme">
                Style theme
              </label>
              <select
                id="ug-theme"
                data-tool-input="theme"
                className="rp-select"
                value={theme}
                onChange={(event) => { reset(); setTheme(event.target.value); }}
              >
                {USERNAME_THEMES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
              <p className="rp-hint">The theme swaps the word list; the seed stays the same.</p>
            </div>
            <button
              type="button"
              id="ug-generate"
              data-tool-action="generate"
              data-jtbd-action="generate"
              className="rp-generate ss-primary"
              onClick={generate}
            >
              Generate usernames
            </button>
            <p className="rp-privacy">Everything runs in your browser. Nothing you type is uploaded.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
