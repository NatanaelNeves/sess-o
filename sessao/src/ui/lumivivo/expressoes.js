// O rosto do Lumi em números. Cada humor de lumiMood.js que o rig sabe fazer vira um alvo;
// o motor leva o rosto até lá com molas. Humor que não está aqui usa a pose pronta do kit.
//
// boca:  largura (1 = a do kit), abre (0 fechada, 1 = o sorriso do kit), curva (1 sorri, -1 triste),
//        redonda (1 = um "O"), bico (as marquinhas nos cantos de quem segura a bronca)
// olhos: fechaE/fechaD (0..1), arco (1 = fecha sorrindo ∩, -1 = fecha dormindo ∪),
//        franze (a pálpebra cai para o nariz), espanto (o aro branco do susto)
// sobrancelhas: sobr (visibilidade), sobrY (sobe -), sobrA (graus; + franze)
// corpo: tomba (graus da cabeça), queda (a cabeça pende), bracos (quanto levanta: 0 = soltos ao lado do corpo; veja anguloBraco), leva (a mão
//        esquerda vai à boca), bochecha (1 = normal, maior = inflada), sono (Zs, bolha, lente fraca),
//        olhaX/olhaY (para onde tende a olhar)
export const NEUTRO = {
  largura: 1, abre: 1, curva: 1, redonda: 0, bico: 0, fechaE: 0, fechaD: 0, arco: -0.4, franze: 0, espanto: 0,
  sobr: 0, sobrY: 0, sobrA: 0, tomba: 0, queda: 0, bracos: 0, leva: 0, bochecha: 1, sono: 0, olhaX: 0, olhaY: 0,
};

export const EXPRESSOES = {
  happy: {},
  veryHappy: { largura: 1.12, abre: 1.12, fechaE: 1, fechaD: 1, arco: 1, bracos: 8 },
  laughing: { largura: 1.16, abre: 1.18, fechaE: 1, fechaD: 1, arco: 1, tomba: -5, bracos: 12 },
  winking: { largura: 1.04, abre: 0.92, fechaD: 1, arco: 1, tomba: 6, bracos: 4 },
  excited: { largura: 1.1, abre: 1.12, bracos: 6 },
  proud: { largura: 0.78, abre: 0, curva: 1.1, sobr: 1, sobrY: 1, sobrA: 9, tomba: 3, bracos: -8 },
  waiting: { largura: 0.62, abre: 0, curva: 0.9, olhaX: 0.35, olhaY: -0.2 },
  curious: { largura: 0.42, abre: 0.3, curva: -0.7, sobr: 0.9, sobrY: -3, sobrA: -5, tomba: 8, bracos: 2 },
  thinking: { largura: 0.46, abre: 0, curva: -0.5, sobr: 0.9, sobrY: -1, sobrA: 5, tomba: -6, olhaX: -0.4, olhaY: -0.75 },
  // só das cenas espontâneas (cenas.js)
  whistling: { largura: 0.3, abre: 0.34, redonda: 1, sobr: 0.9, sobrY: -3, sobrA: -3 },
  watching: { largura: 0.8, abre: 0.5, sobr: 0.7, sobrY: -3, sobrA: -4, tomba: -4 },
  tickle: { largura: 0.5, abre: 0.55, redonda: 0.7, curva: -0.6, fechaE: 0.5, fechaD: 0.5, arco: 0, sobr: 1, sobrY: -3, sobrA: -9, bracos: 8 },
  sneeze: { largura: 0.7, abre: 0.5, curva: -0.5, fechaE: 1, fechaD: 1, arco: 0.2, franze: 0.5, sobr: 1, sobrY: 5, sobrA: 8, bochecha: 1.12 },
  sleepyFace: { largura: 0.36, abre: 0.25, redonda: 1, fechaE: 1, fechaD: 1, arco: -0.85, tomba: 9, queda: 11, bracos: -36 },
  waving: { largura: 1.1, abre: 1.1, tomba: 5, bracos: 4 },
  sympathetic: { largura: 0.5, abre: 0, curva: -0.8, fechaE: 0.2, fechaD: 0.2, arco: 0, sobr: 1, sobrY: -2, sobrA: -11, tomba: 7, queda: 4, bracos: -26 },
  yawning: { largura: 0.62, abre: 1.15, redonda: 1, fechaE: 0.66, fechaD: 0.66, arco: 0, tomba: -5, bracos: 12, leva: 1 },
  surprised: { largura: 0.5, abre: 0.85, redonda: 1, espanto: 1, sobr: 1, sobrY: -6, sobrA: -4, bracos: 54 },
  angry: { largura: 0.5, abre: 0, curva: -0.4, bico: 1, fechaE: 0.3, fechaD: 0.3, arco: 0, franze: 1, sobr: 1, sobrY: 4, sobrA: 13, bracos: -34, bochecha: 1.28 },
  sulking: { largura: 0.42, abre: 0, curva: -0.7, bico: 1, fechaE: 0.42, fechaD: 0.42, arco: 0, franze: 0.8, sobr: 1, sobrY: 4, sobrA: 11, tomba: 5, bracos: -40, bochecha: 1.34 },
  drowsy: { largura: 0.5, abre: 0, curva: 0.5, fechaE: 0.7, fechaD: 0.62, arco: -0.3, tomba: 6, queda: 9, bracos: -26, olhaY: 0.4 },
  sleepy: { largura: 0.34, abre: 0.42, redonda: 1, fechaE: 1, fechaD: 1, arco: -0.85, tomba: 9, queda: 13, bracos: -40, sono: 1, olhaY: 0.35 },
};
// na Home, "hoje tem pipoca" é um humor de base: o rig fica animado e a pose fica para os momentos especiais
EXPRESSOES.popcorn = EXPRESSOES.excited;

export const temExpressao = humor => humor in EXPRESSOES;
export const expressao = humor => ({ ...NEUTRO, ...EXPRESSOES[humor] });

const n = v => Math.round(v * 100) / 100;
const mistura = (a, b, t) => a + (b - a) * t;
const limitar = (v, a, b) => Math.min(b, Math.max(a, v));

/** Contorno da boca, centrado no meio do lábio de cima. Fechada vira um traço; aberta, o sorriso do kit. */
export const formaBoca = ({ largura, abre, curva, redonda = 0, bico = 0 }) => {
  const w = 17.6 * largura, a = Math.max(0, abre), k = limitar(a * 3, 0, 1), o = limitar(redonda, 0, 1);
  const topo = mistura(13 * curva, curva < 0 ? 12 * curva : 7, k);
  const ry = 15 * a, fundo = mistura(topo / 2 + 30 * a, ry, o);   // redonda: uma elipse de raios w e ry
  const c1x = mistura(mistura(w * 2 / 3, w * 1.02, k), w, o), c1y = mistura(mistura(topo / 3, fundo * 0.62, k), ry * 0.55, o);
  const c2x = mistura(mistura(w / 3, w * 0.6, k), w * 0.55, o), c2y = fundo;
  const tx = mistura(w / 3, w, o), ty = mistura(topo * 2 / 3, -ry * 4 / 3, o), b = Math.max(0, bico);
  return {
    // só a linha dos cantos: marca a bochecha segurando o ar
    cantos: `M${n(-w - 1)} ${n(-4 * b)}Q${n(-w - 1 - 3 * b)} 0 ${n(-w - 1)} ${n(5 * b)}M${n(w + 1)} ${n(-4 * b)}Q${n(w + 1 + 3 * b)} 0 ${n(w + 1)} ${n(5 * b)}`,
    desce: n(o * 14),
    d: `M${n(-w)} 0C${n(-tx)} ${n(ty)} ${n(tx)} ${n(ty)} ${n(w)} 0C${n(c1x)} ${n(c1y)} ${n(c2x)} ${n(c2y)} 0 ${n(fundo)}C${n(-c2x)} ${n(c2y)} ${n(-c1x)} ${n(c1y)} ${n(-w)} 0Z`,
    fundo: n(fundo), w: n(w),
  };
};

/**
 * Pálpebras de um olho (rx, ry): a de cima desce, a de baixo sobe, e o cílio corre na junção.
 * `inclina` derruba o lado direito da pálpebra de cima (negativo derruba o esquerdo): é o olhar bravo.
 */
export const formaPalpebra = (rx, ry, fecha, arco, inclina = 0) => {
  const f = limitar(fecha, 0, 1), x = rx + 4, alto = ry + 12;
  const junta = 4 + 5 * arco;
  const cima = mistura(-ry - 7, junta, f), baixo = mistura(ry + 9, junta, f);
  const cc = mistura(-9, -20 * arco, f), cb = mistura(9, -20 * arco, f), i = inclina * (1 - f * 0.6);
  // de meia-pálpebra para menos, só a de cima trabalha: olho cansado ou bravo não fecha por baixo
  const chao = f < 0.8 ? mistura(ry + 9, ry - 3, f / 0.8) : mistura(ry - 3, baixo, (f - 0.8) / 0.2);
  return {
    cima: `M${n(-x)} ${n(-alto)}H${n(x)}V${n(cima + i)}Q0 ${n(cima + cc)} ${n(-x)} ${n(cima - i)}Z`,
    baixo: `M${n(-x)} ${n(alto)}H${n(x)}V${n(chao)}Q0 ${n(chao + cb)} ${n(-x)} ${n(chao)}Z`,
    cilio: `M${n(-x)} ${n(cima - i)}Q0 ${n(cima + cc)} ${n(x)} ${n(cima + i)}`,
    traco: n(f < 0.06 ? 0 : mistura(2.5, 5.6, f)),
  };
};

/**
 * Ângulo do braço (graus; 0 = aberto como na arte original, + sobe). Solto, ele cai ao lado do
 * corpo; quanto mais o gesto levanta, menos o descanso puxa, e de 40 em diante ele já não conta.
 * `preso` (0..1) é a mão ocupada, como a que tampa a boca no bocejo: também não descansa.
 */
export const DESCANSO = -44;
export const anguloBraco = (levanta, preso = 0) => levanta < 0
  ? DESCANSO * (1 - preso) + levanta * 0.25
  : levanta + DESCANSO * (1 - Math.min(1, Math.max(levanta / 40, preso)));
