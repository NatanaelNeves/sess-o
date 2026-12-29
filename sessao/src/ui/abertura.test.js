import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ESPERA_MAX_MS, LOGO_MIN_MS, SEGUINTE, SEM_RIG_MS, SOSSEGO_MAX_MS, esperaMs, quandoFluir } from "./abertura.js";
import { ESTUDIO_MS } from "./vinheta.js";

const total = opcoes => {
  let ms = 0;
  for (let fase = "espera"; fase; fase = SEGUINTE[fase]) ms += esperaMs({ fase, ...opcoes });
  return ms;
};

test("the opening always reaches the app, and quickly", () => {
  assert.ok(total({ pronto: true, lumi: true, fluido: true }) <= 3500);
  assert.ok(total({ pronto: true, lumi: false }) <= 5700, "sem o Lumi articulado ainda abre");
  assert.ok(total({ pronto: true, lumi: true, pressa: true }) < total({ pronto: true, lumi: true }) - 500, "tocar na tela apressa");
  assert.ok(total({ pronto: true, lumi: true, fluido: true, calmo: true }) < 2500);
});

test("nothing moves until the app underneath settles, but never for long", () => {
  assert.equal(esperaMs({ fase: "espera", pronto: true, lumi: true, fluido: true }), LOGO_MIN_MS, "dá para ler o nome do estúdio");
  assert.equal(esperaMs({ fase: "espera", pronto: true, lumi: true, fluido: true, pressa: true }), 0);
  assert.equal(esperaMs({ fase: "espera", pronto: true, lumi: true }), SOSSEGO_MAX_MS);
  assert.equal(esperaMs({ fase: "espera" }), ESPERA_MAX_MS);
  assert.equal(esperaMs({ fase: "espera", passou: 9000 }), 0, "sem rede a abertura começa do mesmo jeito");
});

test("a hiccup restarts the count of smooth frames", () => {
  let fila = null, fluiu = 0;
  quandoFluir(() => fluiu++, { quadro: f => (fila = f), cancela: () => {}, seguidos: 5 });
  for (const t of [0, 16, 32, 48, 64, 400, 416, 432, 480, 496]) fila(t);
  assert.equal(fluiu, 0);
  fila(512);
  assert.equal(fluiu, 1);
});

test("he only winks when the app is ready to show", () => {
  assert.equal(esperaMs({ fase: "lumi", passou: 90000, pronto: false, pressa: true }), null);
  assert.equal(esperaMs({ fase: "lumi", passou: 90000, pronto: true }), 0, "carregou depois: pisca na hora");
  assert.ok(esperaMs({ fase: "pisca", pressa: true, pronto: true }) >= 500, "a piscada nunca é cortada");
});

test("a slow Lumi does not hold the opening", () => {
  assert.equal(esperaMs({ fase: "aneis", lumi: false }), SEM_RIG_MS);
  assert.equal(esperaMs({ fase: "aneis", lumi: false, passou: 5000 }), 0);
  assert.ok(esperaMs({ fase: "aneis", lumi: true }) > 0, "os círculos abrem antes de ele aparecer");
});

test("the studio intro in index.html is over when the script says so", () => {
  const css = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
  const fins = [...css.matchAll(/animation: vinheta(?!Vence)\w+ (\.\d+)s (?:cubic-bezier\([^)]*\) )?(\.\d+)s backwards/g)].map(m => (Number(m[1]) + Number(m[2])) * 1000);
  assert.equal(fins.length, 6);
  assert.ok(Math.max(...fins) <= ESTUDIO_MS, String(Math.max(...fins)));
});
