import test from "node:test";
import assert from "node:assert/strict";
import {
  resumoDoAno, familiaDoGenero, recortarCritica, tituloDaTela, itensDoCartaz, fraseDeApoio,
} from "./wrapped.js";

const U = ["Ana", "Léo"];

// uma entrada do diário; o que não importa para o teste fica com valor neutro
let n = 0;
const reg = (over = {}) => ({
  id: `t${++n}`, type: "movie", title: `Título ${n}`, poster: null, date: "2026-03-10",
  genres: [], runtime: 0, reviews: {}, ...over,
});
const notas = (a, b, textos = {}) => ({
  ...(a ? { Ana: { rating: a, text: textos.Ana || "" } } : {}),
  ...(b ? { Léo: { rating: b, text: textos.Léo || "" } } : {}),
});

test("conta filmes e séries do ano e ignora outros anos", () => {
  const w = [
    reg(), reg(), reg({ type: "tv" }),
    reg({ date: "2025-12-31" }), reg({ date: "2027-01-01" }),
  ];
  const r = resumoDoAno(w, U, "2026");
  assert.equal(r.total, 3);
  assert.equal(r.filmes, 2);
  assert.equal(r.series, 1);
});

test("a data da sessão cai para createdAt quando não há date", () => {
  const r = resumoDoAno([reg({ date: undefined, createdAt: "2026-08-01T20:00:00Z" })], U, "2026");
  assert.equal(r.total, 1);
});

test("horas vêm só do runtime de filmes; série não entra", () => {
  const w = [
    reg({ runtime: 120 }), reg({ runtime: 90 }),
    reg({ type: "tv", runtime: 600 }),
  ];
  assert.equal(resumoDoAno(w, U, "2026").horasDeFilme, 4);
});

test("sem runtime de filme as horas ficam em 0 e somem do cartaz", () => {
  const r = resumoDoAno([reg({ type: "tv", runtime: 50 }), reg()], U, "2026");
  assert.equal(r.horasDeFilme, 0);
  assert.ok(!itensDoCartaz(r).some(i => i.id === "horas"));
});

test("gênero do ano: o mais frequente, com contagem", () => {
  const w = [
    reg({ genres: ["Romance", "Drama"] }), reg({ genres: ["Romance"] }), reg({ genres: ["Terror"] }),
  ];
  const r = resumoDoAno(w, U, "2026");
  assert.equal(r.generoDoAno.nome, "Romance");
  assert.equal(r.generoDoAno.qtd, 2);
  assert.deepEqual(r.generoDoAno.empatados, []);
  assert.equal(r.generoDoAno.familia, "romance");
});

test("empate de gênero lista os empatados e a família é a do primeiro", () => {
  const w = [
    reg({ genres: ["Drama"] }), reg({ genres: ["Comédia"] }), reg({ genres: ["Comédia"] }), reg({ genres: ["Drama"] }),
    reg({ genres: ["Terror"] }),
  ];
  const r = resumoDoAno(w, U, "2026");
  assert.equal(r.generoDoAno.nome, "Comédia");
  assert.deepEqual(r.generoDoAno.empatados, ["Drama"]);
  assert.equal(r.generoDoAno.familia, "comedia");
  assert.equal(r.generos[0].nome, "Comédia");
  assert.equal(r.generos.length, 3);
});

test("as barras trazem no máximo os 4 primeiros gêneros", () => {
  const w = ["A", "B", "C", "D", "E", "F"].map(g => reg({ genres: [g] }));
  const r = resumoDoAno(w, U, "2026");
  assert.equal(r.generosTop.length, 4);
  assert.equal(r.generos.length, 6);
});

test("um gênero repetido na mesma entrada conta uma vez", () => {
  const r = resumoDoAno([reg({ genres: ["Drama", "Drama"] })], U, "2026");
  assert.equal(r.generoDoAno.qtd, 1);
});

test("sem gêneros, não há tela do clima", () => {
  const r = resumoDoAno([reg(), reg()], U, "2026");
  assert.equal(r.generoDoAno, null);
  assert.ok(!r.telas.includes("clima"));
});

test("favorito do casal: os dois avaliaram", () => {
  const w = [reg({ title: "A", reviews: notas(4, 4) }), reg({ title: "B", reviews: notas(5, 4) })];
  const f = resumoDoAno(w, U, "2026").favorito;
  assert.equal(f.titulo, "B");
  assert.equal(f.rotulo, "Favorito do casal");
  assert.equal(f.doCasal, true);
  assert.equal(f.notaTexto, "4,5");
});

test("maior nota registrada: só um avaliou", () => {
  const w = [reg({ title: "A", reviews: notas(3, 0) }), reg({ title: "B", reviews: notas(0, 5) })];
  const f = resumoDoAno(w, U, "2026").favorito;
  assert.equal(f.titulo, "B");
  assert.equal(f.rotulo, "Maior nota registrada");
  assert.equal(f.doCasal, false);
  assert.equal(f.notaTexto, "5");
});

test("no empate de nota, o favorito avaliado pelos dois ganha", () => {
  const w = [reg({ title: "Só Ana", reviews: notas(4.5, 0) }), reg({ title: "Os dois", reviews: notas(4.5, 4.5) })];
  assert.equal(resumoDoAno(w, U, "2026").favorito.titulo, "Os dois");
});

test("sem nenhuma nota não há favorito nem tela do favorito", () => {
  const r = resumoDoAno([reg(), reg()], U, "2026");
  assert.equal(r.favorito, null);
  assert.ok(!r.telas.includes("favorito"));
});

test("crítica do favorito: texto e autor, só se existir", () => {
  const com = resumoDoAno([reg({ reviews: notas(5, 5, { Léo: "Muito bom" }) })], U, "2026").favorito;
  assert.deepEqual(com.critica, { texto: "Muito bom", autor: "Léo" });
  const sem = resumoDoAno([reg({ reviews: notas(5, 5) })], U, "2026").favorito;
  assert.equal(sem.critica, null);
});

test("pôster ausente no favorito: continua com título e sem caminho de imagem", () => {
  const f = resumoDoAno([reg({ title: "Sem capa", poster: undefined, reviews: notas(5, 5) })], U, "2026").favorito;
  assert.equal(f.titulo, "Sem capa");
  assert.equal(f.poster, null);
});

test("recortarCritica corta em palavra inteira e cabe em 90 caracteres", () => {
  const longa = "Chorei no final, ri no meio e queria que o filme não acabasse nunca porque a cena do bar é perfeita demais";
  const c = recortarCritica(longa);
  assert.ok(c.length <= 90, `tem ${c.length}`);
  assert.ok(c.endsWith("…"));
  assert.ok(longa.startsWith(c.slice(0, -1)));
  assert.ok(!/\s…$/.test(c));
  assert.equal(longa.slice(c.length - 1, c.length), " ");
  assert.equal(recortarCritica("curta"), "curta");
  assert.equal(recortarCritica("  muitos   espaços  "), "muitos espaços");
});

test("discórdia: os dois avaliaram e a diferença é de 1,5 estrela ou mais", () => {
  const w = [
    reg({ title: "Quase", reviews: notas(4, 3) }),
    reg({ title: "Briga", poster: "/b.jpg", reviews: notas(5, 3) }),
    reg({ title: "Maior", poster: "/m.jpg", reviews: notas(1.5, 4.5) }),
    reg({ title: "Um lado só", reviews: notas(5, 0) }),
  ];
  const r = resumoDoAno(w, U, "2026");
  assert.equal(r.discordia.titulo, "Maior");
  assert.equal(r.discordia.poster, "/m.jpg");
  assert.equal(r.discordia.diferenca, 3);
  assert.deepEqual(r.discordia.notas.map(x => [x.nome, x.nota]), [["Ana", 1.5], ["Léo", 4.5]]);
  assert.equal(r.discordia.diferencaTexto, "3 estrelas de diferença");
  assert.ok(r.telas.includes("discordia"));
  assert.ok(!r.telas.includes("sintonia"));
  assert.equal(r.sintonia, null);
});

test("diferença de exatamente 1,5 conta como discórdia", () => {
  const r = resumoDoAno([reg({ reviews: notas(4.5, 3) })], U, "2026");
  assert.equal(r.discordia.diferenca, 1.5);
  assert.equal(r.discordia.diferencaTexto, "1,5 estrelas de diferença");
});

test("sem discórdia, cai em Em sintonia com quantos títulos têm a mesma nota", () => {
  const w = [
    reg({ reviews: notas(4, 4) }), reg({ reviews: notas(3.5, 3.5) }),
    reg({ reviews: notas(5, 4) }), reg({ reviews: notas(4, 0) }),
  ];
  const r = resumoDoAno(w, U, "2026");
  assert.equal(r.discordia, null);
  assert.equal(r.sintonia.qtd, 2);
  assert.ok(r.telas.includes("sintonia"));
  assert.ok(!r.telas.includes("discordia"));
});

test("sem discórdia nem sintonia, a tela 5 some", () => {
  const w = [reg({ reviews: notas(5, 4) }), reg({ reviews: notas(4, 0) })];
  const r = resumoDoAno(w, U, "2026");
  assert.equal(r.discordia, null);
  assert.equal(r.sintonia, null);
  assert.ok(!r.telas.includes("discordia") && !r.telas.includes("sintonia"));
});

test("maratona: 3 episódios ou mais no mesmo dia, e vence o mês", () => {
  const serie = reg({
    id: "s1", type: "tv", title: "Série", poster: "/s.jpg", date: "2026-05-01",
    episodeHistory: [1, 2, 3, 4].map(e => ({ season: 1, episode: e, date: "2026-05-09" }))
      .concat([{ season: 1, episode: 5, date: "2026-05-10" }]),
  });
  const w = [serie, reg({ date: "2026-02-01" }), reg({ date: "2026-02-02" }), reg({ date: "2026-02-03" })];
  const m = resumoDoAno(w, U, "2026").momento;
  assert.equal(m.tipo, "maratona");
  assert.equal(m.episodios, 4);
  assert.equal(m.titulo, "Série");
  assert.equal(m.poster, "/s.jpg");
  assert.equal(m.dataTexto, "9 de mai");
});

test("maratona: as etiquetas mostram os episódios de verdade, em ordem", () => {
  const serie = reg({
    id: "s1", type: "tv", title: "Série",
    episodeHistory: [
      { season: 2, episode: 4, date: "2026-05-09" },
      { season: 2, episode: 3, date: "2026-05-09" },
      { season: 1, episode: 10, date: "2026-05-09" },
      { episode: 7, date: "2026-05-09" },
    ],
  });
  const m = resumoDoAno([serie], U, "2026").momento;
  assert.deepEqual(m.etiquetas, ["T1·E10", "T2·E3", "T2·E4", "E7"]);
});

test("maratona: episódio sem número fica sem etiqueta (nada inventado)", () => {
  const serie = reg({
    id: "s1", type: "tv", title: "Série",
    episodeHistory: [
      { season: 1, episode: 1, date: "2026-05-09" },
      { season: 1, episode: 2, date: "2026-05-09" },
      { name: "Especial", date: "2026-05-09" },
    ],
  });
  const m = resumoDoAno([serie], U, "2026").momento;
  assert.deepEqual(m.etiquetas, ["T1·E1", "T1·E2", null]);
});

test("episódio repetido no mesmo dia não conta duas vezes", () => {
  const serie = reg({
    id: "s1", type: "tv",
    episodeHistory: [1, 1, 2].map(e => ({ season: 1, episode: e, date: "2026-05-09" })),
  });
  const r = resumoDoAno([serie], U, "2026");
  assert.notEqual(r.momento?.tipo, "maratona");
});

test("duas maratonas: vale a de mais episódios", () => {
  const ep = (e, date) => ({ season: 1, episode: e, date });
  const a = reg({ id: "a", type: "tv", title: "A", episodeHistory: [ep(1, "2026-01-01"), ep(2, "2026-01-01"), ep(3, "2026-01-01")] });
  const b = reg({ id: "b", type: "tv", title: "B", episodeHistory: [1, 2, 3, 4, 5].map(e => ep(e, "2026-02-02")) });
  assert.equal(resumoDoAno([a, b], U, "2026").momento.titulo, "B");
});

test("sem maratona, vale o mês com mais títulos (mínimo 2), com os pôsteres em ordem de data", () => {
  const w = [
    reg({ title: "Z", date: "2026-03-20", poster: "/z.jpg" }),
    reg({ title: "A", date: "2026-03-02", poster: "/a.jpg" }),
    reg({ title: "Sem capa", date: "2026-03-10" }),
    reg({ date: "2026-07-01" }),
  ];
  const m = resumoDoAno(w, U, "2026").momento;
  assert.equal(m.tipo, "mes");
  assert.equal(m.mes, "Março");
  assert.equal(m.titulos, 3);
  assert.deepEqual(m.quadros.map(q => q.titulo), ["A", "Sem capa", "Z"]);
  assert.equal(m.quadros[1].poster, null);
});

test("o mês traz no máximo 6 quadros", () => {
  const w = Array.from({ length: 9 }, (_, i) => reg({ date: `2026-04-${10 + i}` }));
  const m = resumoDoAno(w, U, "2026").momento;
  assert.equal(m.titulos, 9);
  assert.equal(m.quadros.length, 6);
});

test("sem maratona e sem mês com 2 títulos, a tela do momento some", () => {
  const w = [reg({ date: "2026-01-05" }), reg({ date: "2026-02-05" }), reg({ date: "2026-03-05" })];
  const r = resumoDoAno(w, U, "2026");
  assert.equal(r.momento, null);
  assert.ok(!r.telas.includes("momento"));
});

test("ano sem dados: só a estreia e o cartaz", () => {
  const r = resumoDoAno([reg({ date: "2025-05-01" })], U, "2026");
  assert.equal(r.total, 0);
  assert.equal(r.vazio, true);
  assert.deepEqual(r.telas, ["estreia", "cartaz"]);
  assert.equal(r.favorito, null);
  assert.equal(r.generoDoAno, null);
  assert.equal(r.momento, null);
});

test("lista vazia ou indefinida não quebra", () => {
  assert.equal(resumoDoAno(undefined, U, "2026").total, 0);
  assert.equal(resumoDoAno([], [], "2026").total, 0);
});

test("as telas aparecem na ordem do roteiro", () => {
  const ep = e => ({ season: 1, episode: e, date: "2026-03-05" });
  const w = [
    reg({ genres: ["Drama"], reviews: notas(5, 2), poster: "/1.jpg" }),
    reg({ genres: ["Drama"], reviews: notas(4, 4), poster: "/2.jpg" }),
    reg({ id: "s", type: "tv", genres: ["Drama"], poster: "/3.jpg", episodeHistory: [ep(1), ep(2), ep(3)] }),
    reg({ poster: "/4.jpg" }),
  ];
  assert.deepEqual(resumoDoAno(w, U, "2026").telas,
    ["estreia", "numeros", "clima", "favorito", "discordia", "momento", "cartaz"]);
});

test("colagem: até 12 pôsteres do ano, só de quem tem capa", () => {
  const w = Array.from({ length: 15 }, (_, i) => reg({ poster: `/p${i}.jpg`, date: `2026-01-${10 + i}` }));
  w.push(reg({ poster: null }));
  const r = resumoDoAno(w, U, "2026");
  assert.equal(r.posteres.length, 12);
  assert.ok(r.posteres.every(Boolean));
});

test("frase de apoio segue os limites do roteiro", () => {
  assert.match(fraseDeApoio(40), /cineclube/);
  assert.match(fraseDeApoio(39), /pelo menos um por mês/);
  assert.match(fraseDeApoio(12), /pelo menos um por mês/);
  assert.equal(fraseDeApoio(11), "Cada um virou memória.");
  assert.equal(fraseDeApoio(1), "Cada um virou memória.");
});

test("familiaDoGenero ignora acento e maiúscula", () => {
  assert.equal(familiaDoGenero("ROMANCE"), "romance");
  assert.equal(familiaDoGenero("Comedia"), "comedia");
  assert.equal(familiaDoGenero("Comédia"), "comedia");
  assert.equal(familiaDoGenero("ficção científica"), "ficcao");
  assert.equal(familiaDoGenero("Fantasia"), "ficcao");
  assert.equal(familiaDoGenero("Guerra"), "drama");
  assert.equal(familiaDoGenero("Crime"), "terror");
  assert.equal(familiaDoGenero("Aventura"), "acao");
  assert.equal(familiaDoGenero("Animação"), "comedia");
  assert.equal(familiaDoGenero("Documentário"), "outros");
  assert.equal(familiaDoGenero(""), "outros");
  assert.equal(familiaDoGenero(undefined), "outros");
});

test("gêneros de série do TMDB também têm família", () => {
  assert.equal(familiaDoGenero("Action & Adventure"), "acao");
  assert.equal(familiaDoGenero("Sci-Fi & Fantasy"), "ficcao");
});

test("tituloDaTela devolve o nome falado de cada tela", () => {
  assert.equal(tituloDaTela("clima"), "O clima do ano");
  assert.equal(tituloDaTela("sintonia"), "Em sintonia");
  assert.equal(tituloDaTela("cartaz"), "Cartaz final");
});

test("cartaz: grade em ordem, favorito sem crítica, sem notas nem média", () => {
  const w = [
    reg({ genres: ["Romance"], runtime: 120, reviews: notas(5, 5, { Ana: "Segredo da Ana", Léo: "Segredo do Léo" }), title: "Meu Favorito" }),
    reg({ genres: ["Romance"], runtime: 100 }),
  ];
  const r = resumoDoAno(w, U, "2026");
  assert.deepEqual(itensDoCartaz(r).map(i => i.id), ["titulos", "genero", "horas"]);
  assert.equal(r.cartaz.favorito.titulo, "Meu Favorito");
  const json = JSON.stringify(r.cartaz);
  assert.ok(!json.includes("Segredo"));
  assert.ok(!("critica" in r.cartaz.favorito));
});

test("cartaz: item ausente não deixa buraco na grade", () => {
  const r = resumoDoAno([reg(), reg()], U, "2026");
  const itens = itensDoCartaz(r);
  assert.deepEqual(itens.map(i => i.id), ["titulos"]);
  assert.equal(itens[0].valor, "2");
  assert.equal(itens[0].rotulo, "títulos");
  assert.equal(r.cartaz.favorito, null);
});

test("cartaz: títulos no singular e horas com 'h'", () => {
  const r = resumoDoAno([reg({ runtime: 125, genres: ["Drama"] })], U, "2026");
  const itens = Object.fromEntries(itensDoCartaz(r).map(i => [i.id, i]));
  assert.equal(itens.titulos.rotulo, "título");
  assert.equal(itens.horas.valor, "2 h");
  assert.equal(itens.horas.rotulo, "de filme");
  assert.equal(itens.genero.valor, "Drama");
  assert.equal(itens.genero.rotulo, "gênero do ano");
});
