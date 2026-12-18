import test from "node:test";
import assert from "node:assert/strict";
import { LARGURA_DESKTOP, CONSULTA_DESKTOP, LARGURA_GAVETA, ordenarAbas, ehDesktop } from "./desktop.js";

const ABAS = [{ id: "home" }, { id: "diary" }, null, { id: "watchlist" }, { id: "profile" }];

test("desktop starts at 1024 px and the media query says so", () => {
  assert.equal(LARGURA_DESKTOP, 1024);
  assert.equal(CONSULTA_DESKTOP, "(min-width: 1024px)");
});

test("the side panel is 440 px wide", () => {
  assert.equal(LARGURA_GAVETA, 440);
});

test("on the phone the + stays in the middle of the tab bar", () => {
  assert.deepEqual(ordenarAbas(ABAS, false), ABAS);
});

test("on the desktop sidebar the + (Registrar) goes last, the others keep their order", () => {
  assert.deepEqual(ordenarAbas(ABAS, true), [{ id: "home" }, { id: "diary" }, { id: "watchlist" }, { id: "profile" }, null]);
});

test("ordering does not change the original list", () => {
  const copia = [...ABAS];
  ordenarAbas(ABAS, true);
  assert.deepEqual(ABAS, copia);
});

test("a list without the + is returned as it is", () => {
  const so = [{ id: "a" }, { id: "b" }];
  assert.deepEqual(ordenarAbas(so, true), so);
});

test("ehDesktop: no matchMedia (tests, old browsers) means phone layout", () => {
  assert.equal(ehDesktop(undefined), false);
  assert.equal(ehDesktop({}), false);
});

test("ehDesktop reads the media query", () => {
  assert.equal(ehDesktop({ matchMedia: q => ({ matches: q === CONSULTA_DESKTOP }) }), true);
  assert.equal(ehDesktop({ matchMedia: () => ({ matches: false }) }), false);
});
