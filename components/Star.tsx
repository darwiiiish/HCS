import { starPath } from "./geometry";

/** The same girih star that builds the lattice, at glyph scale. */
export default function Star({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 100 100"
      aria-hidden="true"
      focusable="false"
    >
      <path d={starPath(50, 50, 46, 26)} fill="currentColor" />
    </svg>
  );
}
