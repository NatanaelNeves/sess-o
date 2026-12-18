import test from "node:test";
import assert from "node:assert/strict";
import { decidirInicio, decidirSoltura, elastico, velocidadeRecente, decidirTab } from "./gaveta.js";

test("a tiny movement waits before choosing between drawer and scroll", () => {
  assert.equal(decidirInicio({ dx: 1, dy: 3, naAlca: false, noTopo: true }), "esperar");
  assert.equal(decidirInicio({ dx: 0, dy: 2, naAlca: true, noTopo: true }), "esperar");
});

test("the handle always drags the drawer, up or down", () => {
  assert.equal(decidirInicio({ dx: 0, dy: 12, naAlca: true, noTopo: false }), "arrastar");
  assert.equal(decidirInicio({ dx: 0, dy: -12, naAlca: true, noTopo: true }), "arrastar");
});

test("the content only drags the drawer down when it is scrolled to the top", () => {
  assert.equal(decidirInicio({ dx: 0, dy: 12, naAlca: false, noTopo: true }), "arrastar");
  assert.equal(decidirInicio({ dx: 0, dy: 12, naAlca: false, noTopo: false }), "soltar");
  // subir no conteúdo é rolar, nunca arrastar a gaveta
  assert.equal(decidirInicio({ dx: 0, dy: -12, naAlca: false, noTopo: true }), "soltar");
});

test("a sideways swipe belongs to the carousels, not the drawer", () => {
  assert.equal(decidirInicio({ dx: 20, dy: 8, naAlca: false, noTopo: true }), "soltar");
  assert.equal(decidirInicio({ dx: -20, dy: 8, naAlca: true, noTopo: true }), "soltar");
});

test("dragging up past open resists and never goes far", () => {
  assert.equal(elastico(80), 80);
  for (const dy of [-1, -4, -9, -60, -200]) {
    assert.ok(elastico(dy) < 0 && elastico(dy) > dy, `${dy} deveria andar menos que o dedo`);
  }
  assert.ok(elastico(-10000) >= -40);
});

test("a slow drag closes only past half the drawer height", () => {
  const altura = 600;
  assert.equal(decidirSoltura({ deslocamento: 200, altura, velocidade: 0 }), "voltar");
  assert.equal(decidirSoltura({ deslocamento: 300, altura, velocidade: 0 }), "voltar");
  assert.equal(decidirSoltura({ deslocamento: 301, altura, velocidade: 0.1 }), "fechar");
  assert.equal(decidirSoltura({ deslocamento: -20, altura, velocidade: 0 }), "voltar");
});

test("a quick flick down closes early; pulling back up keeps it open", () => {
  const altura = 600;
  assert.equal(decidirSoltura({ deslocamento: 60, altura, velocidade: 0.9 }), "fechar");
  assert.equal(decidirSoltura({ deslocamento: 10, altura, velocidade: 0.9 }), "voltar");
  assert.equal(decidirSoltura({ deslocamento: 450, altura, velocidade: -0.6 }), "voltar");
});

test("the release speed only looks at the end of the gesture", () => {
  const amostras = [{ t: 0, y: 0 }, { t: 400, y: 50 }, { t: 450, y: 100 }, { t: 500, y: 150 }];
  assert.equal(velocidadeRecente(amostras, 500), 1);
  // segurou parado antes de soltar: sem peteleco
  assert.equal(velocidadeRecente(amostras, 900), 0);
  assert.equal(velocidadeRecente([{ t: 0, y: 0 }], 0), 0);
});

test("modal drawer (phone) traps Tab: last wraps to first, first+Shift wraps to last", () => {
  const base = { lateral: false, temItens: true };
  assert.equal(decidirTab({ ...base, shift: false, dentro: true, noPrimeiro: false, noUltimo: true }), "primeiro");
  assert.equal(decidirTab({ ...base, shift: true, dentro: true, noPrimeiro: true, noUltimo: false }), "ultimo");
  // no meio da gaveta o Tab segue o caminho normal do navegador
  assert.equal(decidirTab({ ...base, shift: false, dentro: true, noPrimeiro: false, noUltimo: false }), "livre");
  // foco que escapou para fora volta para dentro
  assert.equal(decidirTab({ ...base, shift: false, dentro: false, noPrimeiro: false, noUltimo: false }), "primeiro");
  assert.equal(decidirTab({ ...base, shift: true, dentro: false, noPrimeiro: false, noUltimo: false }), "ultimo");
});

test("modal drawer with nothing focusable keeps focus on the panel", () => {
  assert.equal(decidirTab({ lateral: false, temItens: false, shift: false, dentro: true, noPrimeiro: false, noUltimo: false }), "folha");
});

test("side panel (desktop) never traps Tab: it can leave from either end", () => {
  for (const shift of [false, true]) {
    for (const noPrimeiro of [false, true]) {
      for (const noUltimo of [false, true]) {
        for (const dentro of [false, true]) {
          assert.equal(decidirTab({ lateral: true, temItens: true, shift, dentro, noPrimeiro, noUltimo }), "livre");
        }
      }
    }
  }
  assert.equal(decidirTab({ lateral: true, temItens: false, shift: false, dentro: true, noPrimeiro: false, noUltimo: false }), "livre");
});
