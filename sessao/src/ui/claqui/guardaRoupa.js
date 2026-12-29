// O guarda-roupa: o que o Claqui está vestindo e o que a pessoa já tem. Funções puras + um lugar só
// para ler e gravar o traje deste aparelho (como as preferências, em localStorage).
import { useSyncExternalStore } from "react";
import { CONJUNTOS, PADRAO, PECAS } from "./catalogo.js";

const CHAVE = "sessao-claqui";
const CAMPOS = Object.keys(PADRAO);
const existe = (campo, valor) => PECAS.some(p => p.campo === campo && p.valor === valor);

/** Traje sempre completo e só com peças do catálogo: valor estranho vira o padrão. */
export const trajeValido = t => Object.fromEntries(CAMPOS.map(c => [c, existe(c, t?.[c]) ? t[c] : PADRAO[c]]));
export const mesmoTraje = (a, b) => CAMPOS.every(c => a[c] === b[c]);
export const chaveDoTraje = t => CAMPOS.map(c => t[c]).join("-");

/** O traje depois de vestir um item (peça troca um campo; conjunto troca todos). */
export const comItem = (traje, i) => i.tipo === "conjunto" ? { ...i.traje } : { ...traje, [i.campo]: i.valor };
export const usando = (traje, i) => i.tipo === "conjunto" ? mesmoTraje(traje, i.traje) : traje[i.campo] === i.valor;

/** `meus`: ids comprados, vindos do servidor. Conjunto comprado libera as peças dele; ter todas as peças libera o conjunto. */
export function tem(meus, i) {
  if (i.gratis || meus.includes(i.id)) return true;
  if (i.tipo === "conjunto") return CAMPOS.every(c => tem(meus, PECAS.find(p => p.campo === c && p.valor === i.traje[c])));
  return CONJUNTOS.some(c => meus.includes(c.id) && c.traje[i.campo] === i.valor);
}
/** Tira do traje o que a pessoa não tem (compra desfeita, outro login no mesmo aparelho). */
export const soOQueTem = (meus, traje) => Object.fromEntries(CAMPOS.map(c =>
  [c, tem(meus, PECAS.find(p => p.campo === c && p.valor === traje[c])) ? traje[c] : PADRAO[c]]));

const ler = () => { try { return trajeValido(JSON.parse(localStorage.getItem(CHAVE) || "{}")); } catch { return { ...PADRAO }; } };
let atual = null;
const plateia = new Set();
export const trajeAtual = () => (atual ??= ler());
export function vestirClaqui(traje) {
  const novo = trajeValido(traje);
  if (mesmoTraje(novo, trajeAtual())) return;
  atual = novo;
  try { localStorage.setItem(CHAVE, JSON.stringify(novo)); } catch { /* sem espaço: vale só até fechar */ }
  plateia.forEach(avisar => avisar());
}
export const assistirTraje = avisar => { plateia.add(avisar); return () => plateia.delete(avisar); };
export const useTraje = () => useSyncExternalStore(assistirTraje, trajeAtual, trajeAtual);
