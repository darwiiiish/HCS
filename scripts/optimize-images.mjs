// Shrinks the images the landing page ships. The static export serves every
// file as-is (`images.unoptimized`), so each one must already be the size it
// is shown at. Run once after adding or replacing an asset:
//
//   node scripts/optimize-images.mjs
//
// A file is only rewritten when the result is smaller. The app-screen PNGs
// are converted to WebP next to the original (AppScreens.tsx uses the .webp).
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const A = "public/assets";

// [file or folder/prefix glob, max width in px, WebP/JPEG quality]
const RULES = [
  // Logos: shown at most ~225 CSS px wide (preloader).
  [`${A}/hcs-capital-horse-logo-v5.webp`, 800, 86],
  [`${A}/hcs-capital-horse-logo-v1.webp`, 320, 86],
  [`${A}/hcs-capital-horse-logo-v5.png`, 800, null], // JSON-LD logo, stays PNG
  // Phone screenshots: at most 320 CSS px wide.
  [`${A}/app-screens/*.png`, 720, 80, ".webp"],
  // Step icons: 72 CSS px.
  [`${A}/vision-process-*-transparent-v2.webp`, 216, 82],
  // Masks carry only alpha; a softer encode is invisible.
  [`${A}/hero-wall-texture-mask*.webp`, 1600, 60],
  // Full-bleed and section art.
  [`${A}/lattice-cutout*.webp`, 1672, 74],
  [`${A}/preloader-frame-*.webp`, 1916, 74],
  [`${A}/hero-*.webp`, 1916, 76],
  [`${A}/feature-*.webp`, 1672, 76],
  [`${A}/capability-*-charcoal-v4.webp`, 960, 76],
  [`${A}/vision-*-v2.webp`, 1200, 76],
  [`${A}/plan-*-v[23].webp`, 1122, 76],
  [`${A}/*.webp`, 1916, 78],
  [`${A}/*-poster.jpg`, 1280, 74],
];

const toRegex = (glob) =>
  new RegExp("^" + glob.replace(/[.+^$()|{}]/g, "\\$&").replace(/\*/g, "[^/]*") + "$");

const files = [A, `${A}/app-screens`].flatMap((dir) =>
  fs.readdirSync(dir).map((f) => `${dir}/${f}`).filter((f) => fs.statSync(f).isFile()),
);

const done = new Set();
let before = 0;
let after = 0;

for (const [glob, maxWidth, quality, newExt] of RULES) {
  const re = toRegex(glob);
  for (const file of files.filter((f) => re.test(f) && !done.has(f))) {
    done.add(file);
    const ext = path.extname(file).toLowerCase();
    const out = newExt ? file.slice(0, -ext.length) + newExt : file;
    const format = (newExt ?? ext).slice(1);
    const input = fs.readFileSync(file);
    if (((await sharp(input).metadata()).pages ?? 1) > 1) continue; // animated: leave as is
    let img = sharp(input).resize({ width: maxWidth, withoutEnlargement: true });
    if (format === "webp") img = img.webp({ quality, alphaQuality: quality, effort: 6, smartSubsample: true });
    else if (format === "png") img = img.png({ palette: true, quality: 90, effort: 10, compressionLevel: 9 });
    else img = img.jpeg({ quality, mozjpeg: true });
    const buf = await img.toBuffer();
    const old = out === file ? input.length : fs.existsSync(out) ? fs.statSync(out).size : input.length;
    before += old;
    if (buf.length < old * 0.95) {
      fs.writeFileSync(out, buf);
      after += buf.length;
      console.log(`${(old / 1024) | 0}K -> ${(buf.length / 1024) | 0}K  ${out}`);
    } else {
      after += old;
    }
  }
}

console.log(`\n${(before / 1048576).toFixed(1)} MB -> ${(after / 1048576).toFixed(1)} MB`);
