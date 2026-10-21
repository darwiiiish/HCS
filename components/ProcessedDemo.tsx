"use client";

import { useEffect, useRef, useState } from "react";
import type { copy, Lang } from "@/content/copy";
import type { CompanyReview } from "@/content/company-review";

type Demo = (typeof copy)[Lang]["demo"];
type StateKey = keyof Demo["states"];
type Timeline = { at: number; state: StateKey }[];

type ProcessedDemoProps = {
  demo: Demo;
  evidence: CompanyReview["demo"];
};

/**
 * Timelines are measured by running runs/posture6-colic-yolo26s at conf 0.50 over each clip, in
 * seconds of that clip. Provenance, licence and the measurements live in the matching
 * public/assets/hcs-clinic-*.source.txt — keep the two in step.
 */
const CLIPS: Record<string, { src: string; poster: string; timeline: Timeline }> = {
  rolling: {
    src: "/assets/hcs-clinic-rolling.mp4",
    poster: "/assets/hcs-clinic-rolling-poster.jpg",
    timeline: [
      { at: 0, state: "standing" },
      { at: 3, state: "lying" },
      { at: 6, state: "rolling" },
      { at: 12, state: "lying" },
      { at: 15, state: "rolling" },
      { at: 17, state: "lying" },
      { at: 19, state: "rolling" },
      { at: 21, state: "lying" },
      { at: 23, state: "standing" },
    ],
  },
  rising: {
    src: "/assets/hcs-clinic-rising.mp4",
    poster: "/assets/hcs-clinic-rising-poster.jpg",
    timeline: [
      { at: 0, state: "standing" },
      { at: 1, state: "lying" },
      { at: 7, state: "rolling" },
      // 8-10s: no posture clears 0.50 (lying and rolling trade places around 0.45-0.55)
      { at: 8, state: "uncertain" },
      { at: 10, state: "lying" },
      { at: 12, state: "standing" },
    ],
  },
  recumbency: {
    src: "/assets/hcs-clinic-recumbency.mp4",
    poster: "/assets/hcs-clinic-recumbency-poster.jpg",
    timeline: [{ at: 0, state: "lying" }],
  },
};

const stateAt = (timeline: Timeline, time: number): StateKey => {
  let current: StateKey = timeline[0].state;
  for (const entry of timeline) {
    if (time >= entry.at) current = entry.state;
  }
  return current;
};

export default function ProcessedDemo({ demo, evidence }: ProcessedDemoProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [active, setActive] = useState(0);
  const clipCopy = demo.clips[active];
  const clip = CLIPS[clipCopy.key];
  const [state, setState] = useState<StateKey>(clip.timeline[0].state);

  // The label is driven off playback time rather than a timer, so scrubbing stays honest.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const sync = () => setState(stateAt(clip.timeline, video.currentTime));
    sync();
    video.addEventListener("timeupdate", sync);
    video.addEventListener("seeked", sync);
    return () => {
      video.removeEventListener("timeupdate", sync);
      video.removeEventListener("seeked", sync);
    };
  }, [clip]);

  // Play only while on screen. Autoplay made browsers fetch the 5MB clip during page load.
  const inViewRef = useRef(false);
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (inViewRef.current) video.play().catch(() => {});
    const io = new IntersectionObserver(([entry]) => {
      inViewRef.current = entry.isIntersecting;
      if (entry.isIntersecting) video.play().catch(() => {});
      else video.pause();
    }, { threshold: 0.25 });
    io.observe(video);
    return () => io.disconnect();
  }, [clip]);

  return (
    <section className="demo" id="demo" aria-labelledby="demo-title">
      <header className="demo__intro">
        <div className="demo__heading">
          <p className="demo__eyebrow">{demo.eyebrow}</p>
          <h2 id="demo-title">{demo.title.replace(". ", ".\n")}</h2>
        </div>
        {clipCopy.lede && <p className="demo__lede" aria-live="polite">{clipCopy.lede}</p>}
      </header>

      <div className="demo__stage">
        <figure className="demo__monitor" id="demo-panel" role="tabpanel" aria-labelledby={`demo-tab-${clipCopy.key}`} tabIndex={0}>
          <div className="demo__screen">
            <video
              key={clipCopy.key}
              ref={videoRef}
              className="demo__video"
              src={clip.src}
              poster={clip.poster}
              muted
              // No player bar on the clip; a click pauses or resumes it instead.
              onClick={(event) => (event.currentTarget.paused ? event.currentTarget.play() : event.currentTarget.pause())}
              onEnded={() => setActive((current) => (current + 1) % demo.clips.length)}
              playsInline
              preload="none"
              aria-label={`${demo.title} ${clipCopy.tab}`}
            />
            {/* Top-left of the screen, where a stall monitor puts its channel readout. */}
            <div className="demo__status" data-state={state}>
              <span className="demo__live">{evidence.recorded}</span>
              <strong aria-live="polite">{demo.states[state]}</strong>
            </div>
          </div>
        </figure>
        <div className="demo__selector">
          <div className="demo__clips" role="tablist" aria-orientation="vertical" aria-label={demo.clipsLabel}>
            {demo.clips.map((c, i) => (
              <button
                key={c.key}
                type="button"
                role="tab"
                id={`demo-tab-${c.key}`}
                aria-selected={i === active}
                aria-controls="demo-panel"
                tabIndex={i === active ? 0 : -1}
                className="demo__clip"
                onClick={() => setActive(i)}
                onKeyDown={(event) => {
                  const next = event.key === "ArrowDown" ? (i + 1) % demo.clips.length
                    : event.key === "ArrowUp" ? (i - 1 + demo.clips.length) % demo.clips.length
                    : event.key === "Home" ? 0
                    : event.key === "End" ? demo.clips.length - 1 : null;
                  if (next === null) return;
                  event.preventDefault();
                  setActive(next);
                  document.getElementById(`demo-tab-${demo.clips[next].key}`)?.focus();
                }}
              >
                <span className="demo__clip-index" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
                <span className="demo__clip-name">{c.tab}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="demo__note">
        <p className="demo__credit">
          {demo.credit.before}
          <a href={demo.credit.workHref} target="_blank" rel="noopener">
            {demo.credit.work}
          </a>
          {demo.credit.middle}
          <a href={demo.credit.licenseHref} target="_blank" rel="noopener license">
            {demo.credit.license}
          </a>
          {demo.credit.after}
        </p>
      </div>
    </section>
  );
}
