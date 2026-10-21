"use client";

import { useEffect, useRef, useState } from "react";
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

/** Devices not out yet: shown blacked out with a "Soon" stamp under them, still turnable. */
const COMING_SOON = new Set(["band"]);

const clamp = (value: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, value));
const DEG = 180 / Math.PI;

/** The orbit that turns a feature toward the viewer, kept partway to the device's resting pose so it never reads flat-on. */
const orbitFor = (model: Model, key: string, narrow: boolean) => {
  const [x, y, z] = model.normals[key];
  const theta = model.orbit.theta * 0.35 + Math.atan2(x, z) * DEG * 0.65;
  const phi = clamp(Math.acos(clamp(y / Math.hypot(x, y, z), -1, 1)) * DEG, 55, 96);
  return `${theta.toFixed(1)}deg ${phi.toFixed(1)}deg ${narrow ? "100%" : model.orbit.radius}`;
};

export default function HardwareStage({ hardware }: HardwareStageProps) {
  const modelRefs = useRef<(ModelViewerElement | null)[]>([]);
  const [active, setActive] = useState({ product: 0, feature: 0 });
  const [handled, setHandled] = useState(false);
  const { products } = hardware;

  // model-viewer brings three.js (~1MB); parse it only when the section is about to be seen,
  // not during page load where it blocked the main thread for seconds on phones.
  const sectionRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      io.disconnect();
      import("@google/model-viewer");
    }, { rootMargin: "800px 0px" });
    io.observe(section);
    return () => io.disconnect();
  }, []);

  // Feature selection changes the viewing angle; page scroll never changes the selection.
  useEffect(() => {
    let cancelled = false;
    const narrow = window.matchMedia("(max-width: 980px)");
    const orient = () => {
      const model = modelRefs.current[active.product];
      const product = products[active.product];
      if (model) model.cameraOrbit = orbitFor(MODELS[product.key], product.features[active.feature].key, narrow.matches);
    };
    customElements.whenDefined("model-viewer").then(() => {
      if (!cancelled) orient();
    });
    narrow.addEventListener("change", orient);
    return () => {
      cancelled = true;
      narrow.removeEventListener("change", orient);
    };
  }, [active, products]);

  useEffect(() => {
    const models = modelRefs.current.filter((model): model is ModelViewerElement => Boolean(model));
    const onChange = (event: Event) => {
      if ((event as CustomEvent<{ source: string }>).detail?.source === "user-interaction") setHandled(true);
    };
    models.forEach((model) => model.addEventListener("camera-change", onChange));
    return () => models.forEach((model) => model.removeEventListener("camera-change", onChange));
  }, []);

  const goTo = (product: number, feature = 0) => {
    if (product !== active.product) setHandled(false);
    setActive({ product, feature });
  };
  const current = products[active.product];

  return (
    <section className="hardware" id="hardware" aria-labelledby="hardware-title" ref={sectionRef}>
      <div className="hardware__track">
        <div className="hardware__stage">
          {/* Copy and feature controls follow the explicitly selected device. */}
          <div className="hardware__head" key={current.key}>
            <p className="sr-only" id="hardware-title">{hardware.eyebrow}</p>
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
                  hidden={index !== active.product}
                  aria-hidden={index !== active.product}
                  data-soon={COMING_SOON.has(product.key) || undefined}
                >
                  <div className="hardware__body">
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
                      exposure="1.15"
                      shadow-intensity="0.4"
                      loading="lazy"
                      disable-zoom=""
                      disable-pan=""
                      disable-tap=""
                      interaction-prompt="none"
                    />
                    {COMING_SOON.has(product.key) && <p className="hardware__soon">{hardware.soonLabel}</p>}
                  </div>
                </div>
              );
            })}
            <nav className="hardware__pager" aria-label={hardware.railLabel}>
              {products.map((product, index) => (
                <button
                  type="button"
                  key={product.key}

                  onClick={() => goTo(index)}
                  aria-current={index === active.product || undefined}
                  aria-pressed={index === active.product}
                >
                  <span>{product.name}</span>
                </button>
              ))}
            </nav>
            <p className="hardware__cue" data-gone={handled || undefined} aria-hidden="true">

              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20 8a8 8 0 0 0-14-2L3 9m0 0V4m0 5h5M4 16a8 8 0 0 0 14 2l3-3m0 0v5m0-5h-5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" /></svg><span>{hardware.cue}</span>
            </p>
          </div>

          {current.key === "camera" && (
            <div className="hardware__setups">
              <h4 className="hardware__setups-title">{hardware.setups.title}</h4>
              <ul className="hardware__setups-list">
                {hardware.setups.items.map((setup) => (
                  <li className="hardware__setup" key={setup.key}>
                    <h5 className="hardware__setup-situation">{setup.situation}</h5>
                    <p className="hardware__setup-solution">{setup.solution}</p>
                    <p className="hardware__setup-body">{setup.body}</p>
                    <p className="hardware__setup-fits">{setup.fits}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

    </section>
  );
}
