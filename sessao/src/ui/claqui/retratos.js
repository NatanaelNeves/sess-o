// As figuras paradas com a roupa que a pessoa escolheu. Com o traje padrão valem os arquivos prontos
// (nada de 3D); com outro traje, um Claqui escondido tira a foto de cada pose uma vez e vai embora.
import { useEffect, useState } from "react";
import { PADRAO } from "./catalogo.js";
import { somarPecasDaCasa } from "./pecasDaCasa.js";
import { chaveDoTraje, mesmoTraje, trajeAtual, useTraje } from "./guardaRoupa.js";
import { LUMI, lumiSrc } from "../../lumi.jsx";
import { RECEITAS, retratar } from "./poses.js";

const LADO = 384, MAX = 60, SOBRA_MS = 4000;
const album = new Map();                      // "traje|pose" -> Promise<url>
let estudio = null, fechar = null, vez = Promise.resolve();

// a câmera só vai para o lugar quando ele entra numa caixa com tamanho; sem isso a foto sai baixa e sem a haste
const posicionar = claqui => {
  if (!claqui) return null;
  const caixa = document.createElement("div");
  caixa.style.cssText = "position:fixed;left:-99px;top:0;width:64px;height:64px";
  document.body.append(caixa); claqui.em(caixa); claqui.em(null); caixa.remove();
  return claqui;
};
const abrir = () => { clearTimeout(fechar); return (estudio ??= import("./claqui.mjs").then(m => posicionar(somarPecasDaCasa(m).criarClaqui({ quieta: true, nitidez: 1 })))); };
const encerrar = () => { fechar = setTimeout(() => { const e = estudio; estudio = null; e?.then(c => c?.destruir(), () => {}); }, SOBRA_MS); };
const paraUrl = c => new Promise((sim, nao) => c.toBlob(b => (b ? sim(URL.createObjectURL(b)) : nao(new Error("foto vazia"))), "image/webp", 0.9));

/** O endereço da figura `nome` com o traje dado. Se o 3D não abrir, devolve o arquivo padrão. */
export function retratoAtual(nome, traje = trajeAtual()) {
  const pose = LUMI[nome] || nome;
  if (mesmoTraje(traje, PADRAO) || !(pose in RECEITAS)) return Promise.resolve(lumiSrc(nome));
  const k = `${chaveDoTraje(traje)}|${pose}`;
  if (!album.has(k)) {
    const foto = vez.then(async () => {        // uma por vez, sem travar a tela
      const claqui = await abrir();
      if (!claqui) return lumiSrc(nome);
      claqui.vestir(traje);
      return paraUrl(await retratar(claqui, pose, LADO));
    }).finally(encerrar).catch(() => { album.delete(k); estudio = null; return lumiSrc(nome); });
    vez = foto; album.set(k, foto);
    if (album.size > MAX) { const [velha, url] = album.entries().next().value; album.delete(velha); url.then(u => { if (u.startsWith("blob:")) setTimeout(() => URL.revokeObjectURL(u), 10000); }); }
  }
  return album.get(k);
}

/** A figura para um <img>: começa no arquivo pronto e troca quando a foto vestida chega. */
export function useRetrato(nome) {
  const traje = useTraje(), chave = `${chaveDoTraje(traje)}|${nome}`;
  const [foto, setFoto] = useState(null);
  useEffect(() => {
    if (mesmoTraje(traje, PADRAO)) return;
    let vale = true;
    retratoAtual(nome, traje).then(url => { if (vale) setFoto({ chave, url }); });
    return () => { vale = false; };
  }, [nome, traje, chave]);
  return foto?.chave === chave ? foto.url : lumiSrc(nome);
}
