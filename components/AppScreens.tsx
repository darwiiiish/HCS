"use client";

import Image from "next/image";
import { useEffect, useId, useState, type CSSProperties, type KeyboardEvent } from "react";

const screens = [
  {
    file: "1-login.webp",
    en: "Login",
    ar: "تسجيل الدخول",
    brief: {
      en: "Members sign in with their HCS account. New owners can request access to HCS.",
      ar: "يسجّل الأعضاء الدخول بحساب HCS، ويمكن للملاك الجدد طلب الانضمام إلى HCS.",
    },
  },
  {
    file: "2-dashboard.webp",
    en: "Dashboard",
    ar: "لوحة المتابعة",
    brief: {
      en: "The live stall camera, today’s vitality score and the horse’s behaviour timeline on one screen.",
      ar: "بث كاميرا الإسطبل المباشر، ودرجة الحيوية لليوم، وسجل سلوك الحصان في شاشة واحدة.",
    },
  },
  {
    file: "3-daily-report.webp",
    en: "Daily report",
    ar: "التقرير اليومي",
    brief: {
      en: "A summary of the day: hydration, nutrition, movement and care, with clips of its key moments.",
      ar: "ملخص اليوم: الترطيب والتغذية والحركة والرعاية، مع مقاطع لأبرز لحظاته.",
    },
  },
  {
    file: "6-reports.webp",
    en: "Reports",
    ar: "التقارير",
    brief: {
      en: "Every day’s report in one list, with a 7-day average that shows how the horse is trending.",
      ar: "تقارير كل يوم في قائمة واحدة، مع متوسط سبعة أيام يوضح اتجاه حالة الحصان.",
    },
  },
];

const count = screens.length;
const reach = 1; // phones shown on each side of the centred one (3 in total; the fourth waits off-stage)
// Per distance from centre: horizontal shift (in phone widths) and scale.
const autoplayMs = 3500;
const shifts = [0, 0.78, 1.42, 1.9];
const scales = [1, 0.86, 0.72, 0.6];

// Signed distance from the centred screen, wrapped so the ring never runs out.
function offsetFrom(index: number, active: number) {
  return ((index - active + count + Math.floor(count / 2)) % count) - Math.floor(count / 2);
}

export default function AppScreens({ dir }: { dir: "ltr" | "rtl" }) {
  // The previous position lets a phone that wraps round the ring jump instead of sweeping across it.
  const [{ active, previous }, setPosition] = useState({ active: 1, previous: 1 });
  const setActive = (next: number) => setPosition((current) => ({ active: next, previous: current.active }));
  const [paused, setPaused] = useState(false);
  const language = dir === "rtl" ? "ar" : "en";
  const briefId = useId();

  // Advance on a timer; restarts after every change so a click gets a full beat.
  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setTimeout(
      () => setPosition((current) => ({ active: (current.active + 1) % count, previous: current.active })),
      autoplayMs,
    );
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
          const wrapped = Math.abs(offset - offsetFrom(index, previous)) > reach;
          const label = language === "ar" ? `شاشة ${screen.ar} في تطبيق HCS` : `HCS app ${screen.en.toLowerCase()} screen`;
          return (
            <button
              type="button"
              className="app-screens__phone"
              key={screen.file}
              style={{ "--shift": Math.sign(offset) * shifts[depth], "--scale": scales[depth], zIndex: 10 - depth } as CSSProperties}
              data-active={offset === 0 ? "" : undefined}
              data-hidden={shown ? undefined : ""}
              data-wrapped={wrapped ? "" : undefined}
              tabIndex={shown ? 0 : -1}
              aria-hidden={shown ? undefined : true}
              aria-current={offset === 0 ? true : undefined}
              aria-label={label}
              aria-describedby={`${briefId}-${index}`}
              onClick={() => setActive(index)}
            >
              <span className="app-screens__body">
                <span className="app-screens__screen">
                  <Image
                    src={`/assets/app-screens/${screen.file}`}
                    alt=""
                    fill
                    sizes="(max-width: 450px) 54vw, (max-width: 600px) 240px, (max-width: 800px) 176px, (max-width: 980px) 22vw, (max-width: 1200px) 192px, (max-width: 1600px) 16vw, 256px"
                    className="app-screens__image"
                    priority={shown}
                  />
                  <span className="app-screens__island" aria-hidden="true" />
                </span>
              </span>
              <span className="app-screens__caption" dir={dir}>{screen[language]}</span>
              <span className="app-screens__brief" id={`${briefId}-${index}`} dir={dir}>{screen.brief[language]}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
