// O "cérebro" do Lumi: decide humor e fala a partir do que está acontecendo de
// verdade no app. Funções puras — o componente só desenha o que sai daqui.

import { piscadela, saudacaoDoDia } from "./referencias.js";

// humor -> pose do kit (public/assets/kit/<pose>.webp)
export const MOOD_POSE = {
  happy: "feliz",
  veryHappy: "muito_feliz",
  thinking: "pensativo",
  curious: "curioso",
  excited: "animado",
  loving: "reacao_coracao",
  proud: "orgulhoso",
  sleepy: "dormindo",
  yawning: "reacao_bocejando",
  waiting: "reacao_esperando",
  shy: "vergonha",
  laughing: "rindo",
  winking: "piscando",
  popcorn: "segurando_pipoca",
  celebrating: "reacao_comemorando",
  pointing: "apontando",
  surprised: "surpreso",
  angry: "bravo_fofo",
  sulking: "bravo_fofo",
  drowsy: "reacao_bocejando",
  waving: "acenando",
  sympathetic: "triste",
};

// Madrugada é hora de o projetor descansar. A noite, não: a noite é a hora da sessão.
export const isSleepyHour = (now = new Date()) => now.getHours() < 5;

/**
 * Humor e fala do Lumi na Home, seguindo a mesma prioridade do card principal
 * (avaliação pendente > sessão marcada > continuar série > sugestão).
 * Nunca cobra frequência: sem "faz tempo que vocês não...".
 */
export function homeLumi({ total, mainCard, sessionState, title, partner, partnerRated, now = new Date() }) {
  const sleepy = isSleepyHour(now);
  if (total === 0) return { mood: "waiting", line: "A tela está prontinha. Só falta o primeiro filme de vocês.", sleepy };
  if (mainCard === "review") {
    return partnerRated
      ? { mood: "curious", line: `${partner} já deu a nota. A sua eu ainda não vi`, sleepy }
      : { mood: "thinking", line: `E aí, como foi ${title}? Tô curioso.`, sleepy };
  }
  if (mainCard === "session") {
    if (sessionState === "hoje") return { mood: "popcorn", line: "Hoje tem cinema! Já separei a pipoca.", sleepy };
    if (sessionState === "passou") return { mood: "thinking", line: "Como foi a sessão? Quero saber de tudo.", sleepy };
    return { mood: "excited", line: "Já estou contando os dias pro cinema.", sleepy };
  }
  if (mainCard === "continue") return { mood: "popcorn", line: `Falta pouco pra terminarem ${title}.`, sleepy };
  const dia = saudacaoDoDia(now);   // Star Wars, Natal, sexta-feira 13…
  if (dia) return { ...dia, sleepy };
  return now.getHours() >= 18
    ? { mood: "happy", line: "Noite perfeita pra uma sessão, né?", sleepy }
    : { mood: "happy", line: "Hoje é um ótimo dia pra um filme.", sleepy };
}

// Reações ao toque: seguem em ordem (variedade previsível, nada de sorteio).
export const TAP_REACTIONS = [
  { mood: "laughing", line: "Hihi, faz cócegas!" },
  { mood: "winking", line: "Psiu: tô de olho na pipoca de vocês." },
  { mood: "veryHappy", line: "Oi, oi! Que bom ver vocês." },
  { mood: "proud", line: "Projetor ligado e calibrado" },
  { mood: "excited", line: "Que a pipoca esteja com vocês!" },
  { mood: "winking", line: "Fiz uma pipoca que vocês não vão recusar." },
  { mood: "laughing", line: "Ao infinito e à pipoca!" },
];
export const LOVE_REACTION = { mood: "loving", line: "Vocês dois, hein?" };
export const SHY_REACTION = { mood: "shy", line: "Ei… assim eu fico sem graça." };
export const WAKE_REACTION = { mood: "yawning", line: "Uaaah… oi! Tava só descansando as lentes." };

// Toques seguidos (só com o Lumi articulado): a brincadeira cresce, e ele sempre perdoa no fim.
//   1-2 graça · 3 rápidos amor · 4-5 susto · 6-7 bronca de mentira · 8+ vira a cara
export const PAUSA_TOQUES_MS = 1600;   // passou disso sem tocar, a conta recomeça
export const PERDAO = { mood: "veryHappy", line: "Tá bom, passou. Não sei ficar bravo com vocês.", gesto: "alegrar", ms: 2300 };
const SUSTOS = ["Opa! Essa eu não esperava.", "Uou! Assim a película pula."];
const BRONCAS = ["Ei! Desse jeito o filme sai tremido.", "Grrr… tá saindo até fumaça!"];

export function reacaoAosToques(seguidos, { rapidos = false, vez = 0 } = {}) {
  if (seguidos >= 8) return { mood: "sulking", line: seguidos === 8 ? "Hmpf. Virei a lente pro outro lado." : "Não tô nem olhando.", gesto: "emburrar", ms: 3400, perdoa: true };
  if (seguidos >= 6) return { mood: "angry", line: BRONCAS[seguidos - 6], gesto: "irritar", ms: 2100 };
  if (seguidos >= 4) return { mood: "surprised", line: SUSTOS[seguidos - 4], gesto: "assustar", ms: 1500 };
  if (seguidos === 3 && rapidos) return { mood: "laughing", line: LOVE_REACTION.line, gesto: "alegrar", ms: 520, amor: true };
  return { ...TAP_REACTIONS[vez % TAP_REACTIONS.length], gesto: "alegrar", ms: 1700 };
}

// O que acontece de verdade no app. Cada evento vira { mood, line, gesto, ms } ou null (nada a dizer).
//   checkin { titulo }                 abriram o check-in do dia da sessão
//   nota    { minha, dela, antes }     dei a minha nota (0 a 5); `dela` é a do par, se já existir
//   filme   { total, titulo }          uma memória entrou no acervo (clássico rende piscadela)
//   lista   { quantos }                títulos guardados na lista a dois
//   sessao  { dias }                   marcaram (ou remarcaram) a ida ao cinema; dias até lá
//   notaDoPar { par, quantas, titulo, dela, minha }  o par deu nota. O Lumi avisa, mas nunca conta quanto
//   conquista { nome, quantas }        medalha recém-desbloqueada
const LINHA_MS = 3400;
const daNota = ({ minha = 0, dela = 0, antes = 0 }) => {
  if (!(minha > 0) || minha === antes) return null;   // tirou a nota, ou só mexeu no texto
  if (dela > 0) {
    if (minha === 5 && dela === 5) return { mood: "veryHappy", line: "Cinco estrelas dos dois! Fiquei até arrepiado.", gesto: "festejar", coracoes: true };
    if (minha === dela) return { mood: "laughing", line: "Deram a mesma nota! Combinaram, foi?", gesto: "alegrar", coracoes: true };
    if (Math.abs(minha - dela) >= 2) return { mood: "surprised", line: "Uou! Nem parece que viram o mesmo filme.", gesto: "assustar" };
  }
  if (minha === 5) return { mood: "veryHappy", line: "Cinco estrelas! Esse foi especial.", gesto: "festejar" };
  if (minha >= 4) return { mood: "excited", line: "Notão! Esse valeu a pipoca.", gesto: "alegrar" };
  if (minha >= 2.5) return { mood: "proud", line: "Anotado! Nem todo filme precisa mudar a vida.", gesto: "concordar" };
  return { mood: "sympathetic", line: "Ih… esse não rolou. O próximo compensa.", gesto: "lamentar" };
};
const daNotaDoPar = ({ par, quantas = 1, titulo = "", dela = 0, minha = 0 }) => {
  if (!par) return null;
  if (quantas > 1) return { mood: "excited", line: `${par} deu ${quantas} notas novas. Espiem no acervo!`, gesto: "acenar" };
  const de = titulo && titulo.length <= 28 ? ` de ${titulo}` : "";
  if (!(minha > 0)) return { mood: "curious", line: `${par} já deu a nota${de}. Agora quero ver a sua!`, gesto: "acenar" };
  if (minha === dela) return { mood: "laughing", line: `Chegou a nota de ${par}, e bateu com a sua!`, gesto: "alegrar", coracoes: true };
  if (Math.abs(minha - dela) >= 2) return { mood: "surprised", line: `Uou! ${par} viu${titulo && de ? ` ${titulo}` : " esse filme"} de outro jeito.`, gesto: "assustar" };
  return { mood: "excited", line: `Chegou a nota de ${par}! Vai lá comparar.`, gesto: "acenar" };
};
const EVENTOS = {
  sessao: ({ dias }) => ({ mood: "excited", gesto: "alegrar",
    line: dias === 0 ? "É hoje! Já vou separar a pipoca." : dias === 1 ? "Amanhã tem cinema! Mal posso esperar."
      : dias > 1 ? `Sessão marcada! Faltam ${dias} dias.` : "Sessão anotada no ingresso." }),
  notaDoPar: daNotaDoPar,
  conquista: ({ nome, quantas = 1 }) => (nome || quantas > 1) ? { mood: "veryHappy", gesto: "festejar", coracoes: true, ms: 4000,
    line: quantas > 1 ? `${quantas} conquistas novas de uma vez! Que dupla.` : `Conquista nova: ${nome}!` } : null,
  checkin: ({ titulo }) => ({ mood: "waving", gesto: "acenar", coracoes: false,
    line: titulo && titulo.length <= 28 ? `Boa sessão! Depois me contem como foi ${titulo}.` : "Boa sessão! Depois me contem tudo." }),
  nota: daNota,
  filme: ({ total = 0, titulo }) => ({ mood: "veryHappy", gesto: "festejar",
    line: total === 1 ? "A primeira memória de vocês! Eu tava esperando por essa." : piscadela(titulo) || (total > 1 ? `Mais uma pro acervo! Já são ${total}.` : "Mais uma pro acervo!") }),
  lista: ({ quantos = 1, titulo }) => ({ mood: "winking", gesto: "concordar",
    line: quantos > 1 ? `Guardei os ${quantos} na lista. Haja pipoca!` : piscadela(titulo) || "Tá na lista! Já quero ver também." }),
};
export function reacaoAoEvento(tipo, dados = {}) {
  const r = Object.hasOwn(EVENTOS, tipo) ? EVENTOS[tipo](dados) : null;
  return r && { ms: LINHA_MS, ...r };
}

export const moodPoses = () => [...new Set(Object.values(MOOD_POSE))];
