"use client";

import { useEffect, useRef } from "react";
import type { copy, Lang } from "@/content/copy";

type DualViewCopy = (typeof copy)[Lang]["dualView"];

/**
 * The same stall clip twice: as the owner sees it, and with what HCS reads off it burned in.
 * Both files are the same encode length and frame rate (see public/assets/stall-dual.source.txt),
 * so the raw feed drives the clock and the overlay is nudged back whenever it drifts.
 * Neither file is fetched until the pair scrolls into view (preload="none"); only the posters load with the page.
 */
export default function DualView({ dualView }: { dualView: DualViewCopy }) {
  const sectionRef = useRef<HTMLElement>(null);
  const rawRef = useRef<HTMLVideoElement>(null);
  const hcsRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const raw = rawRef.current;
    const hcs = hcsRef.current;
    if (!section || !raw || !hcs) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let raf = 0;
    const follow = () => {
      raf = window.requestAnimationFrame(follow);
      if (!hcs.seeking && Math.abs(hcs.currentTime - raw.currentTime) > 0.08) hcs.currentTime = raw.currentTime;
      if (raw.paused && !hcs.paused) hcs.pause();
      else if (!raw.paused && hcs.paused) hcs.play().catch(() => {});
    };

    // Only run while on screen, and always start the pair from the same frame.
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        hcs.currentTime = raw.currentTime;
        Promise.all([raw.play(), hcs.play()]).catch(() => {});
        raf = window.requestAnimationFrame(follow);
      } else {
        window.cancelAnimationFrame(raf);
        raw.pause();
        hcs.pause();
      }
    }, { threshold: 0.25 });
    io.observe(section);

    return () => {
      io.disconnect();
      window.cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <section className="dual-view" id="dual-view" aria-labelledby="dual-view-title" ref={sectionRef}>
      <header className="dual-view__intro">
        <p className="dual-view__eyebrow">{dualView.eyebrow}</p>
        <h2 id="dual-view-title">{dualView.title}</h2>
        <p className="dual-view__lede">{dualView.lede}</p>
      </header>

      <div className="dual-view__pair">
        <figure className="dual-view__panel">
          <figcaption><i aria-hidden="true" />{dualView.youLabel}</figcaption>
          <div className="dual-view__screen">
            <video ref={rawRef} src="/assets/stall-dual-raw.mp4" poster="/assets/stall-dual-raw-poster.jpg" muted loop playsInline preload="none" aria-label={dualView.youAlt} />
          </div>
        </figure>
        <figure className="dual-view__panel dual-view__panel--hcs">
          <figcaption><i aria-hidden="true" />{dualView.hcsLabel}</figcaption>
          <div className="dual-view__screen">
            <video ref={hcsRef} src="/assets/stall-dual-hcs.mp4" poster="/assets/stall-dual-hcs-poster.jpg" muted loop playsInline preload="none" aria-label={dualView.hcsAlt} />
          </div>
        </figure>
      </div>

    </section>
  );
}
