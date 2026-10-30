"use client";

import Image from "next/image";
import { BRAND_FULL } from "@/content/site";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

type NavMenuProps = {
  openLabel: string;
  closeLabel: string;
  navLabel: string;
  homeLabel: string;
  homeHref: string;
  items: readonly { label: string; href: string }[];
  languageLabel: string;
  otherLang: string;
  dir: "ltr" | "rtl";
};

export default function NavMenu({ openLabel, closeLabel, navLabel, homeLabel, homeHref, items, languageLabel, otherLang, dir }: NavMenuProps) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    const main = document.querySelector<HTMLElement>("main");
    const wasInert = main?.inert ?? false;
    if (main) main.inert = true;
    document.documentElement.classList.add("nav-locked");
    const focusable = () => Array.from(panel?.querySelectorAll<HTMLElement>("a[href], button") ?? []);
    panel?.querySelector<HTMLElement>(".nav-overlay__link")?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
      if (event.key !== "Tab") return;
      const elements = focusable();
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    const trigger = buttonRef.current;
    return () => {
      if (main) main.inert = wasInert;
      document.documentElement.classList.remove("nav-locked");
      window.removeEventListener("keydown", onKey);
      trigger?.focus({ preventScroll: true });
    };
  }, [open]);

  return (
    <>
      <button ref={buttonRef} type="button" className="site-nav__toggle" aria-expanded={open} aria-controls={open ? "site-nav-links" : undefined} aria-label={openLabel} onClick={() => setOpen(true)}>
        <i aria-hidden="true" /><i aria-hidden="true" />
      </button>
      {open && createPortal(
        <div className="nav-overlay" ref={panelRef} role="dialog" aria-modal="true" aria-label={navLabel} dir={dir}>
          <Image className="nav-overlay__background" src="/assets/hero-background-room-v1.webp" alt="" fill sizes="100vw" unoptimized />
          <Image className="nav-overlay__image" src="/assets/navigation-horse-cutout-v1.webp" alt="" fill sizes="100vw" unoptimized />
          <div className="nav-overlay__top">
            <a href={homeHref} aria-label={homeLabel} onClick={() => setOpen(false)}>
              <Image className="nav-overlay__logo" src="/assets/hcs-capital-horse-logo-v5.webp" alt={BRAND_FULL} width={160} height={86} unoptimized />
            </a>
            <button className="nav-overlay__close" type="button" aria-label={closeLabel} onClick={() => setOpen(false)}><i aria-hidden="true" /><i aria-hidden="true" /></button>
          </div>
          <nav className="nav-overlay__links" id="site-nav-links" aria-label={navLabel}>
            {[{ label: homeLabel, href: "#main" }, ...items].map((item) => (
              <a className="nav-overlay__link" href={item.href} key={item.href} onClick={() => setOpen(false)}>{item.label}</a>
            ))}
          </nav>
          <div className="nav-overlay__bottom">
            <span>HCS</span>
            <a href={`/${otherLang}`} lang={otherLang} hrefLang={otherLang}>{languageLabel}<span aria-hidden="true"> ↗</span></a>
          </div>
        </div>, document.body
      )}
    </>
  );
}
