import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { ALAS, coupleAchievements, maisSessoesEm, quadrosDaParede, quaseLa, quemPendurou } from "./conquistas.js";

const users = ["Ana", "Léo"];
let n = 0;
const filme = over => ({ id: `f${n++}`, type: "movie", title: `Filme ${n}`, date: "2026-03-03", reviews: {}, ...over });
const da = (watched, id) => coupleAchievements(watched, users, {}).find(c => c.id === id);

test("a lista é bem formada: ids únicos, ala conhecida, texto de como conseguir e pose que existe", () => {
  const lista = coupleAchievements([], users, null);
  const mapa = readFileSync(new URL("./lumi.jsx", import.meta.url), "utf8");
  assert.equal(new Set(lista.map(c => c.id)).size, lista.length);
  for (const c of lista) {
    assert.ok(ALAS.some(a => a.id === c.ala), c.id);
    assert.ok(c.label.length <= 28 && c.como.endsWith("."), c.id);
    const arquivo = mapa.match(new RegExp(`\\b${c.lumi}:\\s+"(\\w+)"`))?.[1] || c.lumi;
    assert.ok(existsSync(new URL(`../public/assets/kit/${arquivo}.webp`, import.meta.url)), `${c.id}: falta ${arquivo}`);
    assert.equal(c.done, false, `${c.id} não pode nascer conquistada`);
  }
});

test("as conquistas que já existiam continuam com o mesmo id", () => {
  const ids = coupleAchievements([], users, null).map(c => c.id);
  for (const id of ["primeira", "primeiro-filme", "cinema1", "cinema-especial", "dezena", "cinema10", "cinema-ano", "meio", "semana3", "maratona",
    "favorito", "rewatch", "horas100", "anos365", "igual", "saga", "choramos", "critico", "virada", "cem"]) assert.ok(ids.includes(id), id);
});

test("datas especiais, com o filme que rendeu a conquista", () => {
  assert.equal(da([filme({ title: "Gremlins", date: "2026-12-24" })], "natal").prova, "Gremlins");
  assert.equal(da([filme({ date: "2026-02-13" })], "sexta13").done, true);   // caiu numa sexta
  assert.equal(da([filme({ date: "2026-01-13" })], "sexta13").done, false);  // terça
  assert.equal(da([filme({ date: "2026-06-12" })], "namorados").done, true);
});

test("nota e reprise", () => {
  const notas = (x, y) => ({ Ana: { rating: x }, "Léo": { rating: y } });
  assert.equal(da([filme({ reviews: notas(5, 3) })], "guerra-civil").done, true);
  assert.equal(da([filme({ reviews: { Ana: { rating: 5 } } })], "guerra-civil").done, false, "sem a nota do par não há discórdia");
  assert.equal(da([filme({ reviews: notas(5, 5) })], "obra-prima").done, true);
  const tres = [1, 2, 3].map(() => filme({ title: "Matilda", tmdbId: 10830 }));
  assert.equal(da(tres, "marmota").done, true);
  assert.equal(da(tres.slice(1), "marmota").progress, 2);
});

test("acervo: épocas, sagas, duração e sessão tarde", () => {
  assert.equal(da([filme({ year: "1942" })], "de-volta").done, true);
  assert.equal(da([filme({})], "de-volta").done, false, "sem ano não conta como antigo");
  const saga = [1, 2, 3].map(i => filme({ tmdbId: i, collection: { id: 9 } }));
  assert.equal(da(saga, "trilogia").done, true);
  assert.equal(da([saga[0], saga[0]], "trilogia").progress, 1, "rever o mesmo filme não completa a trilogia");
  assert.equal(da([filme({ runtime: 201 })], "epico").done, true);
  assert.equal(da([filme({ where: "cinema", cinemaTime: "23:30" })], "meia-noite").done, true);
  assert.equal(da([filme({ where: "cinema" })], "meia-noite").done, false);
  assert.equal(da([filme({ genres: ["Sci-Fi & Fantasy"] })], "galaxia").progress, 1);
});

test("janela de sete dias", () => {
  assert.equal(maisSessoesEm(["2026-01-01", "2026-01-04", "2026-01-07", "2026-01-08"], 7), 3);
  assert.equal(maisSessoesEm([], 7), 0);
});

test("quase lá mostra as mais próximas; a parede mistura as alas", () => {
  const c = (id, ala, progress, target) => ({ id, ala, progress, target, done: progress >= target });
  const lista = [c("a", "estreias", 1, 10), c("b", "estreias", 9, 10), c("c", "cinema", 0, 5), c("d", "cinema", 1, 1), c("e", "criticos", 1, 1), c("f", "criticos", 1, 1)];
  assert.deepEqual(quaseLa(lista).map(x => x.id), ["b", "a"]);
  assert.deepEqual(quadrosDaParede(lista, 4).map(x => x.id), ["f", "d", "e", "b"]);
  assert.deepEqual(quadrosDaParede(lista, 6).map(x => x.id), ["f", "d", "e", "b", "a", "c"], "sobrando espaço, os lugares vagos completam a parede");
  assert.deepEqual(quadrosDaParede(lista.filter(x => x.done), 3).map(x => x.id), ["f", "d", "e"], "com tudo conquistado não fica vaga");
  assert.equal(quadrosDaParede(coupleAchievements([], users, null), 6).length, 6);
});

test("a memória que pendurou o quadro: a que completou a conta, na ordem das datas", () => {
  const dez = Array.from({ length: 12 }, (_, i) => filme({ title: `N${i + 1}`, date: `2026-01-${String(i + 1).padStart(2, "0")}` })).reverse();
  const quem = (id, w = dez) => quemPendurou(id, w, users, {})?.title;
  assert.equal(quem("dezena"), "N10");
  assert.equal(quem("primeira"), "N1");
  assert.equal(quem("cem"), undefined, "o que falta não tem dona");
  assert.equal(quem("natal", [...dez, filme({ title: "Gremlins", date: "2025-12-24" })]), "Gremlins");
  assert.equal(quemPendurou("anos365", dez, users, { createdAt: "2020-01-01T12:00:00Z" }), null, "tempo de app não vem de um filme");
});
