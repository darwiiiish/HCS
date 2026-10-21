"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import type { copy, Lang } from "@/content/copy";

type CapabilitiesCopy = (typeof copy)[Lang]["capabilities"];

export default function Capabilities({ capabilities }: { capabilities: CapabilitiesCopy }) {
  const railRef = useRef<HTMLUListElement>(null);
  const interactionRef = useRef({ hovered: false, focused: false });
  const [paused, setPaused] = useState(false);
  const [position, setPosition] = useState({ index: 0 });
  const count = capabilities.items.length;

  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;
    const measure = () => {
      const first = rail.firstElementChild as HTMLElement | null;
      if (!first) return;
      const gap = parseFloat(getComputedStyle(rail).columnGap) || 0;
      const stride = first.getBoundingClientRect().width + gap;
      if (Math.abs(rail.scrollLeft) >= count * stride - 1) {
        const direction = getComputedStyle(rail).direction === "rtl" ? -1 : 1;
        const remainder = Math.abs(rail.scrollLeft) % (count * stride);
        rail.scrollTo({ left: direction * (remainder > count * stride - 1 ? 0 : remainder), behavior: "instant" });
      }
      setPosition({
        index: Math.round(Math.abs(rail.scrollLeft) / stride) % count,
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(rail);
    rail.addEventListener("scroll", measure, { passive: true });
    return () => { observer.disconnect(); rail.removeEventListener("scroll", measure); };
  }, [count]);

  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const syncPreference = () => setPaused(media.matches);
    syncPreference();
    media.addEventListener("change", syncPreference);
    return () => media.removeEventListener("change", syncPreference);
  }, []);

  useEffect(() => {
    const rail = railRef.current;
    if (!rail || paused) return;
    let visible = false;
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }, { threshold: 0.35 });
    observer.observe(rail);
    const timer = window.setInterval(() => {
      if (!visible || document.hidden || interactionRef.current.hovered || interactionRef.current.focused) return;
      const first = rail.firstElementChild as HTMLElement | null;
      if (!first) return;
      const stride = first.getBoundingClientRect().width + (parseFloat(getComputedStyle(rail).columnGap) || 0);
      const direction = getComputedStyle(rail).direction === "rtl" ? -1 : 1;
      const next = Math.round(Math.abs(rail.scrollLeft) / stride) + 1;
      rail.scrollTo({ left: direction * next * stride, behavior: "smooth" });
    }, 4500);
    return () => { observer.disconnect(); clearInterval(timer); };
  }, [paused]);

  const lastIndex = count - 1;
  const goTo = (index: number) => {
    const rail = railRef.current;
    const first = rail?.firstElementChild as HTMLElement | null;
    if (!rail || !first) return;
    const gap = parseFloat(getComputedStyle(rail).columnGap) || 0;
    const direction = getComputedStyle(rail).direction === "rtl" ? -1 : 1;
    rail.scrollTo({
      left: direction * Math.max(0, Math.min(lastIndex, index)) * (first.getBoundingClientRect().width + gap),
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    if (event.target !== event.currentTarget) return;
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      goTo(position.index + ((event.key === "ArrowRight") !== rtl ? 1 : -1));
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      goTo(event.key === "Home" ? 0 : lastIndex);
    }
  };

  return (
    <section className="capabilities" id="activity" aria-labelledby="capabilities-title">
      <div className="capabilities__inner">
        <header className="capabilities__heading">
          <div>
            <h2 id="capabilities-title">{capabilities.title}</h2>
            <p>{capabilities.intro}</p>
          </div>
          <div className="capabilities__navigation">
            <span className="capabilities__range"><bdi>{position.index + 1} / {count}</bdi></span>
            <button type="button" className="capabilities__playback" aria-controls="capabilities-gallery" onClick={() => setPaused(!paused)}>
              <svg viewBox="0 0 24 24" aria-hidden="true">{paused ? <path d="m9 5 11 7-11 7Z" /> : <path d="M8 5v14M16 5v14" />}</svg>
              {paused ? capabilities.resume : capabilities.pause}
            </button>
          </div>
        </header>
        <ul ref={railRef} className="capabilities__rail" id="capabilities-gallery" aria-label={capabilities.galleryLabel} tabIndex={0} onKeyDown={onKeyDown}
          onPointerEnter={(event) => { if (event.pointerType === "mouse") interactionRef.current.hovered = true; }}
          onPointerLeave={() => { interactionRef.current.hovered = false; }}
          onFocusCapture={() => { interactionRef.current.focused = true; }}
          onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) interactionRef.current.focused = false; }}>
          {[...capabilities.items, ...capabilities.items].map((item, index) => {
            // The second copy only fills the loop: no headings or image text, so search engines see each card once.
            const clone = index >= count;
            const Title = clone ? "p" : "h3";
            return (
              <li className="capabilities__item" key={`${item.key}-${index}`} aria-hidden={clone || undefined}>
                <article>
                  <div className="capabilities__visual">
                    <Image src={`/assets/capability-${item.key}-charcoal-v4.webp`} alt={clone ? "" : item.alt} width={960} height={720} sizes="(max-width: 600px) 80vw, (max-width: 1000px) 45vw, 23vw" />
                  </div>
                  <div className="capabilities__copy">
                    <span className="capabilities__status" data-current={item.current}>{item.status}</span>
                    <Title className="capabilities__title">{item.title}</Title>
                    <p>{item.body}</p>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
