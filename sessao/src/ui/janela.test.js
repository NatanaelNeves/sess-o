import test from "node:test";
import assert from "node:assert/strict";
import { criarTrava, folgaDoTeclado } from "./janela.js";

const docFalso = (overflow = "") => ({ documentElement: { style: { overflow } } });

test("a window locks the page scroll and gives it back when it closes", () => {
  const doc = docFalso("auto");
  const travar = criarTrava(doc);
  const soltar = travar();
  assert.equal(doc.documentElement.style.overflow, "hidden");
  soltar();
  assert.equal(doc.documentElement.style.overflow, "auto");
});

test("with two windows open, the page only scrolls again after both close", () => {
  const doc = docFalso();
  const travar = criarTrava(doc);
  const busca = travar();
  const registro = travar();
  busca();                                   // a de baixo fecha primeiro
  assert.equal(doc.documentElement.style.overflow, "hidden");
  registro();
  assert.equal(doc.documentElement.style.overflow, "");
});

test("releasing the same lock twice does not unlock someone else's", () => {
  const doc = docFalso();
  const travar = criarTrava(doc);
  const a = travar();
  const b = travar();
  a();
  a();
  assert.equal(doc.documentElement.style.overflow, "hidden");
  b();
  assert.equal(doc.documentElement.style.overflow, "");
});

test("the keyboard gap is what the visible area leaves uncovered at the bottom", () => {
  // iPhone: o teclado cobre 336px de uma tela de 812
  assert.equal(folgaDoTeclado({ alturaJanela: 812, alturaVisivel: 476, topoVisivel: 0, escala: 1 }), 336);
  // o navegador rolou a área visível 40px para baixo para mostrar o campo
  assert.equal(folgaDoTeclado({ alturaJanela: 812, alturaVisivel: 476, topoVisivel: 40, escala: 1 }), 296);
});

test("no keyboard, or a keyboard that already resized the page, means no gap", () => {
  assert.equal(folgaDoTeclado({ alturaJanela: 812, alturaVisivel: 812, topoVisivel: 0, escala: 1 }), 0);
  assert.equal(folgaDoTeclado({ alturaJanela: 812, alturaVisivel: 811.5, topoVisivel: 0, escala: 1 }), 0);
});

test("pinch zoom shrinks the visible area too, but it is not a keyboard", () => {
  assert.equal(folgaDoTeclado({ alturaJanela: 812, alturaVisivel: 406, topoVisivel: 100, escala: 2 }), 0);
});
