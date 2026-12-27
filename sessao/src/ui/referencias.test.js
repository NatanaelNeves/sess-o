import { test } from "node:test";
import assert from "node:assert/strict";
import { CARTAZES, DATAS, PISCADELAS, cartazDoGenero, piscadela, saudacaoDoDia } from "./referencias.js";
import { MOOD_POSE, homeLumi, reacaoAoEvento } from "./lumiMood.js";

test("o título clássico rende uma piscadela, com ou sem acento e em qualquer parte da saga", () => {
  assert.match(piscadela("Tubarão"), /balde/);
  assert.match(piscadela("O Poderoso Chefão: Parte II"), /recusar/);
  assert.match(piscadela("Star Wars: Uma Nova Esperança"), /pipoca/);
  assert.match(piscadela("E.T., o Extraterrestre"), /telefone/);
  for (const t of ["Aftersun", "Dunas do Tempo", "Eterno", "Tubaroes", "", undefined]) assert.equal(piscadela(t), null, t);
});

test("as falas cabem no balão", () => {
  for (const f of [...PISCADELAS, ...DATAS.map(d => d.line)]) assert.ok(f.length <= 60, f);
  for (const d of DATAS) assert.ok(MOOD_POSE[d.mood], d.mood);
});

test("datas do cinema só falam quando não há nada mais importante na Home", () => {
  const quatroDeMaio = new Date(2027, 4, 4, 20);
  assert.match(saudacaoDoDia(quatroDeMaio).line, /4 de maio/);
  assert.match(saudacaoDoDia(new Date(2026, 1, 13, 20)).line, /13/);
  assert.equal(saudacaoDoDia(new Date(2027, 2, 9)), null);
  assert.match(homeLumi({ total: 3, mainCard: "suggestion", now: quatroDeMaio }).line, /4 de maio/);
  assert.match(homeLumi({ total: 3, mainCard: "session", sessionState: "hoje", now: quatroDeMaio }).line, /Hoje tem cinema/);
});

test("guardar um clássico rende a piscadela; a primeira memória fala mais alto", () => {
  assert.match(reacaoAoEvento("filme", { total: 9, titulo: "Titanic" }).line, /cabem os dois/);
  assert.match(reacaoAoEvento("filme", { total: 9, titulo: "Aftersun" }).line, /Já são 9/);
  assert.match(reacaoAoEvento("filme", { total: 1, titulo: "Titanic" }).line, /primeira memória/);
  assert.match(reacaoAoEvento("lista", { quantos: 1, titulo: "Matrix" }).line, /escolha/);
  assert.match(reacaoAoEvento("lista", { quantos: 3, titulo: "Matrix" }).line, /Guardei os 3/);
});

test("cada gênero encontra um cartaz, e o desconhecido fica com o primeiro", () => {
  assert.equal(CARTAZES[cartazDoGenero("Romance")].id, "proa");
  assert.equal(CARTAZES[cartazDoGenero("Ficção científica")].id, "sois");
  assert.equal(CARTAZES[cartazDoGenero(undefined)].id, CARTAZES[0].id);
});
