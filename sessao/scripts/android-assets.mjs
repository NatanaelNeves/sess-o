// Gera o ícone e a tela de abertura do app Android (Capacitor) a partir dos desenhos
// mestres do Claqui em arte/claqui. Rode depois de `npx cap add android`.
import sharp from "sharp";
import { readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { CACAU, disco, recortado } from "./arte.mjs";

const RES = path.resolve("capacitor-android/app/src/main/res");
const DENSITIES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };

for (const [d, k] of Object.entries(DENSITIES)) {
  const dir = path.join(RES, `mipmap-${d}`);
  const icon = Math.round(48 * k);
  await sharp(await recortado("icone", icon)).toFile(path.join(dir, "ic_launcher.png"));
  await sharp(await disco(icon)).toFile(path.join(dir, "ic_launcher_round.png"));
  // ícone adaptativo: 108dp, com a arte na zona segura central
  const fg = Math.round(108 * k);
  await sharp("arte/claqui/icone-adaptativo.png").resize(fg, fg).png().toFile(path.join(dir, "ic_launcher_foreground.png"));
}

await writeFile(path.join(RES, "values/ic_launcher_background.xml"),
  `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${CACAU}</color>\n</resources>\n`);

// tela de abertura: o mesmo medalhão que o Android 12+ mostra sozinho, no escuro da sala
for (const dir of (await readdir(RES)).filter(d => d.startsWith("drawable"))) {
  const file = path.join(RES, dir, "splash.png");
  let meta;
  try { meta = await sharp(file).metadata(); } catch { continue; }
  const art = await disco(Math.round(Math.min(meta.width, meta.height) * 0.42));
  const out = await sharp({ create: { width: meta.width, height: meta.height, channels: 3, background: CACAU } })
    .composite([{ input: art, gravity: "center" }]).png().toBuffer();
  await writeFile(file, out);
}
console.log("ícones e splash do Android gerados");
