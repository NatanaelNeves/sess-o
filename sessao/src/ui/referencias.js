// As piscadelas do Lumi para quem ama cinema. São brincadeiras com frases conhecidas, nunca
// a citação literal, e nunca entregam o fim de um filme. Só aparecem nos momentos leves:
// erro, conta e exclusão continuam em português claro.

const limpo = t => (t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

// título guardado -> o que ele comenta. A primeira que casar vence.
const DE_TITULO = [
  [/^titanic\b/, "Conferi: neste sofá cabem os dois."],
  [/star wars|guerra nas estrelas|mandalorian/, "Que a pipoca esteja com vocês!"],
  [/de volta para o futuro/, "Para onde vamos, só precisamos de pipoca."],
  [/poderoso chefao/, "Fiz uma pipoca que vocês não vão recusar."],
  [/^matrix/, "Pipoca doce ou salgada? A escolha é de vocês."],
  [/jurassic|jurassico/, "A pipoca sempre encontra um meio."],
  [/^e\.?t\.?\b.*extraterrestre|^e\.t\./, "Claqui… telefone… sofá."],
  [/senhor dos aneis|hobbit|aneis de poder/, "Uma claquete para a todos encantar."],
  [/harry potter|animais fantasticos/, "Juro solenemente que a pipoca é boa."],
  [/forrest gump/, "A vida é como um balde de pipoca."],
  [/^tubarao/, "Vamos precisar de um balde maior."],
  [/^casablanca/, "Acho que é o começo de uma bela maratona."],
  [/cantando na chuva/, "Hoje eu canto até sem chuva."],
  [/magico de oz|^wicked/, "Não há lugar como o nosso sofá."],
  [/toy story|lightyear/, "Ao infinito e à pipoca!"],
  [/rei leao|^mufasa/, "Hakuna pipoca!"],
  [/procurando (nemo|dory)/, "Continue a assistir, continue a assistir…"],
  [/clube da luta/, "Primeira regra: não falar da pipoca. Ops."],
  [/exterminador do futuro/, "Eu voltarei… com mais pipoca."],
  [/caca-?fantasmas/, "Quem vocês vão chamar? Eu, claro."],
  [/^rocky|^creed\b/, "Subi a escada correndo. Cadê minha música?"],
  [/indiana jones|arca perdida/, "Esse merecia estar num museu. Guardei aqui."],
  [/esqueceram de mim/, "Contei todo mundo: ninguém ficou em casa."],
  [/^psicose/, "Hoje eu fico longe do chuveiro."],
  [/^o iluminado/, "Vim pelo corredor. Bem devagarinho."],
  [/sexto sentido/, "Eu vejo… gente sem pipoca."],
  [/^interestelar/, "Uma hora nesse sofá vale sete anos lá fora."],
  [/^la la land/, "Já sei sapatear. Quase."],
  [/^gladiador/, "Vocês não se divertiram? Eu sim!"],
  [/pulp fiction/, "Esse pede uma dancinha no meio da sala."],
  [/dama e o vagabundo/, "Separei um espaguete para dois."],
  [/^top gun/, "Sinto a necessidade. A necessidade de pipoca!"],
  [/missao:? impossivel/, "Esta mensagem vai virar pipoca em 5 segundos."],
  [/^barbie/, "Minha haste listrada também é um acessório, tá?"],
  [/^duna\b/, "O sofá precisa fluir."],
  [/^ghost\b/, "Já posso chorar ou espero a trilha?"],
  [/dirty dancing/, "Ninguém deixa o Claqui no canto!"],
  [/homem-?aranha|aranhaverso/, "Com grandes baldes vêm grandes responsabilidades."],
  [/vingadores/, "Pipocas… avante!"],
  [/cavaleiro das trevas|^batman|^coringa/, "Por que tão sério? É só uma claquete."],
  [/^shrek/, "Claquete é que nem cebola: tem camadas."],
  [/auto da compadecida/, "Não sei como foi. Só sei que foi bom!"],
  [/cidade de deus/, "Se correr, a sessão pega. Se ficar, também."],
];

/** O comentário do Lumi para um título clássico, ou null. */
export const piscadela = titulo => DE_TITULO.find(([re]) => re.test(limpo(titulo)))?.[1] ?? null;
export const PISCADELAS = DE_TITULO.map(([, fala]) => fala);

// dia do ano (mês-dia) -> humor e fala na Home, quando não há nada mais importante a dizer
const DO_DIA = {
  "02-02": { mood: "thinking", line: "Dia da Marmota! Já não falamos disso ontem?" },
  "05-04": { mood: "excited", line: "4 de maio! Que a pipoca esteja com vocês." },
  "05-25": { mood: "winking", line: "Dia da Toalha! Não entrem em pânico, tem pipoca." },
  "06-12": { mood: "loving", line: "Feliz Dia dos Namorados! Hoje tem espaguete a dois." },
  "09-22": { mood: "popcorn", line: "Dia do Hobbit! Já pode a segunda pipoca do dia?" },
  "10-21": { mood: "curious", line: "21 de outubro! Eu esperava mais carros voadores." },
  "10-31": { mood: "surprised", line: "Halloween! Quem vocês vão chamar? Eu, claro." },
  "12-24": { mood: "loving", line: "Véspera de Natal! Conferi: ninguém ficou esquecido." },
  "12-25": { mood: "loving", line: "Feliz Natal! A felicidade não se compra. A pipoca, sim." },
  "12-31": { mood: "excited", line: "Último filme do ano? Escolham com sabedoria." },
};

export function saudacaoDoDia(agora = new Date()) {
  if (agora.getDate() === 13 && agora.getDay() === 5) return { mood: "surprised", line: "Sexta-feira 13! Se ouvirem um barulho, sou eu. Acho." };
  const dois = v => String(v).padStart(2, "0");
  return DO_DIA[`${dois(agora.getMonth() + 1)}-${dois(agora.getDate())}`] ?? null;
}
export const DATAS = Object.values(DO_DIA);

// os cartazes do casal: `genero` escolhe o primeiro a ficar em exposição
export const CARTAZES = [
  { id: "lua", filme: "E.T., o Extraterrestre", frase: "Algumas noites pedem um passeio mais alto.", genero: /fam[ií]lia|fantasia|anima/i },
  { id: "proa", filme: "Titanic", frase: "Desta vez, cabem os dois.", genero: /romance|drama/i },
  { id: "sois", filme: "Star Wars", frase: "Há pouco tempo, num sofá muito, muito próximo.", genero: /fic[cç][aã]o|sci-fi|a[cç][aã]o/i },
  { id: "chuva", filme: "Cantando na Chuva", frase: "Que chova. Eles trouxeram a trilha sonora.", genero: /com[eé]dia|m[uú]sic/i },
  { id: "estrada", filme: "O Mágico de Oz", frase: "Não há lugar como o nosso sofá.", genero: /aventura/i },
  { id: "relogio", filme: "De Volta para o Futuro", frase: "Faltam segundos. E a pipoca ainda no micro-ondas.", genero: /thriller|mist[eé]rio|crime|terror/i },
];
export const cartazDoGenero = genero => Math.max(0, CARTAZES.findIndex(c => c.genero.test(genero || "")));
