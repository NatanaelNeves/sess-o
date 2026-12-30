// O Claqui atuando. Cada figura do kit (poses.js) tem uma cena curta que se repete sem emenda: é o mesmo
// personagem 3D, gravado quadro a quadro com fundo transparente. A cena começa na pose da figura.
// Com o traje padrão vale o arquivo pronto (npm run claqui:filmes); com outra roupa, o próprio aparelho grava.
import { CHAO, FOTO, QUADRO, limites } from "./poses.js";

const sobe = (a, b, t) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
const vez = (t, a, b, c, d) => sobe(a, b, t) * (1 - sobe(c, d, t));       // entra de a até b, sai de c até d
const onda = (t, dura, voltas, fase = 0) => Math.sin((t / dura) * voltas * 2 * Math.PI + fase) - Math.sin(fase);

/**
 * O modelo só mexia os olhos ao olhar para os lados. A cabeça e o corpo acompanham o olhar: é isso que
 * mostra que ele tem volume.
 */
function jeito(p) {
  p.cabV += p.ox * 0.34; p.vira += p.ox * 0.16; p.nod += p.oy * 0.1; p.tor -= p.ox * 0.018;
  return p;
}

/**
 * Uma cena: `dura` segundos; `gestos` são os do próprio modelo, na hora marcada; `mais(t)` soma movimento
 * por cima (os nomes são os do esqueleto: ox/oy olhar, cab inclina a cabeça, vira gira o corpo, y sobe...).
 */
const olhares = (...l) => t => { let ox = 0, oy = 0; for (const [a, d, x, y = 0] of l) { const k = vez(t, a, a + 0.28, a + d, a + d + 0.3); ox += x * k; oy += y * k; } return { ox, oy }; };
const junta = (...f) => t => { const r = {}; for (const g of f) { const d = g(t); for (const k in d) r[k] = (r[k] || 0) + d[k]; } return r; };

const CENAS = {
  feliz: { dura: 4.4, gestos: [[2.9, "_bate"]], mais: junta(olhares([0.5, 0.8, -0.85, -0.1], [1.75, 0.75, 0.85]), t => ({ cab: 0.05 * onda(t, 4.4, 1) })) },
  rindo: { dura: 3.6, mais: t => ({ vira: 0.14 * onda(t, 3.6, 1), frente: 0.05 * vez(t, 1.2, 1.5, 2, 2.5), y: 0.03 * Math.abs(Math.sin(t * 8.7)) * vez(t, 0.3, 0.7, 2.6, 3.1) }) },
  pensativa: { dura: 4.6, mais: junta(olhares([1.3, 1.1, -1.25, 0.05]), t => { const k = vez(t, 3.1, 3.22, 3.55, 3.95); return { haste: 0.42 * k, sE: 0.2 * k, sD: 1.1 * k, cab: -0.07 * vez(t, 1.3, 1.7, 2.6, 3), y: 0.05 * vez(t, 3.1, 3.2, 3.24, 3.42) }; }) },
  curiosa: { dura: 4.4, mais: junta(olhares([0.4, 1, 0.9, 0.15], [2.1, 1.1, -0.95, 0.1]), t => ({ cab: -0.24 * vez(t, 2, 2.4, 3.2, 3.7), frente: 0.07 * (vez(t, 0.4, 0.8, 1.4, 1.8) + vez(t, 2.1, 2.5, 3.2, 3.6)), pE: 0.03 * vez(t, 2.2, 2.5, 3.1, 3.4), haste: 0.12 * (vez(t, 0.5, 0.65, 0.8, 1) + vez(t, 2.3, 2.45, 2.6, 2.8)) })) },
  animada: { dura: 4.28, mais: t => ({ vira: 0.3 * onda(t, 4.28, 1), cab: 0.07 * onda(t, 4.28, 3), tor: 0.05 * onda(t, 4.28, 3) }) },
  "apaixonada|ama": { dura: 4, gestos: [[3.2, "ama"]], mais: t => ({ vira: 0.12 * onda(t, 4, 1), cab: 0.06 * onda(t, 4, 2) }) },
  apaixonada: { dura: 3.77, mais: t => ({ vira: 0.14 * onda(t, 3.77, 1), tor: 0.03 * onda(t, 3.77, 2), y: 0.025 * vez(t, 1.8, 1.95, 2.05, 2.25) }) },
  orgulhosa: { dura: 4.4, mais: t => ({ vira: 0.2 * vez(t, 0.5, 0.9, 1.6, 2), cabV: -0.16 * vez(t, 2.3, 2.7, 3.3, 3.7), pD: 0.035 * vez(t, 2.2, 2.4, 3.6, 3.8) * Math.max(0, Math.sin(t * 11)), nod: -0.05 * vez(t, 0.5, 0.9, 1.6, 2), haste: 0.1 * vez(t, 0.6, 0.75, 0.9, 1.1) }) },
  dormindo: { dura: 4.19, mais: t => ({ cab: 0.05 * onda(t, 4.19, 1), haste: 0.12 * vez(t, 2.4, 2.9, 3, 3.3) }) },
  "feliz|boceja": { dura: 4.4, gestos: [[3.2, "boceja"]] },
  esperando: { dura: 4.19, mais: junta(olhares([0.4, 0.8, 0.95, -0.1], [2, 0.9, -0.95]), t => ({ cab: 0.06 * onda(t, 4.19, 1), haste: 0.14 * vez(t, 1.55, 1.65, 1.72, 1.85) })) },
  "timida|encolhe": { dura: 4.4, gestos: [[2.8, "encolhe"]], mais: junta(olhares([1.4, 0.9, -1.15, -0.2]), t => ({ tor: 0.04 * onda(t, 4.4, 2) })) },
  "feliz|pisca": { dura: 3.6, gestos: [[3, "pisca"]], mais: olhares([1.3, 0.7, -0.7]) },
  pipoca: { dura: 3.4, mais: t => ({ vira: 0.08 * onda(t, 3.4, 1) }) },
  "animada|festeja": { dura: 3.8, gestos: [[3.08, "festeja"]], mais: t => ({ vira: 0.16 * onda(t, 3.8, 1) }) },
  apontando: { dura: 4, mais: junta(olhares([1.1, 0.95, -1.05, 0.1]), t => ({ mDx: 0.05 * vez(t, 0.35, 0.5, 0.6, 0.8) + 0.05 * vez(t, 2.6, 2.75, 2.85, 3.05), tor: -0.04 * (vez(t, 0.35, 0.5, 0.6, 0.8) + vez(t, 2.6, 2.75, 2.85, 3.05)), y: 0.05 * vez(t, 2.55, 2.68, 2.72, 2.9), haste: 0.14 * vez(t, 2.6, 2.75, 2.85, 3.05) })) },
  surpresa: { dura: 3.4, mais: junta(olhares([1, 0.6, -0.7], [2, 0.6, 0.7]), t => ({ y: 0.07 * vez(t, 0.2, 0.32, 0.36, 0.52), sq: 0.05 * vez(t, 0.5, 0.56, 0.6, 0.8) })) },
  brava: { dura: 3.93, mais: t => ({ vira: 0.16 * onda(t, 3.93, 1), cab: 0.05 * onda(t, 3.93, 2) }) },
  "feliz|acena": { dura: 4.2, gestos: [[3.45, "acena"]], mais: olhares([1.75, 0.65, -0.75]) },
  triste: { dura: 4.6, mais: t => ({ cabV: 0.2 * onda(t, 4.6, 1), sq: 0.045 * vez(t, 1.6, 2, 2.2, 2.9), cabY: -0.02 * vez(t, 1.6, 2, 2.2, 2.9), oy: -0.9 * vez(t, 3, 3.3, 3.8, 4.1) }) },
  confusa: { dura: 4.4, mais: junta(olhares([0.5, 0.9, 0.9], [2.5, 0.9, -0.9]), t => ({ cab: 0.24 * vez(t, 2.2, 2.6, 3.5, 4), mEx: 0.03 * vez(t, 0.4, 0.6, 1.6, 1.9) * Math.sin(t * 24), haste: 0.15 * vez(t, 2.2, 2.35, 2.5, 2.7) })) },
  "feliz|corta": { dura: 3.6, gestos: [[3.05, "corta"]], mais: olhares([1.5, 0.8, 0.7]) },
  sonolenta: { dura: 4.6, mais: t => { const s = vez(t, 2.9, 3, 3.3, 3.8); return { nod: 0.14 * vez(t, 0.8, 2.6, 2.86, 2.96), tor: 0.06 * vez(t, 0.8, 2.6, 2.86, 3), pal: 0.25 * vez(t, 1, 2.6, 2.86, 2.96) - 0.7 * s, sE: 0.8 * s, sD: 0.8 * s, haste: 0.4 * vez(t, 2.9, 3, 3.1, 3.4), y: 0.03 * vez(t, 2.88, 2.96, 3, 3.12) }; } },
  "feliz|joia": { dura: 3.6, gestos: [[2.9, "joia"]], mais: olhares([1.3, 0.7, -0.6]) },
  "feliz|festeja": { dura: 3.8, gestos: [[3.08, "festeja"]], mais: t => ({ vira: 0.14 * onda(t, 3.8, 1) }) },
  "feliz|pula": { dura: 2.6, gestos: [[1.98, "pula"]], mais: olhares([0.9, 0.5, -0.7]) },
  segredo: { dura: 4, mais: t => ({ ox: 1.1 * vez(t, 1.4, 1.7, 2.3, 2.6), frente: 0.05 * vez(t, 0.4, 0.8, 1.2, 1.6), cab: 0.06 * onda(t, 4, 1) }) },
};
const cenaDe = ([humor, gesto]) => CENAS[gesto ? `${humor}|${gesto}` : humor] || CENAS[humor] || CENAS.feliz;

/** A mesma atuação para o 3D ao vivo: soma a cena do humor à pose, e some enquanto ele faz um gesto. */
export function atuar(ator) {
  let humor = null, t = 0, forca = 0;
  return (p, dt) => {
    if (ator.humor !== humor) { humor = ator.humor; t = 0; forca = 0; }
    t += dt; forca += ((ator.ato ? 0 : 1) - forca) * Math.min(1, dt * 5);
    const { dura, mais } = cenaDe([humor]), soma = mais?.(t % dura);
    for (const k in soma) p[k] += soma[k] * forca;
    p.ox = Math.max(-1.3, Math.min(1.3, p.ox));
    return jeito(p);
  };
}

/** Os movimentos da cena, um conjunto por quadro, com o fim emendado no começo. */
function ensaiar(claqui, receita, fps = 15) {
  const [humor, gesto, tempo = 0] = receita, { dura, gestos = [], mais } = cenaDe(receita);
  const ator = claqui._ator, corpo = claqui._L, aplicar = corpo.aplica, sorte = Math.random, dt = 1 / fps;
  const n = Math.round(dura * fps), emenda = Math.round(0.4 * fps), quadros = [];
  let p;
  try {
    ator.para(); claqui.humor(humor); ator.assenta(humor === "pipoca" ? 0.9 : 1);
    Math.random = () => 0.5;                                // piscadas sempre na mesma hora
    corpo.aplica = q => { p = q; };
    if (gesto) { ator.faz(gesto); for (let i = 0; i < tempo * 60; i++) ator.passo(1 / 60); } else ator.passo(1 / 60);
    const fila = [...gestos];
    for (let i = 0; i < n + emenda; i++) {
      const t = i * dt, q = { ...p }, soma = mais?.(t % dura);
      for (const k in soma) q[k] += soma[k];
      quadros.push(jeito(q));
      if (fila.length && t >= fila[0][0]) ator.faz(fila.shift()[1]);
      for (let k = 0; k < 4; k++) ator.passo(dt / 4);
    }
  } finally { corpo.aplica = aplicar; Math.random = sorte; ator.para(); }
  for (let i = 0; i < emenda; i++) {
    const k = sobe(0, emenda + 1, i + 1), a = quadros[n + i], b = quadros[i];
    for (const c in b) b[c] = a[c] + (b[c] - a[c]) * k;
  }
  return quadros.slice(0, n);
}

/** Renderizador, câmera e cena do modelo: ele não os entrega, mas passa os três a cada desenho. */
export function camera(claqui) {
  const cena = claqui._L.raiz.parent, antes = cena.onBeforeRender;
  let achado = null;
  cena.onBeforeRender = (renderer, _, olho) => { achado = { renderer, olho, cena }; };
  claqui.vestir(claqui.traje);                              // vestir desenha na hora
  cena.onBeforeRender = antes;
  return achado;
}

/**
 * Grava a cena de uma receita. Chama `guardar(canvas, i, total)` a cada quadro, já recortado em `lado` px;
 * `folga()`, se vier, é esperada entre um quadro e outro para não prender a tela.
 */
export async function filmar(claqui, receita, { lado = 240, fps = 15, guardar, folga }) {
  const quadros = ensaiar(claqui, receita, fps), { renderer, olho, cena } = camera(claqui), G = Math.round(lado * 2 * FOTO / QUADRO.lado);
  const desenhar = q => {
    renderer.setPixelRatio(1); renderer.setSize(G, G, false);
    olho.aspect = 1; olho.position.set(0, 1.78, 8.9); olho.lookAt(0, 1.48, 0); olho.updateProjectionMatrix();
    claqui._L.aplica(q, 0); renderer.render(cena, olho);
  };
  // um quadro só para a cena inteira: se ele pula ou levanta a haste, abre o bastante para o ponto mais alto
  const alto = quadros.reduce((a, b) => (b.y * 2 + b.haste > a.y * 2 + a.haste ? b : a));
  let topo = QUADRO.y;
  for (const q of [quadros[0], alto]) { desenhar(q); topo = Math.min(topo, limites(claqui.canvas, FOTO).y0 - 6); }
  const s = CHAO - topo, x = FOTO / 2 - s / 2, k = G / FOTO;
  const c = document.createElement("canvas"); c.width = c.height = lado;
  const g = c.getContext("2d"); g.imageSmoothingQuality = "high";
  for (let i = 0; i < quadros.length; i++) {
    await folga?.();
    desenhar(quadros[i]);
    g.clearRect(0, 0, lado, lado); g.drawImage(claqui.canvas, x * k, topo * k, s * k, s * k, 0, 0, lado, lado);
    await guardar(c, i, quadros.length);
  }
  return { topo };
}

const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const pedaco = (tipo, dados) => {
  const b = new Uint8Array(dados.length + 12), v = new DataView(b.buffer);
  v.setUint32(0, dados.length); for (let i = 0; i < 4; i++) b[4 + i] = tipo.charCodeAt(i); b.set(dados, 8);
  let c = 0xffffffff; for (let i = 4; i < b.length - 4; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8);
  v.setUint32(b.length - 4, ~c >>> 0); return b;
};
/** Junta PNGs do mesmo tamanho num PNG animado: todo navegador toca, e nenhum precisa de biblioteca. */
export function animar(pngs, fps) {
  const partes = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])];
  let ordem = 0;
  pngs.forEach((png, i) => {
    const v = new DataView(png.buffer, png.byteOffset, png.byteLength);
    for (let p = 8; p < png.length;) {
      const n = v.getUint32(p), tipo = String.fromCharCode(...png.subarray(p + 4, p + 8)), dados = png.subarray(p + 8, p + 8 + n);
      if (tipo === "IHDR") {
        if (!i) { const a = new Uint8Array(8); new DataView(a.buffer).setUint32(0, pngs.length); partes.push(pedaco("IHDR", dados), pedaco("acTL", a)); }
        const f = new Uint8Array(26), w = new DataView(f.buffer);
        w.setUint32(0, ordem++); f.set(dados.subarray(0, 8), 4); w.setUint16(20, 1); w.setUint16(22, fps);   // cada quadro limpa o anterior
        partes.push(pedaco("fcTL", f));
      } else if (tipo === "IDAT") {
        if (!i) partes.push(pedaco("IDAT", dados));
        else { const d = new Uint8Array(n + 4); new DataView(d.buffer).setUint32(0, ordem++); d.set(dados, 4); partes.push(pedaco("fdAT", d)); }
      }
      p += n + 12;
    }
  });
  partes.push(pedaco("IEND", new Uint8Array(0)));
  return new Blob(partes, { type: "image/png" });
}
