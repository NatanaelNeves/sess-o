import test from "node:test";
import assert from "node:assert/strict";
import {
  ALTURA_PADRAO, DURACAO_DESFAZER, ENCOLHE, ESPIA, GAP, VISIVEIS,
  alturaDaPilha, arrumarPilha, dispensaPorArrasto, duracaoDoAviso, tomDoAviso,
} from "./avisosPilha.js";

const tres = [{ id: "c" }, { id: "b" }, { id: "a" }]; // o mais novo primeiro
const alturas = { a: 56, b: 80, c: 60 };

test("closed stack: the newest is in front, the older ones peek above it, smaller and flattened", () => {
  const pos = arrumarPilha(tres, alturas, false);
  assert.deepEqual(pos.c, { indice: 0, frente: true, visivel: true, z: 3, y: 0, escala: 1, altura: 60 });
  assert.equal(pos.b.y, -ESPIA);
  assert.equal(pos.a.y, -2 * ESPIA);
  assert.equal(pos.b.escala, 1 - ENCOLHE);
  assert.ok(pos.a.escala < pos.b.escala);
  // os de trás têm a altura do da frente, para a pilha parecer um maço de cartões
  assert.equal(pos.b.altura, 60);
  assert.equal(pos.a.altura, 60);
  assert.ok(pos.c.z > pos.b.z && pos.b.z > pos.a.z);
});

test("open stack: each toast keeps its own height and sits above the newer ones", () => {
  const pos = arrumarPilha(tres, alturas, true);
  assert.equal(pos.c.y, 0);
  assert.equal(pos.b.y, -(60 + GAP));
  assert.equal(pos.a.y, -(60 + GAP + 80 + GAP));
  assert.equal(pos.b.altura, 80);
  assert.ok(Object.values(pos).every(p => p.escala === 1));
});

test("only the first three toasts show; the rest wait hidden", () => {
  const cinco = ["e", "d", "c", "b", "a"].map(id => ({ id }));
  const pos = arrumarPilha(cinco, {}, false);
  assert.deepEqual(cinco.map(a => pos[a.id].visivel), [true, true, true, false, false]);
  assert.equal(VISIVEIS, 3);
});

test("a toast not measured yet is born at its own height; the ones behind keep the old front's", () => {
  const pos = arrumarPilha([{ id: "novo" }, { id: "velho" }], { velho: 72 }, false);
  assert.equal(pos.novo.altura, undefined);
  assert.equal(pos.velho.altura, 72);
  const aberta = arrumarPilha([{ id: "novo" }, { id: "velho" }], { velho: 72 }, true);
  assert.equal(aberta.velho.y, -(72 + GAP));
  assert.equal(alturaDaPilha([{ id: "x" }], {}, false), ALTURA_PADRAO);
});

test("the stack area covers what is on screen, so the mouse does not fall into a gap", () => {
  assert.equal(alturaDaPilha([], {}, false), 0);
  assert.equal(alturaDaPilha(tres, alturas, false), 60 + 2 * ESPIA);
  assert.equal(alturaDaPilha(tres, alturas, true), 60 + GAP + 80 + GAP + 56);
});

test("undo toasts last longer and errors outlast successes", () => {
  assert.equal(duracaoDoAviso({ type: "info", desfazer: () => {} }), DURACAO_DESFAZER);
  assert.ok(duracaoDoAviso({ type: "error" }) > duracaoDoAviso({ type: "success" }));
  assert.equal(duracaoDoAviso({ type: "success", duration: 1234 }), 1234);
  assert.equal(duracaoDoAviso({ type: "desconhecido" }), duracaoDoAviso({ type: "success" }));
});

test("errors interrupt the screen reader; everything else is polite", () => {
  assert.equal(tomDoAviso({ type: "error" }), "assertive");
  for (const type of ["success", "info", "warning", undefined]) assert.equal(tomDoAviso({ type }), "polite");
});

test("a sideways drag dismisses past the distance or with a quick flick, never with a shaky tap", () => {
  assert.equal(dispensaPorArrasto(50, 600), true);
  assert.equal(dispensaPorArrasto(-50, 600), true);
  assert.equal(dispensaPorArrasto(30, 120), true);   // peteleco
  assert.equal(dispensaPorArrasto(30, 600), false);  // devagar e curto: volta
  assert.equal(dispensaPorArrasto(10, 20), false);   // tremida do dedo
});
