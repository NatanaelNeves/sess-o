import { createFirebaseTokenVerifier } from './firebaseToken.mjs';
import { createFirestoreClient, FirestoreHttpError } from './firestoreRest.mjs';

export const PHOTO_KINDS = ['couple', 'tickets', 'popcorn'];
export const MAX_PHOTO_BYTES = 1.5 * 1024 * 1024;
export const MAX_BACKUP_BYTES = 5 * 1024 * 1024;
const PHOTOS = 'fotos';
const BACKUPS = 'backups';
const ID = /^[A-Za-z0-9_-]{1,128}$/;

const COUPLE = '^/v1/couples/([^/]+)';
const ROUTES = [
  { pattern: new RegExp(`${COUPLE}/albums/([^/]+)/photos/(${PHOTO_KINDS.join('|')})$`), methods: { PUT: 'putPhoto', DELETE: 'deletePhoto' } },
  { pattern: new RegExp(`${COUPLE}/albums/([^/]+)/photos$`), methods: { GET: 'listPhotos' } },
  { pattern: new RegExp(`${COUPLE}/data$`), methods: { DELETE: 'deleteCouple' } },
  { pattern: new RegExp(`${COUPLE}/backup$`), methods: { PUT: 'putBackup' } },
];

function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

function send(res, code, value) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(JSON.stringify(value));
}

/** Data (AAAA-MM-DD) no fuso do casal; a cópia de segurança é uma por dia. */
export function saoPauloDate(ms) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(new Date(ms));
}

/** Freio contra laço no app, por pessoa e por instância. Não é proteção contra ataque. */
function createRateLimiter({ limit, windowMs, now }) {
  const windows = new Map();
  return (key) => {
    const time = now();
    let slot = windows.get(key);
    if (!slot || time >= slot.until) {
      if (windows.size > 1000) windows.clear();
      slot = { until: time + windowMs, used: 0 };
      windows.set(key, slot);
    }
    slot.used += 1;
    return slot.used <= limit ? 0 : Math.ceil((slot.until - time) / 1000);
  };
}

/** Lê o corpo parando assim que passa do limite. */
async function readBody(req, maxBytes) {
  const tooBig = () => httpError(413, 'Arquivo grande demais');
  if (Number(req.headers['content-length']) > maxBytes) throw tooBig();
  const parts = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) throw tooBig();
    parts.push(chunk);
  }
  return Buffer.concat(parts);
}

function requireType(req, type) {
  if (req.headers['content-type']?.split(';')[0].trim() !== type) throw httpError(415, `Envie ${type}`);
}

const isObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);

/**
 * Tudo é injetável para os testes rodarem sem rede: `fetchImpl` (Firestore REST),
 * `keySet` (chaves públicas do Google), `blobStore` e os relógios.
 */
export function createHandler({
  env = process.env, fetchImpl = fetch, keySet, blobStore,
  now = () => Date.now(), today = now, limit = 300, log = console.error,
} = {}) {
  const projectId = env.FIREBASE_PROJECT_ID?.trim();
  const origins = new Set((env.ALLOWED_ORIGINS ?? '').split(',').map((o) => o.trim())
    .filter((o) => /^(https?|capacitor):\/\/[^/]+$/.test(o)));
  const configured = Boolean(projectId && env.STORAGE_ACCOUNT_NAME?.trim() && origins.size && blobStore);
  const localEmulators = Boolean(projectId?.startsWith('demo-')
    && env.FIREBASE_AUTH_EMULATOR_HOST?.startsWith('127.0.0.1:')
    && env.FIRESTORE_EMULATOR_HOST?.startsWith('127.0.0.1:'));

  const verifyIdToken = configured
    ? createFirebaseTokenVerifier({ projectId, keySet, now, allowUnsignedEmulatorTokens: localEmulators })
    : null;
  const firestore = configured
    ? createFirestoreClient({ projectId, emulatorHost: localEmulators ? env.FIRESTORE_EMULATOR_HOST : undefined, fetchImpl })
    : null;
  const takeSlot = createRateLimiter({ limit, windowMs: 10 * 60 * 1000, now });

  async function identity(req) {
    const match = /^Bearer (\S+)$/.exec(req.headers.authorization ?? '');
    if (!match) throw httpError(401, 'Entre na sua conta');
    const { uid } = await verifyIdToken(match[1]);
    return { uid, token: match[1] };
  }

  /** Só passa quem é uid1 ou uid2 do casal, segundo as próprias Rules. */
  async function requireMember(uid, token, coupleId) {
    const denied = () => httpError(403, 'Diário indisponível');
    let doc;
    try {
      doc = await firestore.getDocument(`couples/${coupleId}`, token);
    } catch (error) {
      if (!(error instanceof FirestoreHttpError)) throw error;
      if (error.firestoreStatus === 401) throw httpError(401, 'Sessão inválida');
      if (error.firestoreStatus === 403) throw denied();
      throw httpError(503, 'Serviço indisponível');
    }
    if (!doc.exists || (doc.data.uid1 !== uid && doc.data.uid2 !== uid)) throw denied();
  }

  const photoPrefix = (coupleId, albumId) => `casais/${coupleId}/albuns/${albumId}/`;

  const actions = {
    async putPhoto(req, [coupleId, albumId, kind]) {
      requireType(req, 'image/jpeg');
      const data = await readBody(req, MAX_PHOTO_BYTES);
      // o tipo é conferido pelos bytes, não pelo que o app diz
      if (data.length < 4 || data[0] !== 0xff || data[1] !== 0xd8 || data[2] !== 0xff) throw httpError(415, 'A foto precisa ser JPEG');
      const { updatedAt } = await blobStore.put(PHOTOS, `${photoPrefix(coupleId, albumId)}${kind}.jpg`, data, 'image/jpeg');
      return { saved: true, updatedAt };
    },

    async listPhotos(_req, [coupleId, albumId]) {
      const prefix = photoPrefix(coupleId, albumId);
      const photos = {};
      for (const blob of await blobStore.list(PHOTOS, prefix)) {
        const kind = blob.name.slice(prefix.length).replace(/\.jpg$/, '');
        if (!PHOTO_KINDS.includes(kind)) continue;
        photos[kind] = { url: await blobStore.readUrl(PHOTOS, blob.name), updatedAt: blob.updatedAt };
      }
      return { photos };
    },

    async deletePhoto(_req, [coupleId, albumId, kind]) {
      return { deleted: await blobStore.remove(PHOTOS, `${photoPrefix(coupleId, albumId)}${kind}.jpg`) };
    },

    async deleteCouple(_req, [coupleId]) {
      let deleted = 0;
      for (const container of [PHOTOS, BACKUPS]) {
        for (const blob of await blobStore.list(container, `casais/${coupleId}/`)) {
          if (await blobStore.remove(container, blob.name)) deleted += 1;
        }
      }
      return { deleted };
    },

    async putBackup(req, [coupleId]) {
      requireType(req, 'application/json');
      const raw = await readBody(req, MAX_BACKUP_BYTES);
      let data;
      try { data = JSON.parse(raw.toString('utf8')); } catch { throw httpError(400, 'JSON inválido'); }
      const { couple, watched, watchlist, sugestoes } = isObject(data) ? data : {};
      if (!isObject(couple) || ![watched, watchlist, sugestoes].every(Array.isArray)) throw httpError(400, 'Cópia inválida');
      const { inviteCode: _secret, ...safeCouple } = couple;
      const date = saoPauloDate(today());
      const copy = { savedAt: new Date(today()).toISOString(), coupleId, couple: safeCouple, watched, watchlist, sugestoes };
      const { created } = await blobStore.put(BACKUPS, `casais/${coupleId}/${date}.json`,
        Buffer.from(JSON.stringify(copy)), 'application/json', { onlyIfNew: true });
      return { saved: created, date };
    },
  };

  return async function handleHttp(req, res) {
    const origin = req.headers.origin;
    res.setHeader('Vary', 'Origin');
    if (origin && !origins.has(origin) && configured) return send(res, 403, { error: 'Origem não permitida' });
    if (origin && origins.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
      res.setHeader('Access-Control-Allow-Methods', 'GET, PUT, DELETE, OPTIONS');
      res.setHeader('Access-Control-Max-Age', '3600');
    }
    if (req.method === 'OPTIONS') return send(res, 204, {});
    try {
      const { pathname } = new URL(req.url, 'http://localhost');
      if (pathname === '/health' && req.method === 'GET') return send(res, 200, { status: configured ? 'ready' : 'unconfigured' });
      if (!configured) throw httpError(503, 'Serviço ainda não configurado');

      let action;
      let params;
      for (const route of ROUTES) {
        const match = route.pattern.exec(pathname);
        if (match && route.methods[req.method]) { action = route.methods[req.method]; params = match.slice(1); break; }
      }
      if (!action) throw httpError(404, 'Não encontrado');

      const { uid, token } = await identity(req);
      const retryAfter = takeSlot(uid);
      if (retryAfter) {
        res.setHeader('Retry-After', String(retryAfter));
        throw httpError(429, 'Muitos pedidos seguidos');
      }
      if (!params.every((value) => ID.test(value))) throw httpError(400, 'Endereço inválido');
      await requireMember(uid, token, params[0]);
      return send(res, 200, await actions[action](req, params));
    } catch (error) {
      if (error.status) return send(res, error.status, { error: error.message });
      // nos registros vai só o tipo da falha: nada do que a pessoa escreveu ou enviou
      log('sessao-api', error.name, error.code ?? error.statusCode ?? '');
      return send(res, 503, { error: 'Serviço indisponível' });
    }
  };
}
