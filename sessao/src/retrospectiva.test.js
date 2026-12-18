import test from "node:test";
import assert from "node:assert/strict";
import { anoLiberado, anosDaRetrospectiva, dataDaSessao, temporadaDoWrapped, deveOferecerSurpresa } from "./retrospectiva.js";

const dia = (iso) => new Date(`${iso}T12:00:00`);

test("anos que já terminaram sempre estão liberados", () => {
  assert.equal(anoLiberado("2025", dia("2026-03-10")), true);
  assert.equal(anoLiberado(2024, dia("2026-12-18")), true);
});

test("o ano atual só libera na temporada (a partir de 1 de dezembro)", () => {
  assert.equal(anoLiberado("2026", dia("2026-11-30")), false);
  assert.equal(anoLiberado("2026", dia("2026-12-01")), true);
  assert.equal(anoLiberado("2026", dia("2026-12-31")), true);
});

test("ano futuro nunca libera", () => {
  assert.equal(anoLiberado("2027", dia("2026-12-31")), false);
});

test("dataDaSessao usa a data da sessão e, sem ela, a de criação", () => {
  assert.equal(dataDaSessao({ date: "2025-05-04", createdAt: "2026-01-01T10:00" }), "2025-05-04");
  assert.equal(dataDaSessao({ createdAt: "2025-07-09T10:00:00Z" }), "2025-07-09");
  assert.equal(dataDaSessao({}), "");
});

test("anosDaRetrospectiva: só anos com sessão e liberados, do mais novo ao mais velho", () => {
  const watched = [
    { date: "2024-02-02" }, { date: "2025-06-01" }, { date: "2025-07-01" },
    { createdAt: "2026-12-05T10:00:00Z" }, { date: "2027-01-01" }, {},
  ];
  assert.deepEqual(anosDaRetrospectiva(watched, dia("2026-12-18")), ["2026", "2025", "2024"]);
  assert.deepEqual(anosDaRetrospectiva(watched, dia("2026-06-18")), ["2025", "2024"]);
});

test("anosDaRetrospectiva sem sessões devolve lista vazia", () => {
  assert.deepEqual(anosDaRetrospectiva([], dia("2026-12-18")), []);
});

test("temporadaDoWrapped é dezembro", () => {
  assert.equal(temporadaDoWrapped(dia("2026-11-30")), false);
  assert.equal(temporadaDoWrapped(dia("2026-12-01")), true);
  assert.equal(temporadaDoWrapped(dia("2027-01-01")), false);
});

test("dezembro inteiro fica disponível, todo ano, do dia 1 ao dia 31, e continua depois", () => {
  for (const ano of [2026, 2027, 2028, 2029, 2030]) {
    for (let d = 1; d <= 31; d++) {
      const iso = `${ano}-12-${String(d).padStart(2, "0")}`;
      assert.equal(anoLiberado(String(ano), dia(iso)), true, `${iso} deveria liberar ${ano}`);
      assert.equal(temporadaDoWrapped(dia(iso)), true, `${iso} deveria estar na temporada`);
    }
    // depois de 31/12 o ano que acabou segue aberto, e novembro ainda não libera o ano novo
    assert.equal(anoLiberado(String(ano), dia(`${ano + 1}-01-01`)), true);
    assert.equal(anoLiberado(String(ano), dia(`${ano + 1}-11-30`)), true);
    assert.equal(anoLiberado(String(ano + 1), dia(`${ano + 1}-11-30`)), false);
  }
});

test("a surpresa aparece uma vez por ano, só na temporada e se o ano atual tem sessões", () => {
  const anos = ["2026", "2025"];
  assert.equal(deveOferecerSurpresa({ agora: dia("2026-12-18"), anos, jaVista: false }), true);
  assert.equal(deveOferecerSurpresa({ agora: dia("2026-12-18"), anos, jaVista: true }), false);
  assert.equal(deveOferecerSurpresa({ agora: dia("2026-10-18"), anos, jaVista: false }), false);
  assert.equal(deveOferecerSurpresa({ agora: dia("2026-12-18"), anos: ["2025"], jaVista: false }), false);
});
