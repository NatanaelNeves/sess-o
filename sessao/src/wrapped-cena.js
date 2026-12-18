// Sessão Wrapped, "modo filme": a linha do tempo de cada cena, sem React, para poder testar.
// Cada tela é uma cena de 2,8 a 3,4 s que toca sozinha, mas nunca avança sozinha: o primeiro
// toque pula para o fim da cena e o segundo vai para a próxima. A tela só desenha o que sai daqui.

// quanto dura cada cena (ms), na ordem do documento direcao-movimento.md
export const DURACAO_CENA = {
  estreia: 3400,
  numeros: 3200,
  clima: 3000,
  favorito: 3200,
  discordia: 3000,
  sintonia: 2800,
  momento: 3000,
  cartaz: 3400,
};
export const duracaoDaCena = tela => DURACAO_CENA[tela] ?? 3000;

// o corte de uma tela para a outra: uma tira de filme que sobe (ou desce, ao voltar)
export const CORTE_MS = 520;

// o toque de avançar: no meio da cena ele só pula para o fim; com a cena no fim, avança
export const acaoDoAvancar = fim => (fim ? "avancar" : "pular");

export function direcaoDoCorte(de, para) {
  if (para > de) return "avanca";
  if (para < de) return "volta";
  return null;
}

export const alvoDaNavegacao = (atual, delta, total) => Math.max(0, Math.min(total - 1, atual + delta));

// trocar de ano repete a mesma tela se o outro ano a tiver; senão, volta para a estreia
export function indiceAposTrocaDeAno(telasAtuais, idx, telasNovas) {
  const i = telasNovas.indexOf(telasAtuais[idx]);
  return i >= 0 ? i : 0;
}

// quando cada item (palavra, letra, pôster, lâmpada) começa: `passoMax` entre um e outro,
// mas o passo encolhe se a lista não coubesse e o último terminar depois de `fim`
export function atrasosEscalonados({ n, inicio, fim, duracao, passoMax }) {
  if (n <= 0) return [];
  const passo = n > 1 ? Math.min(passoMax, Math.max(0, (fim - inicio - duracao) / (n - 1))) : 0;
  return Array.from({ length: n }, (_, i) => inicio + Math.round(i * passo));
}

// ---- contagens ----
export function progressoDaContagem(t, { inicio, duracao }) {
  const x = Math.max(0, Math.min(1, (t - inicio) / duracao));
  return 1 - (1 - x) ** 4;
}

export function valorContado(final, p, passo = 1) {
  if (p >= 1) return final;
  return Number((Math.round((final * p) / passo) * passo).toFixed(2));
}

export const formatarContagem = n => String(n).replace(".", ",");

// ---- pseudo-aleatório com semente: a mesma tela sempre desenha igual (e os testes enxergam) ----
function mulberry32(semente) {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = texto => [...texto].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);
const entre = (r, a, b) => a + r() * (b - a);

// de onde cada pôster da colagem chega (dentro da grade já inclinada): rotação -25..25°,
// deslocamento 200–400 px, de um lado diferente a cada um
export function posterDaColagem(i) {
  const r = mulberry32(i * 7919 + 13);
  const lado = (n) => (((i + n) % 2) ? 1 : -1);
  return {
    rx: Math.round(entre(r, -25, 25)),
    dx: lado(0) * Math.round(entre(r, 200, 400)),
    dy: lado(1) * Math.round(entre(r, 200, 400)),
  };
}

// ---- partículas por gênero (no máximo 16 por tela) ----
const PARTICULAS = {
  // poeira de projetor, também usada na estreia e em "outros": 2–4 px, sobe 120 px, 6–9 s
  po: { n: 12, tam: [2, 4], dur: [6000, 9000], y: [40, 100] },
  romance: { n: 12, tam: [10, 16], dur: [7000, 7000], y: [55, 100] },
  drama: { n: 12, tam: [18, 18], dur: [5000, 5000], y: [0, 40] },
  comedia: { n: 12, tam: [10, 10], dur: [6000, 6000], y: [0, 40] },
  acao: { n: 12, tam: [3, 3], dur: [2500, 2500], y: [55, 100] },
  terror: { n: 3, tam: [160, 160], dur: [14000, 14000], y: [20, 80] },
  ficcao: { n: 12, tam: [2, 3], dur: [2000, 4000], y: [0, 100] },
};
PARTICULAS.outros = PARTICULAS.po;

export const tipoDeParticula = familia => (PARTICULAS[familia] && familia !== "po" ? familia : "outros");

export function particulas(tipo) {
  const cfg = PARTICULAS[tipo] || PARTICULAS.outros;
  const r = mulberry32(hash(tipo in PARTICULAS ? tipo : "outros"));
  return Array.from({ length: cfg.n }, (_, i) => {
    const dur = Math.round(entre(r, cfg.dur[0], cfg.dur[1]));
    return {
      x: Math.round(entre(r, 3, 97)),
      y: Math.round(entre(r, cfg.y[0], cfg.y[1])),
      tam: cfg.tam[0] === cfg.tam[1] ? cfg.tam[0] : Math.round(entre(r, cfg.tam[0], cfg.tam[1])),
      dur,
      atraso: Math.round(r() * dur),
      lado: i % 2 ? 1 : -1,
      rot: Math.round(entre(r, -30, 30)),
    };
  });
}

// 16 pipocas que pulam do ingresso uma vez só: sobem `alto` px, andam `dx` e caem `queda` px
// abaixo de onde saíram. Todas terminam dentro de 1,5 s.
export function pipocas(n = 16) {
  const r = mulberry32(2024);
  return Array.from({ length: n }, (_, i) => {
    const alto = Math.round(entre(r, 90, 220));
    const dur = Math.round(entre(r, 1200, 1500));
    return {
      x: Math.round(entre(r, 12, 88)),
      alto,
      queda: Math.round(alto * entre(r, 0.5, 0.9)),
      dx: (i % 2 ? 1 : -1) * Math.round(entre(r, 30, 160)),
      rot: Math.round(entre(r, -200, 200)),
      dur,
      atraso: Math.round(r() * (1500 - dur)),
    };
  });
}
