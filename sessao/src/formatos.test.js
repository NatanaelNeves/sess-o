import test from "node:test";
import assert from "node:assert/strict";
import { dataCurta, capitalizarGenero, generosEmTexto } from "./formatos.js";

test("a data curta não tem zero à esquerda: 3 de jun, não 03 jun", () => {
  assert.equal(dataCurta("2026-06-03"), "3 de jun");
  assert.equal(dataCurta("2026-01-01"), "1 de jan");
  assert.equal(dataCurta("2026-12-25"), "25 de dez");
  assert.equal(dataCurta("2026-09-09"), "9 de set");
});

test("a data curta pode levar o ano", () => {
  assert.equal(dataCurta("2026-06-03", { ano: true }), "3 de jun de 2026");
  assert.equal(dataCurta("2025-12-31", { ano: true }), "31 de dez de 2025");
});

test("a data curta pode levar o dia da semana, curto e sem ponto", () => {
  assert.equal(dataCurta("2026-06-03", { semana: true }), "qua, 3 de jun");
  assert.equal(dataCurta("2026-06-06", { semana: true }), "sáb, 6 de jun");
  assert.equal(dataCurta("2026-06-07", { semana: true }), "dom, 7 de jun");
});

test("a data curta aceita data com hora e objeto Date", () => {
  assert.equal(dataCurta("2026-06-03T21:30:00.000Z"), "3 de jun");
  assert.equal(dataCurta(new Date(2026, 5, 3, 12)), "3 de jun");
});

test("sem data válida, não inventa nada", () => {
  assert.equal(dataCurta(""), "");
  assert.equal(dataCurta(null), "");
  assert.equal(dataCurta(undefined), "");
  assert.equal(dataCurta("ontem"), "");
  assert.equal(dataCurta("2026-13-40"), "");
});

test("gênero começa com letra maiúscula", () => {
  assert.equal(capitalizarGenero("ficção científica"), "Ficção científica");
  assert.equal(capitalizarGenero("ação"), "Ação");
  assert.equal(capitalizarGenero("épico"), "Épico");
  assert.equal(capitalizarGenero("  comédia "), "Comédia");
});

test("gênero que já está certo não muda, e o resto da palavra é preservado", () => {
  assert.equal(capitalizarGenero("Drama"), "Drama");
  assert.equal(capitalizarGenero("Ficção científica"), "Ficção científica");
  assert.equal(capitalizarGenero("sci-fi TV"), "Sci-fi TV");
});

test("gênero vazio ou inválido vira texto vazio", () => {
  assert.equal(capitalizarGenero(""), "");
  assert.equal(capitalizarGenero(null), "");
  assert.equal(capitalizarGenero(undefined), "");
});

test("a lista de gêneros sai capitalizada, limitada e com o separador pedido", () => {
  assert.equal(generosEmTexto(["romance", "musical", "drama"], 2), "Romance · Musical");
  assert.equal(generosEmTexto(["ação", "drama"], 2, ", "), "Ação, Drama");
  assert.equal(generosEmTexto(["ação"]), "Ação");
  assert.equal(generosEmTexto([]), "");
  assert.equal(generosEmTexto(undefined), "");
  assert.equal(generosEmTexto(["", "drama"], 2), "Drama");
});
