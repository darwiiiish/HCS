"use client";

import { useEffect, useRef, useState } from "react";

type NavMenuProps = {
  openLabel: string;
  closeLabel: string;
};

// Phones only (the stylesheet hides it above 720px): opens the site nav as a full-screen sheet.
// The links stay in the header's own <nav>; this only flips data-menu on the header.
export default function NavMenu({ openLabel, closeLabel }: NavMenuProps) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const header = buttonRef.current?.closest<HTMLElement>(".site-nav");
    if (!header) return;
    header.dataset.menu = open ? "open" : "closed";
    document.documentElement.classList.toggle("nav-locked", open);
    if (!open) return;

    const close = () => setOpen(false);
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") close(); };
    const links = header.querySelectorAll("a");
    links.forEach((link) => link.addEventListener("click", close));
    window.addEventListener("keydown", onKey);
    return () => {
      links.forEach((link) => link.removeEventListener("click", close));
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <button
      ref={buttonRef}
      type="button"
      className="site-nav__toggle"
      aria-expanded={open}
      aria-controls="site-nav-links"
      aria-label={open ? closeLabel : openLabel}
      onClick={() => setOpen((value) => !value)}
    >
      <i aria-hidden="true" />
      <i aria-hidden="true" />
    </button>
  );
}
