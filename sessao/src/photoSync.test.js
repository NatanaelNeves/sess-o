import { test } from "node:test";
import assert from "node:assert/strict";
import { createPhotoSync, dataUrlToBytes, bytesToDataUrl } from "./photoSync.js";
import { createMemoryStore } from "./photoStore.js";
import { PhotoApiError } from "./photoApi.js";

const url = text => bytesToDataUrl(new TextEncoder().encode(text));
const text = dataUrl => new TextDecoder().decode(dataUrlToBytes(dataUrl));
const tick = () => new Promise(resolve => setTimeout(resolve, 0));
const settle = async () => { for (let i = 0; i < 20; i += 1) await tick(); };

// servidor e Firestore de mentira, com o mesmo contrato de photoApi e do documento antigo
function fakes() {
  const blobs = new Map();
  const docs = new Map();
  const log = [];
  let clock = Date.parse("2027-01-01T00:00:00Z");
  const state = { fail: null, failUpload: null, hang: false, legacyFail: false };
  const guard = async name => {
    log.push(name);
    if (state.hang) await new Promise(() => {});
    if (state.fail !== null) throw new PhotoApiError(state.fail);
    if (name.startsWith("upload") && state.failUpload !== null) throw new PhotoApiError(state.failUpload);
  };
  const key = (c, a, k) => `${c}/${a}/${k}`;
  const api = {
    async list(c, a) {
      await guard("list");
      return Object.fromEntries([...blobs].filter(([name]) => name.startsWith(`${c}/${a}/`))
        .map(([name, blob]) => [name.split("/")[2], { url: name, updatedAt: blob.updatedAt }]));
    },
    async upload(c, a, k, bytes) {
      await guard(`upload ${k}`);
      clock += 1000;
      const updatedAt = new Date(clock).toISOString();
      blobs.set(key(c, a, k), { bytes, updatedAt });
      return { saved: true, updatedAt };
    },
    async remove(c, a, k) { await guard(`remove ${k}`); return { deleted: blobs.delete(key(c, a, k)) }; },
    async download(name) { await guard(`download ${name}`); return blobs.get(name).bytes; },
    async removeCouple(c) {
      await guard("removeCouple");
      for (const name of [...blobs.keys()]) if (name.startsWith(`${c}/`)) blobs.delete(name);
    },
  };
  const legacy = {
    async read(c, a, k) { if (state.legacyFail) throw new Error("unavailable"); return docs.get(key(c, a, k)) ?? null; },
    async remove(c, a, k) { log.push(`legacy.remove ${k}`); docs.delete(key(c, a, k)); },
  };
  return { blobs, docs, log, state, api, legacy };
}

function setup({ uid = "alice", store = createMemoryStore(), waitMs = 20, ...rest } = {}) {
  const f = fakes();
  const who = { uid };
  const sync = createPhotoSync({ api: f.api, legacy: f.legacy, store, getUid: () => who.uid, waitMs, log: () => {}, ...rest });
  return { ...f, who, store, sync };
}

const outbox = async store => (await store.entries("outbox")).map(([key, entry]) => `${entry.op} ${key}`);

test("envia na hora e não deixa nada na fila", async () => {
  const { sync, store, blobs } = setup();
  assert.equal(await sync.save("c1", "a1", "couple", url("foto")), "confirmada");
  assert.equal(new TextDecoder().decode(blobs.get("c1/a1/couple").bytes), "foto");
  assert.deepEqual(await outbox(store), []);
});

test("sem rede a foto fica no aparelho, aparece no álbum e sai quando a rede volta", async () => {
  const { sync, store, blobs, state } = setup();
  const counts = [];
  sync.subscribe(n => counts.push(n));
  state.fail = 0;
  assert.equal(await sync.save("c1", "a1", "couple", url("foto")), "pendente");
  assert.deepEqual(await outbox(store), ["put c1/a1/couple"]);
  assert.equal(text((await sync.load("c1", "a1", ["couple"])).couple), "foto");
  assert.equal(counts.at(-1), 1);

  await sync.flush();
  assert.deepEqual(await outbox(store), ["put c1/a1/couple"], "continua enquanto não há rede");

  state.fail = null;
  await sync.flush();
  assert.equal(new TextDecoder().decode(blobs.get("c1/a1/couple").bytes), "foto");
  assert.deepEqual(await outbox(store), []);
  assert.equal(counts.at(-1), 0);
});

test("a fila sobrevive a fechar o app", async () => {
  const store = createMemoryStore();
  const first = setup({ store });
  first.state.fail = 0;
  await first.sync.save("c1", "a1", "couple", url("foto"));
  const second = setup({ store });
  await second.sync.flush();
  assert.ok(second.blobs.has("c1/a1/couple"));
});

test("servidor demorando: avisa que está guardada e o envio segue", async () => {
  const { sync, store, state } = setup({ waitMs: 5 });
  state.hang = true;
  assert.equal(await sync.save("c1", "a1", "couple", url("foto")), "pendente");
  assert.deepEqual(await outbox(store), ["put c1/a1/couple"]);
});

test("recusa definitiva ao guardar avisa a tela; no envio em segundo plano a foto não é descartada", async () => {
  const { sync, store, state } = setup();
  state.fail = 413;
  await assert.rejects(sync.save("c1", "a1", "couple", url("foto")), error => error.status === 413);
  assert.deepEqual(await outbox(store), []);

  state.fail = 0;
  await sync.save("c1", "a1", "couple", url("foto"));
  state.fail = 403;
  await sync.flush();
  assert.deepEqual(await outbox(store), ["put c1/a1/couple"]);
  assert.equal(await sync.pendingCount(), 0, "não fica eternamente como 'enviando'");
});

test("não envia a fila de outra conta que usou o aparelho", async () => {
  const { sync, store, state, who, blobs } = setup();
  state.fail = 0;
  await sync.save("c1", "a1", "couple", url("foto"));
  state.fail = null;
  who.uid = "carla";
  await sync.flush();
  assert.equal(blobs.size, 0);
  assert.equal(await sync.pendingCount(), 0);
  assert.equal((await outbox(store)).length, 1);
});

test("duas fotos seguidas no mesmo lugar: fica a última", async () => {
  const { sync, store, state, blobs } = setup({ waitMs: 1 });
  state.fail = 0;
  await sync.save("c1", "a1", "couple", url("primeira"));
  await sync.save("c1", "a1", "couple", url("segunda"));
  state.fail = null;
  await sync.flush();
  assert.equal(new TextDecoder().decode(blobs.get("c1/a1/couple").bytes), "segunda");
  assert.deepEqual(await outbox(store), []);
});

test("sem lugar para guardar no aparelho, envia direto e a falha aparece", async () => {
  const broken = { ...createMemoryStore(), put: async () => { throw new Error("cota"); } };
  const { sync, state, blobs } = setup({ store: broken });
  assert.equal(await sync.save("c1", "a1", "couple", url("foto")), "confirmada");
  assert.equal(blobs.size, 1);
  state.fail = 0;
  await assert.rejects(sync.save("c1", "a1", "tickets", url("foto")));
});

test("migração: mostra a foto antiga, envia e só então apaga o documento", async () => {
  const { sync, docs, blobs, log } = setup();
  docs.set("c1/a1/couple", { data: url("antiga"), createdAt: "2026-06-01T00:00:00Z" });
  assert.equal(text((await sync.load("c1", "a1", ["couple"])).couple), "antiga");
  await settle();
  assert.equal(new TextDecoder().decode(blobs.get("c1/a1/couple").bytes), "antiga");
  assert.equal(docs.size, 0);
  assert.ok(log.indexOf("upload couple") < log.indexOf("legacy.remove couple"));
});

test("migração: se o envio falha, o documento antigo fica", async () => {
  const { sync, docs, blobs, store, state, log } = setup();
  docs.set("c1/a1/couple", { data: url("antiga"), createdAt: "2026-06-01T00:00:00Z" });
  for (const status of [0, 503, 403, 413]) {
    state.failUpload = status;
    assert.equal(text((await sync.load("c1", "a1", ["couple"])).couple), "antiga");
    await settle();
  }
  assert.equal(log.filter(name => name === "upload couple").length, 4, "tentou em todas");
  assert.equal(docs.size, 1);
  assert.equal(blobs.size, 0);
  assert.deepEqual(await outbox(store), [], "a cópia segura é o documento antigo");
});

test("documento antigo que sobrou de um envio já feito é apagado sem reenviar", async () => {
  const { sync, docs, blobs, log, api } = setup();
  await api.upload("c1", "a1", "couple", new TextEncoder().encode("nova"));
  docs.set("c1/a1/couple", { data: url("antiga"), createdAt: "2026-06-01T00:00:00Z" });
  log.length = 0;
  assert.equal(text((await sync.load("c1", "a1", ["couple"])).couple), "nova");
  await settle();
  assert.equal(docs.size, 0);
  assert.equal(blobs.size, 1);
  assert.ok(!log.includes("upload couple"));
});

test("foto trocada depois por um app antigo (documento mais novo) vence e é migrada", async () => {
  const { sync, docs, blobs, api } = setup();
  await api.upload("c1", "a1", "couple", new TextEncoder().encode("velha"));
  docs.set("c1/a1/couple", { data: url("do app antigo"), createdAt: "2028-01-01T00:00:00Z" });
  assert.equal(text((await sync.load("c1", "a1", ["couple"])).couple), "do app antigo");
  await settle();
  assert.equal(new TextDecoder().decode(blobs.get("c1/a1/couple").bytes), "do app antigo");
  assert.equal(docs.size, 0);
});

test("não baixa de novo o que não mudou e mostra a cópia guardada sem rede", async () => {
  const { sync, api, log, state } = setup();
  await api.upload("c1", "a1", "couple", new TextEncoder().encode("nova"));
  await sync.load("c1", "a1", ["couple"]);
  log.length = 0;
  assert.equal(text((await sync.load("c1", "a1", ["couple"])).couple), "nova");
  assert.deepEqual(log, ["list"]);
  state.fail = 0;
  state.legacyFail = true;
  assert.equal(text((await sync.load("c1", "a1", ["couple"])).couple), "nova");
  assert.deepEqual(await sync.load("c1", "a2", ["couple"]), {});
});

test("foto apagada no outro aparelho sai da cópia local", async () => {
  const { sync, api, blobs, state } = setup();
  await api.upload("c1", "a1", "couple", new TextEncoder().encode("nova"));
  await sync.load("c1", "a1", ["couple"]);
  blobs.clear();
  assert.deepEqual(await sync.load("c1", "a1", ["couple"]), {});
  state.fail = 0;
  assert.deepEqual(await sync.load("c1", "a1", ["couple"]), {});
});

test("apagar sem rede: some da tela e apaga no servidor quando voltar", async () => {
  const { sync, store, blobs, docs, state } = setup();
  await sync.save("c1", "a1", "couple", url("foto"));
  docs.set("c1/a1/couple", { data: url("antiga"), createdAt: "2026-06-01T00:00:00Z" });
  state.fail = 0;
  assert.equal(await sync.remove("c1", "a1", "couple"), "pendente");
  assert.equal(docs.size, 0);
  assert.deepEqual(await sync.load("c1", "a1", ["couple"]), {});
  assert.deepEqual(await outbox(store), ["delete c1/a1/couple"]);
  state.fail = null;
  await sync.flush();
  assert.equal(blobs.size, 0);
  assert.deepEqual(await outbox(store), []);
});

test("apagar tudo do casal limpa servidor e aparelho, e falha alto se o servidor não responder", async () => {
  const { sync, store, blobs, state } = setup();
  await sync.save("c1", "a1", "couple", url("um"));
  await sync.save("c2", "a9", "couple", url("outro"));
  await sync.load("c1", "a1", ["couple"]);
  state.fail = 0;
  await sync.save("c1", "a2", "couple", url("na fila"));
  await assert.rejects(sync.deleteCouple("c1"));
  assert.equal(blobs.size, 2);
  assert.equal((await outbox(store)).length, 1, "nada se perde se a exclusão falhar");
  state.fail = null;
  await sync.deleteCouple("c1");
  assert.deepEqual([...blobs.keys()], ["c2/a9/couple"]);
  assert.deepEqual(await outbox(store), []);
  assert.ok((await store.entries("cache")).every(([key]) => key.startsWith("c2/")));
});

test("ao sair do diário a cópia local sai, mas o que não foi enviado fica", async () => {
  const { sync, store, state } = setup();
  await sync.save("c1", "a1", "couple", url("enviada"));
  state.fail = 0;
  await sync.save("c1", "a2", "couple", url("na fila"));
  await sync.clearCouple("c1", { keepOutbox: true });
  assert.equal((await store.entries("cache")).length, 0);
  assert.equal((await outbox(store)).length, 1);
});

test("a cópia local tem teto", async () => {
  const { sync, store } = setup({ cacheLimit: 2 });
  for (const album of ["a1", "a2", "a3"]) await sync.save("c1", album, "couple", url(album));
  assert.equal((await store.entries("cache")).length, 2);
});
