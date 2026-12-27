import test from "node:test";
import assert from "node:assert/strict";
import { comparar, retratar } from "./novidades.js";

const mem = (id, notaDoLeo) => ({ id, title: id, reviews: { Ana: { rating: 4 }, ...(notaDoLeo ? { Léo: { rating: notaDoLeo } } : {}) } });
const foto = (memorias, feitas = {}, extra = {}) => retratar({ parId: "u2", par: "Léo", memorias, conquistas: Object.entries(feitas).map(([id, done]) => ({ id, done })), ...extra });

test("the first look at a diary is silent, however much is in it", () => {
  const r = comparar(null, foto([mem("a", 5), mem("b", 3)], { dezena: true }));
  assert.deepEqual([r.notas, r.conquistas], [[], []]);
  for (const lixo of [undefined, {}, { notas: "x" }, 7]) assert.deepEqual(comparar(lixo, foto([mem("a", 5)])).notas, []);
});

test("only the partner's new rating is news", () => {
  const antes = foto([mem("a", 5), mem("b")]);
  assert.deepEqual(comparar(antes, foto([mem("a", 5), mem("b", 4)])).notas, ["b"]);
  assert.deepEqual(comparar(antes, foto([mem("a", 2), mem("b"), mem("c")])).notas, [], "mudar a nota ou registrar sem nota não conta");
  assert.deepEqual(comparar(antes, foto([mem("a", 5), mem("n", 4)])).notas, ["n"], "memória nova já com a nota do par conta");
});

test("a medal is celebrated once, even if it is lost and earned again", () => {
  const um = comparar(foto([], { dezena: false }), foto([], { dezena: true }));
  assert.deepEqual(um.conquistas, ["dezena"]);
  const perdeu = comparar(um.retrato, foto([], { dezena: false }));
  assert.deepEqual(comparar(perdeu.retrato, foto([], { dezena: true })).conquistas, []);
});

test("a medal the app has just invented does not count as earned today", () => {
  const r = comparar(foto([], { dezena: true }), foto([], { dezena: true, nova: true }));
  assert.deepEqual(r.conquistas, []);
  assert.equal(r.retrato.conquistas.nova, true);
});

test("someone else in the partner's seat starts from zero", () => {
  const antes = foto([mem("a", 5)]);
  const outro = comparar(antes, foto([mem("a", 5), mem("b", 4)], {}, { parId: "u3" }));
  assert.deepEqual(outro.notas, []);
  assert.deepEqual(outro.retrato.notas, ["a", "b"]);
  const sozinho = comparar(antes, foto([mem("a", 5)], {}, { parId: undefined, par: undefined }));
  assert.deepEqual([sozinho.notas, sozinho.retrato.par], [[], null]);
});

test("an entry missing for a moment is not news when it comes back", () => {
  const cheio = foto([mem("a", 5), mem("b", 4)]);
  const parcial = comparar(cheio, foto([mem("a", 5)]));
  assert.deepEqual(comparar(parcial.retrato, cheio).notas, []);
});
