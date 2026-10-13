"use client";

import { useEffect } from "react";

// "up": letters rise behind the horse while scrolling down. "down": they sink.
const DIRECTION: "up" | "down" = "down";
const TRAVEL = 0.22;

export default function HeroParallax() {
  useEffect(() => {
    const hero = document.querySelector<HTMLElement>(".folio-hero");
    if (!hero) return;
    // Reduced motion keeps the scroll-linked fades (they carry the copy) but drops the letter drift.
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const sign = DIRECTION === "up" ? -1 : 1;
    let frame = 0;

    const update = () => {
      frame = 0;
      const vh = window.innerHeight;
      const top = hero.getBoundingClientRect().top + window.scrollY;
      const runway = Math.max(1, hero.offsetHeight - vh);
      const scrolled = window.scrollY - top;
      // --hero-p runs 0 → 1 while the hero is pinned; CSS stages the night and the copy against it.
      const p = Math.min(1, Math.max(0, scrolled / runway));
      hero.style.setProperty("--hero-p", p.toFixed(4));
      hero.dataset.story = p >= 0.76 ? "open" : "closed";
      if (!reduced) hero.style.setProperty("--hero-parallax", `${(p * vh * TRAVEL * sign).toFixed(1)}px`);
      // Once released, close the hero down over the last third of its exit.
      const through = Math.max(0, scrolled - runway) / vh;
      const dim = Math.min(1, Math.max(0, (through - 0.62) / 0.38)) ** 1.4;
      hero.style.setProperty("--hero-dim", dim.toFixed(3));
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return null;
}
