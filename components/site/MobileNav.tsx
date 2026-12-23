"use client";

// The header's phone drawer: the same nav links, one short column, plus the
// account area as a list. The items arrive as props; nothing here reads the
// site config.

import Link from "next/link";
import { useEffect, useState } from "react";
import { AccountArea } from "@/components/AccountArea";

export function MobileNav({ items }: { items: { label: string; href: string }[] }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [open]);

  return (
    <div className="site-mobile-nav">
      <button
        type="button"
        className="site-menu-button"
        aria-expanded={open}
        aria-controls="site-menu"
        onClick={() => setOpen((value) => !value)}
      >
        <span aria-hidden="true" className="site-menu-icon">
          <span />
          <span />
          <span />
        </span>
        Menu
      </button>
      {open ? (
        <div id="site-menu" className="site-menu-sheet" role="dialog" aria-label="Site menu">
          <nav aria-label="Site" className="site-menu-links">
            {items.map((item) => (
              <Link key={item.href} href={item.href} className="site-menu-link" onClick={() => setOpen(false)}>
                {item.label}
              </Link>
            ))}
          </nav>
          <AccountArea layout="list" />
        </div>
      ) : null}
    </div>
  );
}
