"use client";

import { useEffect, useState } from "react";

import { track } from "@/lib/shipsite-events";

type PlanTier = { tier?: string; checkoutReady?: boolean };
type PlanBody = { sales?: { publicSalesAllowed?: boolean }; tiers?: PlanTier[] };

/**
 * The buy control on a pricing card. Every card gets a real checkout link for
 * its plan; the selling funnel's click handler verifies /api/pay/status before
 * it navigates and keeps the visitor here with a plain notice when purchases
 * are temporarily unavailable, so an unconfigured environment never reaches a
 * raw error. The press marks the control busy and fires the funnel's clicked
 * buy and checkout-opened events.
 */
export function PlanCheckoutLink({ plan, label }: { plan: string; label: string }) {
  const pressed = (event: React.MouseEvent<HTMLAnchorElement>) => {
    const link = event.currentTarget;
    link.setAttribute("aria-busy", "true");
    let opened = false;
    const confirm = () => {
      if (opened) return;
      opened = true;
      window.removeEventListener("pagehide", confirm);
      // The browser is leaving for the provider's checkout page: the
      // checkout-creation confirmation, anonymous, no input text.
      track("checkout_started", { plan_id: plan, moment: "page" }, { kit: true });
    };
    window.addEventListener("pagehide", confirm);
    // A click that never navigates (blocked checkout, changed mind) must not
    // arm a later, unrelated pagehide.
    window.setTimeout(() => window.removeEventListener("pagehide", confirm), 60000);
  };

  return (
    <a
      href={`/api/pay/checkout?plan=${plan}`}
      data-shipsite-checkout="true"
      data-shipsite-cta="true"
      data-shipsite-moment="page"
      data-product={plan}
      onClick={pressed}
    >
      {label}
    </a>
  );
}

export default PlanCheckoutLink;
