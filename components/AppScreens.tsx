"use client";

import Image from "next/image";
import { useEffect, useState, type CSSProperties, type KeyboardEvent } from "react";

const screens = [
  { file: "1-login.webp", en: "Login", ar: "تسجيل الدخول" },
  { file: "2-dashboard.webp", en: "Dashboard", ar: "لوحة المتابعة" },
  { file: "3-daily-report.webp", en: "Daily report", ar: "التقرير اليومي" },
  { file: "4-hydration.webp", en: "Hydration", ar: "الترطيب" },
  { file: "5-groom-log.webp", en: "Groom log", ar: "سجل الرعاية" },
  { file: "6-reports.webp", en: "Reports", ar: "التقارير" },
  { file: "7-nutrition.webp", en: "Nutrition", ar: "التغذية" },
  { file: "8-activity.webp", en: "Activity", ar: "النشاط" },
];

const count = screens.length;
const reach = 2; // phones shown on each side of the centred one (5 in total)
// Per distance from centre: horizontal shift (in phone widths) and scale.
const autoplayMs = 3500;
const shifts = [0, 0.78, 1.42, 1.9];
const scales = [1, 0.86, 0.72, 0.6];

// Signed distance from the centred screen, wrapped so the ring never runs out.
function offsetFrom(index: number, active: number) {
  return ((index - active + count + Math.floor(count / 2)) % count) - Math.floor(count / 2);
}

export default function AppScreens({ dir }: { dir: "ltr" | "rtl" }) {
  const [active, setActive] = useState(1);
  const [paused, setPaused] = useState(false);
  const language = dir === "rtl" ? "ar" : "en";

  // Advance on a timer; restarts after every change so a click gets a full beat.
  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setTimeout(() => setActive((current) => (current + 1) % count), autoplayMs);
    return () => window.clearTimeout(timer);
  }, [active, paused]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowRight") setActive((active + 1) % count);
    else if (event.key === "ArrowLeft") setActive((active + count - 1) % count);
    else return;
    event.preventDefault();
  };

  return (
    <div className="app-screens">
      <div
        className="app-screens__stage"
        dir="ltr"
        role="group"
        aria-roledescription={language === "ar" ? "عرض دوّار" : "carousel"}
        aria-label={language === "ar" ? "شاشات تطبيق HCS" : "HCS app screens"}
        onKeyDown={onKeyDown}
        onPointerEnter={() => setPaused(true)}
        onPointerLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
      >
        {screens.map((screen, index) => {
          const offset = offsetFrom(index, active);
          const depth = Math.min(Math.abs(offset), shifts.length - 1);
          const shown = Math.abs(offset) <= reach;
          const label = language === "ar" ? `شاشة ${screen.ar} في تطبيق HCS` : `HCS app ${screen.en.toLowerCase()} screen`;
          return (
            <button
              type="button"
              className="app-screens__phone"
              key={screen.file}
              style={{ "--shift": Math.sign(offset) * shifts[depth], "--scale": scales[depth], zIndex: 10 - depth } as CSSProperties}
              data-active={offset === 0 ? "" : undefined}
              data-hidden={shown ? undefined : ""}
              tabIndex={shown ? 0 : -1}
              aria-hidden={shown ? undefined : true}
              aria-current={offset === 0 ? true : undefined}
              aria-label={label}
              onClick={() => setActive(index)}
            >
              <span className="app-screens__body">
                <span className="app-screens__screen">
                  <Image
                    src={`/assets/app-screens/${screen.file}`}
                    alt=""
                    fill
                    sizes="(max-width: 450px) 64vw, (max-width: 600px) 288px, (max-width: 800px) 208px, (max-width: 980px) 26vw, (max-width: 1120px) 224px, (max-width: 1600px) 20vw, 320px"
                    className="app-screens__image"
                    priority={shown}
                  />
                  <span className="app-screens__island" aria-hidden="true" />
                </span>
              </span>
              <span className="app-screens__caption" dir={dir}>{screen[language]}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
