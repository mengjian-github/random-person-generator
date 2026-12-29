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
  // The control is always present (owner-accounts: QA finds it by the
  // attribute once the page's data has loaded). GET /api/pay/portal sends a
  // visitor who is not signed in to sign-in and back, so the same anchor
  // serves the signed-out visitor; only the label differs.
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
      href="/api/pay/portal"
      data-shipsite-billing-portal="true"
      data-shipsite-google-login="true"
    >
      Sign in to manage or cancel your subscription
    </a>
  );
}

export default BillingPortalLink;
