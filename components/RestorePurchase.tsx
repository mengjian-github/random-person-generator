"use client";

import { useState } from "react";
import { refreshAccount, useAccount } from "@/components/AccountArea";

/**
 * Guest purchase recovery (owner-accounts.md): a visible restore control on
 * the pricing page. A signed-out visitor is sent to sign in with the email on
 * their receipt; a signed-in visitor's verified session email is matched to a
 * paid order on the server (never from a return URL or an unverified email).
 */
export default function RestorePurchase() {
  const account = useAccount();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [restored, setRestored] = useState(false);

  async function onRestore() {
    setMessage(null);
    if (account.status !== "signed-in") {
      window.location.assign(`/api/auth/google/start?returnTo=${encodeURIComponent("/pricing/")}`);
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/pay/restore", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json", "x-requested-with": "fetch" },
        body: JSON.stringify({}),
      });
      const data = (await res.json().catch(() => null)) as { restored?: boolean; plan?: string } | null;
      if (res.ok && data?.restored) {
        setRestored(true);
        setMessage("Your purchase is restored on this account. Your plan is active now.");
        await refreshAccount();
      } else if (res.status === 401) {
        setMessage("Please sign in first with the email on your receipt.");
      } else {
        setMessage("We could not find a paid order for that email.");
      }
    } catch {
      setMessage("The restore request could not complete. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rp-restore-purchase">
      <button
        type="button"
        className="rp-btn rp-btn-secondary"
        data-shipsite-restore-purchase="true"
        aria-busy={busy}
        disabled={busy}
        onClick={() => void onRestore()}
      >
        {restored ? "Purchase restored" : "Already paid? Restore your purchase"}
      </button>
      <p className="rp-restore-help">
        Sign in with the email on your receipt, and the purchase is matched to that verified email.{" "}
        If that email is not one you can sign in with, use our{" "}
        <a href="/contact/">contact form</a> with the order id from your receipt.
      </p>
      {message ? <p className="rp-restore-status" role="status">{message}</p> : null}
    </div>
  );
}
