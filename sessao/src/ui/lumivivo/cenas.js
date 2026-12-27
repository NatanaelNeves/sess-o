// O que o Lumi faz quando ninguém pede nada: pequenas cenas, sem fala e sem aviso. Só dados e a
// escolha (funções puras); quem encena é o motor.js. Se alguém mexer o dedo ou tocar nele, a cena
// para na hora e ele presta atenção na pessoa.
//
// canais: { canal do motor: [quadros, tempos 0..1, segundos, curva] } (null = de onde estiver)
// rostos: [[segundo, expressão]], em ordem; no fim ele volta ao humor do momento
// peso:   quanto a cena combina com { humor, hora } (0 = agora não)
const sempre = () => 1;
const madrugada = h => h < 5, noite = h => h >= 21 || h < 5;
const festivo = humor => ["popcorn", "excited", "veryHappy"].includes(humor);

export const CENAS = {
  /* ---- gestos miúdos: uma expressão e pronto ---- */
  piscadela: { miuda: true, peso: sempre, rostos: [[0, "winking"]],
    canais: { olhoX: [[null, 0, 0], [0, 0.2, 1], 1.1], luz: [[null, 0.35, 0], [0, 0.3, 1], 1.1] } },
  curioso: { miuda: true, peso: sempre, rostos: [[0, "curious"]],
    canais: { olhoX: [[null, 0.8, 0.8, 0.3], [0, 0.15, 0.75, 1], 1.7], olhoY: [[null, -0.3, -0.3, 0], [0, 0.15, 0.75, 1], 1.7] } },
  orgulho: { miuda: true, peso: ({ hora }) => (madrugada(hora) ? 0 : 1), rostos: [[0, "proud"]],
    canais: { esmaga: [[null, 1.05, 1.04, 1], [0, 0.25, 0.7, 1], 1.5], luz: [[null, 0.5, 0], [0, 0.35, 1], 1.5] } },
  bocejo: { miuda: true, peso: ({ hora }) => (madrugada(hora) ? 4 : noite(hora) ? 0.6 : 0), rostos: [[0, "yawning"]],
    canais: { esmaga: [[null, 1.05, 1.06, 0.98, 1], [0, 0.3, 0.6, 0.85, 1], 1.9], sim: [[null, -0.5, -0.5, 0.2, 0], [0, 0.3, 0.6, 0.85, 1], 1.9] } },

  /* ---- cenas ---- */
  // um grão de poeira passeia no feixe; ele acompanha, arma o bote, pula e não pega
  poeira: { peso: ({ hora }) => (madrugada(hora) ? 0 : 1.2), rostos: [[0, "curious"], [2.7, "excited"], [3.8, "surprised"], [4.5, "winking"]],
    canais: {
      olhoX: [[null, 0.9, 0.3, 1, 0.55, 0.6, 0.2, -0.3, 0], [0, 0.1, 0.24, 0.38, 0.5, 0.66, 0.76, 0.86, 1], 5.4],
      olhoY: [[null, -0.9, -0.3, -0.6, -1, -1, 0.7, 0.7, 0], [0, 0.1, 0.24, 0.38, 0.5, 0.66, 0.72, 0.84, 1], 5.4],
      grao: [[null, 1, 1, 1, 0], [0, 0.07, 0.5, 0.62, 0.68], 5.4],
      esmaga: [[null, 1, 0.9, 0.84, 1.14, 1.02, 0.87, 1.03, 1], [0, 0.44, 0.5, 0.57, 0.61, 0.66, 0.7, 0.76, 1], 5.4],
      y: [[null, 0, 6, -60, 0, 0], [0, 0.48, 0.57, 0.635, 0.69, 1], 5.4, ["linear", "easeOut", "easeOut", "easeIn", "linear"]],
      bracos: [[null, 0, -22, 54, 50, 6, 0], [0, 0.46, 0.57, 0.62, 0.68, 0.8, 1], 5.4],
    } },
  // leva a mão à lente, regula, a luz falha duas vezes e firma
  lente: { peso: ({ humor, hora }) => (madrugada(hora) ? 0.4 : festivo(humor) ? 1.4 : 1), rostos: [[0, "thinking"], [2.5, "proud"]],
    canais: {
      tchau: [[null, 58, 55, 59, 55, 58, 0], [0, 0.14, 0.26, 0.38, 0.5, 0.66, 0.84], 3.9],
      mao: [[null, -20, -32, -16, -32, -20, 0], [0, 0.14, 0.26, 0.38, 0.5, 0.66, 0.84], 3.9],
      olhoX: [[null, 0.9, 0.9, 0, 0], [0, 0.12, 0.6, 0.7, 1], 3.9],
      luz: [[null, 0, -0.3, 0.3, -0.3, 0.1, 0.66, 0.5, 0], [0, 0.22, 0.27, 0.32, 0.4, 0.48, 0.6, 0.8, 1], 3.9],
      recua: [[null, 3, 3, 0], [0, 0.16, 0.62, 0.8], 3.9],
    } },
  // uma dancinha de quem ouviu a trilha: balança para os lados, um pé de cada vez
  danca: { peso: ({ humor, hora }) => (madrugada(hora) ? 0 : festivo(humor) ? 1.6 : 0.8), rostos: [[0, "veryHappy"], [3.3, "laughing"]],
    canais: {
      recua: [[null, 7, -7, 7, -7, 7, -7, 0], [0, 0.12, 0.27, 0.42, 0.57, 0.72, 0.87, 1], 4.2],
      aceno: [[null, 16, -16, 16, -16, 16, -16, 0], [0, 0.12, 0.27, 0.42, 0.57, 0.72, 0.87, 1], 4.2],
      y: [[null, -11, 0, -11, 0, -11, 0, -11, 0, -11, 0, -11, 0], [0, 0.06, 0.12, 0.195, 0.27, 0.345, 0.42, 0.495, 0.57, 0.645, 0.72, 0.795, 0.87], 4.2],
      esmaga: [[null, 1.04, 0.94, 1.04, 0.94, 1.04, 0.94, 1.04, 0.94, 1.04, 0.94, 1.04, 0.95, 1], [0, 0.06, 0.12, 0.195, 0.27, 0.345, 0.42, 0.495, 0.57, 0.645, 0.72, 0.795, 0.87, 1], 4.2],
      bracos: [[null, 20, 20, 0], [0, 0.1, 0.85, 1], 4.2],
    } },
  // projetor velho junta pó: o nariz coça, coça… e o espirro sai pelas lentes
  espirro: { peso: ({ hora }) => (madrugada(hora) ? 0.5 : 0.8), rostos: [[0, "tickle"], [1.75, "sneeze"], [2.15, "surprised"], [3, "happy"]],
    canais: {
      sim: [[null, -0.4, -0.25, -0.9, -0.75, -1.2, 1.5, 0.4, 0], [0, 0.1, 0.18, 0.28, 0.35, 0.44, 0.5, 0.62, 0.75], 3.7],
      esmaga: [[null, 1.02, 1.01, 1.05, 1.04, 1.1, 0.82, 1.05, 1], [0, 0.1, 0.18, 0.28, 0.35, 0.44, 0.5, 0.6, 0.72], 3.7],
      y: [[null, 0, -14, 0], [0, 0.46, 0.51, 0.57], 3.7],
      bracos: [[null, 6, 22, -30, 0], [0, 0.18, 0.44, 0.5, 0.72], 3.7],
      vapor: [[0, 0, 1], [0, 0.46, 1], 3.7, "linear"],
      luz: [[null, 0.1, -0.2, 0.66, 0], [0, 0.3, 0.44, 0.5, 0.8], 3.7],
    } },
  // assobia olhando para o teto, como quem não quer nada
  assobio: { peso: ({ hora }) => (madrugada(hora) ? 0 : 0.9), rostos: [[0, "whistling"], [3.7, "winking"]],
    canais: {
      olhoX: [[null, -0.8, -0.8, 0.8, 0.8, 0], [0, 0.1, 0.4, 0.5, 0.78, 0.86], 4.7],
      olhoY: [[null, -0.8, -0.7, -0.8, -0.7, 0], [0, 0.1, 0.4, 0.5, 0.78, 0.86], 4.7],
      nota: [[0, 0, 1], [0, 0.1, 0.84], 4.7, "linear"],
      recua: [[null, -3.5, 3.5, -3.5, 3.5, 0], [0, 0.16, 0.34, 0.52, 0.7, 0.86], 4.7],
      sim: [[null, -0.2, 0.1, -0.2, 0.1, -0.2, 0.1, 0], [0, 0.12, 0.24, 0.36, 0.48, 0.6, 0.72, 0.84], 4.7],
    } },
  // assiste à tela ali em cima e ri sozinho de uma cena
  tela: { peso: ({ hora }) => (madrugada(hora) ? 0.6 : 1), rostos: [[0, "watching"], [2.6, "laughing"]],
    canais: {
      olhoX: [[null, 0.6, 0.75, 0.55, 0.3, 0], [0, 0.1, 0.35, 0.55, 0.85, 1], 4.3],
      olhoY: [[null, -1, -0.95, -1, -0.5, 0], [0, 0.1, 0.35, 0.55, 0.85, 1], 4.3],
      luz: [[null, 0.5, 0.2, 0.5, 0.25, 0.5, 0], [0, 0.12, 0.26, 0.4, 0.52, 0.66, 1], 4.3],
      esmaga: [[null, 1, 1.04, 0.95, 1.04, 0.95, 1.03, 0.97, 1], [0, 0.6, 0.64, 0.69, 0.74, 0.79, 0.84, 0.89, 0.96], 4.3],
    } },
  // cabeceia de sono, quase cai, acorda num susto e disfarça
  cochilo: { peso: ({ hora }) => (madrugada(hora) ? 3 : noite(hora) ? 0.7 : 0), rostos: [[0, "drowsy"], [2.2, "sleepyFace"], [3.5, "surprised"], [4.4, "winking"]],
    canais: {
      sim: [[null, 0.5, 0.1, 0.9, 0.4, 1.5, -0.6, 0], [0, 0.14, 0.22, 0.38, 0.46, 0.66, 0.7, 0.82], 5.3],
      recua: [[null, 2, 0, 5, 3, 10, -3, 0], [0, 0.14, 0.22, 0.38, 0.46, 0.66, 0.7, 0.82], 5.3],
      y: [[null, 0, -20, 0], [0, 0.66, 0.7, 0.76], 5.3],
      esmaga: [[null, 0.97, 0.95, 1.13, 0.94, 1], [0, 0.3, 0.66, 0.7, 0.77, 0.86], 5.3],
      olhoX: [[null, 0, 0, -0.9, 0.9, 0], [0, 0.1, 0.72, 0.78, 0.86, 0.94], 5.3],
      luz: [[null, -0.25, -0.3, 0.66, 0], [0, 0.3, 0.66, 0.7, 1], 5.3],
    } },
};

export const duracao = cena => Math.max(...Object.values(cena.canais).map(([, , segundos]) => segundos));

/**
 * Qual é a próxima? Uma cena maior só depois de dois gestos miúdos, para ele parecer vivo sem
 * virar atração; e nunca uma das últimas três. `historico` são os nomes já feitos, do mais antigo
 * ao mais novo; `acaso` é um número de 0 a 1.
 */
export function escolherCena({ humor, hora, historico = [], acaso = Math.random() }) {
  const ultimaGrande = historico.findLastIndex(n => !CENAS[n]?.miuda);
  const miudasDesde = historico.length - 1 - ultimaGrande;
  const querMiuda = historico.length === 0 ? false : miudasDesde < 2;
  const recentes = new Set(querMiuda ? historico.slice(-1) : historico.filter(n => !CENAS[n]?.miuda).slice(-3));
  const opcoes = Object.entries(CENAS)
    .filter(([nome, c]) => Boolean(c.miuda) === querMiuda && !recentes.has(nome))
    .map(([nome, c]) => [nome, c.peso({ humor, hora })]).filter(([, p]) => p > 0);
  let resto = acaso * opcoes.reduce((s, [, p]) => s + p, 0);
  for (const [nome, p] of opcoes) if ((resto -= p) < 0) return nome;
  return opcoes.at(-1)?.[0] ?? null;
}

/** Segundos até a próxima: espaça aos poucos se ninguém interage, para não cansar quem só está lendo. */
export const pausaEntreCenas = (sozinho, acaso = Math.random()) => (6 + acaso * 5) * (1 + Math.min(sozinho, 12) * 0.12);
