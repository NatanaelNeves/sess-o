// Um Claqui 3D só para o app inteiro. Quem quer mostrá-lo entra na fila; ele vai para o último
// que entrou e está à vista (a janela aberta por cima ganha da tela de trás). Os outros ficam com a figura.
// Quem entra com `frente` (a abertura, que cobre o app inteiro) fica com ele do começo ao fim, mesmo antes de aparecer.
import { somarPecasDaCasa } from "./pecasDaCasa.js";
import { atuar, camera } from "./filmes.js";
import { assistirTraje, chaveDoTraje, trajeAtual } from "./guardaRoupa.js";

let baixando = null, claqui = null, dono = null, vestido = "", rolando = 0;
const fila = [];
// Ao vivo ele atua como nos filmes (filmes.js), em vez de só respirar na pose. E o modelo desenha a cada
// atualização da tela (120 por segundo em alguns celulares): 30 bastam para um boneco e poupam bateria.
const PASSO = 1 / 31, PARADA_MS = 180;
const afinar = c => {
  if (!c) return c;
  const corpo = c._L, ator = c._ator, { renderer } = camera(c), aplica = corpo.aplica, passo = ator.passo, atua = atuar(ator), desenhar = renderer.render;
  let guardado = 0, pular = false;
  corpo.aplica = (p, dt) => aplica.call(corpo, atua({ ...p }, dt || 0), dt);
  ator.passo = dt => { if (rolando) { pular = true; return; } guardado += dt; pular = guardado < PASSO; if (!pular) { passo.call(ator, guardado); guardado = 0; } };
  renderer.render = (cena, olho) => { if (pular) pular = false; else desenhar.call(renderer, cena, olho); };
  return c;
};
const carregar = () => (baixando ??= import("./claqui.mjs").then(m => { claqui = afinar(somarPecasDaCasa(m).criarClaqui({})); return claqui; }).catch(() => { baixando = null; return null; }));

/** O gesto pedido pelas telas -> o nome no modelo. Nome que o modelo não conhece é ignorado calado, então todo gesto passa por aqui. */
export const GESTOS = {
  acenar: "acena", alegrar: "pula", assustar: "susto", bater: "corta", concordar: "concorda", emburrar: "emburrada",
  festejar: "festeja", irritar: "brava", lamentar: "triste", piscadela: "pisca",
};

/** O último da fila com `frente`; sem nenhum, o último que está à vista. */
export const quemFica = lugares => lugares.findLast(l => l.frente) || lugares.findLast(l => l.visivel) || null;

const vestir = traje => { const k = chaveDoTraje(traje); if (k !== vestido) { claqui.vestir(traje); vestido = k; } };
const arrumar = () => {
  if (!claqui) return;
  const novo = quemFica(fila);
  if (rolando && !novo?.frente) return;                     // mudar de lugar no meio da rolagem trava a tela
  if (novo) vestir(novo.traje || trajeAtual());
  if (novo === dono) return;
  const antigo = dono; dono = novo;
  if (novo) { claqui.em(novo.el, novo.humor); novo.aoVivo(true); } else claqui.em(null);
  if (antigo && fila.includes(antigo)) antigo.aoVivo(false);
};
assistirTraje(arrumar);
// enquanto qualquer coisa rola, ele segura a pose: a rolagem lisa vale mais que o boneco
if (typeof window !== "undefined") window.addEventListener("scroll", () => { clearTimeout(rolando); rolando = setTimeout(() => { rolando = 0; arrumar(); }, PARADA_MS); }, { passive: true, capture: true });

const olheiro = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(vistos => {
  for (const v of vistos) { const l = fila.find(x => x.el === v.target); if (l) l.visivel = v.isIntersecting; }
  arrumar();
});

/** Entra na fila. `aoVivo(sim)` avisa quando o 3D chegou (esconda a figura) ou saiu (mostre-a de novo). */
export function entrarNoPalco({ el, humor, traje = null, frente = false, aoVivo }) {
  const lugar = { el, humor, traje, frente, aoVivo, visivel: false };
  fila.push(lugar); olheiro?.observe(el); carregar().then(arrumar);
  const meu = () => dono === lugar && claqui;
  return {
    humor(h) { if (lugar.humor === h) return; lugar.humor = h; if (meu()) claqui.humor(h); },
    traje(t) { lugar.traje = t; arrumar(); },
    gesto(nome) { if (meu()) claqui.motor.fazer(GESTOS[nome] || nome); },
    olhar(x, y) {
      if (!meu()) return;
      const c = el.getBoundingClientRect();
      claqui.olhar((x - c.left - c.width / 2) / (innerWidth / 2), (y - c.top - c.height / 3) / (innerHeight / 2));
    },
    sair() { olheiro?.unobserve(el); fila.splice(fila.indexOf(lugar), 1); if (dono === lugar) { dono = null; claqui.em(null); arrumar(); } },
  };
}
