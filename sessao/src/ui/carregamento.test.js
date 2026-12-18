import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { comLimite, TempoEsgotado, LIMITE_CARREGAMENTO_MS, erroDoCarregamento, MENSAGEM_DEMOROU, ESQUELETOS } from "./carregamento.js";

test("o limite do esqueleto é de 8 segundos", () => {
  assert.equal(LIMITE_CARREGAMENTO_MS, 8000);
});

test("comLimite devolve o resultado quando a resposta chega a tempo", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const p = comLimite(() => Promise.resolve("baralho"));
    assert.equal(await p, "baralho");
  } finally { mock.timers.reset(); }
});

test("comLimite aceita uma promessa direto, não só uma função", async () => {
  assert.equal(await comLimite(Promise.resolve(7), 50), 7);
});

test("comLimite estoura com TempoEsgotado quando a rede trava (nunca responde)", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const p = comLimite(() => new Promise(() => {}));
    let estourou = null;
    p.catch(e => { estourou = e; });
    mock.timers.tick(LIMITE_CARREGAMENTO_MS - 1);
    await Promise.resolve();
    assert.equal(estourou, null, "aos 7,999 s ainda está esperando");
    mock.timers.tick(1);
    await assert.rejects(p, e => e instanceof TempoEsgotado && e.code === "TEMPO_ESGOTADO");
  } finally { mock.timers.reset(); }
});

test("comLimite respeita um limite diferente", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const p = comLimite(() => new Promise(() => {}), 1500);
    mock.timers.tick(1500);
    await assert.rejects(p, TempoEsgotado);
  } finally { mock.timers.reset(); }
});

test("comLimite repassa o erro real quando a rede cai antes do limite", async () => {
  const falha = new Error("offline");
  await assert.rejects(comLimite(() => Promise.reject(falha), 50), e => e === falha);
});

test("comLimite repassa erro lançado de forma síncrona pela função", async () => {
  await assert.rejects(comLimite(() => { throw new Error("boom"); }, 50), /boom/);
});

test("comLimite desliga o relógio quando a resposta chega (nada fica pendente)", async () => {
  const agendados = []; const cancelados = [];
  const agendar = (fn, ms) => { agendados.push(ms); return agendados.length; };
  const cancelar = id => cancelados.push(id);
  await comLimite(() => Promise.resolve(1), 8000, { agendar, cancelar });
  assert.deepEqual(agendados, [8000]);
  assert.deepEqual(cancelados, [1]);
});

test("erroDoCarregamento: tempo esgotado tem mensagem própria", () => {
  assert.equal(erroDoCarregamento(new TempoEsgotado(), "padrão"), MENSAGEM_DEMOROU);
  assert.match(MENSAGEM_DEMOROU, /demor/i);
});

test("erroDoCarregamento: catálogo sem chave e erro qualquer", () => {
  assert.match(erroDoCarregamento(new Error("TMDB_AUTH_MISSING"), "padrão"), /não está configurado/);
  assert.equal(erroDoCarregamento(new Error("x"), "padrão"), "padrão");
  assert.equal(erroDoCarregamento(undefined, "padrão"), "padrão");
});

test("os três jogos usam o mesmo esqueleto, cada um com a sua forma e a fala do Lumi", () => {
  assert.deepEqual(Object.keys(ESQUELETOS).sort(), ["adivinha", "match", "sessao"]);
  for (const e of Object.values(ESQUELETOS)) {
    assert.ok(["cartas", "posteres", "parede"].includes(e.forma));
    assert.ok(e.fala.endsWith("…"));
    assert.ok(e.humor);
  }
  assert.equal(ESQUELETOS.match.forma, "cartas");
  assert.equal(ESQUELETOS.sessao.forma, "posteres");
  assert.equal(ESQUELETOS.adivinha.forma, "parede");
});
