"use client";

import { useEffect, useRef } from "react";

/**
 * The room behind the screen.
 *
 * Two modes, so both can be judged against each other:
 *   loop  — the footage runs on its own, the way a camera feed would
 *   scrub — the footage is paused and advanced by the scroll itself, so the
 *           night only moves while the visitor moves through it
 *
 * `?scrub=1` selects the scrubbed version, which loads a different encode: the
 * delivery file has a single keyframe, so seeking it decodes from frame 0 every
 * time (median 78ms, worst 184ms). The scrub file is all-intra — every frame a
 * keyframe — which drops the median seek to 5ms at the cost of ~0.8MB.
 */
export default function StallVideo() {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      v.pause();
      return;
    }

    const scrub = new URLSearchParams(window.location.search).get("scrub") === "1";

    if (!scrub) {
      v.src = "/assets/stall-night.mp4";
      v.play().catch(() => {});
      return;
    }

    v.src = "/assets/stall-night-scrub.mp4";

    document.documentElement.dataset.scrub = "true";
    v.pause();
    v.removeAttribute("loop");

    let raf = 0;
    let target = 0;
    let current = 0;
    let ready = v.readyState >= 1;

    const onMeta = () => {
      ready = true;
    };
    v.addEventListener("loadedmetadata", onMeta);

    const measure = () => {
      const hero = document.querySelector<HTMLElement>(".hero");
      if (!hero) return;
      const runway = Math.max(1, hero.offsetHeight - window.innerHeight);
      const p = Math.min(1, Math.max(0, -hero.getBoundingClientRect().top / runway));
      const d = v.duration;
      if (Number.isFinite(d) && d > 0) target = p * (d - 0.05);
    };

    /* Even at 5ms a seek is not free, so the scroll sets a target and the frame
       loop eases toward it — which also smooths the scroll's own jitter. */
    const tick = () => {
      raf = window.requestAnimationFrame(tick);
      if (!ready) return;
      current += (target - current) * 0.24;
      if (Math.abs(current - v.currentTime) > 1 / 60) {
        try {
          v.currentTime = current;
        } catch {
          /* seeking before the buffer is ready — the next frame retries */
        }
      }
    };

    const onScroll = () => measure();

    measure();
    current = target;
    raf = window.requestAnimationFrame(tick);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      v.removeEventListener("loadedmetadata", onMeta);
      window.cancelAnimationFrame(raf);
      delete document.documentElement.dataset.scrub;
    };
  }, []);

  return (
    <video
      ref={ref}
      className="stall-video"
      poster="/assets/stall-night.webp"
      muted
      loop
      playsInline
      preload="auto"
    />
  );
}
