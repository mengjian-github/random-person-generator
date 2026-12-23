// The site's shared chrome: one header and one footer every page renders.
// The look is this site's own (the warm-paper casting-desk recipe in
// components/native/recipe-styles.ts and app/globals.css); the words come from
// lib/site-config.json (nav, footerGroups, footerNote). SiteEvents is mounted
// here so measurement runs on every page.

import Link from "next/link";
import { siteConfig } from "@/lib/site-config";
import { AccountArea } from "@/components/AccountArea";
import { SiteEvents } from "@/components/SiteEvents";
import { MobileNav } from "./MobileNav";

const nav = siteConfig.nav;
const footerGroups = siteConfig.footerGroups ?? [];
const note = siteConfig.footerNote ?? null;

export function SiteHeader({ route = "/" }: { route?: string }) {
  const here = route.length > 1 ? route : "/";
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link href="/" className="site-brand" aria-label="Random Person Generator — home">
          <img src={siteConfig.brandLogo ?? "/brand/logo.svg"} alt="" width={30} height={30} className="site-brand-mark" />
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
        <div className="site-header-account">
          <AccountArea />
        </div>
        <MobileNav items={nav} />
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <SiteEvents />
      <div className="site-footer-inner">
        <div className="site-footer-brand">
          <img src={siteConfig.brandLogo ?? "/brand/logo.svg"} alt="" width={26} height={26} className="site-brand-mark" />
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
      </p>
    </footer>
  );
}
