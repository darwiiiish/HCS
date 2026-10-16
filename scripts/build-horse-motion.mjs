import sharp from "sharp";
import { mkdir, readdir, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";

// Asset processing only: the sixteen horse poses are generated, not drawn here.
const source = "public/assets/hero-motion-v1/keyposes.png";
const work = ".motion-build";
const output = "public/assets/hero-motion-v1";
for (const dir of [work, output]) await mkdir(dir, { recursive: true });
const order = [0, 0, ...Array.from({ length: 16 }, (_, i) => i), 15, 15, 0, 0, 0];
for (let i = 0; i < order.length; i++) {
  const pose = order[i];
  const cell = await sharp(source).extract({ left: pose % 4 * 384, top: Math.floor(pose / 4) * 256, width: 384, height: 256 }).png().toBuffer();
  const name = String(i).padStart(3, "0");
  await sharp(cell).flatten({ background: "#000000" }).png().toFile(`${work}/color-${name}.png`);
  await sharp(cell).extractChannel("alpha").png().toFile(`${work}/alpha-${name}.png`);
}
function ffmpeg(args) {
  const result = spawnSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  if (result.status !== 0) throw new Error(result.stderr);
}
// Interpolate both premultiplied colour and opacity; never dissolve between poses.
for (const channel of ["color", "alpha"]) {
  ffmpeg(["-framerate", "2.5", "-i", `${work}/${channel}-%03d.png`, "-vf", "minterpolate=fps=24:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1:scd=none", `${work}/${channel}-smooth-%03d.png`]);
}
const frames = (await readdir(work)).filter(name => /^color-smooth-\d+\.png$/.test(name)).sort();
for (let i = 0; i < frames.length; i++) {
  const name = String(i + 1).padStart(3, "0");
  const rgb = await sharp(`${work}/${frames[i]}`).removeAlpha().raw().toBuffer();
  const alpha = await sharp(`${work}/alpha-smooth-${name}.png`).greyscale().raw().toBuffer();
  // Undo the black premultiply before attaching the interpolated alpha channel.
  for (let p = 0; p < alpha.length; p++) {
    const a = alpha[p];
    for (let c = 0; c < 3; c++) rgb[p * 3 + c] = a > 4 ? Math.min(255, Math.round(rgb[p * 3 + c] * 255 / a)) : 0;
  }
  const rgba = Buffer.alloc(alpha.length * 4);
  for (let p = 0; p < alpha.length; p++) {
    rgba[p * 4] = rgb[p * 3];
    rgba[p * 4 + 1] = rgb[p * 3 + 1];
    rgba[p * 4 + 2] = rgb[p * 3 + 2];
    rgba[p * 4 + 3] = alpha[p];
  }
  const horse = await sharp(rgba, { raw: { width: 384, height: 256, channels: 4 } }).resize(806, 538).png().toBuffer();
  const plate = sharp({ create: { width: 1916, height: 821, channels: 4, background: "#00000000" } }).composite([{ input: horse, left: 554, top: 173 }]);
  await plate.png().toFile(`${work}/frame-${name}.png`);
}
ffmpeg(["-framerate", "24", "-i", `${work}/frame-%03d.png`, "-c:v", "libwebp_anim", "-quality", "82", "-loop", "0", "-an", `${output}/sequence.webp`]);
await sharp(`${work}/frame-001.png`).webp({ quality: 90 }).toFile(`${output}/poster.webp`);
await writeFile(`${output}/manifest.json`, JSON.stringify({ frames: frames.length, fps: 24, duration: frames.length / 24, sourcePoses: 16, interpolation: "FFmpeg motion compensated optical flow", preview: true }, null, 2));
console.log(`Built ${frames.length} frames (${(frames.length / 24).toFixed(2)}s) in ${output}/sequence.webp`);
