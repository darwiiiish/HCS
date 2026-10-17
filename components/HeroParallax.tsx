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
    const mobile = window.matchMedia("(max-width: 720px)");
    // Keep changing custom properties off the hero root: inherited values invalidate
    // the entire layered scene, including its video and masked images, every frame.
    const ink = hero.querySelector<HTMLElement>(".horse-reveal__wordmark-ink");
    const night = hero.querySelector<HTMLElement>(".hero-night");
    const cue = hero.querySelector<HTMLElement>(".hero-cue");
    const copy = Array.from(hero.querySelectorAll<HTMLElement>(
      ".hero-story__line, .hero-story__reply, .hero-story__lede, .hero-story__action",
    )).map((element) => ({ element, at: parseFloat(element.style.getPropertyValue("--at")) || 0 }));
    const dimmed = Array.from(hero.querySelectorAll<HTMLElement>(
      ".horse-reveal, .site-nav, .hero-end-rule, .hero-cam",
    ));
    let vh = 1;
    let top = 0;
    let runway = 1;
    let frame = 0;
    const clamp = (value: number) => Math.min(1, Math.max(0, value));
    const write = (element: HTMLElement | null, property: string, value: string) => {
      if (element && element.style.getPropertyValue(property) !== value) {
        element.style.setProperty(property, value);
      }
    };

    const update = () => {
      frame = 0;
      // The mobile layout has no pinned story or letter drift.
      if (mobile.matches) return;
      const scrolled = window.scrollY - top;
      // --hero-p runs 0 → 1 while the hero is pinned; CSS stages the night and the copy against it.
      const p = clamp(scrolled / runway);
      // Each local progress stops changing once that element's fade is complete.
      write(ink, "--hero-p", Math.min(p, 0.3).toFixed(4));
      write(night, "--hero-p", Math.min(p, 0.42).toFixed(4));
      write(cue, "--hero-p", Math.min(p, 0.08).toFixed(4));
      for (const { element, at } of copy) {
        write(element, "--hero-p", Math.min(at + 0.1, Math.max(at, p)).toFixed(4));
      }
      const story = p >= 0.76 ? "open" : "closed";
      if (hero.dataset.story !== story) hero.dataset.story = story;
      if (!reduced) write(ink, "--hero-parallax", `${(Math.min(p, 0.3) * vh * TRAVEL * sign).toFixed(1)}px`);
      // Once released, close the hero down over the last third of its exit.
      const through = Math.max(0, scrolled - runway) / vh;
      const dim = Math.min(1, Math.max(0, (through - 0.62) / 0.38)) ** 1.4;
      for (const element of dimmed) write(element, "--hero-dim", dim.toFixed(3));
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    // Measure only when geometry can change, before any animation writes.
    const measure = () => {
      vh = window.innerHeight;
      top = hero.getBoundingClientRect().top + window.scrollY;
      runway = Math.max(1, hero.offsetHeight - vh);
      onScroll();
    };
    const observer = new ResizeObserver(measure);
    observer.observe(hero);

    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", measure);
    };
  }, []);

  return null;
}
