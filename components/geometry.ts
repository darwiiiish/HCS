/**
 * Girih geometry. Every star on the page is generated from one construction,
 * so the alert cell, the hour cells and the aperture are literally the same
 * shape at different scales.
 */
export function starPath(
  cx: number,
  cy: number,
  outer: number,
  inner: number,
  points = 8,
  rotation = Math.PI / points
): string {
  const step = Math.PI / points;
  const d: string[] = [];
  for (let i = 0; i < points * 2; i += 1) {
    const r = i % 2 === 0 ? outer : inner;
    const a = i * step + rotation;
    const x = cx + r * Math.cos(a);
    const y = cy + r * Math.sin(a);
    d.push(`${i === 0 ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)}`);
  }
  d.push("Z");
  return d.join(" ");
}
