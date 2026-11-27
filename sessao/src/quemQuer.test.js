import test from "node:test";
import assert from "node:assert/strict";
import { quemQuerParaTela, camposDeQuemQuer, listaParaMigrar } from "./quemQuer.js";

const casal = { uid1: "uAna", name1: "Ana", uid2: "uLeo", name2: "Léo" };

test("who wants a title is stored by account and shown by name", () => {
  const item = { queremUid: ["uAna", "uLeo"], sugeridoPorUid: "uLeo", wantedBy: ["Ana", "Léo"], suggestedBy: "Léo" };
  assert.deepEqual(quemQuerParaTela(item, casal), { ...item, wantedBy: ["Ana", "Léo"], suggestedBy: "Léo" });
});

test("old titles stored by name still show who wants them", () => {
  assert.deepEqual(quemQuerParaTela({ suggestedBy: "Léo" }, casal).wantedBy, ["Léo"]);
  assert.deepEqual(quemQuerParaTela({ wantedBy: ["Ana"], suggestedBy: "Ana" }, casal).wantedBy, ["Ana"]);
});

test("a renamed person still wants what they wanted", () => {
  const renomeado = { ...casal, name2: "Leonardo" };
  const item = { queremUid: ["uLeo"], sugeridoPorUid: "uLeo", wantedBy: ["Léo"], suggestedBy: "Léo" };
  const tela = quemQuerParaTela(item, renomeado);
  assert.deepEqual(tela.wantedBy, ["Leonardo"]);
  assert.equal(tela.suggestedBy, "Leonardo");
});

test("someone who marked it from the old app is added, without repeating anyone", () => {
  const item = { queremUid: ["uAna"], wantedBy: ["Ana", "Léo"], suggestedBy: "Ana" };
  assert.deepEqual(quemQuerParaTela(item, casal).wantedBy, ["Ana", "Léo"]);
});

test("couples with the same name are told apart", () => {
  const xaras = { uid1: "a", name1: "Ana", uid2: "b", name2: "Ana" };
  const item = { queremUid: ["a", "b"], sugeridoPorUid: "b", wantedBy: ["Ana", "Ana"] };
  const tela = quemQuerParaTela(item, xaras);
  assert.deepEqual(tela.wantedBy, ["Ana", "Ana (2)"]);
  assert.equal(tela.suggestedBy, "Ana (2)");
});

test("writing who wants: the accounts, plus the plain names for the old app", () => {
  assert.deepEqual(camposDeQuemQuer(["Ana", "Léo"], "Léo", casal),
    { queremUid: ["uAna", "uLeo"], wantedBy: ["Ana", "Léo"], sugeridoPorUid: "uLeo", suggestedBy: "Léo" });
  const xaras = { uid1: "a", name1: "Ana", uid2: "b", name2: "Ana" };
  assert.deepEqual(camposDeQuemQuer(["Ana (2)"], "Ana (2)", xaras),
    { queremUid: ["b"], wantedBy: ["Ana"], sugeridoPorUid: "b", suggestedBy: "Ana" });
});

test("writing without someone who suggested leaves that field out", () => {
  assert.deepEqual(camposDeQuemQuer(["Ana"], undefined, casal), { queremUid: ["uAna"], wantedBy: ["Ana"] });
});

test("old titles migrate only when every name belongs to someone in the couple today", () => {
  const lista = [
    { id: "1", wantedBy: ["Ana", "Léo"], suggestedBy: "Ana" },
    { id: "2", suggestedBy: "Léo" },
    { id: "3", wantedBy: ["Aninha"], suggestedBy: "Aninha" },
    { id: "4", queremUid: ["uAna"], wantedBy: ["Ana"] },
  ];
  assert.deepEqual(listaParaMigrar(lista, casal), [
    { id: "1", queremUid: ["uAna", "uLeo"], sugeridoPorUid: "uAna" },
    { id: "2", queremUid: ["uLeo"], sugeridoPorUid: "uLeo" },
  ]);
  const xaras = { uid1: "a", name1: "Ana", uid2: "b", name2: "Ana" };
  assert.deepEqual(listaParaMigrar([{ id: "1", wantedBy: ["Ana"] }], xaras), []);
});
