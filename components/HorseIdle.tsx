"use client";

import { useEffect, useRef } from "react";
import HorseSequence from "@/components/HorseSequence";
import { BLANK, MOBILE, WIDE } from "@/components/heroMedia";

const POSTER = "/assets/hero-arabian-ultrawide-21x9-v4-horse.webp";
// The cutout's drop shadow, baked: same offset and softness, so no filter runs per frame.
const SHADOW = "/assets/hero-arabian-ultrawide-21x9-v4-horse-shadow.webp";
const IDLE = "/assets/hero-arabian-ultrawide-21x9-v4-horse-idle.webm";

/**
 * The hero horse, breathing: a 5s VP9-with-alpha loop registered pixel-for-pixel
 * over the still cutout, so the wordmark still sits behind him.
 *
 * The still cutout is the poster and the fallback. WebKit plays VP9 but drops
 * its alpha (it would paint the matte black), reduced motion asks for stillness,
 * and the phone layout hides this layer, so none of those ever load the clip.
 */
export default function HorseIdle() {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    // The phone layout hides this layer; a poster on a hidden <video> is still fetched, so it is set here.
    if (window.matchMedia(MOBILE).matches) return;
    v.poster = POSTER;
    const ua = navigator.userAgent;
    const webkit = /AppleWebKit/.test(ua) && !/Chrome|Chromium|Android/.test(ua);
    if (webkit || window.matchMedia("(prefers-reduced-motion: reduce), (max-width: 720px)").matches) return;

    v.src = IDLE;
    // Only decode while the hero is on screen. A tab opened in the background
    // rejects play(), so retry when it comes forward.
    let inView = false;
    const sync = () => {
      if (inView && !document.hidden && !v.parentElement?.hasAttribute("data-horse-sequence")) v.play().catch(() => {});
      else v.pause();
    };
    const io = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      sync();
    });
    io.observe(v);
    document.addEventListener("visibilitychange", sync);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  return (
    <>
      {/* The horse's shadow as a still image. A drop-shadow filter on the video re-blurred the
          whole frame on every video frame and every scroll frame. */}
      <picture>
        <source media={MOBILE} srcSet={BLANK} />
        <img className="horse-reveal__image horse-reveal__shadow" src={SHADOW} alt="" aria-hidden="true" decoding="async" />
      </picture>
      {/* The still cutout, early, for the layouts that show it. */}
      <link rel="preload" as="image" href={POSTER} media={WIDE} />
      <video
        ref={ref}
        className="horse-reveal__image horse-reveal__cutout"
        aria-hidden="true"
        muted
        loop
        playsInline
        preload="none"
      />
      <HorseSequence />
    </>
  );
}
