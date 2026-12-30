// As figuras do Claqui com a roupa que a pessoa escolheu, e vivas: primeiro entra a figura parada (na hora),
// depois o filme da mesma pose (filmes.js). Com o traje padrão valem os arquivos prontos, sem 3D nenhum;
// com outro traje, um Claqui escondido tira a foto de cada pose e grava o filme uma vez, nas folgas do aparelho.
import { useEffect, useState } from "react";
import { PADRAO } from "./catalogo.js";
import { somarPecasDaCasa } from "./pecasDaCasa.js";
import { chaveDoTraje, mesmoTraje, trajeAtual, useTraje } from "./guardaRoupa.js";
import { KIT, LUMI, lumiSrc } from "../../lumi.jsx";
import { RECEITAS, nomeDoFilme, retratar } from "./poses.js";

const LADO = 384, MAX_FOTOS = 60, SOBRA_MS = 4000;
const FILME = { lado: 192, fps: 12 }, MAX_FILMES = 10, LENTO_MS = 70;   // gravados aqui: menores que os prontos
const album = new Map(), filmoteca = new Map();       // "traje|pose" -> Promise<url> | { url: Promise<url|null>, quem }
const fotos = [], rolos = [];                         // o que o estúdio tem para fazer; foto passa na frente de filme
let estudio = null, fechar = null, rodando = false, lento = false;

// a câmera só vai para o lugar quando ele entra numa caixa com tamanho; sem isso a foto sai baixa e sem a haste
const posicionar = claqui => {
  if (!claqui) return null;
  const caixa = document.createElement("div");
  caixa.style.cssText = "position:fixed;left:-99px;top:0;width:64px;height:64px";
  document.body.append(caixa); claqui.em(caixa); claqui.em(null); caixa.remove();
  return claqui;
};
const abrir = () => { clearTimeout(fechar); return (estudio ??= import("./claqui.mjs").then(m => posicionar(somarPecasDaCasa(m).criarClaqui({ quieta: true, nitidez: 1 })))).catch(() => { estudio = null; return null; }); };
const encerrar = () => { fechar = setTimeout(() => { const e = estudio; estudio = null; e?.then(c => c?.destruir(), () => {}); }, SOBRA_MS); };
const blob = (c, tipo, q) => new Promise((sim, nao) => c.toBlob(b => (b ? sim(b) : nao(new Error("quadro vazio"))), tipo, q));

/** Uma coisa por vez. Cada tarefa recebe o Claqui do estúdio (ou null, se o 3D não abrir) e cuida dos próprios erros. */
async function trabalhar() {
  if (rodando) return;
  rodando = true;
  try { while (fotos.length || rolos.length) await (fotos.shift() || rolos.shift())(await abrir()); } finally { rodando = false; encerrar(); }
}
const pedir = (fila, tarefa, senao) => new Promise(sim => {
  fila.push(claqui => (claqui ? tarefa(claqui) : Promise.reject(new Error("sem 3D"))).then(sim, () => sim(senao())));
  trabalhar();
});
const podar = (mapa, max, soltar) => { if (mapa.size > max) { const [k, v] = mapa.entries().next().value; mapa.delete(k); soltar(v); } };
const revogar = url => url.then(u => { if (u?.startsWith("blob:")) setTimeout(() => URL.revokeObjectURL(u.split("#")[0]), 10000); });

/** O endereço da figura parada `nome` com o traje dado. Se o 3D não abrir, devolve o arquivo padrão. */
export function retratoAtual(nome, traje = trajeAtual()) {
  const pose = LUMI[nome] || nome;
  if (mesmoTraje(traje, PADRAO) || !(pose in RECEITAS)) return Promise.resolve(lumiSrc(nome));
  const k = `${chaveDoTraje(traje)}|${pose}`;
  if (!album.has(k)) {
    album.set(k, pedir(fotos, async claqui => {
      claqui.vestir(traje);
      return URL.createObjectURL(await blob(await retratar(claqui, pose, LADO), "image/webp", 0.9));
    }, () => { album.delete(k); return lumiSrc(nome); }));
    podar(album, MAX_FOTOS, revogar);
  }
  return album.get(k);
}

const folga = () => new Promise(r => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 120 }) : setTimeout(r, 30)));
async function gravar(claqui, receita, traje) {
  const { animar, filmar } = await import("./filmes.js");
  const pngs = [], arrumar = () => { claqui.vestir(traje); claqui.humor(receita[0]); };
  let gasto = 0, desde;
  claqui.vestir(traje);
  await filmar(claqui, receita, {
    ...FILME,
    folga: async () => {
      await folga();
      if (fotos.length) { while (fotos.length) await fotos.shift()(claqui); arrumar(); }   // alguém abriu uma tela: a figura vem antes
      desde = performance.now();
    },
    guardar: async c => {
      pngs.push(new Uint8Array(await (await blob(c, "image/png")).arrayBuffer()));
      gasto += performance.now() - desde;
      if (pngs.length === 8 && gasto / 8 > LENTO_MS) { lento = true; throw new Error("aparelho lento"); }   // fica a figura parada
    },
  });
  return `${URL.createObjectURL(animar(pngs, FILME.fps))}#vivo`;
}

/** O filme da pose, ou null quando ela não tem (as que são só a cabeça), sem rede ou em aparelho lento. */
function filmeAtual(nome, traje) {
  const pose = LUMI[nome] || nome, filme = nomeDoFilme(pose);
  if (!filme) return null;
  const padrao = mesmoTraje(traje, PADRAO), k = `${padrao ? "padrao" : chaveDoTraje(traje)}|${filme}`;
  if (!padrao && lento) return null;
  if (!filmoteca.has(k)) {
    const rolo = { quem: 0 }, perder = () => { filmoteca.delete(k); return null; };
    if (padrao) {
      const url = `${KIT}/vivo/${filme}.webp`, img = new Image(); img.src = url;
      rolo.url = img.decode().then(() => url, perder);
    } else rolo.url = pedir(rolos, async claqui => {
      if (!rolo.quem || lento) throw new Error("ninguém mais está vendo");
      return gravar(claqui, RECEITAS[pose], traje);
    }, perder);
    filmoteca.set(k, rolo);
    podar(filmoteca, MAX_FILMES + 27, r => revogar(r.url));
  }
  return filmoteca.get(k);
}

const parada = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches || navigator.connection?.saveData;

/**
 * A figura para um <img>: começa parada e ganha vida quando o filme chega.
 * - parado: fica só a figura (o 3D ao vivo já está no lugar)
 * - traje: em vez do que ele está vestindo
 * - espera: quanto aguardar antes de buscar o filme; pose que passa depressa não baixa nada
 */
export function useRetrato(nome, { parado = false, espera = 250, traje: fixo } = {}) {
  const vestido = useTraje(), traje = fixo || vestido, chave = `${chaveDoTraje(traje)}|${nome}`;
  const [foto, setFoto] = useState(null), [filme, setFilme] = useState(null);
  useEffect(() => {
    if (mesmoTraje(traje, PADRAO)) return;
    let vale = true;
    retratoAtual(nome, traje).then(url => { if (vale) setFoto({ chave, url }); });
    return () => { vale = false; };
  }, [nome, traje, chave]);
  useEffect(() => {
    if (parado || parada()) return;
    let rolo = null, vale = true;
    const t = setTimeout(() => {
      rolo = filmeAtual(nome, traje);
      if (!rolo) return;
      rolo.quem++;
      rolo.url.then(url => { if (vale && url) setFilme({ chave, url }); });
    }, espera);
    return () => { vale = false; clearTimeout(t); if (rolo) rolo.quem--; };
  }, [nome, traje, chave, parado, espera]);
  if (!parado && filme?.chave === chave) return filme.url;
  return foto?.chave === chave ? foto.url : lumiSrc(nome);
}

/** A figura em src já é o filme? */
export const estaVivo = src => src.includes("vivo");
