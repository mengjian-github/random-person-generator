"use client";

// The site's shared chrome: one header and one footer every page renders.
// The look is this site's own (the warm-paper casting-desk recipe in
// components/native/recipe-styles.ts and app/globals.css); the words come
// from the site config passed as `config` (nav, footerGroups, footerNote).
// SiteEvents is mounted here so measurement runs on every page.

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SiteEvents } from "@/components/SiteEvents";
import { MobileNav } from "./MobileNav";
import { AccountArea } from "@/components/AccountArea";
import { siteConfig, type SiteConfig } from "@/lib/site-config";

export function SiteHeader({
  config = siteConfig,
  currentPath,
  route,
}: {
  config?: SiteConfig;
  currentPath?: string;
  route?: string;
}) {
  const pathname = usePathname();
  const here = currentPath ?? route ?? (pathname || "/");
  const nav = config.nav ?? [];
  return (
    <header className="site-header">
      <a className="skip-link" href="#main">Skip to main content</a>
      <div className="site-header-inner">
        <Link href="/" className="site-brand" aria-label="Random Person Generator — home">
          {config.brandLogo ? (
            <img src={config.brandLogo} alt="" width={34} height={34} className="brand-logo site-brand-mark" />
          ) : null}
          <span className="site-brand-name">Random Person Generator</span>
        </Link>
        <nav className="site-nav" aria-label="Site">
          {nav.map((item) => {
            const active = item.href === here || (item.href !== "/" && here.startsWith(item.href));
            return (
              <Link key={item.href} href={item.href} className="site-nav-link" aria-current={active ? "page" : undefined}>
                {item.label}
              </Link>
            );
          })}
        </nav>
        <MobileNav items={nav} />
        <div className="site-header-actions">
          <AccountArea />
        </div>
      </div>
    </header>
  );
}

export function SiteFooter({ config = siteConfig }: { config?: SiteConfig }) {
  const footerGroups = config.footerGroups ?? [];
  const note = config.footerNote ?? null;
  const pathname = usePathname() || "/";
  const here = pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
  const route = (config.routes ?? []).find((r) => (r.path === "/" ? "/" : r.path.replace(/\/$/, "")) === (here === "/" ? "/" : here));
  const lastModified = route?.lastModified;
  return (
    <footer className="site-footer">
      <SiteEvents />
      <div className="site-footer-inner">
        <div className="site-footer-brand">
          {config.brandLogo ? (
            <img src={config.brandLogo} alt="Random Person Generator" width={26} height={26} className="site-brand-mark" />
          ) : null}
          <p className="site-footer-name">Random Person Generator</p>
          {note ? <p className="site-footer-note">{note}</p> : null}
        </div>
        <div className="site-footer-groups">
          {footerGroups.map((group) => (
            <div key={group.title} className="site-footer-group">
              <h2 className="site-footer-title">{group.title}</h2>
              <ul className="site-footer-links">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="site-footer-link">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <p className="site-footer-smallprint">
        © {new Date().getFullYear()} Random Person Generator. Every person on this site is fictional.
        {lastModified ? (
          <>
            {" "}
            <span className="site-footer-updated">
              Last updated: <time dateTime={lastModified}>{lastModified}</time>
            </span>
          </>
        ) : null}
      </p>
    </footer>
  );
}
