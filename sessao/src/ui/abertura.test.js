import test from "node:test";
import assert from "node:assert/strict";
import { SEGUINTE, SEM_RIG_MS, esperaMs } from "./abertura.js";

const total = opcoes => {
  let ms = 0;
  for (let fase = "aneis"; fase; fase = SEGUINTE[fase]) ms += esperaMs({ fase, ...opcoes });
  return ms;
};

test("the opening always reaches the app, and quickly", () => {
  assert.ok(total({ pronto: true, lumi: true }) <= 3000);
  assert.ok(total({ pronto: true, lumi: false }) <= 3800, "sem o Lumi articulado ainda abre");
  assert.ok(total({ pronto: true, lumi: true, pressa: true }) < total({ pronto: true, lumi: true }) - 500, "tocar na tela apressa");
  assert.ok(total({ pronto: true, lumi: true, calmo: true }) < 2000);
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
