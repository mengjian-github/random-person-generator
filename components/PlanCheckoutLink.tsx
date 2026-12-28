"use client";

import { useEffect, useState } from "react";

type PlanTier = { tier?: string; checkoutReady?: boolean };
type PlanBody = { sales?: { publicSalesAllowed?: boolean }; tiers?: PlanTier[] };

/**
 * The buy control on a pricing card. The backend decides whether a plan's
 * checkout can actually complete: GET /api/pay/plan reports checkoutReady per
 * tier from the prices available in this environment. Until it can, the card
 * shows a non-link "Coming soon" badge instead of a link whose target would
 * answer a raw error. The control keeps data-shipsite-checkout either way.
 */
export function PlanCheckoutLink({ plan, label }: { plan: string; label: string }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let cancelled = false;
    fetch("/api/pay/plan", { headers: { accept: "application/json" }, cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((body: PlanBody | null) => {
        if (cancelled) return;
        const tier = Array.isArray(body?.tiers) ? body.tiers.find((entry) => entry?.tier === plan) : undefined;
        setReady(body?.sales?.publicSalesAllowed !== false && tier?.checkoutReady === true);
      })
      .catch(() => {
        if (!cancelled) setReady(false);
      });
    return () => {
      cancelled = true;
    };
  }, [plan]);

  if (ready) {
    return (
      <a href={`/api/pay/checkout?plan=${plan}`} data-shipsite-checkout="true" data-product={plan}>
        {label}
      </a>
    );
  }
  return (
    <span className="rp-checkout-pending" data-shipsite-checkout="true" data-product={plan} aria-disabled="true">
      {label} <span className="rp-checkout-badge">Coming soon</span>
    </span>
  );
}

export default PlanCheckoutLink;
