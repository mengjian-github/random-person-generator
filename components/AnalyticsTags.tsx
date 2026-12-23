"use client";

import { useEffect } from "react";
import { siteConfig } from "@/lib/site-config";

/**
 * The owner's analytics tags: GA4, Microsoft Clarity, Google Tag Manager,
 * Cloudflare Web Analytics and Plausible. Every tag is appended to
 * document.head from lib/site-config.json's `analyticsTags` (kept current by
 * Shipsite) and only on a production build — previews and dev Workers measure
 * nothing. The component renders nothing; the tags are ordinary script
 * elements created in the effect, never script text. Each URL in this file is
 * one of the vendor addresses below (GA4 and GTM load from
 * googletagmanager.com, Clarity from clarity.ms, the Cloudflare beacon from
 * static.cloudflareinsights.com; Plausible's src comes from the config).
 */
function appendTag(src: string, attrs: Record<string, string> = {}) {
  if (document.head.querySelector(`script[data-ship-analytics="${src}"]`)) return;
  const script = document.createElement("script");
  script.src = src;
  script.async = true;
  for (const [name, value] of Object.entries(attrs)) script.setAttribute(name, value);
  script.setAttribute("data-ship-analytics", src);
  document.head.appendChild(script);
}

export default function AnalyticsTags() {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;
    const tags = siteConfig.analyticsTags;
    if (!tags) return;
    const w = window as unknown as Record<string, unknown> & { dataLayer?: unknown[] };

    if (tags.ga4) {
      w.dataLayer = w.dataLayer || [];
      w.gtag = function () {
        (w.dataLayer as unknown[]).push(arguments);
      };
      (w.gtag as unknown as (command: string, ...args: unknown[]) => void)("js", new Date());
      (w.gtag as unknown as (command: string, ...args: unknown[]) => void)("config", tags.ga4);
      appendTag(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(tags.ga4)}`);
    }

    if (tags.clarity) {
      w.clarity = w.clarity || function () {
        ((w.clarity as { q?: unknown[] }).q = (w.clarity as { q?: unknown[] }).q || []).push(arguments);
      };
      appendTag(`https://www.clarity.ms/tag/${encodeURIComponent(tags.clarity)}`);
    }

    if (tags.gtm) {
      w.dataLayer = w.dataLayer || [];
      (w.dataLayer as unknown[]).push({ "gtm.start": Date.now(), event: "gtm.js" });
      appendTag(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(tags.gtm)}`);
    }

    if (tags.cloudflare) {
      appendTag("https://static.cloudflareinsights.com/beacon.min.js", {
        "data-cf-beacon": JSON.stringify({ token: tags.cloudflare }),
      });
    }

    if (tags.plausible?.src) {
      try {
        if (new URL(tags.plausible.src).protocol !== "https:") return;
      } catch {
        return;
      }
      appendTag(tags.plausible.src, { "data-domain": tags.plausible.domain });
    }
  }, []);

  return null;
}
