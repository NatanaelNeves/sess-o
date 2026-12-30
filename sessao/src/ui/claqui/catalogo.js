// O que existe para o Claqui vestir. Só dados: os preços, em pipocas, moram em src/pipocas.js.
// `presente`: não se troca por pipocas; a coleção "estreia" é de quem chegou primeiro (feita em pecasDaCasa.js).
// `campo` e `valor` são o que vai para claqui.vestir({ [campo]: valor }).
export const PADRAO = { roupa: "lanterninha", haste: "classica", tela: "quente", chapeu: "nada", rosto: "nada", mao: "nada" };

const MINIS = "/assets/kit/claqui/loja";
const peca = (campo, valor, nome) => ({ id: `${campo}_${valor}`, tipo: "peca", campo, valor, nome, gratis: PADRAO[campo] === valor, presente: valor === "estreia", mini: `${MINIS}/${campo}_${valor}.webp` });

export const SECOES = [
  { id: "conjunto", nome: "Conjuntos" }, { id: "roupa", nome: "Roupas" }, { id: "chapeu", nome: "Chapéus" }, { id: "rosto", nome: "Óculos" },
  { id: "mao", nome: "Na mão" }, { id: "haste", nome: "Hastes" }, { id: "tela", nome: "Telas" },
];

export const PECAS = [
  peca("roupa", "lanterninha", "Lanterninha"), peca("roupa", "gala", "Noite de gala"), peca("roupa", "pijama", "Pijama"),
  peca("roupa", "vampiro", "Vampiro"), peca("roupa", "faroeste", "Faroeste"), peca("roupa", "espaco", "Espacial"),
  peca("roupa", "estreia", "Faixa da estreia"),
  peca("chapeu", "nada", "Sem chapéu"), peca("chapeu", "touca", "Touca"), peca("chapeu", "cartola", "Cartola"),
  peca("chapeu", "vaqueiro", "Chapéu de vaqueiro"), peca("chapeu", "antena", "Antena"), peca("chapeu", "morcego", "Morceguinho"),
  peca("chapeu", "estreia", "Cartola dourada"),
  peca("rosto", "nada", "Sem óculos"), peca("rosto", "oculos3d", "Óculos 3D"), peca("rosto", "estrela", "Óculos estrela"),
  peca("mao", "nada", "Mãos livres"), peca("mao", "pipoca", "Pipoca"), peca("mao", "coracao", "Balão coração"),
  peca("haste", "classica", "Clássica"), peca("haste", "ouro", "Dourada"), peca("haste", "ceu", "Hora de dormir"),
  peca("haste", "neon", "Neon"), peca("haste", "terror", "Terror"), peca("haste", "couro", "Couro"),
  peca("haste", "estreia", "Primeira fila"),
  peca("tela", "quente", "Quente"), peca("tela", "azul", "Azul TV"), peca("tela", "rosa", "Romance"),
  peca("tela", "lilas", "Ficção"), peca("tela", "verde", "Suspense"), peca("tela", "sol", "Pôr do sol"),
];

const conjunto = (chave, nome, roupa, haste, tela, chapeu, rosto, mao) => ({
  id: `conjunto_${chave}`, tipo: "conjunto", campo: "conjunto", valor: chave, nome, gratis: chave === "lanterninha", presente: chave === "estreia",
  traje: { roupa, haste, tela, chapeu, rosto, mao }, mini: `${MINIS}/conjunto_${chave}.webp`,
});
export const CONJUNTOS = [
  conjunto("lanterninha", "Lanterninha", "lanterninha", "classica", "quente", "nada", "nada", "nada"),
  conjunto("gala", "Noite de gala", "gala", "ouro", "rosa", "cartola", "nada", "coracao"),
  conjunto("pijama", "Sessão em casa", "pijama", "ceu", "azul", "touca", "nada", "pipoca"),
  conjunto("vampiro", "Noite do terror", "vampiro", "terror", "verde", "morcego", "nada", "nada"),
  conjunto("faroeste", "Faroeste", "faroeste", "couro", "sol", "vaqueiro", "nada", "nada"),
  conjunto("espaco", "Ficção científica", "espaco", "neon", "lilas", "antena", "oculos3d", "nada"),
  conjunto("estreia", "Primeira fila", "estreia", "estreia", "quente", "estreia", "nada", "nada"),
];

export const ITENS = [...CONJUNTOS, ...PECAS];
export const item = id => ITENS.find(i => i.id === id) || null;
export const daSecao = secao => ITENS.filter(i => i.campo === secao);
