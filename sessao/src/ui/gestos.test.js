import test from "node:test";
import assert from "node:assert/strict";
import { comecaVolta, decidirVolta, velocidadeHorizontal } from "./gestos.js";

test("the back swipe only starts from the left edge of the screen", () => {
  assert.equal(comecaVolta({ x0: 12, dx: 20, dy: 2 }), "arrastar");
  assert.equal(comecaVolta({ x0: 120, dx: 40, dy: 2 }), "ignorar");
});

test("a tiny movement waits; a vertical one is scrolling, not going back", () => {
  assert.equal(comecaVolta({ x0: 10, dx: 3, dy: 2 }), "esperar");
  assert.equal(comecaVolta({ x0: 10, dx: 8, dy: 30 }), "ignorar");
  assert.equal(comecaVolta({ x0: 10, dx: -20, dy: 1 }), "ignorar");
});

test("letting go past a third of the screen goes back, before it the page returns", () => {
  assert.equal(decidirVolta({ dx: 140, largura: 375, velocidade: 0 }), "voltar");
  assert.equal(decidirVolta({ dx: 90, largura: 375, velocidade: 0.1 }), "ficar");
});

test("a quick flick to the right goes back even if it was short", () => {
  assert.equal(decidirVolta({ dx: 50, largura: 375, velocidade: 0.8 }), "voltar");
  assert.equal(decidirVolta({ dx: 10, largura: 375, velocidade: 0.8 }), "ficar");
});

test("the speed is measured on the last instants of the gesture", () => {
  const amostras = [{ t: 0, x: 10 }, { t: 400, x: 20 }, { t: 450, x: 60 }, { t: 500, x: 110 }];
  assert.equal(velocidadeHorizontal(amostras, 500), 0.9); // (110 - 20) / 100ms; a amostra de t=0 fica de fora
  assert.equal(velocidadeHorizontal([{ t: 0, x: 0 }], 10), 0);
});
