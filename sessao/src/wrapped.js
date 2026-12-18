// Sessão Wrapped: os números do ano do casal, sem React, para poder testar.
// A tela só desenha o que este módulo devolve. Nada aqui é inventado: se um dado
// não existe, o campo vem null e a tela correspondente some de `telas`.
import { notaEstrelas, MEDIA_CASAL } from "./estrelas.js";
import { dataCurta } from "./formatos.js";
import { dataDaSessao } from "./retrospectiva.js";

const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

const DISCORDIA_MINIMA = 1.5; // estrelas
const MARATONA_MINIMA = 3; // episódios no mesmo dia
const MES_MINIMO = 2; // títulos no mês
const CRITICA_MAX = 90;
const COLAGEM_MAX = 12;
const QUADROS_MAX = 6;

const TITULOS_DAS_TELAS = {
  estreia: "A estreia",
  numeros: "O ano em números",
  clima: "O clima do ano",
  favorito: "O favorito",
  discordia: "Cena da discórdia",
  sintonia: "Em sintonia",
  momento: "Momento especial",
  cartaz: "Cartaz final",
};
export const tituloDaTela = tela => TITULOS_DAS_TELAS[tela] || "";

// ---- gênero -> família de cor ----
const semAcento = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

const FAMILIAS = {
  romance: ["romance"],
  drama: ["drama", "historia", "guerra", "war & politics"],
  comedia: ["comedia", "familia", "animacao", "musica", "musical"],
  acao: ["acao", "aventura", "faroeste", "action & adventure"],
  terror: ["terror", "suspense", "thriller", "crime", "misterio"],
  ficcao: ["ficcao cientifica", "fantasia", "sci-fi & fantasy"],
};
const FAMILIA_POR_NOME = new Map(
  Object.entries(FAMILIAS).flatMap(([familia, nomes]) => nomes.map(nome => [nome, familia]))
);

export function familiaDoGenero(nome) {
  return FAMILIA_POR_NOME.get(semAcento(nome)) || "outros";
}

// ---- pequenas regras ----
export function fraseDeApoio(total) {
  if (total >= 40) return "Quase um por semana. Vocês são um cineclube.";
  if (total >= 12) return "Dá uma média de pelo menos um por mês.";
  return "Cada um virou memória.";
}

// crítica curta: no máximo 90 caracteres (contando o "…"), cortada na última palavra inteira
export function recortarCritica(texto, max = CRITICA_MAX) {
  const limpo = String(texto || "").replace(/\s+/g, " ").trim();
  if (limpo.length <= max) return limpo;
  const corte = limpo.slice(0, max - 1);
  const ultimoEspaco = corte.lastIndexOf(" ");
  // a palavra seguinte começa exatamente no corte? então o corte já está inteiro
  const inteiro = limpo[max - 1] === " " ? corte : ultimoEspaco > 0 ? corte.slice(0, ultimoEspaco) : corte;
  return `${inteiro.replace(/[\s,;:.\-–—]+$/, "")}…`;
}

const ehSerie = w => w?.type === "tv";
const notaDe = (w, nome) => Number(w?.reviews?.[nome]?.rating) || 0;
const notasDaEntrada = w => Object.values(w?.reviews || {}).map(r => Number(r?.rating) || 0).filter(Boolean);
const mediaDaEntrada = w => {
  const rs = notasDaEntrada(w);
  return rs.length ? rs.reduce((a, b) => a + b, 0) / rs.length : 0;
};
const posterOuNulo = p => (typeof p === "string" && p ? p : null);
const porData = (a, b) => dataDaSessao(a).localeCompare(dataDaSessao(b));

function escolherFavorito(itens, users) {
  const dosDois = w => users.length === 2 && users.every(u => notaDe(w, u) > 0);
  const candidatos = itens.filter(w => mediaDaEntrada(w) > 0);
  if (!candidatos.length) return null;
  const w = [...candidatos].sort((a, b) =>
    mediaDaEntrada(b) - mediaDaEntrada(a)
    || Number(dosDois(b)) - Number(dosDois(a))
    || -porData(a, b)
    || String(a.title).localeCompare(String(b.title), "pt-BR"))[0];
  const doCasal = dosDois(w);
  const nota = mediaDaEntrada(w);
  let critica = null;
  for (const u of users) {
    const t = String(w.reviews?.[u]?.text || "").trim();
    if (t) { critica = { texto: recortarCritica(t), autor: u }; break; }
  }
  return {
    titulo: w.title || "",
    poster: posterOuNulo(w.poster),
    nota,
    notaTexto: notaEstrelas(nota, MEDIA_CASAL),
    doCasal,
    rotulo: doCasal ? "Favorito do casal" : "Maior nota registrada",
    critica,
  };
}

function escolherDiscordia(itens, users) {
  if (users.length < 2) return null;
  const [a, b] = users;
  const lista = itens
    .filter(w => notaDe(w, a) > 0 && notaDe(w, b) > 0)
    .map(w => ({ w, dif: Math.abs(notaDe(w, a) - notaDe(w, b)) }))
    .filter(x => x.dif >= DISCORDIA_MINIMA)
    .sort((x, y) => y.dif - x.dif || -porData(x.w, y.w) || String(x.w.title).localeCompare(String(y.w.title), "pt-BR"));
  if (!lista.length) return null;
  const { w, dif } = lista[0];
  return {
    titulo: w.title || "",
    poster: posterOuNulo(w.poster),
    diferenca: dif,
    diferencaTexto: `${notaEstrelas(dif)} ${dif === 1 ? "estrela" : "estrelas"} de diferença`,
    notas: [a, b].map(nome => ({ nome, nota: notaDe(w, nome), notaTexto: notaEstrelas(notaDe(w, nome)) })),
  };
}

function contarSintonia(itens, users) {
  if (users.length < 2) return null;
  const [a, b] = users;
  const qtd = itens.filter(w => notaDe(w, a) > 0 && notaDe(w, a) === notaDe(w, b)).length;
  return qtd >= 1 ? { qtd } : null;
}

function escolherMaratona(watched, ano) {
  let melhor = null;
  for (const w of watched) {
    const porDia = new Map();
    for (const h of w?.episodeHistory || []) {
      if (!h?.date || !String(h.date).startsWith(ano)) continue;
      const dia = String(h.date).slice(0, 10);
      if (!porDia.has(dia)) porDia.set(dia, new Map());
      const eps = porDia.get(dia);
      const chave = `${h.season ?? ""}x${h.episode ?? ""}`;
      if (!eps.has(chave)) eps.set(chave, h);
    }
    for (const [dia, eps] of porDia) {
      const n = eps.size;
      if (n < MARATONA_MINIMA) continue;
      if (!melhor || n > melhor.episodios || (n === melhor.episodios && dia > melhor.dia)) {
        melhor = {
          tipo: "maratona", episodios: n, dia, titulo: w.title || "", poster: posterOuNulo(w.poster), dataTexto: dataCurta(dia),
          etiquetas: etiquetasDosEpisodios([...eps.values()]),
        };
      }
    }
  }
  if (!melhor) return null;
  return { tipo: melhor.tipo, episodios: melhor.episodios, titulo: melhor.titulo, poster: melhor.poster, dataTexto: melhor.dataTexto, etiquetas: melhor.etiquetas };
}

// "T2·E3" com os números que a pessoa registrou; sem número, sem etiqueta
function etiquetasDosEpisodios(eps) {
  const num = v => (Number.isFinite(Number(v)) && v !== null && v !== "" ? Number(v) : null);
  return eps
    .map(h => ({ t: num(h.season), e: num(h.episode) }))
    .sort((x, y) => {
      if (x.e === null || y.e === null) return (x.e === null) - (y.e === null);
      if (x.t === null || y.t === null) return (x.t === null) - (y.t === null) || x.e - y.e;
      return x.t - y.t || x.e - y.e;
    })
    .map(({ t, e }) => (e === null ? null : t === null ? `E${e}` : `T${t}·E${e}`));
}

function escolherMes(itens) {
  const porMes = new Map();
  for (const w of itens) {
    const m = dataDaSessao(w).slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(m)) continue;
    if (!porMes.has(m)) porMes.set(m, []);
    porMes.get(m).push(w);
  }
  let melhor = null;
  for (const [m, lista] of [...porMes].sort((x, y) => x[0].localeCompare(y[0]))) {
    if (lista.length >= MES_MINIMO && (!melhor || lista.length > melhor[1].length)) melhor = [m, lista];
  }
  if (!melhor) return null;
  const [m, lista] = melhor;
  return {
    tipo: "mes",
    mes: MESES[Number(m.slice(5, 7)) - 1],
    titulos: lista.length,
    quadros: [...lista].sort(porData).slice(0, QUADROS_MAX).map(w => ({ titulo: w.title || "", poster: posterOuNulo(w.poster) })),
  };
}

// ---- o resumo ----
export function resumoDoAno(watched, users, ano) {
  const nomes = Array.isArray(users) ? users.filter(Boolean) : [];
  const todos = Array.isArray(watched) ? watched : [];
  const itens = todos.filter(w => dataDaSessao(w).startsWith(String(ano)));
  const total = itens.length;
  const series = itens.filter(ehSerie).length;
  const filmes = total - series;
  const minutos = itens.filter(w => !ehSerie(w)).reduce((s, w) => s + (Number(w.runtime) || 0), 0);
  const horasDeFilme = Math.round(minutos / 60);

  // gêneros: mais frequentes primeiro; no empate, ordem alfabética (resultado sempre igual)
  const contagem = new Map();
  for (const w of itens) for (const g of new Set(w.genres || [])) if (g) contagem.set(g, (contagem.get(g) || 0) + 1);
  const generos = [...contagem]
    .map(([nome, qtd]) => ({ nome, qtd, familia: familiaDoGenero(nome) }))
    .sort((a, b) => b.qtd - a.qtd || a.nome.localeCompare(b.nome, "pt-BR"));
  const generoDoAno = generos.length
    ? { ...generos[0], empatados: generos.slice(1).filter(g => g.qtd === generos[0].qtd).map(g => g.nome) }
    : null;

  const favorito = escolherFavorito(itens, nomes);
  const discordia = escolherDiscordia(itens, nomes);
  const sintonia = discordia ? null : contarSintonia(itens, nomes);
  const momento = total ? (escolherMaratona(todos, String(ano)) || escolherMes(itens)) : null;

  const posteres = [...itens].sort(porData).map(w => posterOuNulo(w.poster)).filter(Boolean).slice(0, COLAGEM_MAX);

  const telas = [
    "estreia",
    total > 0 && "numeros",
    generoDoAno && "clima",
    favorito && "favorito",
    discordia ? "discordia" : sintonia ? "sintonia" : false,
    momento && "momento",
    "cartaz",
  ].filter(Boolean);

  return {
    ano: String(ano),
    vazio: total === 0,
    total, filmes, series, horasDeFilme,
    generos, generosTop: generos.slice(0, 4), generoDoAno,
    favorito, discordia, sintonia, momento,
    posteres,
    telas,
    // o que vai para o ingresso compartilhável: nunca leva crítica, nota média nem nota de cada um
    cartaz: {
      ano: String(ano),
      total,
      genero: generoDoAno ? generoDoAno.nome : null,
      horasDeFilme,
      favorito: favorito ? { rotulo: favorito.rotulo, titulo: favorito.titulo, notaTexto: favorito.notaTexto } : null,
    },
  };
}

// a grade de números do ingresso, na ordem: títulos, gênero do ano, horas de filme.
// Item ausente não entra, então a grade se reorganiza sem buraco.
export function itensDoCartaz(resumo) {
  const c = resumo.cartaz;
  return [
    { id: "titulos", valor: String(c.total), rotulo: c.total === 1 ? "título" : "títulos" },
    c.genero && { id: "genero", valor: c.genero.charAt(0).toLocaleUpperCase("pt-BR") + c.genero.slice(1), rotulo: "gênero do ano" },
    c.horasDeFilme > 0 && { id: "horas", valor: `${c.horasDeFilme} h`, rotulo: "de filme" },
  ].filter(Boolean);
}
