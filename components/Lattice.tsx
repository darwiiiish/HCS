"use client";

import { useEffect } from "react";

const OPEN_FACTOR = 2.4;

/** Native size of the cut-out panels, and how much of the panel the opening spans. */
const PANEL = { landscape: 1672 / 941, portrait: 1024 / 1820 };
const OPENING_HALF_HEIGHT = { landscape: 0.3, portrait: 0.19 };

/**
 * The mashrabiya is a real cut-out: a carved screen with genuine transparency,
 * laid over the stall so the stall is seen through it. No mask, no filter —
 * the opening is cut into the panel itself.
 *
 * It is lit by the stall's own lamp: a dark base panel with a second copy of
 * the same panel masked to the lamp's position, so only the struts near the
 * light catch it. An evenly lit screen over a one-lamp room reads as a sticker.
 *
 * Scrolling walks you toward the screen: the screen opens, the room behind
 * pushes in slightly, and the two together carry the whole hero.
 */
export default function Lattice() {
  useEffect(() => {
    const root = document.documentElement;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let rest = 1;

    /* The opening is cut into the panel, so the panel is scaled until the
       opening clears the hero block rather than a mask being resized. */
    const measure = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const portrait = vw / vh <= 0.75;
      const ratio = portrait ? PANEL.portrait : PANEL.landscape;
      const renderedH = Math.max(vh, vw / ratio);

      const hero = document.querySelector<HTMLElement>(".hero-inner");
      const r = hero?.getBoundingClientRect();
      // the star narrows at its waist, so the block's half-diagonal alone
      // underestimates what has to clear — especially for longer Arabic lines
      const needed = 0.58 * Math.hypot(r?.width ?? vw * 0.6, r?.height ?? vh * 0.5) + 34;

      const half = portrait
        ? OPENING_HALF_HEIGHT.portrait
        : OPENING_HALF_HEIGHT.landscape;
      rest = Math.min(3.4, Math.max(1, needed / (half * renderedH)));
      root.style.setProperty("--ap-rest", rest.toFixed(3));
    };

    const apply = () => {
      frame = 0;
      // the hero runway is 150svh of scroll; finish a little before it ends
      const travel = window.innerHeight * 1.32;
      const p = reduced.matches
        ? 1
        : Math.min(1, Math.max(0, window.scrollY / travel));
      const eased = 1 - Math.pow(1 - p, 3);

      // the screen opens
      root.style.setProperty("--ap", (rest * (1 + eased * (OPEN_FACTOR - 1))).toFixed(3));
      // the room pushes in behind it, then releases once the screen is gone
      root.style.setProperty("--stall-scale", (1 + eased * 0.14).toFixed(4));
      root.style.setProperty("--screen", (1 - eased).toFixed(3));
      root.dataset.scrolled = window.scrollY > 24 ? "true" : "false";
    };

    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(apply);
    };

    const onResize = () => {
      measure();
      onScroll();
    };

    measure();
    apply();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
    fonts?.ready.then(onResize).catch(() => {});

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div className="lattice" aria-hidden="true">
      <div className="lattice-panels">
        {/* the screen in shadow */}
        <picture>
          <source
            media="(max-aspect-ratio: 3/4)"
            srcSet="/assets/lattice-cutout-portrait.webp"
          />
          <img src="/assets/lattice-cutout.webp" alt="" className="lattice-panel base" />
        </picture>

        {/* the same screen where the stable lamp reaches it */}
        <picture>
          <source
            media="(max-aspect-ratio: 3/4)"
            srcSet="/assets/lattice-cutout-portrait.webp"
          />
          <img src="/assets/lattice-cutout.webp" alt="" className="lattice-panel lamp" />
        </picture>
      </div>

    </div>
  );
}
