// Versions réduites des captures de l'accueil (public/screens), pour que les téléphones ne téléchargent pas les images en 2400 px.
//   node scripts/screens.mjs   (à relancer après avoir remplacé une capture)
// Chaque capture « nom.webp » donne « nom-<largeur>.webp » pour les largeurs plus petites que l'originale.
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const dir = path.join(import.meta.dirname, "../public/screens");
const WIDTHS = [400, 800, 1200, 1600];

for (const file of fs.readdirSync(dir)) {
  if (!/^[a-z-]+\.webp$/.test(file) || /-\d+\.webp$/.test(file)) continue;
  const src = path.join(dir, file);
  const { width } = await sharp(src).metadata();
  for (const w of WIDTHS.filter((w) => w < width)) {
    const out = path.join(dir, file.replace(/\.webp$/, `-${w}.webp`));
    await sharp(src).resize({ width: w }).webp({ quality: 80, effort: 6 }).toFile(out);
    console.log(path.basename(out), Math.round(fs.statSync(out).size / 1024) + " KB");
  }
}
