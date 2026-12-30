// Um Claqui 3D só para o app inteiro. Quem quer mostrá-lo entra na fila; ele vai para o último
// que entrou e está à vista (a janela aberta por cima ganha da tela de trás). Os outros ficam com a figura.
// Quem entra com `frente` (a abertura, que cobre o app inteiro) fica com ele do começo ao fim, mesmo antes de aparecer.
import { somarPecasDaCasa } from "./pecasDaCasa.js";
import { assistirTraje, chaveDoTraje, trajeAtual } from "./guardaRoupa.js";

let baixando = null, claqui = null, dono = null, vestido = "";
const fila = [];
const carregar = () => (baixando ??= import("./claqui.mjs").then(m => { claqui = somarPecasDaCasa(m).criarClaqui({}); return claqui; }).catch(() => { baixando = null; return null; }));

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
  if (novo) vestir(novo.traje || trajeAtual());
  if (novo === dono) return;
  const antigo = dono; dono = novo;
  if (novo) { claqui.em(novo.el, novo.humor); novo.aoVivo(true); } else claqui.em(null);
  if (antigo && fila.includes(antigo)) antigo.aoVivo(false);
};
assistirTraje(arrumar);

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
