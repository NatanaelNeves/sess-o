import { useEffect, useRef } from "react";
import { avisarLumi } from "./lumiEventos.js";
import { comparar, retratar } from "./novidades.js";

export const PREFIXO_VIU = "sessao-viu-";
const ler = chave => { try { return JSON.parse(localStorage.getItem(PREFIXO_VIU + chave)); } catch { return null; } };
const gravar = (chave, texto) => { try { localStorage.setItem(PREFIXO_VIU + chave, texto); } catch { /* sem storage: vale só enquanto o app estiver aberto */ } };

/**
 * Conta ao Lumi a nota nova do par e a conquista recém-desbloqueada.
 * - ativo: só com o diário confirmado pelo servidor. O que está em cache pode estar incompleto,
 *   e um retrato incompleto viraria uma chuva de "novidades" antigas
 * - chave: diário + conta (null = não guarda no aparelho, como na demonstração)
 */
export default function useNovidades({ ativo, chave = null, eu, par, parId, memorias, conquistas }) {
  const visto = useRef({ chave: undefined, retrato: null, texto: "" });
  useEffect(() => {
    if (!ativo) return;
    if (visto.current.chave !== chave) visto.current = { chave, retrato: chave ? ler(chave) : null, texto: "" };
    const { retrato, notas, conquistas: novas } = comparar(visto.current.retrato, retratar({ parId, par, memorias, conquistas }));
    const texto = JSON.stringify(retrato);
    if (chave && texto !== visto.current.texto) gravar(chave, texto);
    visto.current = { chave, retrato, texto };

    if (notas.length) {
      const m = memorias.find(x => x.id === notas[0]);
      avisarLumi("notaDoPar", { par, quantas: notas.length, titulo: m.title, dela: m.reviews[par].rating, minha: m.reviews?.[eu]?.rating });
    }
    if (novas.length) avisarLumi("conquista", { quantas: novas.length, nome: conquistas.find(c => c.id === novas[0]).label });
  }, [ativo, chave, eu, par, parId, memorias, conquistas]);
}
