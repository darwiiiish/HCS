"use client";

import { useEffect, useRef } from "react";

const SEQUENCE = "/assets/hero-motion-v1/sequence.webp";
const POSTER = "/assets/hero-motion-v1/poster.webp";

/** Opt-in prototype: /en?horse=sequence. Native WebP decodes the image sequence. */
export default function HorseSequence() {
  const ref = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const image = ref.current;
    const host = image?.parentElement;
    if (!image || !host || new URLSearchParams(window.location.search).get("horse") !== "sequence") return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mobile = window.matchMedia("(max-width: 720px)");
    let visible = false;
    let disposed = false;
    let loaded = false;
    let failed = false;
    const sync = () => {
      const enabled = loaded && !failed && !mobile.matches;
      host.toggleAttribute("data-horse-sequence", enabled);
      if (enabled) host.querySelector("video")?.pause();
      const next = enabled && visible && !document.hidden && !reduced.matches ? SEQUENCE : POSTER;
      if (image.getAttribute("src") !== next) image.src = next;
    };
    const source = new Image();
    source.src = SEQUENCE;
    source.decode().then(() => {
      if (disposed) return;
      loaded = true;
      sync();
    }).catch(() => {});
    const onError = () => { failed = true; host.removeAttribute("data-horse-sequence"); };
    image.addEventListener("error", onError);
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
    observer.observe(host);
    document.addEventListener("visibilitychange", sync);
    reduced.addEventListener("change", sync);
    mobile.addEventListener("change", sync);
    return () => {
      disposed = true;
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
      reduced.removeEventListener("change", sync);
      mobile.removeEventListener("change", sync);
      image.removeEventListener("error", onError);
      host.removeAttribute("data-horse-sequence");
    };
  }, []);

  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- matching full-frame background plate */}
      <img src="/assets/hero-background-room-v1.webp" loading="lazy" className="horse-reveal__image horse-reveal__image--wide horse-sequence-scene" alt="" aria-hidden="true" width={1916} height={821} />
      {/* eslint-disable-next-line @next/next/no-img-element -- animated alpha WebP must retain its original encoding */}
      <img ref={ref} src={POSTER} loading="lazy" className="horse-reveal__image horse-reveal__cutout horse-sequence" alt="" aria-hidden="true" width={1916} height={821} />
    </>
  );
}
