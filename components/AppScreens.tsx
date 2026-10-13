"use client";

import Image from "next/image";
import { useState } from "react";

const screens = [
  { file: "1-login.png", en: "Login", ar: "تسجيل الدخول" },
  { file: "2-dashboard.png", en: "Dashboard", ar: "لوحة المتابعة" },
  { file: "3-daily-report.png", en: "Daily report", ar: "التقرير اليومي" },
  { file: "4-hydration.png", en: "Hydration", ar: "الترطيب" },
  { file: "5-groom-log.png", en: "Groom log", ar: "سجل الرعاية" },
  { file: "6-reports.png", en: "Reports", ar: "التقارير" },
  { file: "7-nutrition.png", en: "Nutrition", ar: "التغذية" },
  { file: "8-activity.png", en: "Activity", ar: "النشاط" },
];

export default function AppScreens({ dir }: { dir: "ltr" | "rtl" }) {
  const [active, setActive] = useState(1);
  const language = dir === "rtl" ? "ar" : "en";
  const visible = [(active + screens.length - 1) % screens.length, active, (active + 1) % screens.length];

  return (
    <div className="watch-evidence__art app-screens">
      <div className="app-screens__devices" aria-live="polite" aria-atomic="true" dir="ltr">
        {visible.map((index, position) => (
          <figure className="app-screens__device" data-primary={position === 1 ? "" : undefined} key={position}>
            <div className="app-screens__frame">
              <Image
                src={`/assets/app-screens/${screens[index].file}`}
                alt={language === "ar" ? `شاشة ${screens[index].ar} في تطبيق HCS` : `HCS app ${screens[index].en.toLowerCase()} screen`}
                fill
                sizes="(max-width: 600px) 72vw, (max-width: 980px) 32vw, 20vw"
                className="app-screens__image"
              />
            </div>
            <figcaption dir={dir}>{screens[index][language]}</figcaption>
          </figure>
        ))}
      </div>
      <div className="app-screens__choices" role="group" aria-label={language === "ar" ? "اختر شاشة التطبيق" : "Choose an app screen"}>
        {screens.map((screen, index) => (
          <button type="button" key={screen.file} aria-pressed={active === index} onClick={() => setActive(index)}>
            {screen[language]}
          </button>
        ))}
      </div>
    </div>
  );
}
