// Quem quer ver cada título da lista a dois (e quem sugeriu) fica guardado pela
// conta: queremUid e sugeridoPorUid. Trocar de nome não apaga a vontade de
// ninguém, e casais com o mesmo nome não se confundem.
//
// Os nomes (wantedBy, suggestedBy) continuam sendo gravados junto, para o app
// antigo seguir mostrando quem quer. Na leitura vale a soma: as contas gravadas
// mais quem marcou pelo app antigo (ninguém "desmarca" um título, então somar
// nunca erra).
import { membrosDoCasal } from "./notas.js";

const nomesIguais = membros => membros.length === 2 && membros[0].nome === membros[1].nome;

const legado = item => (item.wantedBy?.length ? item.wantedBy : [item.suggestedBy].filter(Boolean));

// do banco para a tela: wantedBy e suggestedBy viram os rótulos de hoje
export function quemQuerParaTela(item, couple) {
  const membros = membrosDoCasal(couple);
  const porUid = uid => membros.find(m => m.uid === uid);
  const iguais = nomesIguais(membros);
  const porNome = nome => (!iguais ? membros.find(m => m.nome === nome) : undefined);

  // título antigo, só com nomes: a lista de quem quer sempre vem preenchida
  if (!Array.isArray(item.queremUid)) return { ...item, wantedBy: legado(item) };

  const rotulos = [];
  const junta = r => { if (r && !rotulos.includes(r)) rotulos.push(r); };
  item.queremUid.forEach(uid => junta(porUid(uid)?.rotulo));
  // quem marcou pelo app antigo depois da migração aparece só pelo nome
  legado(item).forEach(nome => { const m = porNome(nome); if (m) junta(m.rotulo); });

  const sugeriu = porUid(item.sugeridoPorUid)?.rotulo || item.suggestedBy;
  return { ...item, wantedBy: rotulos, suggestedBy: sugeriu };
}

// da tela para o banco: a partir dos rótulos, as contas e os nomes simples
export function camposDeQuemQuer(rotulos, rotuloQuemSugeriu, couple) {
  const membros = membrosDoCasal(couple);
  const deRotulo = r => membros.find(m => m.rotulo === r);
  const quem = rotulos.map(deRotulo).filter(Boolean);
  const campos = { queremUid: quem.map(m => m.uid), wantedBy: quem.map(m => m.nome) };
  const sugeriu = deRotulo(rotuloQuemSugeriu);
  if (sugeriu) { campos.sugeridoPorUid = sugeriu.uid; campos.suggestedBy = sugeriu.nome; }
  return campos;
}

// os títulos antigos (só com nomes) que já dá para levar para a conta: todos os
// nomes precisam ser de alguém do casal hoje (um nome antigo fica como estava)
export function listaParaMigrar(lista, couple) {
  const membros = membrosDoCasal(couple);
  if (!membros.length || nomesIguais(membros)) return [];
  const uidDe = nome => membros.find(m => m.nome === nome)?.uid;
  return lista
    .filter(item => !Array.isArray(item.queremUid))
    .map(item => {
      const nomes = legado(item);
      const uids = nomes.map(uidDe);
      if (!nomes.length || uids.some(u => !u)) return null;
      const migracao = { id: item.id, queremUid: [...new Set(uids)] };
      const sugeriu = uidDe(item.suggestedBy);
      if (sugeriu) migracao.sugeridoPorUid = sugeriu;
      return migracao;
    })
    .filter(Boolean);
}
