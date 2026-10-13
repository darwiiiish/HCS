"use client";

import { useEffect, useRef, useState } from "react";
import type { copy, Lang } from "@/content/copy";

type Demo = (typeof copy)[Lang]["demo"];
type StateKey = keyof Demo["states"];

type ProcessedDemoProps = {
  demo: Demo;
};

/**
 * Measured by running runs/posture6-colic-yolo26s at conf 0.50 over the source file, in
 * seconds of this clip. Provenance and the original timings live in
 * public/assets/hcs-clinic-rolling.source.txt — keep the two in step.
 */
const TIMELINE: { at: number; state: StateKey }[] = [
  { at: 0, state: "standing" },
  { at: 3, state: "lying" },
  { at: 6, state: "rolling" },
  { at: 12, state: "lying" },
  { at: 15, state: "rolling" },
  { at: 17, state: "lying" },
  { at: 19, state: "rolling" },
  { at: 21, state: "lying" },
  { at: 23, state: "standing" },
];

const stateAt = (time: number): StateKey => {
  let current: StateKey = TIMELINE[0].state;
  for (const entry of TIMELINE) {
    if (time >= entry.at) current = entry.state;
  }
  return current;
};

export default function ProcessedDemo({ demo }: ProcessedDemoProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<StateKey>(TIMELINE[0].state);

  // The label is driven off playback time rather than a timer, so scrubbing stays honest.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const sync = () => setState(stateAt(video.currentTime));
    video.addEventListener("timeupdate", sync);
    video.addEventListener("seeked", sync);
    return () => {
      video.removeEventListener("timeupdate", sync);
      video.removeEventListener("seeked", sync);
    };
  }, []);

  return (
    <section className="demo" id="demo" aria-labelledby="demo-title">
      <header className="demo__intro">
        <p className="demo__eyebrow">{demo.eyebrow}</p>
        <h2 id="demo-title">{demo.title}</h2>
        <p className="demo__lede">{demo.lede}</p>
      </header>

      <figure className="demo__monitor">
        <div className="demo__bezel">
          <div className="demo__screen">
            <video
              ref={videoRef}
              className="demo__video"
              src="/assets/hcs-clinic-rolling.mp4"
              poster="/assets/hcs-clinic-rolling-poster.jpg"
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
              aria-label={demo.title}
            />
            {/* Top-left of the screen, where a stall monitor puts its channel readout. */}
            <div className="demo__status" data-state={state}>
              <span className="demo__live">
                <i aria-hidden="true" />
                {demo.liveLabel}
              </span>
              <strong aria-live="polite">{demo.states[state]}</strong>
            </div>
          </div>
          <span className="demo__stand" aria-hidden="true" />
        </div>
        <figcaption>{demo.caption}</figcaption>
      </figure>

      <p className="demo__note">{demo.note}</p>
    </section>
  );
}
