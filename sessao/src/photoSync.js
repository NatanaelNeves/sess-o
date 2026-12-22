// Envio e leitura das fotos do álbum quando elas moram no Azure.
//
// - Toda foto nova entra primeiro na fila do aparelho e só sai dela quando o servidor
//   confirma. Sem internet ela fica lá, aparece no álbum e é enviada depois.
// - A foto antiga (documento do Firestore) só é apagada depois de o envio ser confirmado.
// - As telas recebem sempre data URL, como antes (compartilhar e exportar continuam iguais).
import { isPermanent } from "./photoApi.js";

export function dataUrlToBytes(dataUrl) {
  const binary = atob(dataUrl.slice(dataUrl.indexOf(",") + 1));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function bytesToDataUrl(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:image/jpeg;base64,${btoa(binary)}`;
}

const keyOf = (coupleId, albumId, kind) => `${coupleId}/${albumId}/${kind}`;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

export function createPhotoSync({
  api, legacy, store, getUid,
  waitMs = 4000, cacheLimit = 60, isOnline = () => true, log = console.error,
}) {
  const chains = new Map();     // uma fila por foto: envio e exclusão nunca se atravessam
  const migrating = new Set();
  const listeners = new Set();
  let version = 0;

  const read = async (name, key) => { try { return await store.get(name, key); } catch (e) { log(e); return null; } };
  const drop = async (name, key) => { try { await store.delete(name, key); } catch (e) { log(e); } };

  function enqueue(key, task) {
    const result = (chains.get(key) ?? Promise.resolve()).then(task);
    const settled = result.then(() => {}, () => {}).then(() => { if (chains.get(key) === settled) chains.delete(key); });
    chains.set(key, settled);
    return result;
  }

  // quantas escritas desta conta ainda esperam o servidor (as recusadas não contam)
  async function pendingCount() {
    try {
      return (await store.entries("outbox")).filter(([, entry]) => entry.uid === getUid() && !entry.failed).length;
    } catch {
      return 0;
    }
  }

  async function notify() {
    const count = await pendingCount();
    listeners.forEach(listener => listener(count));
  }

  // cópia local com teto: sai a mais antiga
  async function remember(key, data, updatedAt) {
    try {
      await store.put("cache", key, { data, updatedAt });
      const order = [...((await store.get("meta", "order")) ?? []).filter(other => other !== key), key];
      while (order.length > cacheLimit) await store.delete("cache", order.shift());
      await store.put("meta", "order", order);
    } catch (e) { log(e); }
  }

  // sem esperar: sem internet o Firestore só responde quando ela volta
  const dropLegacy = (coupleId, albumId, kind) => {
    Promise.resolve(legacy.remove(coupleId, albumId, kind)).catch(log);
  };

  async function transmit(entry) {
    const { coupleId, albumId, kind } = entry;
    const key = keyOf(coupleId, albumId, kind);
    if (entry.op === "put") {
      const { updatedAt } = await api.upload(coupleId, albumId, kind, dataUrlToBytes(entry.data));
      await remember(key, entry.data, updatedAt);
    } else {
      await api.remove(coupleId, albumId, kind);
      await drop("cache", key);
    }
    dropLegacy(coupleId, albumId, kind);
  }

  // manda o que estiver na fila para essa foto; só tira de lá o que o servidor confirmou
  async function send(key) {
    const entry = await read("outbox", key);
    if (!entry) return "confirmada";
    if (entry.uid !== getUid()) return "pendente";
    try {
      await transmit(entry);
    } catch (error) {
      if (isPermanent(error) && (await read("outbox", key))?.version === entry.version) {
        await store.put("outbox", key, { ...entry, failed: error.status }).catch(log);
      }
      await notify();
      throw error;
    }
    if ((await read("outbox", key))?.version === entry.version) await drop("outbox", key);
    await notify();
    return "confirmada";
  }

  async function write(change) {
    const key = keyOf(change.coupleId, change.albumId, change.kind);
    version += 1;
    const entry = { ...change, uid: getUid(), version: `${Date.now()}-${version}-${Math.random()}` };
    try {
      await store.put("outbox", key, entry);
    } catch (error) {
      // aparelho sem espaço para a fila: envia direto e deixa a falha aparecer
      log(error);
      await enqueue(key, () => transmit(entry));
      return "confirmada";
    }
    await notify();
    try {
      return await Promise.race([enqueue(key, () => send(key)), sleep(isOnline() ? waitMs : 0).then(() => "pendente")]);
    } catch (error) {
      if (!isPermanent(error)) return "pendente";
      if ((await read("outbox", key))?.version === entry.version) await drop("outbox", key);
      await notify();
      throw error;
    }
  }

  // foto antiga: sobe em segundo plano; se falhar, o documento continua lá e tenta na próxima vez
  function migrate(coupleId, albumId, kind, doc) {
    const key = keyOf(coupleId, albumId, kind);
    if (migrating.has(key)) return;
    migrating.add(key);
    enqueue(key, async () => {
      if (await read("outbox", key)) return;
      await transmit({ op: "put", coupleId, albumId, kind, data: doc.data });
    }).catch(log).finally(() => migrating.delete(key));
  }

  async function loadOne(coupleId, albumId, kind, remote) {
    const key = keyOf(coupleId, albumId, kind);
    const pending = await read("outbox", key);
    if (pending && pending.uid === getUid()) return pending.op === "put" ? pending.data : null;

    let doc = null;
    let docKnown = true;
    try { doc = await legacy.read(coupleId, albumId, kind); } catch { docKnown = false; }
    const cached = await read("cache", key);
    if (!remote) return doc?.data ?? cached?.data ?? null;

    const blob = remote[kind];
    // documento mais novo que o arquivo: foto trocada por um app ainda não atualizado
    if (doc && (!blob || Date.parse(doc.createdAt) > Date.parse(blob.updatedAt))) {
      migrate(coupleId, albumId, kind, doc);
      return doc.data;
    }
    if (!blob) {
      if (!docKnown) return cached?.data ?? null;
      await drop("cache", key);
      return null;
    }
    if (doc) dropLegacy(coupleId, albumId, kind);
    if (cached?.updatedAt === blob.updatedAt) return cached.data;
    try {
      const data = bytesToDataUrl(await api.download(blob.url));
      await remember(key, data, blob.updatedAt);
      return data;
    } catch (error) {
      log(error);
      return cached?.data ?? null;
    }
  }

  async function clearCouple(coupleId, { keepOutbox = false } = {}) {
    for (const name of keepOutbox ? ["cache"] : ["outbox", "cache"]) {
      const entries = await store.entries(name).catch(() => []);
      for (const [key] of entries) if (key.startsWith(`${coupleId}/`)) await drop(name, key);
    }
    await notify();
  }

  return {
    save: (coupleId, albumId, kind, data) => write({ op: "put", coupleId, albumId, kind, data }),

    remove(coupleId, albumId, kind) {
      dropLegacy(coupleId, albumId, kind);
      return write({ op: "delete", coupleId, albumId, kind });
    },

    async load(coupleId, albumId, kinds) {
      if (!coupleId || !albumId || !kinds?.length) return {};
      let remote = null;
      try { remote = await api.list(coupleId, albumId); } catch (error) { log(error); }
      const loaded = await Promise.all(kinds.map(kind => loadOne(coupleId, albumId, kind, remote)));
      return Object.fromEntries(kinds.map((kind, i) => [kind, loaded[i]]).filter(([, data]) => data));
    },

    async flush() {
      const entries = await store.entries("outbox").catch(() => []);
      await Promise.all(entries
        .filter(([, entry]) => entry.uid === getUid())
        .map(([key]) => enqueue(key, () => send(key)).catch(log)));
      await notify();
    },

    // apagar o diário ou a conta: primeiro o servidor; se ele falhar, nada muda no aparelho
    async deleteCouple(coupleId) {
      await Promise.all([...chains].filter(([key]) => key.startsWith(`${coupleId}/`)).map(([, running]) => running));
      await api.removeCouple(coupleId);
      await clearCouple(coupleId);
    },

    clearCouple,
    pendingCount,
    subscribe(listener) {
      listeners.add(listener);
      pendingCount().then(listener);
      return () => listeners.delete(listener);
    },
  };
}
