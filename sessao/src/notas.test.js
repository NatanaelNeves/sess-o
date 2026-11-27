import test from "node:test";
import assert from "node:assert/strict";
import { membrosDoCasal, notasParaTela, notasParaBanco, camposDaMinhaNota, notasParaMigrar, semMinhasNotas } from "./notas.js";

const casal = { uid1: "uAna", name1: "Ana", uid2: "uLeo", name2: "Léo" };

test("each member gets a label; equal names are told apart", () => {
  assert.deepEqual(membrosDoCasal(casal).map(m => m.rotulo), ["Ana", "Léo"]);
  const xaras = { uid1: "a", name1: "Ana", uid2: "b", name2: "Ana" };
  assert.deepEqual(membrosDoCasal(xaras).map(m => m.rotulo), ["Ana", "Ana (2)"]);
  assert.deepEqual(membrosDoCasal({ uid1: "a", name1: "Ana" }).map(m => m.rotulo), ["Ana"]);
});

test("notes stored by account show up under each person's name", () => {
  const banco = { uAna: { rating: 5, text: "linda" }, uLeo: { rating: 3, text: "" } };
  assert.deepEqual(notasParaTela(banco, casal), { Ana: { rating: 5, text: "linda" }, "Léo": { rating: 3, text: "" } });
});

test("old notes stored by name still show, and an old-app write wins over the account one", () => {
  assert.deepEqual(notasParaTela({ "Léo": { rating: 4 } }, casal), { "Léo": { rating: 4 } });
  // a chave pelo nome só existe depois da migração se o app antigo gravou de novo
  assert.deepEqual(notasParaTela({ uAna: { rating: 2 }, Ana: { rating: 5 } }, casal), { Ana: { rating: 5 } });
});

test("a renamed person keeps their notes: the account key follows the new name", () => {
  const renomeado = { ...casal, name1: "Aninha" };
  assert.deepEqual(notasParaTela({ uAna: { rating: 5 } }, renomeado), { Aninha: { rating: 5 } });
});

test("couples with the same name each see their own note", () => {
  const xaras = { uid1: "a", name1: "Ana", uid2: "b", name2: "Ana" };
  const tela = notasParaTela({ a: { rating: 5 }, b: { rating: 2 }, Ana: { rating: 1 } }, xaras);
  // a chave antiga "Ana" é ambígua e não aparece no lugar de nenhuma das duas
  assert.deepEqual(tela, { Ana: { rating: 5 }, "Ana (2)": { rating: 2 } });
});

test("names with a dot are just a key, not a path", () => {
  const ponto = { uid1: "a", name1: "Dr. Ana", uid2: "b", name2: "Léo" };
  assert.deepEqual(notasParaTela({ "Dr. Ana": { rating: 4 } }, ponto), { "Dr. Ana": { rating: 4 } });
});

test("saving my note writes my account key and removes my old name key", () => {
  assert.deepEqual(camposDaMinhaNota(casal, "uAna", { rating: 4, text: "" }), [
    { caminho: ["reviews", "uAna"], valor: { rating: 4, text: "" } },
    { caminho: ["reviews", "Ana"], apagar: true },
  ]);
});

test("with equal names, saving never touches the name key (it could be the partner's)", () => {
  const xaras = { uid1: "a", name1: "Ana", uid2: "b", name2: "Ana" };
  assert.deepEqual(camposDaMinhaNota(xaras, "b", { rating: 4 }), [{ caminho: ["reviews", "b"], valor: { rating: 4 } }]);
});

test("editing a memory keeps the partner's note exactly as stored", () => {
  const banco = { "Léo": { rating: 3 }, Ana: { rating: 1 } };
  const tela = { Ana: { rating: 5, text: "de novo" }, "Léo": { rating: 3 } };
  assert.deepEqual(notasParaBanco({ tela, banco, couple: casal, uid: "uAna" }), {
    "Léo": { rating: 3 },
    uAna: { rating: 5, text: "de novo" },
  });
});

test("a new memory carries only my note, under my account", () => {
  assert.deepEqual(notasParaBanco({ tela: { Ana: { rating: 4 } }, banco: {}, couple: casal, uid: "uAna" }), { uAna: { rating: 4 } });
});

test("only my own old notes are migrated, and only when the names differ", () => {
  const entradas = [
    { id: "1", reviews: { Ana: { rating: 5 }, "Léo": { rating: 2 } } },
    { id: "2", reviews: { uAna: { rating: 3 } } },
    { id: "3", reviews: { "Léo": { rating: 4 } } },
    { id: "4" },
  ];
  assert.deepEqual(notasParaMigrar(entradas, casal, "uAna"), [{ id: "1", nome: "Ana", nota: { rating: 5 } }]);
  assert.deepEqual(notasParaMigrar(entradas, casal, "uLeo").map(p => p.id), ["1", "3"]);
  const xaras = { uid1: "a", name1: "Ana", uid2: "b", name2: "Ana" };
  assert.deepEqual(notasParaMigrar([{ id: "1", reviews: { Ana: { rating: 5 } } }], xaras, "a"), []);
});

test("leaving the diary removes my notes, by account and by name, and keeps the partner's", () => {
  const banco = { uAna: { rating: 5 }, Ana: { rating: 4 }, "Léo": { rating: 2 }, uLeo: { rating: 3 } };
  assert.deepEqual(semMinhasNotas(banco, casal, "uAna"), { "Léo": { rating: 2 }, uLeo: { rating: 3 } });
});
