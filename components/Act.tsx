"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

/** 0 → 1 across the act's own passage through the viewport. */
export const ActProgress = createContext(0);
export const useActProgress = () => useContext(ActProgress);

/**
 * An act of the story. Its progress through the viewport is published as --p,
 * and everything inside is positioned from that number rather than triggered
 * once on entry — which is the difference between a page that animates and a
 * page that moves.
 *
 * `pin` gives the act a scroll runway and holds its stage still while the
 * content plays. Only use it where the content comfortably fits one viewport.
 */
export default function Act({
  children,
  id,
  className = "",
  pin = false,
  runway = 200,
}: {
  children: ReactNode;
  id?: string;
  className?: string;
  pin?: boolean;
  runway?: number;
}) {
  const ref = useRef<HTMLElement>(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.style.setProperty("--p", "1");
      const reducedFrame = window.requestAnimationFrame(() => setProgress(1));
      return () => window.cancelAnimationFrame(reducedFrame);
    }

    let frame = 0;
    let last = -1;

    const read = () => {
      frame = 0;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;

      // pinned acts run across their runway; flowing acts run across the
      // distance from entering the lower third to clearing the upper third
      const p = pin
        ? (-r.top) / Math.max(1, el.offsetHeight - vh)
        : (vh * 0.82 - r.top) / Math.max(1, vh * 0.82 + r.height * 0.55);

      const clamped = Math.min(1, Math.max(0, p));
      el.style.setProperty("--p", clamped.toFixed(4));
      if (Math.abs(clamped - last) > 0.004) {
        last = clamped;
        setProgress(clamped);
      }
    };

    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(read);
    };

    read();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [pin]);

  return (
    <section
      ref={ref}
      id={id}
      className={`act${pin ? " act-pinned" : ""} ${className}`}
      style={pin ? ({ "--runway": runway } as React.CSSProperties) : undefined}
    >
      <ActProgress.Provider value={progress}>
        <div className="act-stage">{children}</div>
      </ActProgress.Provider>
    </section>
  );
}
