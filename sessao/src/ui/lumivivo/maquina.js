// Máquina de estados do Lumi vivo. Pura: recebe estado + evento, devolve o próximo estado.
// O motor só pergunta "em que estado estou?"; quem decide humor e fala continua sendo lumiMood.js.
//
//   ocioso     respira, pisca, olha em volta sozinho
//   atento     acompanha o dedo ou o cursor
//   reagindo   um gesto em curso (pulo, susto, bronca, espreguiçada); olha para quem tocou
//   encenando  uma cena espontânea (cenas.js); basta um dedo por perto para ele largar tudo e olhar
//   emburrado  virou a cara de propósito: ignora o dedo, mas espia de canto de olho
//   dormindo   respira fundo, não pisca e não segue ninguém
//   ausente    uma pose especial do kit está no lugar dele, ou a tela está escondida
export const INICIAL = "ocioso";

const ACORDADO = { TOQUE: "reagindo", EMBURRA: "emburrado", DORME: "dormindo", SAIU: "ausente" };
const TABELA = {
  ocioso: { ...ACORDADO, PONTEIRO: "atento", CENA: "encenando" },
  encenando: { ...ACORDADO, PONTEIRO: "atento", FIM: "ocioso" },
  atento: { ...ACORDADO, QUIETO: "ocioso" },
  reagindo: { ...ACORDADO, FIM: "ocioso" },
  emburrado: { ...ACORDADO, FIM: "ocioso" },
  dormindo: { ACORDA: "reagindo", SAIU: "ausente" },
  ausente: { VOLTOU: "ocioso" },
};

export const transitar = (estado, evento) => TABELA[estado]?.[evento] ?? estado;
export const ESTADOS = Object.keys(TABELA);
