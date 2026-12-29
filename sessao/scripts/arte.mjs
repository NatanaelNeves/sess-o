// Peças comuns a android-assets.mjs e store-assets.mjs. Os mestres de arte/claqui têm 1024 px e
// vêm de icone.html e banner.html, na mesma pasta: abra no navegador e fotografe para refazer.
// icone.html?k= usa: icone 1, icone-circulo 0.97, icone-mascara 0.776, icone-adaptativo 0.647, icone-aba 1.12
// (janela de 1024x1024; banner.html em 1024x500).
import sharp from "sharp";

export const CACAU = "#170f12";
const mestre = nome => `arte/claqui/${nome}.png`;

/** Quadrado de cantos redondos (transparentes), para onde o sistema não recorta o ícone. */
export async function recortado(nome, lado, canto = 0.22) {
  const molde = Buffer.from(`<svg width="${lado}" height="${lado}"><rect width="${lado}" height="${lado}" rx="${lado * canto}"/></svg>`);
  // o sharp redimensiona antes de compor, mas só dentro da mesma imagem: um passo de cada vez
  return sharp(await sharp(mestre(nome)).resize(lado, lado).png().toBuffer()).ensureAlpha()
    .composite([{ input: molde, blend: "dest-in" }]).png().toBuffer();
}
export const disco = lado => recortado("icone-circulo", lado, 0.5);
export const cheio = (nome, lado) => sharp(mestre(nome)).resize(lado, lado).flatten({ background: CACAU }).png().toBuffer();
