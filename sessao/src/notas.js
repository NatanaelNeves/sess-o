// As notas de cada um moram na memória em reviews.<uid da conta>: a conta não
// muda quando a pessoa troca de nome, não colide quando os dois têm o mesmo nome
// e não quebra o caminho do campo quando o nome tem ponto.
//
// Registros antigos usam o nome como chave (reviews.<nome>). A tela lê os dois
// formatos, e cada pessoa, ao abrir o app, move as próprias notas antigas para a
// chave da conta (as regras do Firestore só deixam mexer nas próprias). Depois da
// migração, uma chave pelo nome só reaparece se alguém gravou pelo app antigo, e
// por isso ela vence a da conta: é a mais recente.

// os dois do casal, com o rótulo que a tela usa (nomes iguais ganham um "(2)")
export function membrosDoCasal(couple) {
  if (!couple) return [];
  const lista = [];
  if (couple.uid1) lista.push({ uid: couple.uid1, nome: couple.name1 || "" });
  if (couple.uid2) lista.push({ uid: couple.uid2, nome: couple.name2 || "" });
  return lista.map((m, i) => ({
    ...m,
    rotulo: i === 1 && lista[0].nome === m.nome ? `${m.nome} (2)` : m.nome,
  }));
}

const nomesIguais = membros => membros.length === 2 && membros[0].nome === membros[1].nome;

// do banco para a tela: as notas de cada um ficam sob o rótulo dele
export function notasParaTela(reviews = {}, couple) {
  const membros = membrosDoCasal(couple);
  const iguais = nomesIguais(membros);
  const tela = {};
  const lidas = new Set();
  for (const m of membros) {
    const antiga = !iguais && m.nome ? reviews[m.nome] : undefined;
    const atual = reviews[m.uid];
    if (atual !== undefined) lidas.add(m.uid);
    if (antiga !== undefined) lidas.add(m.nome);
    const nota = antiga !== undefined ? antiga : atual;
    if (nota !== undefined) tela[m.rotulo] = nota;
  }
  // o que não é de ninguém do casal hoje (um nome antigo, alguém que saiu) segue
  // como estava; com nomes iguais, a chave pelo nome é ambígua e fica de fora
  for (const [chave, nota] of Object.entries(reviews || {})) {
    if (lidas.has(chave) || chave in tela) continue;
    if (iguais && membros.some(m => m.nome === chave)) continue;
    tela[chave] = nota;
  }
  return tela;
}

// os campos que a minha nota grava: a chave da conta, e a antiga sai
// (a antiga só é tocada quando os nomes são diferentes: senão poderia ser a do outro)
export function camposDaMinhaNota(couple, uid, nota) {
  const membros = membrosDoCasal(couple);
  const eu = membros.find(m => m.uid === uid);
  const campos = [{ caminho: ["reviews", uid], valor: nota }];
  if (eu?.nome && !nomesIguais(membros)) campos.push({ caminho: ["reviews", eu.nome], apagar: true });
  return campos;
}

// registrar ou editar a memória inteira: a minha nota vai para a conta e as
// chaves do outro ficam exatamente como estavam no banco
export function notasParaBanco({ tela = {}, banco = {}, couple, uid }) {
  const membros = membrosDoCasal(couple);
  const eu = membros.find(m => m.uid === uid);
  const proximo = { ...banco };
  if (!eu) return proximo;
  if (eu.nome && !nomesIguais(membros)) delete proximo[eu.nome];
  const minha = tela[eu.rotulo];
  if (minha !== undefined) proximo[uid] = minha;
  return proximo;
}

// as minhas notas que ainda estão pelo nome (a migração de cada um)
export function notasParaMigrar(entradas, couple, uid) {
  const membros = membrosDoCasal(couple);
  const eu = membros.find(m => m.uid === uid);
  if (!eu?.nome || nomesIguais(membros)) return [];
  return entradas
    .filter(e => e.reviews && e.reviews[eu.nome] !== undefined)
    .map(e => ({ id: e.id, nome: eu.nome, nota: e.reviews[eu.nome] }));
}

// sair do diário: as minhas notas saem (pela conta e pelo nome), as do outro ficam
export function semMinhasNotas(reviews = {}, couple, uid) {
  const membros = membrosDoCasal(couple);
  const eu = membros.find(m => m.uid === uid);
  const proximo = { ...reviews };
  delete proximo[uid];
  if (eu?.nome && !nomesIguais(membros)) delete proximo[eu.nome];
  return proximo;
}

export function tenhoNota(reviews = {}, couple, uid) {
  return Object.keys(semMinhasNotas(reviews, couple, uid)).length !== Object.keys(reviews || {}).length;
}
