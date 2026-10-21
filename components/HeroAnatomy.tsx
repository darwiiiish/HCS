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
// The unprompted peek: when it first shows after the intro, how long each lasts, the wait
// between them. It keeps coming back until the visitor opens the lens themselves.
const PEEK_FIRST = 500;
const PEEK_MS = 1700;
const PEEK_GAP = 2500;
const PEEK_RETRY = 800;
// How far above his centre of mass the peek rides, as a share of his height; the legs drag the
// centre of mass below the middle of his body.
const PEEK_LIFT = 0.08;

/** The middle of the widest run of horse just above his centre of mass, in raster pixels. */
function barrel(matte: Uint8ClampedArray) {
  let sy = 0, n = 0, top = MH, bottom = 0;
  for (let y = 0; y < MH; y++) {
    for (let x = 0; x < MW; x++) {
      if (matte[(y * MW + x) * 4 + 3] > 60) { sy += y; n++; top = Math.min(top, y); bottom = Math.max(bottom, y); }
    }
  }
  if (!n) return null;
  const row = Math.max(top, Math.round(sy / n - (bottom - top) * PEEK_LIFT));
  let best = { from: 0, to: -1 };
  for (let x = 0, from = -1; x <= MW; x++) {
    const inside = x < MW && matte[(row * MW + x) * 4 + 3] > 60;
    if (inside && from < 0) from = x;
    if (!inside && from >= 0) {
      if (x - from > best.to - best.from) best = { from, to: x };
      from = -1;
    }
  }
  if (best.to <= best.from) return null;
  const span = best.to - best.from;
  const k = W / MW;
  return { x0: (best.from + span * 0.3) * k, x1: (best.from + span * 0.7) * k, y: (row + 0.5) * k };
}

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

  // The plate is not needed for first paint; fetch it once the page has settled, and only where
  // the lens can open (pointer devices), so phones never download it.
  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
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
    // The horse, and the plate with him, are drawn larger than the raster from his hooves (see
    // .horse-reveal in globals.css); a point on screen is walked back to the raster's own size.
    const style = getComputedStyle(host);
    const grow = parseFloat(style.getPropertyValue("--horse-scale")) || 1;
    const hoof = 0.5 + (parseFloat(style.getPropertyValue("--horse-hoof")) || 0) / 100;
    const unscale = (x: number, y: number, width: number, height: number) => ({
      x: width / 2 + (x - width / 2) / grow,
      y: height * hoof + (y - height * hoof) / grow,
    });

    let matte: Uint8ClampedArray | null = null;
    // The stretch of his barrel the unprompted peek drifts along, in raster pixels.
    let path: { x0: number; x1: number; y: number } | null = null;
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
      path = barrel(matte);
      queuePeek(PEEK_FIRST);
    }).catch(() => {});

    const target = { x: 0, y: 0, r: 0 };
    const shown = { x: 0, y: 0, r: 0 };
    let on = false;
    let paused = false;
    let frame = 0;
    // Whenever the visitor is not using the lens, it opens on its own now and then, so the eye
    // learns there is something under the coat.
    let peekTimer = 0;
    let peekStart = 0;
    let peeking = false;

    const onHorse = (sx: number, sy: number, rect: DOMRect) => {
      if (!matte) return false;
      const { x, y } = unscale(sx, sy, rect.width, rect.height);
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

    // A raster pixel back to the host's screen space: the inverse of onHorse.
    const toScreen = (px: number, py: number) => {
      const width = host.clientWidth;
      const height = host.clientHeight;
      const scale = Math.max(width / W, height / H);
      const x = (rtl ? W - px : px) * scale + (width - W * scale) / 2;
      const y = py * scale + (height - H * scale) / 2;
      return { x: width / 2 + (x - width / 2) * grow, y: height * hoof + (y - height * hoof) * grow };
    };

    const peekable = () => {
      const rect = host.getBoundingClientRect();
      return !on && path !== null && !document.hidden && !scrolled()
        && document.documentElement.dataset.intro !== "loading"
        && !host.hasAttribute("data-horse-sequence")
        && rect.bottom > window.innerHeight * 0.5 && rect.top < window.innerHeight * 0.5;
    };

    const queuePeek = (delay: number) => {
      window.clearTimeout(peekTimer);
      peekTimer = window.setTimeout(() => {
        if (!peekable()) { queuePeek(PEEK_RETRY); return; }
        peeking = true;
        peekStart = performance.now();
        if (video && !video.paused) { video.pause(); paused = true; }
        lens.toggleAttribute("data-on", true);
        const start = toScreen(path!.x0, path!.y);
        shown.x = start.x; shown.y = start.y; shown.r = 0;
        schedule();
      }, delay);
    };

    const endPeek = (again: boolean) => {
      if (!peeking) return;
      peeking = false;
      lens.toggleAttribute("data-on", false);
      if (paused && !on) { video?.play().catch(() => {}); paused = false; }
      target.r = 0;
      schedule();
      if (again) queuePeek(PEEK_GAP);
    };

    // The peek opens, glides along his barrel, and closes, eased the whole way so it reads as a breath, not a pop.
    const stepPeek = (now: number) => {
      const t = Math.min(1, (now - peekStart) / PEEK_MS);
      const glide = t * t * (3 - 2 * t);
      const open = Math.sin(Math.PI * Math.min(1, t * 1.08));
      const at = toScreen(path!.x0 + (path!.x1 - path!.x0) * glide, path!.y);
      target.x = at.x; target.y = at.y;
      target.r = Math.max(0, open) * Math.min(Math.max(host.clientWidth * 0.03, 36), 60) * 0.9;
      if (t >= 1) endPeek(true);
    };

    const render = () => {
      frame = 0;
      if (peeking) stepPeek(performance.now());
      const ease = still ? 1 : 0.22;
      shown.x += (target.x - shown.x) * ease;
      shown.y += (target.y - shown.y) * ease;
      shown.r += (target.r - shown.r) * (still ? 1 : 0.14);
      if (shown.r < 0.5 && target.r === 0) shown.r = 0;
      const width = host.clientWidth;
      // The mask is laid out on the plate before it is enlarged, so it is placed in the plate's own space.
      const at = unscale(shown.x, shown.y, width, host.clientHeight);
      // The plate carries the hero's mirror in Arabic, so its mask is placed in mirrored space.
      plate.style.setProperty("--lx", `${(rtl ? width - at.x : at.x).toFixed(1)}px`);
      plate.style.setProperty("--ly", `${at.y.toFixed(1)}px`);
      plate.style.setProperty("--lr", `${(shown.r / grow).toFixed(1)}px`);
      ring.style.transform = `translate3d(${shown.x.toFixed(1)}px, ${shown.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
      ring.style.setProperty("--lr", `${shown.r.toFixed(1)}px`);
      const moving = Math.abs(target.x - shown.x) > 0.3 || Math.abs(target.y - shown.y) > 0.3 || Math.abs(target.r - shown.r) > 0.3;
      if (moving || peeking) frame = requestAnimationFrame(render);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(render); };

    const set = (next: boolean) => {
      if (next === on) return;
      on = next;
      // The visitor has let go of the lens; the peeks pick up again.
      if (!on) queuePeek(PEEK_GAP);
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
      // A pointer wandering elsewhere leaves the peek to finish; one landing on him takes it over.
      if (peeking && !next) return;
      if (next) window.clearTimeout(peekTimer);
      if (peeking) { peeking = false; on = false; }
      // Open from the pointer rather than sliding in from wherever the lens last closed.
      else if (next && !on && shown.r === 0) { shown.x = x; shown.y = y; }
      target.x = x;
      target.y = y;
      target.r = next ? Math.min(Math.max(rect.width * 0.03, 36), 60) : 0;
      set(next);
      schedule();
    };
    const onLeave = () => { target.r = 0; set(false); schedule(); };
    const onScroll = () => { endPeek(false); onLeave(); if (!scrolled()) queuePeek(PEEK_GAP); };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("scroll", onScroll);
      set(false);
      window.clearTimeout(peekTimer);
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
