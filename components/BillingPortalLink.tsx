"use client";

import { useAccount } from "@/components/AccountArea";

/**
 * The manage-billing control in the pricing page's Payment block. A visitor
 * who is not signed in (or whose sign-in state is still loading) sees a sign-in
 * link, never a bare link to /api/pay/portal, which would answer raw JSON
 * 401. A signed-in subscriber gets the portal link.
 */
export function BillingPortalLink() {
  const account = useAccount();
  if (account.status === "signed-in" && account.subscription === true) {
    return (
      <a className="ss-secondary rp-cta" href="/api/pay/portal" data-shipsite-billing-portal="true">
        Manage or cancel your subscription
      </a>
    );
  }
  return (
    <a
      className="ss-secondary rp-cta"
      href="/api/auth/google/start?returnTo=/pricing/"
      data-shipsite-google-login="true"
    >
      Sign in to manage or cancel your subscription
    </a>
  );
}

export default BillingPortalLink;
