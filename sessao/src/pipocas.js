// As pipocas do casal: a moeda da bombonière. Só se ganha usando o app; não existe venda.
// O que entrou é sempre calculado do acervo (como as conquistas) e nada disso é gravado. No banco ficam só
// as trocas (couples/{id}/loja/{item}, criadas uma vez e nunca alteradas). Funções puras.
import { CONJUNTOS, PECAS, item } from "./ui/claqui/catalogo.js";
import { tem } from "./ui/claqui/guardaRoupa.js";

export const GANHOS = { sessao: 10, notas: 5, foto: 5, conquista: 30 };
/** O teto por semana evita que registrar cem filmes antigos num dia esvazie a vitrine. Conquista não conta nele. */
export const TETO_SEMANA = 60;

const DIA = 86400000;
const BRASILIA = 3 * 3600000;
/** Semanas de segunda a domingo, sempre na hora de Brasília: os dois celulares chegam à mesma conta, onde estiverem. */
export const semanaDe = ms => Math.floor(((ms - BRASILIA) / DIA + 3) / 7);
const quando = w => Date.parse(w.createdAt || (w.date ? `${w.date}T12:00:00Z` : ""));

/** Quanto uma memória vale: registrar, ter nota e ter foto. Basta a nota de um: se precisasse das duas, o saldo cairia quando o par entrasse no diário. */
export function valorDaMemoria(w, users) {
  const notas = users.some(u => w.reviews?.[u]?.rating > 0);
  const foto = Object.values(w.photos || {}).some(Boolean);
  return GANHOS.sessao + (notas ? GANHOS.notas : 0) + (foto ? GANHOS.foto : 0);
}

/** `compras`: [{ id, preco }]. O saldo nunca fica abaixo de zero (apagar uma memória diminui o que entrou). */
export function contaDasPipocas({ watched, users, conquistas, compras = [], agora = Date.now() }) {
  const porSemana = new Map();
  for (const w of watched) {
    const t = quando(w);
    const s = Number.isFinite(t) ? semanaDe(t) : "sem-data";
    porSemana.set(s, (porSemana.get(s) || 0) + valorDaMemoria(w, users));
  }
  const dasSessoes = [...porSemana.values()].reduce((soma, v) => soma + Math.min(v, TETO_SEMANA), 0);
  const feitas = conquistas.filter(c => c.done).length;
  const ganho = dasSessoes + feitas * GANHOS.conquista;
  const gasto = compras.reduce((soma, c) => soma + (Number.isFinite(c.preco) ? Math.max(0, c.preco) : 0), 0);
  return { ganho, gasto, saldo: Math.max(0, ganho - gasto), semana: Math.min(porSemana.get(semanaDe(agora)) || 0, TETO_SEMANA) };
}

const PRECOS = {
  roupa_gala: 160, roupa_pijama: 120, roupa_vampiro: 180, roupa_faroeste: 140, roupa_espaco: 180,
  chapeu_touca: 60, chapeu_cartola: 80, chapeu_vaqueiro: 80, chapeu_antena: 70, chapeu_morcego: 90,
  rosto_oculos3d: 50, rosto_estrela: 60, mao_pipoca: 40, mao_coracao: 60,
  haste_ouro: 90, haste_ceu: 40, haste_neon: 50, haste_terror: 50, haste_couro: 40,
  tela_azul: 30, tela_rosa: 30, tela_lilas: 30, tela_verde: 30, tela_sol: 30,
};
const DESCONTO = 0.75;   // levar o conjunto sai um quarto mais barato
const pecasDe = c => Object.entries(c.traje).map(([campo, valor]) => PECAS.find(p => p.campo === campo && p.valor === valor));
const dezena = n => Math.round(n / 10) * 10;

/** Quanto custa agora, em pipocas. null = não está à venda (é grátis ou presente). No conjunto, o que já é de vocês sai da conta. */
export function precoDe(i, meus = []) {
  if (!i || i.gratis || i.presente) return null;
  if (i.tipo === "peca") return PRECOS[i.id] ?? null;
  const faltam = pecasDe(i).filter(p => !tem(meus, p)).map(p => PRECOS[p.id]);
  return faltam.length ? dezena(faltam.reduce((a, b) => a + b, 0) * DESCONTO) : null;
}

/** Quem criou o diário até esta data ganha a coleção Primeira fila, para sempre. */
export const FIM_DA_PRIMEIRA_FILA = "2027-04-01T03:00:00.000Z";   // meia-noite de 1º de abril em Brasília
export function chegouPrimeiro(couple) {
  if (!couple) return false;
  const t = Date.parse(couple.createdAt || "");
  return !Number.isFinite(t) || t < Date.parse(FIM_DA_PRIMEIRA_FILA);   // sem data = diário dos primeiros dias do app
}

/** Os ids do que é do casal: o que foi trocado mais os presentes. Um documento estranho no banco não vira roupa. */
export function guardaRoupaDoCasal(couple, compras = []) {
  const trocados = compras.map(c => c.id).filter(id => { const i = item(id); return i && !i.presente; });
  const presentes = chegouPrimeiro(couple) ? CONJUNTOS.filter(c => c.presente).map(c => c.id) : [];
  return [...presentes, ...trocados];
}
