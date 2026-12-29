// Gera, a partir dos desenhos mestres do Claqui em arte/claqui:
//   public/                          ícones do site e do app instalado pelo navegador
//   ios/App/App/Assets.xcassets/...  ícone 1024 (sem transparência) e splash; rode depois de `npx cap add ios`
//   store/                           ícone 512 e gráfico de recursos 1024x500 do Google Play, ícone 1024 da App Store
import sharp from "sharp";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { CACAU, cheio, disco, recortado } from "./arte.mjs";

const XCASSETS = path.resolve("ios/App/App/Assets.xcassets");
const STORE = path.resolve("store");
await mkdir(STORE, { recursive: true });

await writeFile("public/icon-512.png", await recortado("icone", 512));
await writeFile("public/icon-192.png", await recortado("icone", 192));
await writeFile("public/favicon-64.png", await recortado("icone-aba", 64));
await writeFile("public/icon-512-maskable.png", await cheio("icone-mascara", 512));
await writeFile("public/icon-192-maskable.png", await cheio("icone-mascara", 192));
await writeFile("public/apple-touch-icon.png", await cheio("icone", 180));

// as lojas recusam ícone com canal alfa
const icone1024 = await cheio("icone", 1024);
await writeFile(path.join(XCASSETS, "AppIcon.appiconset/AppIcon-512@2x.png"), icone1024);
await writeFile(path.join(STORE, "app-store-icon-1024.png"), icone1024);
await writeFile(path.join(STORE, "play-icon-512.png"), await cheio("icone", 512));
await sharp("arte/claqui/banner.png").flatten({ background: CACAU }).png().toFile(path.join(STORE, "play-feature-graphic-1024x500.png"));

// splash do iOS: o mesmo medalhão do Android. O iPhone corta os lados: sobram uns 1260 px dos 2732
const splash = await sharp({ create: { width: 2732, height: 2732, channels: 3, background: CACAU } })
  .composite([{ input: await disco(620), gravity: "center" }]).png().toBuffer();
for (const nome of ["splash-2732x2732.png", "splash-2732x2732-1.png", "splash-2732x2732-2.png"]) {
  await writeFile(path.join(XCASSETS, "Splash.imageset", nome), splash);
}
console.log("ícones do site, do iOS e artes das lojas gerados");
