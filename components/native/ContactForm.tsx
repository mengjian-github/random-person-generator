"use client";

// The contact form: posts to the site's own Worker (/api/_site/contact), which
// stores the message in D1 and answers with a plain-language status. Errors
// keep what the visitor typed so a retry does not start over.

import { useState } from "react";

type Status = { kind: "idle" | "busy" | "ok" | "error"; text: string };

export default function ContactForm() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<Status>({ kind: "idle", text: "" });

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status.kind === "busy") return;
    setStatus({ kind: "busy", text: "Sending your message…" });
    try {
      const response = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, message, page: "/contact/" }),
      });
      const data = (await response.json()) as { sent?: boolean; message?: string };
      if (response.ok && data.sent) {
        setStatus({ kind: "ok", text: data.message ?? "Your message was stored. We reply by email." });
        setMessage("");
      } else {
        setStatus({ kind: "error", text: data.message ?? "Your message could not be sent just now. Please try again." });
      }
    } catch {
      setStatus({ kind: "error", text: "The message could not reach the server. Check your connection and try again — your text is still here." });
    }
  }

  return (
    <form className="rp-form" onSubmit={submit} data-shipsite-contact>
      <div className="rp-field">
        <label htmlFor="contact-email">Your email</label>
        <input
          id="contact-email"
          className="rp-input"
          type="email"
          name="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <p className="rp-field-hint">Where the reply goes. We never add it to a list.</p>
      </div>
      <div className="rp-field">
        <label htmlFor="contact-message">Message</label>
        <textarea
          id="contact-message"
          className="rp-input rp-textarea"
          name="message"
          required
          rows={6}
          placeholder="What happened, what you expected, and any seed shown on the card."
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
      </div>
      <button type="submit" className="ss-primary rp-cta" aria-busy={status.kind === "busy"} disabled={status.kind === "busy"}>
        {status.kind === "busy" ? "Sending…" : "Send message"}
      </button>
      <p className="rp-status" data-shipsite-status role="status" aria-live="polite" data-kind={status.kind}>
        {status.text}
      </p>
    </form>
  );
}
