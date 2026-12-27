// Separa a pose frontal do Lumi (lumi_em_pe) em camadas articuláveis.
//
//   npm run lumi:camadas            gera public/assets/kit/vivo/*.webp + src/ui/lumivivo/camadas.json
//   npm run lumi:camadas -- <pasta> também grava ali a remontagem em repouso, para conferir a olho
//
// Nada aqui inventa desenho: cada camada é o próprio pixel do kit, cortado por máscara. O que o
// original esconde (pele atrás do olho, corpo sob o cachecol, cauda atrás do braço) é preenchido
// por difusão das cores vizinhas. No fim o script remonta tudo e reclama se diferir do original.
//
// As máscaras estão em "t" (a arte vista em 1536px); o rig usa unidades de 512 (o tamanho do kit).
import sharp from "sharp";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const N = 1024;            // resolução de trabalho
const T = N / 1536;        // t -> pixel
const U = 512 / N;         // pixel -> unidade do rig
const FONTE = path.resolve("../assetsLumi/lumi_kit/poses/lumi_em_pe.png");
const SAIDA = path.resolve("public/assets/kit/vivo");
const conferir = process.argv[2];

/* ---------- a arte, com o fundo removido ---------- */
// o PNG de origem traz o fundo verde-petróleo a ~35% de alfa: esticar 150..255 devolve o recorte
const { data: bruto, info } = await sharp(FONTE).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
for (let i = 3; i < bruto.length; i += 4) bruto[i] = Math.max(0, Math.min(255, Math.round((bruto[i] - 150) * 255 / 105)));
const arte = await sharp(bruto, { raw: info }).resize(N, N).raw().toBuffer();

const P = N * N;
const rgb = new Float32Array(P * 3), alfa = new Float32Array(P);
for (let i = 0; i < P; i++) {
  rgb[i * 3] = arte[i * 4]; rgb[i * 3 + 1] = arte[i * 4 + 1]; rgb[i * 3 + 2] = arte[i * 4 + 2];
  alfa[i] = arte[i * 4 + 3] / 255;
}

/* ---------- máscaras ---------- */
const desenhar = async (svg, blur = 0) => {
  let img = sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${N}" height="${N}" viewBox="0 0 1536 1536"><rect width="1536" height="1536" fill="#000"/><g fill="#fff">${svg}</g></svg>`)).greyscale();
  if (blur) img = img.blur(blur * T);
  const { data, info: d } = await img.raw().toBuffer({ resolveWithObject: true });
  return Float32Array.from({ length: P }, (_, i) => data[i * d.channels] / 255);
};
const poli = (pts, blur) => desenhar(`<polygon points="${pts}"/>`, blur);
const elipse = ([x, y, rx, ry], blur) => desenhar(`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/>`, blur);
const juntar = (f, ...ms) => Float32Array.from({ length: P }, (_, i) => f(...ms.map(m => m[i])));
const e = (...ms) => juntar((...v) => v.reduce((a, b) => a * b, 1), ...ms);
const ou = (...ms) => juntar((...v) => Math.max(...v), ...ms);
const nao = m => juntar(v => 1 - v, m);
const crescer = (m, r) => {   // r > 0 dilata, r < 0 erode
  const sinal = r > 0 ? 1 : -1;
  let a = m;
  for (let k = 0; k < Math.abs(r); k++) {
    const b = a.slice();
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
      const i = y * N + x;
      let v = a[i] * sinal, w = a[i - 1] * sinal;
      if (w > v) v = w;
      if ((w = a[i + 1] * sinal) > v) v = w;
      if ((w = a[i - N] * sinal) > v) v = w;
      if ((w = a[i + N] * sinal) > v) v = w;
      b[i] = v * sinal;
    }
    a = b;
  }
  return a;
};
const vermelho = Float32Array.from({ length: P }, (_, i) => {
  const r = rgb[i * 3], m = Math.max(rgb[i * 3 + 1], rgb[i * 3 + 2]);
  return alfa[i] > 0.3 && r > 34 && (r - m) / (r + 1) > 0.52 ? 1 : 0;
});
const fechar = (m, r) => crescer(crescer(m, r), -r);
// tira o serrilhado da máscara de cor: borra e reaperta a borda
const alisar = async (m, s) => {
  const { data, info: d } = await sharp(Buffer.from(m.map(v => v * 255)), { raw: { width: N, height: N, channels: 1 } }).blur(s).raw().toBuffer({ resolveWithObject: true });
  return Float32Array.from({ length: P }, (_, i) => Math.max(0, Math.min(1, (data[i * d.channels] / 255 - 0.5) * s * 1.6 + 0.5)));
};
// o que esta camada tem de original: tudo na área dela (até a borda macia), menos perto do que a cobre
const intacto = (area, ...cobre) => juntar((a, al, c) => (a > 0.5 && al > 0.02 && c < 0.02 ? 1 : 0), area, alfa, cobre.length ? crescer(ou(...cobre), 2) : new Float32Array(P));

/* ---------- reconstrução por difusão ---------- */
// resolve Laplace nos pixels desconhecidos: a cor vizinha escorre para dentro, sem emenda
const difundir = (cor, conhecido, alvo) => {
  const out = cor.slice(), lista = [];
  let val = Float32Array.from(conhecido, v => (v > 0.5 ? 1 : 0));
  for (let i = 0; i < P; i++) if (alvo[i] > 0 && !val[i]) lista.push(i);
  let falta = lista;
  while (falta.length) {       // frente de onda: chute inicial
    const novos = [], resto = [];
    for (const i of falta) {
      let s = 0, a = 0, b = 0, c = 0;
      for (const j of [i - 1, i + 1, i - N, i + N]) if (val[j]) { s++; a += out[j * 3]; b += out[j * 3 + 1]; c += out[j * 3 + 2]; }
      if (s) novos.push([i, a / s, b / s, c / s]); else resto.push(i);
    }
    if (!novos.length) break;
    for (const [i, a, b, c] of novos) { out[i * 3] = a; out[i * 3 + 1] = b; out[i * 3 + 2] = c; val[i] = 1; }
    falta = resto;
  }
  for (let k = 0; k < 420; k++) for (const i of lista) for (let c = 0; c < 3; c++) {
    let s = 0, v = 0;
    for (const j of [i - 1, i + 1, i - N, i + N]) if (val[j]) { s++; v += out[j * 3 + c]; }
    if (s) { const o = i * 3 + c; out[o] += 1.85 * (v / s - out[o]); }
  }
  return out;
};
const escurecer = (cor, m, fator) => { const o = cor.slice(); for (let i = 0; i < P; i++) for (let c = 0; c < 3; c++) o[i * 3 + c] *= 1 - m[i] * fator; return o; };

/* ---------- geometria do rosto, medida na arte ---------- */
const OLHO = { E: [585, 610, 54, 75], D: [901, 610, 57, 75] };
const BRILHO = { E: [[582, 574, 22, 23], [606, 607, 8.5, 9]], D: [[894, 574, 22, 23], [919.5, 607, 8.5, 9]] };
const BOCA = [741, 684, 54, 54];
const BOCHECHA = { E: [499, 697, 48, 43], D: [979, 690, 49, 42] };
const maior = ([x, y, rx, ry], k) => [x, y, rx + k, ry + k];

const camadas = [];
const camada = (nome, cor, m) => camadas.push({ nome, cor, m });

/* ---------- vermelhos: cachecol, nó e cauda ---------- */
const areaVolta = await poli("470,790 1012,780 1019,835 1016,862 996,884 1000,920 860,960 740,1000 600,990 480,920");
const volta = await alisar(fechar(e(vermelho, areaVolta), 5), 2);
const areaNo = await poli("1006,821 1022,822 1040,831 1054,848 1064,872 1064,914 1052,921 1030,903 1000,881");
const areaCauda = await poli("972,1038 1003,1066 1042,1088 1092,1107 1107,1113 1122,1119 1145,1131 1170,1144 1240,1160 1240,1290 975,1290 966,1215 968,1180 979,1130 982,1095 980,1060");
const noVisto = e(areaNo, alfa, nao(volta));
const caudaVista = e(areaCauda, alfa);
const fitaInteira = await poli("985,835 1036,840 1040,870 1046,925 1078,990 1096,1050 1116,1108 1090,1150 1000,1210 958,1200 945,1120 950,1000 962,910", 1.5);
const fitaVista = ou(noVisto, caudaVista);
const corFita = difundir(rgb, intacto(ou(areaNo, areaCauda), volta), ou(fitaInteira, crescer(fitaVista, 3)));
const fita = ou(noVisto, caudaVista, e(fitaInteira, nao(await poli("990,1068 1010,1076 1042,1094 1092,1112 1142,1123 1240,1123 1240,1290 940,1290 940,1210 990,1150"))));
// quatro gomos ao longo do pano; o de baixo entra por cima do de cima, com borda esfumada
const eixo = Float32Array.from({ length: P }, (_, i) => ((i % N) / T - 1000) * 0.39 + (((i / N) | 0) / T - 960) * 0.92);
const rampa = (a, b) => juntar(v => Math.max(0, Math.min(1, (v - a) / (b - a))), eixo);
const cortesCauda = [30, 112, 188];

/* ---------- braços ---------- */
const areaBraco = {
  E: await poli("240,860 495,860 545,900 532,935 519,980 506,1030 499,1050 470,1130 240,1130", 0.7),
  D: await poli("992,868 946,905 948,925 951,962 963,1006 975,1038 1003,1063 1042,1086 1092,1105 1110,1114 1142,1120 1200,1112 1260,1060 1260,920 1070,900 1052,921 1030,903 1003,881", 0.7),
};
// O ombro é um disco em volta da articulação: gira sem mostrar quina quando o braço desce. O
// tantinho de ombro que passava disso no original fica de fora (a remontagem difere só ali).
const bracos = {}, LARGO = 73;
for (const [lado, ombro, corte, cot] of [
  ["E", [543, 954], "0,800 418,800 446,1130 0,1130", [430, 1010, 92]],
  ["D", [939, 954], "1536,800 1066,800 1038,1130 1536,1130", [1052, 1010, 92]],
]) {
  const [dx, dy] = [cot[0] - ombro[0], cot[1] - ombro[1]].map((v, _, d) => v / Math.hypot(...d));
  const antebraco = Float32Array.from({ length: P }, (_, i) => Math.max(0, Math.min(1, (((i % N) / T - ombro[0]) * dx + (((i / N) | 0) / T - ombro[1]) * dy - 66) / 16)));
  const raiz = await elipse([...ombro, LARGO, LARGO], 1.5);
  const tubo = await desenhar(`<path d="M${ombro}l${dx * 100} ${dy * 100}" stroke="#fff" stroke-width="${LARGO * 2}" stroke-linecap="round"/>`, 1.5);
  const visto = e(areaBraco[lado], alfa, ou(antebraco, tubo));
  const cor = difundir(rgb, intacto(areaBraco[lado], volta), ou(raiz, crescer(visto, 2)));
  const tudo = ou(visto, raiz);
  const mao = await poli(corte, 8);
  const junta = await elipse([cot[0], cot[1], cot[2], cot[2]], 2);
  bracos[lado] = {
    cima: [cor, e(tudo, ou(nao(await poli(corte)), junta))],
    mao: [cor, e(visto, mao)],
  };
}

/* ---------- corpo ---------- */
const areaCorpo = await poli("532,870 532,935 519,980 506,1030 497,1052 480,1100 480,1420 1010,1420 1010,1290 962,1262 963,1225 968,1180 979,1130 982,1095 980,1060 975,1038 963,1006 951,962 948,925 948,870", 0.7);
const ombros = await poli("545,890 640,905 745,930 860,900 940,880 952,965 940,1010 540,1010 522,970", 2);
const corCorpo = difundir(rgb, intacto(areaCorpo, volta), ou(ombros, crescer(areaCorpo, 2)));
camada("corpo", corCorpo, ou(e(areaCorpo, alfa, nao(e(crescer(volta, 1), nao(ombros)))), e(ombros, areaVolta, await poli("0,900 1536,900 1536,1536 0,1536", 6))));

/* ---------- cabeça ---------- */
const acima = await poli("0,0 1536,0 1536,800 1230,800 1100,820 1040,842 998,880 740,900 512,900 488,842 400,815 0,800");
const cabecaVista = e(acima, alfa, nao(crescer(ou(volta, noVisto), 1)));
const queixo = await poli("500,780 488,830 512,866 570,898 650,916 745,922 860,914 960,888 1010,862 1044,826 1020,780", 1.5);
let pele = difundir(rgb, intacto(acima, volta, noVisto), queixo);
pele = escurecer(pele, e(nao(cabecaVista), await desenhar(`<rect x="440" y="850" width="640" height="120"/>`, 26)), 0.6);

const olhosM = {}, bochM = {};
const tirarDaPele = [], tirarOlhos = [];
for (const l of ["E", "D"]) {
  olhosM[l] = await elipse(maior(OLHO[l], 4), 1.6);
  bochM[l] = await elipse(maior(BOCHECHA[l], 9), 9);
  tirarOlhos.push(await elipse(maior(OLHO[l], 13)));
  tirarDaPele.push(tirarOlhos.at(-1), await elipse(maior(BOCHECHA[l], 24)));
}
const bocaM = await desenhar(`<path d="M684 640Q684 628 697 632Q741 646 786 632Q797 628 797 642Q799 742 741 742Q682 742 684 640Z"/>`, 1.2);
tirarDaPele.push(crescer(bocaM, 8));
// a máscara da bochecha não pode comer a moldura do capacete
const rosto = await poli("432,560 470,480 600,425 745,412 890,425 1000,470 1042,560 1038,650 1004,732 950,780 520,790 455,720", 3);
const semOlhos = difundir(pele, nao(ou(...tirarOlhos)), ou(...tirarOlhos));
const buracoPele = e(ou(...tirarDaPele), rosto);
const rostoLimpo = difundir(pele, juntar(v => (v > 0.02 ? 0 : 1), buracoPele), buracoPele);

// enfeites do capacete: coração e os três furos do rolo de filme
const coracaoM = await elipse([750, 335, 54, 44], 2);
const furosM = ou(await desenhar(`<ellipse cx="555" cy="273" rx="84" ry="66" transform="rotate(-24 555 273)"/>`, 4),
  await elipse([754, 183, 91, 60], 2), await desenhar(`<ellipse cx="953" cy="262" rx="84" ry="69" transform="rotate(22 953 262)"/>`, 4));
const buracoCap = crescer(ou(coracaoM, furosM), 2);
let capacete = difundir(rostoLimpo, nao(juntar(v => (v > 0.02 ? 1 : 0), buracoCap)), juntar(v => (v > 0.02 ? 1 : 0), buracoCap));

// lentes: só o tubo com a luz se solta; o anel fica no capacete
const lenteE = await desenhar(`<ellipse cx="346" cy="655" rx="46" ry="111" transform="rotate(-7 346 655)"/>`);
const lenteD = await desenhar(`<ellipse cx="1176" cy="636" rx="48" ry="112" transform="rotate(7 1176 636)"/>`);
const sobE = await desenhar(`<ellipse cx="385" cy="650" rx="52" ry="124" transform="rotate(-7 385 650)"/>`);
const sobD = await desenhar(`<ellipse cx="1136" cy="632" rx="52" ry="124" transform="rotate(7 1136 632)"/>`);
const lentes = crescer(ou(lenteE, lenteD), 2);
const vidro = difundir(capacete, e(nao(lentes), alfa), e(lentes, ou(sobE, sobD)));
capacete = escurecer(vidro, e(lentes, ou(sobE, sobD)), 0.55);
// some, não use o máximo: na borda macia as duas metades têm de fechar 100%
const cabecaM = juntar((v, q, l, s) => { const a = v + q * (1 - v); return a * (1 - l) + a * l * s; }, cabecaVista, queixo, lentes, crescer(ou(sobE, sobD), 1));
camada("cabeca", capacete, cabecaM);
camada("furos", rgb, furosM);
camada("coracao", rgb, coracaoM);
camada("lenteE", rgb, e(crescer(lenteE, 1), alfa));
camada("lenteD", rgb, e(crescer(lenteD, 1), alfa));

for (const l of ["E", "D"]) {
  camada(`bochecha${l}`, semOlhos, e(bochM[l], rosto));
  const luz = ou(...await Promise.all(BRILHO[l].map(b => elipse(maior(b, 4)))));
  camada(`olho${l}`, difundir(rgb, nao(luz), luz), olhosM[l]);
}

/* ---------- na ordem de pintura ---------- */
[[-1e4, cortesCauda[0]], [cortesCauda[0], cortesCauda[1]], [cortesCauda[1], cortesCauda[2]], [cortesCauda[2], 1e4]].forEach(([a, b], i) =>
  camada(`cauda${i}`, corFita, e(fita, i ? rampa(a - 9, a + 9) : nao(rampa(1e5, 2e5)), nao(rampa(b + 26, b + 40)))));
camada("bracoE", ...bracos.E.cima); camada("maoE", ...bracos.E.mao);
camada("bracoD", ...bracos.D.cima); camada("maoD", ...bracos.D.mao);
camada("cachecol", rgb, e(volta, alfa));

/* ---------- gravar ---------- */
await mkdir(SAIDA, { recursive: true });
const pecas = {};
let peso = 0;
for (const { nome, cor, m } of camadas) {
  let x0 = N, y0 = N, x1 = 0, y1 = 0;
  const buf = Buffer.alloc(P * 4);
  for (let i = 0; i < P; i++) {
    const a = Math.round(m[i] * 255);
    for (let c = 0; c < 3; c++) buf[i * 4 + c] = Math.max(0, Math.min(255, Math.round(cor[i * 3 + c])));
    buf[i * 4 + 3] = a;
    if (a > 3) { const x = i % N, y = (i / N) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  }
  x0 -= 1; y0 -= 1; const w = x1 - x0 + 2, h = y1 - y0 + 2;
  const corte = sharp(buf, { raw: { width: N, height: N, channels: 4 } }).extract({ left: x0, top: y0, width: w, height: h });
  camadas.find(c => c.nome === nome).png = { input: await corte.clone().png().toBuffer(), left: x0, top: y0 };
  peso += (await corte.webp({ quality: 86, alphaQuality: 92, effort: 6 }).toFile(path.join(SAIDA, `${nome}.webp`))).size;
  pecas[nome] = [x0, y0, w, h].map(v => +(v * U).toFixed(2));
}
// cor da pele em volta de cada olho, para as pálpebras
const tom = (x, y) => { const i = Math.round(y * T) * N + Math.round(x * T); return `#${[0, 1, 2].map(c => Math.round(rostoLimpo[i * 3 + c]).toString(16).padStart(2, "0")).join("")}`; };
const u = v => v.map(n => +(n / 3).toFixed(2));
const rig = {
  pecas,
  olho: { E: u(OLHO.E), D: u(OLHO.D) },
  brilho: { E: BRILHO.E.map(u), D: BRILHO.D.map(u) },
  boca: u(BOCA),
  pele: { E: [540, 610, 680].map(y => tom(585, y)), D: [540, 610, 680].map(y => tom(901, y)) },
};
await writeFile(path.resolve("src/ui/lumivivo/camadas.json"), `${JSON.stringify(rig, null, 1).replace(/\n\s+(-?[\d.]+|"#\w+"),?(?=\n)/g, m => m.replace(/\s+/g, " ")).replace(/ ?\n\s+\]/g, "]")}\n`);
console.log(`${camadas.length} camadas, ${(peso / 1024).toFixed(0)}KB em webp`);

/* ---------- prova: remontado em repouso tem de ser o original ---------- */
const ordem = ["cabeca", "furos", "coracao", "lenteE", "lenteD", "bochechaE", "bochechaD", "olhoE", "olhoD", "cauda0", "cauda1", "cauda2", "cauda3", "bracoE", "maoE", "bracoD", "maoD", "corpo", "cachecol"];
const vazio = () => sharp({ create: { width: N, height: N, channels: 4, background: { r: 111, g: 143, b: 150, alpha: 1 } } });
const montado = await vazio().composite(ordem.map(n => camadas.find(c => c.nome === n).png)).removeAlpha().raw().toBuffer();
const original = await vazio().composite([{ input: arte, raw: { width: N, height: N, channels: 4 } }]).removeAlpha().raw().toBuffer();
// boca e brilhos do olho são desenhados em vetor pelo rig: ficam fora desta conta
const fora = ou(crescer(bocaM, 9), ...await Promise.all(["E", "D"].flatMap(l => BRILHO[l].map(b => elipse(maior(b, 6))))));
let soma = 0, ruins = 0, n = 0;
const mapa = Buffer.alloc(P * 3);
for (let i = 0; i < P; i++) {
  const d = Math.max(...[0, 1, 2].map(c => Math.abs(montado[i * 3 + c] - original[i * 3 + c])));
  mapa.fill(Math.min(255, d * 4), i * 3, i * 3 + 3);
  if (alfa[i] < 0.02 && d === 0 || fora[i] > 0) continue;
  n++; soma += d; if (d > 24) ruins++;
}
console.log(`repouso x original: diferença média ${(soma / n).toFixed(2)}/255, ${(ruins / n * 100).toFixed(2)}% dos pixels acima de 24`);
if (conferir) {
  const raw = { raw: { width: N, height: N, channels: 3 } };
  await mkdir(conferir, { recursive: true });
  await sharp(montado, raw).png().toFile(path.join(conferir, "repouso.png"));
  await sharp(mapa, raw).png().toFile(path.join(conferir, "diferenca.png"));
  const L = 380, k = await Promise.all(camadas.map(async (c, i) => ({ input: await sharp(c.png.input).resize(L - 20, L - 20, { fit: "inside", withoutEnlargement: true }).png().toBuffer(), left: (i % 5) * L + 10, top: ((i / 5) | 0) * L + 10 })));
  await sharp({ create: { width: 5 * L, height: Math.ceil(camadas.length / 5) * L, channels: 4, background: "#6f8f96" } }).composite(k).png().toFile(path.join(conferir, "pecas.png"));
}
if (ruins / n > 0.01) { console.error("a remontagem saiu diferente do original"); process.exitCode = 1; }
