"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { ModelViewerElement } from "@google/model-viewer";
import type { copy, Lang } from "@/content/copy";

type Hardware = (typeof copy)[Lang]["hardware"];

type HardwareStageProps = {
  hardware: Hardware;
};

/** A feature's surface normal, in model units; the camera swings round to face it when the feature is read. */
type Model = { src: string; poster: string; orbit: { theta: number; phi: number; radius: string }; normals: Record<string, [number, number, number]> };

const MODELS: Record<string, Model> = {
  camera: {
    src: "/assets/models/component-camera-v3.glb",
    poster: "/assets/component-camera-v3.webp",
    orbit: { theta: -55, phi: 78, radius: "80%" },
    // Raycast off the v3 mesh, which lies along +Z: lens at the front, hood over the top, bracket underneath.
    normals: {
      lens: [0, -0.316, 0.949],
      ir: [-0.031, -0.331, 0.943],
      hood: [-0.269, 0.887, 0.376],
      mount: [-0.977, -0.197, -0.087],
    },
  },
  band: {
    src: "/assets/models/component-band-v2.glb",
    poster: "/assets/component-band-v2.webp",
    orbit: { theta: 0, phi: 60, radius: "84%" },
    normals: {
      pod: [0.003, 0.126, 0.992],
      strap: [-0.389, 0.096, 0.916],
      light: [0.001, -0.004, 1],
      buckle: [-0.308, -0.012, 0.951],
    },
  },
};

// Each device owns an equal slice of the track. Within its slice, d runs −0.5 → 0.5; features
// hand over across the middle band and the device slides out past HANDOVER.
const FEATURE_SPAN = 0.42;
const HANDOVER = 0.42;
// model-viewer draws each device at full device-pixel resolution. The canvas is laid out at this
// fraction and scaled back up on the compositor; keep in step with --render in the stylesheet.
const RENDER_SCALE = 0.7;
// However fast the reader scrolls forward, a feature stays up at least this long so it can be read.
const HOLD_MS = 800;
const clamp = (value: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, value));
const DEG = 180 / Math.PI;

/** The orbit that turns a feature toward the viewer, kept partway to the device's resting pose so it never reads flat-on. */
const orbitFor = (model: Model, key: string, narrow: boolean) => {
  const [x, y, z] = model.normals[key];
  const theta = model.orbit.theta * 0.35 + Math.atan2(x, z) * DEG * 0.65;
  const phi = clamp(Math.acos(clamp(y / Math.hypot(x, y, z), -1, 1)) * DEG, 55, 96);
  return `${theta.toFixed(1)}deg ${phi.toFixed(1)}deg ${narrow ? "125%" : model.orbit.radius}`;
};

type Spot = { product: number; feature: number };
type Products = Hardware["products"];
/** A feature's place in the run of every device's features, and back. */
const flatten = (products: Products, spot: Spot) =>
  products.slice(0, spot.product).reduce((sum, product) => sum + product.features.length, 0) + spot.feature;
const unflatten = (products: Products, index: number): Spot => {
  let product = 0;
  while (product < products.length - 1 && index >= products[product].features.length) index -= products[product++].features.length;
  return { product, feature: index };
};

export default function HardwareStage({ hardware }: HardwareStageProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const deviceRefs = useRef<(HTMLDivElement | null)[]>([]);
  const modelRefs = useRef<(ModelViewerElement | null)[]>([]);
  const pagerRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const bodyRefs = useRef<(HTMLDivElement | null)[]>([]);
  const wordRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const [wanted, setWanted] = useState({ product: 0, feature: 0 });
  const [active, setActive] = useState(wanted);
  const shownAt = useRef(0);
  // The loop reads which device is on stage, and is woken when that changes.
  const activeRef = useRef(active);
  const wakeRef = useRef<() => void>(() => {});
  // A pager or rail click jumps straight to its feature instead of stepping through the ones between.
  const jumpRef = useRef<number | null>(null);
  const [handled, setHandled] = useState(false);
  const { products } = hardware;
  const count = products.length;

  // model-viewer registers a custom element, so it can only load in the browser.
  useEffect(() => {
    import("@google/model-viewer");
  }, []);

  // Scroll only moves flat layers (opacity, transform); the 3D camera is left to the reader's
  // hand and to feature changes, so the model redraws a handful of times rather than every frame.
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let target = 0;
    let shown = -1;
    let stage = -1;
    let frame = 0;
    let visible = false;
    let last = "";
    let clock = 0;
    const hidden: boolean[] = [];

    const measure = () => {
      const rect = track.getBoundingClientRect();
      const travel = Math.max(1, rect.height - window.innerHeight);
      target = clamp(-rect.top / travel, 0, 1) * count;
    };

    const render = (now = performance.now()) => {
      frame = 0;
      const dt = clock ? Math.min(64, now - clock) : 16.7;
      clock = now;
      const still = reduced.matches;
      const ease = 1 - Math.exp(-dt / 70);
      shown = shown < 0 || still ? target : shown + (target - shown) * ease;
      if (Math.abs(target - shown) < 0.0004) shown = target;
      // The devices follow the scroll only within the slice of the one on stage: a device does not
      // leave until every one of its features has been shown, however far ahead the scroll is.
      const on = activeRef.current.product;
      const goal = clamp(shown, on === 0 ? 0 : on + 0.5 - HANDOVER, on === count - 1 ? count : on + 0.5 + HANDOVER);
      stage = stage < 0 || still ? goal : stage + (goal - stage) * ease;
      if (Math.abs(goal - stage) < 0.0004) stage = goal;
      const progress = stage;

      const product = clamp(Math.floor(shown), 0, count - 1);
      deviceRefs.current.forEach((device, index) => {
        if (!device) return;
        // The first device is already standing when the stage pins; the last one stays.
        const d = clamp(progress - index - 0.5, index === 0 ? -HANDOVER : -1, index === count - 1 ? HANDOVER : 1);
        const far = Math.abs(d);
        const opacity = clamp((0.54 - far) / 0.08, 0, 1);

        const pager = pagerRefs.current[index];
        if (pager) pager.style.setProperty("--fill", clamp((progress - index - 0.5 + FEATURE_SPAN) / (FEATURE_SPAN * 2), 0, 1).toFixed(3));

        // A device that is out of sight is taken out of layout, so model-viewer sees it leave the
        // viewport: with only one model visible it draws straight to screen instead of copying
        // every frame out of a shared canvas.
        if (opacity === 0) {
          if (!hidden[index]) { hidden[index] = true; device.style.opacity = "0"; device.style.display = "none"; }
          return;
        }
        if (hidden[index] !== false) { hidden[index] = false; device.style.display = ""; }

        const out = Math.max(0, far - HANDOVER);
        const scale = still ? 1 : 1 - out * 1.6;
        // Leaving devices slide off to one side and the next arrives from the other.
        const shift = still ? 0 : -Math.sign(d) * out * 200;
        device.style.opacity = opacity.toFixed(3);
        const body = bodyRefs.current[index];
        if (body) body.style.transform = `translate3d(${shift.toFixed(2)}vw, 0, 0) scale(${(scale / RENDER_SCALE).toFixed(4)})`;
        const word = wordRefs.current[index];
        if (word) word.style.transform = `translate3d(calc(-50% - ${(still ? 0 : d * 34).toFixed(2)}vw), -54%, 0)`;
      });

      const d = shown - product - 0.5;
      const features = products[product].features.length;
      const feature = clamp(Math.floor(((d + FEATURE_SPAN) / (FEATURE_SPAN * 2)) * features), 0, features - 1);
      const key = `${product}:${feature}`;
      if (key !== last) {
        last = key;
        setWanted({ product, feature });
      }

      if (visible && (shown !== target || stage !== goal)) frame = requestAnimationFrame(render);
    };
    const schedule = () => { measure(); if (!frame) { clock = 0; frame = requestAnimationFrame(render); } };
    wakeRef.current = schedule;

    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) schedule(); });
    observer.observe(track);
    measure();
    render();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [count, products]);

  // Scroll says which feature it wants; going forward the stage walks toward it one feature at a
  // time, each held long enough to read. Going back it follows at once, so a device the reader
  // scrolls back to is never held off stage behind the queue.
  useEffect(() => {
    const at = flatten(products, active);
    const to = flatten(products, wanted);
    if (jumpRef.current === to) jumpRef.current = null;
    if (at === to) return;
    const jumping = jumpRef.current !== null || to < at;
    const apply = () => {
      shownAt.current = performance.now();
      setActive(jumping ? wanted : unflatten(products, at + Math.sign(to - at)));
    };
    const wait = jumping ? 0 : HOLD_MS - (performance.now() - shownAt.current);
    if (wait <= 0) { apply(); return; }
    const timer = window.setTimeout(apply, wait);
    return () => window.clearTimeout(timer);
  }, [wanted, active, products]);

  useEffect(() => {
    activeRef.current = active;
    wakeRef.current();
  }, [active]);

  // Each new feature swings the device round to face it; model-viewer eases the turn itself.
  useEffect(() => {
    const model = modelRefs.current[active.product];
    if (!model) return;
    const product = products[active.product];
    model.cameraOrbit = orbitFor(MODELS[product.key], product.features[active.feature].key, window.innerWidth <= 980);
  }, [active, products]);

  // The drag cue retires once the reader has turned a device by hand.
  useEffect(() => {
    const models = modelRefs.current.filter((model): model is ModelViewerElement => Boolean(model));
    const onChange = (event: Event) => {
      if ((event as CustomEvent<{ source: string }>).detail?.source === "user-interaction") setHandled(true);
    };
    models.forEach((model) => model.addEventListener("camera-change", onChange));
    return () => models.forEach((model) => model.removeEventListener("camera-change", onChange));
  }, []);

  /** Scroll so that device `product` shows feature `feature` (or its first one). */
  const goTo = (product: number, feature = 0) => {
    const track = trackRef.current;
    if (!track) return;
    const features = products[product].features.length;
    const d = -FEATURE_SPAN + ((feature + 0.5) / features) * FEATURE_SPAN * 2;
    const travel = track.offsetHeight - window.innerHeight;
    const top = track.getBoundingClientRect().top + window.scrollY + ((product + 0.5 + d) / count) * travel;
    jumpRef.current = flatten(products, { product, feature });
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top, behavior: reduced ? "auto" : "smooth" });
  };

  const current = products[active.product];
  const total = String(current.features.length).padStart(2, "0");
  const atEnd = active.product === count - 1 && active.feature === current.features.length - 1;

  return (
    <section className="hardware" id="hardware" aria-labelledby="hardware-title">
      <div className="hardware__track" ref={trackRef} style={{ "--devices": count } as CSSProperties}>
        <div className="hardware__stage">
          {/* Keyed on the device so the heading rises afresh at every hand-over. */}
          <div className="hardware__head" key={current.key}>
            <p className="hardware__eyebrow" id="hardware-title">{hardware.eyebrow}</p>
            <h3 className="hardware__name">{current.name}</h3>
            <p className="hardware__tagline">{current.tagline}</p>
          </div>

          <div className="hardware__viewport">
            <span className="hardware__floor" aria-hidden="true" />
            {products.map((product, index) => {
              const model = MODELS[product.key];
              return (
                <div
                  className="hardware__device"
                  key={product.key}
                  ref={(node) => { deviceRefs.current[index] = node; }}
                  aria-hidden={index !== active.product}
                >
                  {/* The name, set huge behind the device, drifts against the scroll. */}
                  <span className="hardware__word" ref={(node) => { wordRefs.current[index] = node; }} aria-hidden="true">{product.name}</span>
                  <div className="hardware__body" ref={(node) => { bodyRefs.current[index] = node; }}>
                    <model-viewer
                      ref={(node: ModelViewerElement | null) => { modelRefs.current[index] = node; }}
                      class="hardware__model"
                      src={model.src}
                      poster={model.poster}
                      alt={product.alt}
                      camera-orbit={`${model.orbit.theta}deg ${model.orbit.phi}deg ${model.orbit.radius}`}
                      min-camera-orbit="auto 25deg auto"
                      max-camera-orbit="auto 120deg auto"
                      camera-controls=""
                      touch-action="pan-y"
                      interpolation-decay="140"
                      environment-image="neutral"
                      exposure="1.05"
                      shadow-intensity="0"
                      loading="eager"
                      disable-zoom=""
                      disable-pan=""
                      disable-tap=""
                      interaction-prompt="none"
                    />
                  </div>
                </div>
              );
            })}
            {/* Scroll walks the features, so say so until the last one is up; drag is the other way in. */}
            <p className="hardware__cue" data-gone={(handled && atEnd) || undefined} aria-hidden="true">
              <span className="hardware__cue-scroll" data-gone={atEnd || undefined}><b />{hardware.scrollCue}</span>
              <span className="hardware__cue-drag" data-gone={handled || undefined}><i />{hardware.cue}</span>
            </p>
          </div>

          {/* One capability at a time: the outgoing one folds away, then the next is written in. */}
          <div className="hardware__captions">
            <div className="hardware__story" key={current.key} aria-hidden="true">
              {current.features.map((item, at) => (
                <div className="hardware__caption" key={item.key} data-on={at === active.feature || undefined}>
                  <span className="hardware__caption-index"><em>{String(at + 1).padStart(2, "0")}</em> / {total}</span>
                  <i />
                  <b>{item.title}</b>
                  <span className="hardware__caption-body">{item.body}</span>
                </div>
              ))}
            </div>

            <ol className="hardware__rail" aria-label={hardware.featuresLabel}>
              {current.features.map((item, at) => (
                <li key={`${current.key}-${item.key}`}>
                  <button type="button" onClick={() => goTo(active.product, at)} aria-current={at === active.feature || undefined}>
                    <span>{String(at + 1).padStart(2, "0")}</span>
                    <span>{item.title}</span>
                  </button>
                </li>
              ))}
            </ol>
          </div>

          <ol className="sr-only" aria-label={hardware.featuresLabel}>
            {current.features.map((item) => (
              <li key={`${current.key}-${item.key}`}>{item.title}: {item.body}</li>
            ))}
          </ol>

          <nav className="hardware__pager" aria-label={hardware.railLabel}>
            {products.map((product, index) => (
              <button
                type="button"
                key={product.key}
                ref={(node) => { pagerRefs.current[index] = node; }}
                onClick={() => goTo(index)}
                aria-current={index === active.product || undefined}
              >
                <span>{product.name}</span>
                <i aria-hidden="true" />
              </button>
            ))}
          </nav>
        </div>
      </div>

      <p className="hardware__note">{hardware.note}</p>
    </section>
  );
}
