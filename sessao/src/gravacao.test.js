import test from "node:test";
import assert from "node:assert/strict";
import { esperarServidor, acompanharEnvio, rotuloDoEnvio, textoDaGuardada, faseDaBarra } from "./gravacao.js";

const demora = (ms, valor) => new Promise(r => setTimeout(() => r(valor), ms));

test("o servidor confirma a tempo: gravação confirmada", async () => {
  assert.equal(await esperarServidor(demora(5), 200), "confirmada");
});

test("o servidor não responde a tempo: fica guardada no aparelho, sem dizer que salvou", async () => {
  assert.equal(await esperarServidor(demora(300), 20), "pendente");
});

test("o servidor recusa: o erro chega a quem chamou", async () => {
  const recusa = Promise.reject(Object.assign(new Error("negado"), { code: "permission-denied" }));
  await assert.rejects(esperarServidor(recusa, 200), { code: "permission-denied" });
});

test("a recusa que chega depois do prazo vai para o aviso de falha, não some", async () => {
  const falhas = [];
  const tarde = new Promise((_, rej) => setTimeout(() => rej(new Error("negado depois")), 30));
  assert.equal(await esperarServidor(tarde, 5, e => falhas.push(e.message)), "pendente");
  await demora(60);
  assert.deepEqual(falhas, ["negado depois"]);
});

// ---- T5: os estados do botão "salvar crítica" e da barra de envio ----

test("o servidor confirma: botão passa por Enviando e Chegou", async () => {
  const fases = [];
  const fim = await acompanharEnvio(demora(5), { prazoMs: 200, aoMudar: f => fases.push(f) });
  assert.equal(fim, "chegou");
  assert.deepEqual(fases, ["enviando", "chegou"]);
});

test("passou de 4 s sem resposta: Guardada neste aparelho, sem dizer que chegou", async () => {
  const fases = [];
  const fim = await acompanharEnvio(demora(300), { prazoMs: 20, aoMudar: f => fases.push(f) });
  assert.equal(fim, "guardada");
  assert.deepEqual(fases, ["enviando", "guardada"]);
});

test("o prazo padrão é de 4 segundos", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const fases = [];
  const p = acompanharEnvio(new Promise(() => {}), { aoMudar: f => fases.push(f) });
  t.mock.timers.tick(3999);
  assert.deepEqual(fases, ["enviando"]);
  t.mock.timers.tick(1);
  assert.equal(await p, "guardada");
});

test("o servidor recusa a tempo: falhou, e o aviso de falha é chamado", async () => {
  const fases = []; const falhas = [];
  const recusa = Promise.reject(new Error("negado"));
  const fim = await acompanharEnvio(recusa, { prazoMs: 200, aoMudar: f => fases.push(f), aoFalhar: e => falhas.push(e.message) });
  assert.equal(fim, "falhou");
  assert.deepEqual(fases, ["enviando", "falhou"]);
  assert.deepEqual(falhas, ["negado"]);
});

test("a escrita que estoura na hora de chamar também é falha avisada, não erro solto", async () => {
  const falhas = [];
  const fim = await acompanharEnvio(() => { throw new Error("campo inválido"); }, { aoFalhar: e => falhas.push(e.message) });
  assert.equal(fim, "falhou");
  assert.deepEqual(falhas, ["campo inválido"]);
});

test("saga inteira: sem conexão não fica esperando para sempre; se um filme é recusado, avisa uma vez", async () => {
  assert.equal(await acompanharEnvio(() => Promise.all([demora(1), new Promise(() => {})]), { prazoMs: 20 }), "guardada");
  const falhas = [];
  const fim = await acompanharEnvio(() => Promise.all([demora(1), Promise.reject(new Error("negado")), Promise.reject(new Error("negado"))]), { aoFalhar: e => falhas.push(e.message) });
  assert.equal(fim, "falhou");
  assert.deepEqual(falhas, ["negado"]);
});

test("recusa depois do prazo: o botão já mostrou Guardada, o aviso de falha ainda chega", async () => {
  const fases = []; const falhas = [];
  const tarde = new Promise((_, rej) => setTimeout(() => rej(new Error("negado depois")), 30));
  const fim = await acompanharEnvio(tarde, { prazoMs: 5, aoMudar: f => fases.push(f), aoFalhar: e => falhas.push(e.message) });
  assert.equal(fim, "guardada");
  await demora(60);
  assert.deepEqual(falhas, ["negado depois"]);
});

test("os textos do botão: singular, com o nome de quem recebe", () => {
  assert.equal(rotuloDoEnvio("enviando", "Léo"), "Enviando…");
  assert.equal(rotuloDoEnvio("chegou", "Léo"), "Chegou para Léo ✓");
  assert.equal(rotuloDoEnvio("chegou", ""), "Salva ✓");
  assert.equal(rotuloDoEnvio("guardada", "Léo"), "Guardada neste aparelho");
  assert.equal(rotuloDoEnvio("parado", "Léo", "Salvar crítica"), "Salvar crítica");
  assert.equal(rotuloDoEnvio("falhou", "Léo", "Salvar crítica"), "Salvar crítica");
});

test("o aviso de demora tem o texto combinado", () => {
  assert.equal(textoDaGuardada, "Guardada neste aparelho. Envio quando a conexão voltar.");
});

test("a barra de envio: aparece se demora, mostra Enviado ao terminar e some", () => {
  assert.equal(faseDaBarra(null, "demorou"), "enviando");
  assert.equal(faseDaBarra("enviando", "limpo"), "enviado");
  assert.equal(faseDaBarra("enviado", "fim"), null);
  // terminou depressa, a barra nunca apareceu: nada de "Enviado" do nada
  assert.equal(faseDaBarra(null, "limpo"), null);
  // outro envio demorado enquanto mostrava "Enviado": volta a enviar
  assert.equal(faseDaBarra("enviado", "demorou"), "enviando");
  // "fim" fora de hora não derruba a barra de envio
  assert.equal(faseDaBarra("enviando", "fim"), "enviando");
});
