import { daysOnSessao } from "./coupleDates.js";

// As conquistas do casal, calculadas do acervo (nada é gravado no banco).
// Função pura: a mesma lista serve à parede do Início, à galeria do Casal e aos avisos do Lumi.

/** As alas da galeria, na ordem em que aparecem. */
export const ALAS = [
  { id: "estreias", nome: "Estreias" },
  { id: "cinema", nome: "Na sala escura" },
  { id: "noites", nome: "Noites que ficam" },
  { id: "maratonas", nome: "Maratonas" },
  { id: "criticos", nome: "Críticos do sofá" },
  { id: "classicos", nome: "Cinemateca pop" },
];

const dia = w => w.date || (w.createdAt || "").slice(0, 10);
const nota = (w, u) => w.reviews?.[u]?.rating || 0;
const temGenero = (w, re) => (w.genres || []).some(g => re.test(g));
const DIA_MS = 86400000;
const emMs = d => new Date(`${d}T12:00:00`).getTime();

/** O maior número de sessões dentro de uma janela de `dias` corridos. */
export function maisSessoesEm(datas, dias) {
  const ds = datas.map(emMs).filter(Number.isFinite).sort((a, b) => a - b);
  let melhor = 0;
  for (let i = 0, j = 0; j < ds.length; j++) {
    while (ds[j] - ds[i] >= dias * DIA_MS) i++;
    melhor = Math.max(melhor, j - i + 1);
  }
  return melhor;
}

export function coupleAchievements(watched, users, couple) {
  const [a, b] = users;
  const filmes = watched.filter(w => w.type === "movie");
  const cinema = watched.filter(w => w.where === "cinema");
  const datas = watched.map(dia).filter(Boolean);
  const minutos = watched.reduce((s, w) => s + (w.runtime || 0), 0);
  const diasNoApp = daysOnSessao(couple?.createdAt) ?? 0;
  const ano = w => Number(String(w.year || "").slice(0, 4)) || 0;
  const criticas = watched.reduce((n, w) => n + Object.values(w.reviews || {}).filter(r => r.text?.trim()).length, 0);
  const osDois = watched.filter(w => nota(w, a) > 0 && nota(w, b) > 0);

  const vezes = {}, porTitulo = {}, sagas = {}, porDia = {};
  watched.forEach(w => {
    porTitulo[w.title] = (porTitulo[w.title] || 0) + 1;
    const chave = w.tmdbId ? `${w.type}-${w.tmdbId}` : w.title;
    vezes[chave] = [...(vezes[chave] || []), w];
    if (w.type === "movie" && w.collection?.id) (sagas[w.collection.id] ||= new Set()).add(w.tmdbId || w.title);
    (w.episodeHistory || []).forEach(h => { if (h.date) porDia[h.date] = (porDia[h.date] || 0) + 1; });
  });
  const maior = lista => Math.max(0, ...lista);
  const maisVisto = maior(Object.values(vezes).map(v => v.length));
  const maiorSaga = maior(Object.values(sagas).map(s => s.size));
  const datasCinema = cinema.map(dia).filter(Boolean).sort();
  const umAnoDeCinema = datasCinema.length >= 2 && emMs(datasCinema.at(-1)) - emMs(datasCinema[0]) >= 365 * DIA_MS;
  const decadas = new Set(watched.map(ano).filter(Boolean).map(y => Math.floor(y / 10))).size;
  const generos = new Set(watched.flatMap(w => w.genres || [])).size;
  const fotos = watched.reduce((n, w) => n + Object.values(w.photos || {}).filter(Boolean).length, 0);

  const choro = w => (w.emotions || []).includes("choramos")
    || (users.length === 2 && nota(w, a) === 5 && nota(w, b) === 5 && temGenero(w, /romance|drama/i));
  const noDia = (...diasDoAno) => w => diasDoAno.includes(dia(w).slice(5));
  const sexta13 = w => dia(w).endsWith("-13") && new Date(emMs(dia(w))).getDay() === 5;
  const tarde = w => { const h = Number((w.cinemaTime || w.time || "").slice(0, 2)); return Boolean(w.cinemaTime || w.time) && (h >= 22 || h < 5); };
  const genero = re => watched.filter(w => temGenero(w, re)).length;

  // conta até um alvo | acontece uma vez, com o filme que rendeu a conquista
  const conta = (ala, id, label, lumi, como, progress, target) =>
    ({ ala, id, label, lumi, como, progress: Math.min(progress, target), target, done: progress >= target });
  const acontece = (ala, id, label, lumi, como, filme) =>
    ({ ala, id, label, lumi, como, progress: filme ? 1 : 0, target: 1, done: Boolean(filme), ...(filme?.title ? { prova: filme.title } : {}) });
  const quando = teste => watched.find(teste);

  return [
    conta("estreias", "primeira", "Primeira sessão", "medal", "Guardem a primeira memória.", watched.length, 1),
    conta("estreias", "primeiro-filme", "Primeiro filme juntos", "holdingStar", "Guardem o primeiro filme.", filmes.length, 1),
    conta("estreias", "dezena", "10 filmes juntos", "aplaudindo", "Vejam 10 filmes.", filmes.length, 10),
    conta("estreias", "meio", "50 filmes juntos", "achievement", "Vejam 50 filmes.", filmes.length, 50),
    conta("estreias", "cem", "100 filmes", "milestone100", "Vejam 100 filmes.", filmes.length, 100),
    conta("estreias", "anos365", "1 ano usando o Sessão", "milestone365", "Completem um ano de diário.", diasNoApp >= 365 ? 1 : 0, 1),
    conta("estreias", "anos730", "2 anos de Sessão", "reacao_dancando", "Completem dois anos de diário.", diasNoApp >= 730 ? 1 : 0, 1),

    acontece("cinema", "cinema1", "Primeira ida ao cinema", "camera", "Registrem uma sessão no cinema.", cinema.at(-1)),
    acontece("cinema", "cinema-especial", "Primeira sessão especial", "fireworks", "Vão a uma sessão especial, como IMAX, 3D ou estreia.", cinema.find(w => w.imax)),
    conta("cinema", "cinema10", "10 sessões no cinema", "cinemaSign", "Vão 10 vezes ao cinema.", cinema.length, 10),
    conta("cinema", "cinema25", "A sala é nossa", "projector", "Vão 25 vezes ao cinema.", cinema.length, 25),
    conta("cinema", "cinema-ano", "1 ano indo ao cinema", "hiddenCurtain", "Um ano entre a primeira e a última ida.", umAnoDeCinema ? 1 : 0, 1),
    acontece("cinema", "meia-noite", "Sessão da meia-noite", "reacao_bocejando", "Peguem uma sessão de cinema depois das 22h.", cinema.find(tarde)),

    acontece("noites", "choramos", "Choramos juntos", "chorando_emocao", "Marquem “Choramos” em uma memória.", quando(choro)),
    acontece("noites", "virada", "Virada a dois", "reacao_fogos", "Vejam algo em 31 de dezembro ou 1º de janeiro.", quando(noDia("12-31", "01-01"))),
    acontece("noites", "namorados", "Espaguete a dois", "inLove", "Vejam algo no Dia dos Namorados, 12 de junho.", quando(noDia("06-12"))),
    acontece("noites", "natal", "Ninguém ficou esquecido", "hugHeart", "Vejam algo na véspera ou no dia de Natal.", quando(noDia("12-24", "12-25"))),
    acontece("noites", "halloween", "Doces ou pipoca", "peeking", "Vejam algo no Halloween, 31 de outubro.", quando(noDia("10-31"))),
    acontece("noites", "sexta13", "Sexta-feira 13", "surprised", "Vejam algo numa sexta-feira 13.", quando(sexta13)),
    conta("noites", "retrato", "Retrato do casal em cartaz", "celular", "Colem 10 fotos no álbum das memórias.", fotos, 10),

    conta("maratonas", "semana3", "3 sessões numa semana", "correndo", "Vejam 3 títulos em uma semana.", maisSessoesEm(datas, 8), 3),
    conta("maratonas", "semana7", "Sete sessões magníficas", "pulando", "Vejam 7 títulos em 7 dias.", maisSessoesEm(datas, 7), 7),
    conta("maratonas", "maratona", "Primeira maratona", "popcornFlying", "Vejam 4 episódios no mesmo dia.", maior(Object.values(porDia)), 4),
    acontece("maratonas", "saga", "Completar uma saga", "holdingPopcorn", "Terminem uma série.", quando(w => w.type === "tv" && w.status === "completed")),
    conta("maratonas", "series3", "Só mais um episódio", "deitado", "Terminem 3 séries.", watched.filter(w => w.type === "tv" && w.status === "completed").length, 3),
    conta("maratonas", "trilogia", "A Sociedade do Sofá", "clapper", "Vejam 3 filmes da mesma saga.", maiorSaga, 3),
    conta("maratonas", "horas24", "24 horas", "waiting", "Somem 24 horas de tela juntos.", Math.floor(minutos / 60), 24),
    conta("maratonas", "horas100", "100 horas juntos", "retrospective", "Somem 100 horas de tela juntos.", Math.floor(minutos / 60), 100),
    acontece("maratonas", "epico", "Sem cochilar", "dormindo", "Vejam um filme de 3 horas ou mais.", filmes.find(w => w.runtime >= 180)),

    acontece("criticos", "favorito", "Favorito em comum", "hearts", "Deem 4 estrelas ou mais, os dois, ao mesmo título.", osDois.find(w => nota(w, a) >= 4 && nota(w, b) >= 4)),
    acontece("criticos", "igual", "Nota igual no mesmo filme", "stars", "Deem a mesma nota.", osDois.find(w => nota(w, a) === nota(w, b))),
    acontece("criticos", "obra-prima", "Obra-prima", "reacao_batendo_palmas", "Cinco estrelas dos dois.", osDois.find(w => nota(w, a) === 5 && nota(w, b) === 5)),
    acontece("criticos", "guerra-civil", "Guerra civil no sofá", "bravo_fofo", "Discordem por 2 estrelas ou mais.", osDois.find(w => Math.abs(nota(w, a) - nota(w, b)) >= 2)),
    conta("criticos", "critico", "Críticos do sofá", "laptop", "Escrevam 20 críticas.", criticas, 20),
    conta("criticos", "kane", "Cidadãos críticos", "proud", "Escrevam 50 críticas.", criticas, 50),
    acontece("criticos", "rewatch", "Reassistir especial", "winking", "Vejam o mesmo título de novo.", quando(w => porTitulo[w.title] > 1)),
    conta("criticos", "marmota", "Feitiço do sofá", "confuso", "Vejam o mesmo título 3 vezes.", maisVisto, 3),

    acontece("classicos", "de-volta", "De volta ao passado", "entrando_canto", "Vejam um filme de antes de 1980.", filmes.find(w => ano(w) > 0 && ano(w) < 1980)),
    conta("classicos", "decadas", "Viajantes do tempo", "curioso", "Vejam títulos de 5 décadas diferentes.", decadas, 5),
    conta("classicos", "generos", "Tudo, em todo gênero", "sparkle", "Vejam 10 gêneros diferentes.", generos, 10),
    conta("classicos", "galaxia", "Num sofá muito distante", "projetando_luz", "Vejam 5 de ficção científica.", genero(/fic[cç][aã]o cient|sci-fi/i), 5),
    conta("classicos", "terror", "Quem vocês vão chamar?", "vergonha", "Vejam 3 de terror.", genero(/terror|horror/i), 3),
    conta("classicos", "romance", "Sempre teremos o sofá", "apaixonado", "Vejam 10 romances.", genero(/romance/i), 10),
    conta("classicos", "comedia", "Pra que tão sério?", "rindo", "Vejam 10 comédias.", genero(/com[eé]dia|comedy/i), 10),
    conta("classicos", "animacao", "Ao infinito e à pipoca", "muito_feliz", "Vejam 5 animações.", genero(/anima[cç]/i), 5),
    conta("classicos", "musical", "Cantando no sofá", "animado", "Vejam 3 filmes de música.", genero(/m[uú]sic/i), 3),
  ];
}

/** As que estão mais perto de sair, da mais próxima para a mais distante. */
export const quaseLa = (lista, n = 3) => lista
  .filter(c => !c.done && c.target > 1 && c.progress > 0)
  .sort((x, y) => y.progress / y.target - x.progress / x.target || x.target - y.target)
  .slice(0, n);

/** Os `n` quadros da parede: as conquistadas e, no fim, pelo menos um lugar vago (o mais perto de sair). */
export function quadrosDaParede(lista, n) {
  const feitas = destaquesDaParede(lista, n - 1);
  const perto = quaseLa(lista, n);
  const vagas = [...perto, ...lista.filter(c => !c.done && !perto.includes(c))].slice(0, n - feitas.length);
  return vagas.length ? [...feitas, ...vagas] : destaquesDaParede(lista, n);
}

/** As conquistadas em destaque: uma de cada ala por vez, começando pelas mais raras. */
function destaquesDaParede(lista, n) {
  const porAla = ALAS.map(ala => lista.filter(c => c.ala === ala.id && c.done).reverse()).reverse();
  const fora = [];
  for (let i = 0; fora.length < n && porAla.some(l => l[i]); i++) porAla.forEach(l => { if (l[i] && fora.length < n) fora.push(l[i]); });
  return fora;
}

/**
 * A memória que pendurou o quadro: refaz a história em ordem de data e acha a primeira que completa a conta.
 * null para o que ainda falta e para o que depende só do tempo de app. Acrescentar memória nunca tira conquista,
 * então basta procurar pela metade.
 */
export function quemPendurou(id, watched, users, couple) {
  const historia = watched.filter(dia).sort((a, b) => dia(a).localeCompare(dia(b)));
  const feita = n => coupleAchievements(historia.slice(0, n), users, couple).find(c => c.id === id)?.done;
  if (feita(0) || !feita(historia.length)) return null;
  let antes = 0, depois = historia.length;
  while (depois - antes > 1) { const meio = (antes + depois) >> 1; if (feita(meio)) depois = meio; else antes = meio; }
  return historia[depois - 1];
}
