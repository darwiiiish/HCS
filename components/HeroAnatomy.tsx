"use client";

import { useEffect, useRef, useState } from "react";

const PLATE = "/assets/hero-arabian-anatomy-21x9-v1.webp";
// The horse's own cutout: its alpha decides where the lens is allowed to open.
const MATTE = "/assets/hero-arabian-ultrawide-21x9-v4-horse.webp";
const W = 1916;
const H = 821;
// The matte is sampled at a quarter size; plenty to tell horse from background.
const MW = 479;
const MH = 205;

/**
 * A lens over the hero horse. Where the pointer rests on him, a circle of the anatomy plate
 * (the same scene, same pose, with the cutaway painted in) opens under it and follows; anywhere
 * off the horse it closes. The plate is registered to the hero raster, so only the horse changes.
 * Pointer devices only; the phone layout uses a different plate and has no hover.
 */
export default function HeroAnatomy() {
  const lensRef = useRef<HTMLDivElement>(null);
  const plateRef = useRef<HTMLImageElement>(null);
  const ringRef = useRef<HTMLSpanElement>(null);
  const [ready, setReady] = useState(false);

  // The plate is not needed for first paint; fetch it once the page has settled.
  useEffect(() => {
    let timer = 0;
    const later = () => { timer = window.setTimeout(() => setReady(true), 900); };
    if (document.readyState === "complete") later();
    else window.addEventListener("load", later, { once: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("load", later);
    };
  }, []);

  useEffect(() => {
    const lens = lensRef.current;
    const plate = plateRef.current;
    const ring = ringRef.current;
    const host = lens?.parentElement;
    if (!ready || !lens || !plate || !ring || !host) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

    const hero = host.closest<HTMLElement>(".folio-hero");
    const video = host.querySelector("video");
    const rtl = document.documentElement.dir === "rtl";
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let matte: Uint8ClampedArray | null = null;
    const source = new Image();
    source.src = MATTE;
    source.decode().then(() => {
      const canvas = document.createElement("canvas");
      canvas.width = MW;
      canvas.height = MH;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) return;
      context.drawImage(source, 0, 0, MW, MH);
      matte = context.getImageData(0, 0, MW, MH).data;
    }).catch(() => {});

    const target = { x: 0, y: 0, r: 0 };
    const shown = { x: 0, y: 0, r: 0 };
    let on = false;
    let paused = false;
    let frame = 0;

    const onHorse = (x: number, y: number, rect: DOMRect) => {
      if (!matte) return false;
      // Undo object-fit: cover to find the raster pixel under the pointer (mirrored in Arabic).
      const scale = Math.max(rect.width / W, rect.height / H);
      let px = (x - (rect.width - W * scale) / 2) / scale;
      const py = (y - (rect.height - H * scale) / 2) / scale;
      if (rtl) px = W - px;
      const mx = Math.floor((px / W) * MW);
      const my = Math.floor((py / H) * MH);
      if (mx < 0 || my < 0 || mx >= MW || my >= MH) return false;
      return matte[(my * MW + mx) * 4 + 3] > 60;
    };

    const scrolled = () => {
      if (!hero) return false;
      const runway = Math.max(1, hero.offsetHeight - window.innerHeight);
      return (window.scrollY - (hero.getBoundingClientRect().top + window.scrollY)) / runway > 0.06;
    };

    const render = () => {
      frame = 0;
      const ease = still ? 1 : 0.22;
      shown.x += (target.x - shown.x) * ease;
      shown.y += (target.y - shown.y) * ease;
      shown.r += (target.r - shown.r) * (still ? 1 : 0.14);
      if (shown.r < 0.5 && target.r === 0) shown.r = 0;
      const width = host.clientWidth;
      // The plate carries the hero's mirror in Arabic, so its mask is placed in mirrored space.
      plate.style.setProperty("--lx", `${(rtl ? width - shown.x : shown.x).toFixed(1)}px`);
      plate.style.setProperty("--ly", `${shown.y.toFixed(1)}px`);
      plate.style.setProperty("--lr", `${shown.r.toFixed(1)}px`);
      ring.style.transform = `translate3d(${shown.x.toFixed(1)}px, ${shown.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
      ring.style.setProperty("--lr", `${shown.r.toFixed(1)}px`);
      const moving = Math.abs(target.x - shown.x) > 0.3 || Math.abs(target.y - shown.y) > 0.3 || Math.abs(target.r - shown.r) > 0.3;
      if (moving) frame = requestAnimationFrame(render);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(render); };

    const set = (next: boolean) => {
      if (next === on) return;
      on = next;
      lens.toggleAttribute("data-on", on);
      host.toggleAttribute("data-lens", on);
      // Hold the horse still while he is being looked into, so the cutaway stays on him.
      if (video) {
        if (on && !video.paused) { video.pause(); paused = true; }
        else if (!on && paused) { video.play().catch(() => {}); paused = false; }
      }
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const rect = host.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      const loading = document.documentElement.dataset.intro === "loading";
      const next = !host.hasAttribute("data-horse-sequence") && !loading && !scrolled() && onHorse(x, y, rect);
      // Open from the pointer rather than sliding in from wherever the lens last closed.
      if (next && !on && shown.r === 0) { shown.x = x; shown.y = y; }
      target.x = x;
      target.y = y;
      target.r = next ? Math.min(Math.max(rect.width * 0.03, 36), 60) : 0;
      set(next);
      schedule();
    };
    const onLeave = () => { target.r = 0; set(false); schedule(); };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    window.addEventListener("scroll", onLeave, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("scroll", onLeave);
      set(false);
    };
  }, [ready]);

  return (
    <div className="hero-lens" ref={lensRef} aria-hidden="true">
      {ready && (
        // eslint-disable-next-line @next/next/no-img-element -- a masked twin of the hero raster; next/image adds nothing here
        <img className="horse-reveal__image hero-lens__plate" ref={plateRef} src={PLATE} alt="" decoding="async" />
      )}
      <span className="hero-lens__ring" ref={ringRef}><i /></span>
    </div>
  );
}
