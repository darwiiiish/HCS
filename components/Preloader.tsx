"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { BLANK, MOBILE } from "@/components/heroMedia";

const MIN_MS = 1400;
const MAX_MS = 7000;
const OPEN_MS = 2600;

type PreloaderProps = {
  label: string;
};

export default function Preloader({ label }: PreloaderProps) {
  const [done, setDone] = useState(false);
  const countRef = useRef<HTMLSpanElement>(null);
  const barRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    // The phone layout has no intro: globals.css already hides the curtain there.
    if (window.matchMedia(MOBILE).matches) {
      root.dataset.intro = "done";
      return;
    }
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    const images = Array.from(document.querySelectorAll<HTMLImageElement>(".horse-reveal img"))
      .filter((img) => getComputedStyle(img).display !== "none");

    let loaded = 0;
    let shown = 0;
    let frame = 0;
    let opened = false;
    let closeTimer = 0;

    const settle = () => { loaded += 1; };
    for (const img of images) {
      if (img.complete) settle();
      else {
        img.addEventListener("load", settle, { once: true });
        img.addEventListener("error", settle, { once: true });
      }
    }

    const open = () => {
      opened = true;
      root.dataset.intro = "open";
      closeTimer = window.setTimeout(() => {
        root.dataset.intro = "done";
        setDone(true);
      }, reduced ? 400 : OPEN_MS);
    };

    const tick = (now: number) => {
      const elapsed = now - start;
      const minMs = reduced ? 300 : MIN_MS;
      const ready = (images.length === 0 || loaded >= images.length) || elapsed > MAX_MS;
      // Time drives the counter up to 90%; the last stretch waits for the photos.
      const target = ready ? Math.min(100, (elapsed / minMs) * 100) : Math.min(90, (elapsed / minMs) * 90);
      shown += (target - shown) * 0.12;
      if (target === 100 && shown > 99.5) shown = 100;

      const value = Math.round(shown);
      if (countRef.current) countRef.current.textContent = String(value).padStart(3, "0");
      if (barRef.current) barRef.current.style.transform = `scaleX(${shown / 100})`;

      if (value === 100 && elapsed >= minMs) {
        open();
        return;
      }
      frame = requestAnimationFrame(tick);
    };

    root.dataset.intro = "loading";
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(closeTimer);
      if (!opened) root.dataset.intro = "done";
    };
  }, []);

  if (done) return null;

  return (
    <div className="preloader" role="status" aria-live="polite" aria-label={label}>
      <picture className="preloader__frame">
        {/* Hidden on phones, where a hidden <img> would still download. */}
        <source media={MOBILE} srcSet={BLANK} />
        <img src="/assets/preloader-frame-wide-v2.webp" alt="" width={1915} height={821} fetchPriority="high" />
      </picture>
      <div className="preloader__inner">
        <div className="preloader__signature" aria-hidden="true">
          <Image className="preloader__mark" src="/assets/hcs-capital-horse-logo-v5.webp" alt="" width={512} height={274} priority unoptimized />
        </div>
        <div className="preloader__progress" aria-hidden="true">
          <span className="preloader__track"><span className="preloader__bar" ref={barRef} /></span>
          <span className="preloader__count" ref={countRef}>000</span>
        </div>
      </div>
    </div>
  );
}
