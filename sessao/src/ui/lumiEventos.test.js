import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { criarRecados, VALIDADE_MS } from "./lumiEventos.js";
import { MOOD_POSE, reacaoAoEvento } from "./lumiMood.js";
import { temExpressao } from "./lumivivo/expressoes.js";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const motor = readFileSync(path.join(aqui, "lumivivo/motor.js"), "utf8");

// um relógio de mentira: os agendamentos só andam quando o teste manda
const palco = () => {
  let t = 0, n = 0; const fila = new Map(), feitas = [];
  const recados = criarRecados({ agora: () => t, agendar: (f, ms) => { fila.set(++n, { f, em: t + ms }); return n; }, cancelar: id => fila.delete(id) });
  const anda = ms => { for (const fim = t + ms; t < fim;) { t += 50; for (const [id, x] of [...fila]) if (x.em <= t) { fila.delete(id); x.f(); } } };
  return { recados, anda, feitas, fila, reagir: r => feitas.push(r) };
};

test("the news waits until Lumi is in sight, then plays exactly once", () => {
  const { recados, anda, feitas, fila, reagir } = palco();
  let aVista = false;
  recados.assistir(() => aVista, reagir);
  recados.avisar("checkin", { titulo: "Duna" });
  anda(3000);
  assert.equal(feitas.length, 0, "há uma janela na frente");
  aVista = true; anda(1000);
  assert.equal(feitas.length, 1);
  assert.match(feitas[0].line, /Duna/);
  anda(5000);
  assert.equal(feitas.length, 1);
  assert.equal(fila.size, 0, "sem novidade, nada fica rodando");
});

test("a blink of Home between two dialogs does not trigger it, and only the latest news counts", () => {
  const { recados, anda, feitas, reagir } = palco();
  const vistas = [true, false, false, true, true];
  recados.assistir(() => vistas.length ? vistas.shift() : true, reagir);
  recados.avisar("checkin", {});
  anda(300);
  recados.avisar("filme", { total: 13 });
  anda(3000);
  assert.deepEqual(feitas.map(r => r.gesto), ["festejar"]);
  assert.match(feitas[0].line, /13/);
});

test("news from another tab is told on arrival, but stale news is dropped", () => {
  const a = palco();
  a.recados.avisar("lista", { quantos: 1 });
  a.anda(20000);
  a.recados.assistir(() => true, a.reagir); a.anda(1000);
  assert.equal(a.feitas.length, 1);

  const b = palco();
  b.recados.avisar("lista", { quantos: 1 });
  b.anda(VALIDADE_MS + 100);
  b.recados.assistir(() => true, b.reagir); b.anda(1000);
  assert.equal(b.feitas.length, 0);
});

test("leaving Home stops watching without losing the news", () => {
  const { recados, anda, feitas, fila, reagir } = palco();
  const sair = recados.assistir(() => false, reagir);
  recados.avisar("nota", { minha: 4 });
  sair();
  assert.equal(fila.size, 0);
  recados.assistir(() => true, reagir); anda(1000);
  assert.equal(feitas.length, 1);
});

test("ratings read the couple, not just the number", () => {
  const nota = d => reacaoAoEvento("nota", d);
  assert.equal(nota({ minha: 0, antes: 4 }), null, "tirar a nota não é novidade");
  assert.equal(nota({ minha: 4, antes: 4 }), null, "mexer só no texto também não");
  assert.equal(nota({ minha: 5, dela: 5 }).coracoes, true);
  assert.match(nota({ minha: 3, dela: 3 }).line, /mesma nota/);
  assert.equal(nota({ minha: 1, dela: 4 }).gesto, "assustar");
  assert.equal(nota({ minha: 5 }).gesto, "festejar");
  assert.equal(nota({ minha: 4 }).gesto, "alegrar");
  assert.equal(nota({ minha: 3 }).gesto, "concordar");
  assert.equal(nota({ minha: 1.5 }).gesto, "lamentar");
});

test("every event reaction has a line, an expression, a pose and a gesture the rig knows", () => {
  const todas = [
    ["checkin", { titulo: "Duna" }], ["checkin", { titulo: "Um título de filme comprido demais para caber" }], ["checkin"],
    ["sessao", { dias: 0 }], ["sessao", { dias: 1 }], ["sessao", { dias: 6 }], ["sessao", { dias: -2 }], ["sessao"],
    ["conquista", { nome: "Nota igual no mesmo filme" }], ["conquista", { quantas: 2, nome: "x" }],
    ...[{ quantas: 3 }, {}, { minha: 4, dela: 4 }, { minha: 5, dela: 2 }, { minha: 4, dela: 3 }, { minha: 5, dela: 2, titulo: "" }].map(d => ["notaDoPar", { par: "Léo", titulo: "Duna", ...d }]),
    ["filme", { total: 1 }], ["filme", { total: 9 }], ["filme"], ["lista"], ["lista", { quantos: 5 }],
    ...[[5, 5], [3, 3], [1, 4], [5], [4], [3], [1]].map(([minha, dela]) => ["nota", { minha, dela }]),
  ].map(([tipo, dados]) => reacaoAoEvento(tipo, dados));
  for (const r of todas) {
    assert.ok(r.line.length > 0 && r.line.length <= 80, r.line);
    assert.doesNotMatch(r.line, /undefined|NaN/);
    assert.ok(r.ms >= 2500 && temExpressao(r.mood), r.mood);
    assert.ok(existsSync(path.join(aqui, "../../public/assets/kit", `${MOOD_POSE[r.mood]}.webp`)), r.mood);
    assert.match(motor, new RegExp(`^    ${r.gesto}\\(\\) \\{`, "m"), `o motor não sabe ${r.gesto}`);
  }
  assert.equal(reacaoAoEvento("não existe"), null);
  assert.equal(reacaoAoEvento("toString"), null);
});

test("own action first, then what arrived; one at a time", () => {
  const { recados, anda, feitas, reagir } = palco();
  let ocupado = false;
  recados.avisar("notaDoPar", { par: "Léo", titulo: "Duna", dela: 4 });
  recados.avisar("conquista", { nome: "10 filmes juntos" });
  recados.avisar("checkin", {});
  recados.assistir(() => !ocupado, r => { reagir(r); ocupado = true; });
  anda(2000);
  assert.equal(feitas.length, 1, "a segunda espera a primeira acabar");
  for (let i = 0; i < 3; i++) { ocupado = false; anda(2000); }
  assert.deepEqual(feitas.map(r => r.line.split(" ")[0]), ["Boa", "Conquista", "Léo"]);
});

test("the film that earned a medal does not get two parties", () => {
  const { recados, anda, feitas, reagir } = palco();
  recados.avisar("conquista", { nome: "10 filmes juntos" });
  recados.avisar("filme", { total: 10 });
  recados.assistir(() => true, reagir); anda(3000);
  assert.deepEqual(feitas.map(r => r.line), ["Conquista nova: 10 filmes juntos!"]);
});

test("undone before being told means never told", () => {
  const { recados, anda, feitas, reagir } = palco();
  recados.avisar("sessao", { dias: 3 });
  recados.avisar("conquista", { nome: "x" });
  recados.esquecer("sessao");
  recados.assistir(() => true, reagir); anda(3000);
  assert.deepEqual(feitas.map(r => r.gesto), ["festejar"]);
});

test("the partner's rating is announced without telling the number", () => {
  for (const minha of [undefined, 1, 3, 4.5, 5]) for (const dela of [1, 3, 4.5, 5]) {
    const { line } = reacaoAoEvento("notaDoPar", { par: "Léo", titulo: "Duna", dela, minha });
    assert.doesNotMatch(line, /\d|estrela|não gostou|amou/i, line);
  }
});
