"use client";

import Star from "./Star";
import { useActProgress } from "./Act";

/**
 * The night runs as you scroll it. Cells light hour by hour, and the hour the
 * horse went down arrives as a beat rather than as a static diagram.
 */
export default function NightStrip({
  hours,
  litHour,
  caption,
  lit,
}: {
  hours: string[];
  litHour: number;
  caption: string;
  lit: string;
}) {
  const p = useActProgress();
  // the night runs across the middle of the act, so the strip has room to
  // arrive before it starts filling and to settle after it is full
  const run = Math.min(1, Math.max(0, (p - 0.18) / 0.5));
  const passed = Math.round(run * hours.length);

  const reached = passed > litHour;

  return (
    <div className="hours">
      <div className="hours-row">
        {hours.map((h, i) => (
          <div
            className={`hour${i < passed ? " passed" : ""}${
              i === litHour && reached ? " lit" : ""
            }`}
            key={h}
          >
            <Star />
          </div>
        ))}
      </div>
      <div className="hours-scale" aria-hidden="true">
        {hours.map((h, i) => (
          <span key={h} className={i === litHour && reached ? "lit" : undefined}>
            {h}
          </span>
        ))}
      </div>
      <p className="hours-caption">
        <span>{caption}</span>
        <span className="lit" data-on={reached ? "true" : "false"}>
          {lit}
        </span>
      </p>
    </div>
  );
}
