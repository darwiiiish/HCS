"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import type { copy, Lang } from "@/content/copy";

type Camera = (typeof copy)[Lang]["hero"]["camera"];
type FrameKey = "standing" | "lying" | "rolling" | "care" | "security" | "vet";
type Posture = "standing" | "lying" | "rolling" | "flank_watch";
type Box = { cls: Posture | "person"; conf: number; box: [number, number, number, number] };
type EventKey = "groom" | "security" | "health" | "vet" | "report";
type Kind = "care" | "security" | "health" | "report";

type HeroCameraProps = {
  camera: Camera;
  dir: "ltr" | "rtl";
};

/**
 * The hero horse through the stall camera, across one night: who came, what they did,
 * and the moment something went wrong. The frames are generated twins of the hero
 * portrait; the wearable values are illustrative and explicitly marked planned.
 *
 * Every box is posture6-colic-yolo26s output on that frame at the 0.50 operating confidence,
 * unedited: the horse's top posture box first, then any person. Where the model misses
 * something (the visitor at the door) there is no box. Provenance and the raw detections
 * live in public/assets/hero-cam.source.txt; re-run the model if a frame changes.
 */
const FRAMES: Record<FrameKey, { src: string; boxes: Box[] }> = {
  standing: { src: "/assets/hero-cam-standing-cctv-v2.webp", boxes: [{ cls: "standing", conf: 0.92, box: [0.3418, 0.2248, 0.645, 0.8922] }] },
  lying: { src: "/assets/hero-cam-lying-cctv-v2.webp", boxes: [{ cls: "lying", conf: 0.87, box: [0.2452, 0.5498, 0.7424, 0.9084] }] },
  rolling: { src: "/assets/hero-cam-rolling-cctv-v2.webp", boxes: [{ cls: "rolling", conf: 0.91, box: [0.2929, 0.4639, 0.7394, 0.8744] }] },
  care: {
    src: "/assets/hero-cam-care-cctv-v1.webp",
    boxes: [
      { cls: "standing", conf: 0.92, box: [0.3361, 0.2235, 0.6419, 0.9002] },
      { cls: "person", conf: 0.59, box: [0.1285, 0.2045, 0.2851, 0.8288] },
    ],
  },
  security: { src: "/assets/hero-cam-security-cctv-v1.webp", boxes: [{ cls: "standing", conf: 0.92, box: [0.3431, 0.245, 0.6424, 0.8951] }] },
  vet: { src: "/assets/hero-cam-vet-cctv-v1.webp", boxes: [{ cls: "flank_watch", conf: 0.81, box: [0.3335, 0.2923, 0.67, 0.9055] }] },
};

// The horse itself is a shortcut to the story: its standing box, padded a little.
const ZONE = FRAMES.standing.boxes[0].box;
const ZONE_PAD = 0.03;

const VITALS: Record<FrameKey, { heart: number; respiratory: number; movement: "calm" | "changed" | "elevated" }> = {
  standing: { heart: 38, respiratory: 12, movement: "calm" },
  care: { heart: 36, respiratory: 12, movement: "calm" },
  security: { heart: 46, respiratory: 15, movement: "changed" },
  lying: { heart: 43, respiratory: 15, movement: "changed" },
  rolling: { heart: 58, respiratory: 22, movement: "elevated" },
  vet: { heart: 48, respiratory: 17, movement: "changed" },
};

const KIND: Record<EventKey, Kind> = { groom: "care", security: "security", health: "health", vet: "care", report: "report" };

/**
 * One night, as beats. `at` is ms after the blink lands; `n` is the position along
 * 18:00 → 06:00. A beat with an `event` puts that event on the card and a tick on the bar.
 */
const BEATS: { at: number; time: string; n: number; frame: FrameKey; rolls: number; event?: EventKey }[] = [
  { at: 0, time: "18:32", n: 0.044, frame: "care", rolls: 0, event: "groom" },
  { at: 1700, time: "21:05", n: 0.257, frame: "standing", rolls: 0 },
  { at: 2900, time: "01:40", n: 0.639, frame: "security", rolls: 0, event: "security" },
  { at: 4800, time: "01:52", n: 0.656, frame: "lying", rolls: 0 },
  { at: 5800, time: "02:09", n: 0.679, frame: "rolling", rolls: 1 },
  { at: 6500, time: "02:11", n: 0.682, frame: "lying", rolls: 1 },
  { at: 7200, time: "02:12", n: 0.683, frame: "rolling", rolls: 2 },
  { at: 7900, time: "02:14", n: 0.686, frame: "rolling", rolls: 3, event: "health" },
  { at: 10400, time: "02:41", n: 0.724, frame: "vet", rolls: 3, event: "vet" },
  { at: 12600, time: "06:10", n: 0.986, frame: "standing", rolls: 3, event: "report" },
];
const BLINK_MS = 260;
const LAST = BEATS.length - 1;
const TICKS = BEATS.filter((b) => b.event && b.event !== "report");

const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

export default function HeroCamera({ camera, dir }: HeroCameraProps) {
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState(false);
  const [beat, setBeat] = useState(0);
  const [phase, setPhase] = useState<"idle" | "on" | "off">("idle");
  // Once the hero starts to scroll, the invitation steps aside and a running story closes.
  const [away, setAway] = useState(false);
  const activeRef = useRef(false);
  // The invitation and the close button swap places, so focus follows whichever was used.
  const inviteRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const focusNext = useRef<"invite" | "close" | null>(null);

  const rtl = dir === "rtl";
  const pct = (v: number) => `${(v * 100).toFixed(2)}%`;
  const digits = (s: string) => (rtl ? s.replace(/\d/g, (d) => ARABIC_DIGITS[+d]) : s);

  // The frames are not needed for first paint; fetch them once the page has settled.
  useEffect(() => {
    let timer = 0;
    const later = () => { timer = window.setTimeout(() => setReady(true), 1200); };
    if (document.readyState === "complete") later();
    else window.addEventListener("load", later, { once: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("load", later);
    };
  }, []);

  useEffect(() => {
    if (!active || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timers = BEATS.slice(1).map((b, i) => window.setTimeout(() => setBeat(i + 1), BLINK_MS + b.at));
    return () => timers.forEach(window.clearTimeout);
  }, [active]);

  const open = () => {
    // Reduced motion skips the night and lands on the morning report, which tells all of it.
    setBeat(window.matchMedia("(prefers-reduced-motion: reduce)").matches ? LAST : 0);
    setReady(true);
    setActive(true);
    activeRef.current = true;
    setPhase("on");
  };
  const close = () => { setActive(false); activeRef.current = false; setPhase("off"); };
  const toggle = () => (activeRef.current ? close() : open());

  useEffect(() => {
    const target = focusNext.current === "close" ? closeRef.current : focusNext.current === "invite" ? inviteRef.current : null;
    focusNext.current = null;
    target?.focus();
  }, [active]);

  useEffect(() => {
    const hero = document.querySelector<HTMLElement>(".folio-hero");
    let frame = 0;
    const check = () => {
      frame = 0;
      if (!hero) return;
      // Measured here rather than read from HeroParallax's --hero-p, which may not be written yet this frame.
      const runway = Math.max(1, hero.offsetHeight - window.innerHeight);
      const gone = (window.scrollY - (hero.getBoundingClientRect().top + window.scrollY)) / runway > 0.06;
      setAway(gone);
      if (gone && activeRef.current) close();
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(check); };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !activeRef.current) return;
      if (document.activeElement === closeRef.current) focusNext.current = "invite";
      close();
    };
    check();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  // A code refresh can briefly preserve an index from a longer prior sequence.
  const currentBeat = Math.min(beat, LAST);
  const current = BEATS[currentBeat];
  const boxes = FRAMES[current.frame].boxes;
  const posture = boxes[0].cls as Posture;
  const vitals = VITALS[current.frame];
  // The card holds the latest event until the next one replaces it.
  const shown = BEATS.slice(0, currentBeat + 1).reverse().find((b) => b.event);
  const event = shown?.event;
  const kind = event ? KIND[event] : undefined;

  type Card = { title: string; body?: string; lines?: readonly string[]; clip?: string };
  const card: Card | null = (() => {
    if (!shown || !event) return null;
    if (event === "health") return { title: camera.alert.title, body: camera.alert.body, clip: FRAMES.rolling.src };
    if (event === "report") return { title: camera.events.report.title, lines: camera.events.report.lines };
    const { title, body } = camera.events[event];
    return { title, body, clip: FRAMES[shown.frame].src };
  })();

  return (
    <div className="hero-cam" data-phase={phase} data-active={active || undefined} data-away={away || undefined}>
      <div className="hero-cam__stage">
        <div className="hero-cam__frames" aria-hidden="true">
          {ready && (Object.keys(FRAMES) as FrameKey[]).map((key) => (
            // eslint-disable-next-line @next/next/no-img-element -- static, pre-sized layers; next/image adds nothing here
            <img key={key} className="hero-cam__frame" data-on={key === current.frame || undefined} src={FRAMES[key].src} alt="" decoding="async" />
          ))}
          <span className="hero-cam__flash" key={current.frame} />
          <span className="hero-cam__fx" />
          {boxes.map(({ cls, conf, box: [x1, y1, x2, y2] }) => (
            // Keyed by role, so the horse's box glides from frame to frame instead of blinking.
            <span
              key={cls === "person" ? "person" : "horse"}
              className="hero-cam__box"
              data-state={cls}
              style={{ left: pct(rtl ? 1 - x2 : x1), top: pct(y1), width: pct(x2 - x1), height: pct(y2 - y1) }}
            >
              <b>{cls.replace("_", " ")} {conf.toFixed(2)}</b>
            </span>
          ))}
        </div>

        {/* The invitation is the camera itself: its viewfinder already framing the horse, with the
            channel tag where the detector's label will sit once the night begins. */}
        <div
          className="hero-cam__finder"
          style={{ left: pct(rtl ? 1 - ZONE[2] : ZONE[0]), top: pct(ZONE[1]), width: pct(ZONE[2] - ZONE[0]), height: pct(ZONE[3] - ZONE[1]) }}
        >
          <span className="hero-cam__corner" data-c="tl" aria-hidden="true" />
          <span className="hero-cam__corner" data-c="tr" aria-hidden="true" />
          <span className="hero-cam__corner" data-c="bl" aria-hidden="true" />
          <span className="hero-cam__corner" data-c="br" aria-hidden="true" />
          <button
            type="button"
            ref={inviteRef}
            className="hero-cam__invite"
            aria-label={camera.story.label}
            tabIndex={active ? -1 : 0}
            onClick={() => { focusNext.current = "close"; open(); }}
          >
            <span className="hero-cam__invite-cam" aria-hidden="true"><i />{camera.channel}</span>
            <b>{camera.story.play}</b>
            <span className="hero-cam__invite-span" aria-hidden="true">{digits(camera.story.span)}</span>
            <em aria-hidden="true">▶</em>
          </button>
        </div>

        {/* Clicking the horse does what the invitation does; the invitation is the keyboard stop. */}
        <button
          type="button"
          className="hero-cam__zone"
          style={{ left: pct((rtl ? 1 - ZONE[2] : ZONE[0]) - ZONE_PAD), top: pct(ZONE[1] - ZONE_PAD), width: pct(ZONE[2] - ZONE[0] + ZONE_PAD * 2), height: pct(ZONE[3] - ZONE[1] + ZONE_PAD * 2) }}
          tabIndex={-1}
          aria-hidden="true"
          onClick={toggle}
        />
      </div>

      {active && (
        <button
          type="button"
          ref={closeRef}
          className="hero-cam__close"
          onClick={() => { focusNext.current = "invite"; close(); }}
          style={{ "--story": currentBeat / LAST } as React.CSSProperties}
        >
          <em aria-hidden="true">✕</em>
          <span>{camera.story.close}</span>
        </button>
      )}

      <div className="hero-cam__hud" aria-hidden="true">
        <p className="hero-cam__channel">
          <span className="hero-cam__rec"><i />{camera.rec}</span>
          <span>{camera.channel}</span>
          <span>{digits(current.time)}</span>
        </p>
        <section className="hero-cam__wearable">
          <p><span>{camera.wearable.label}</span><em>{camera.wearable.planned}</em></p>
          <dl>
            <div><dt>{camera.wearable.heartRate}</dt><dd>{digits(String(vitals.heart))}<small>{camera.wearable.bpm}</small></dd></div>
            <div><dt>{camera.wearable.respiratoryRate}</dt><dd>{digits(String(vitals.respiratory))}<small>{camera.wearable.perMinute}</small></dd></div>
            <div><dt>{camera.wearable.movement}</dt><dd data-state={vitals.movement}>{camera.wearable.states[vitals.movement]}</dd></div>
          </dl>
        </section>
        <div className="hero-cam__readout">
          <p className="hero-cam__status">
            <span>{camera.behaviour}</span>
            <b data-state={posture}>{camera.states[posture]}</b>
            <span className="hero-cam__rolls">{camera.rolls} <em>{digits(String(current.rolls))}</em></span>
          </p>
          <div className="hero-cam__night" style={{ "--n": current.n } as React.CSSProperties}>
            {TICKS.map((t) => (
              <i key={t.at} data-kind={t.event && KIND[t.event]} data-on={t.at <= current.at || undefined} style={{ "--at": t.n } as React.CSSProperties} />
            ))}
            <span className="hero-cam__hours">{camera.hours.map((h) => <span key={h}>{h}</span>)}</span>
          </div>
        </div>
      </div>

      <div
        className="hero-cam__alert"
        data-show={(active && card) || undefined}
        data-kind={kind}
        role="status"
        aria-live="polite"
      >
        {active && card && shown && kind && (
          <Fragment key={event}>
            <span className="hero-cam__alert-icon" aria-hidden="true">{camera.alert.source.split(" · ")[0]}</span>
            <div>
              <p className="hero-cam__alert-meta"><span><b className="hero-cam__kind">{camera.kinds[kind]}</b> {camera.alert.source}</span><span>{digits(shown.time)}</span></p>
              <p className="hero-cam__alert-title">{card.title}</p>
              {card.body && <p className="hero-cam__alert-body">{card.body}</p>}
              {card.lines && (
                <ul className="hero-cam__report">{card.lines.map((line) => <li key={line}>{line}</li>)}</ul>
              )}
            </div>
            {event === "health" && (
              <p className="hero-cam__alert-vitals"><span>{camera.wearable.planned}</span><b>{camera.wearable.heartRate} {digits(String(vitals.heart))} {camera.wearable.bpm}</b><b>{camera.wearable.respiratoryRate} {digits(String(vitals.respiratory))}{camera.wearable.perMinute}</b></p>
            )}
            {card.clip && (
              <p className="hero-cam__alert-clip">
                {/* eslint-disable-next-line @next/next/no-img-element -- same frame already loaded above */}
                <img src={card.clip} alt="" />
                <span>▶ {camera.alert.clip}</span>
              </p>
            )}
            {event === "report" && <p className="hero-cam__alert-fine">{camera.alert.fine}</p>}
          </Fragment>
        )}
      </div>
    </div>
  );
}
