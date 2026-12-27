import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';

/** Peças usadas pelos testes: tokens no formato do Firebase, Firestore e Blob falsos. */

export const PROJECT_ID = 'sessao-teste';
export const ORIGIN = 'https://sess-80b2c.web.app';
const KEY_ID = 'chave-de-teste';

const pair = await generateKeyPair('RS256');
const otherPair = await generateKeyPair('RS256');
const publicJwk = { ...(await exportJWK(pair.publicKey)), kid: KEY_ID, alg: 'RS256', use: 'sig' };
export const keySet = createLocalJWKSet({ keys: [publicJwk] });

export async function makeToken(uid, { project = PROJECT_ID, expiresIn = 3600, signWithOtherKey = false } = {}) {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({ auth_time: now - 60 })
    .setProtectedHeader({ alg: 'RS256', kid: KEY_ID })
    .setIssuer(`https://securetoken.google.com/${project}`)
    .setAudience(project)
    .setSubject(uid)
    .setIssuedAt(now - 60)
    .setExpirationTime(now + expiresIn)
    .sign(signWithOtherKey ? otherPair.privateKey : pair.privateKey);
}

/** Token sem assinatura, como o emulador do Auth emite. */
export function makeUnsignedToken(uid, project = PROJECT_ID) {
  const now = Math.floor(Date.now() / 1000);
  const part = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  return `${part({ alg: 'none', typ: 'JWT' })}.${part({
    iss: `https://securetoken.google.com/${project}`, aud: project, sub: uid, user_id: uid,
    iat: now - 10, auth_time: now - 10, exp: now + 3600,
  })}.`;
}

/** Firestore REST em miniatura: só a leitura de couples/{id}, com a regra "só quem é do casal". */
export function createFakeFirestore(couples = {}) {
  const calls = [];
  const state = { down: false };
  async function fetchImpl(url, init = {}) {
    const target = String(url);
    const base = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/`;
    if (!target.startsWith(base)) throw new Error(`Chamada inesperada: ${target}`);
    if (state.down) throw new Error('sem rede');
    const authorization = init.headers?.Authorization ?? '';
    const uid = JSON.parse(Buffer.from(authorization.split('.')[1] ?? 'e30', 'base64url').toString()).sub;
    const path = decodeURIComponent(target.slice(base.length));
    calls.push({ method: init.method ?? 'GET', path, authorization });
    const couple = couples[path.replace(/^couples\//, '')];
    if (!couple || (couple.uid1 !== uid && couple.uid2 !== uid)) return new Response('{}', { status: 403 });
    const fields = Object.fromEntries(Object.entries(couple).map(([key, value]) =>
      [key, value === null ? { nullValue: null } : { stringValue: value }]));
    return Response.json({ fields });
  }
  return { fetchImpl, calls, state };
}

/** Blob Storage em memória com o mesmo contrato de blobStore.mjs. */
export function createMemoryBlobStore({ now = () => Date.now() } = {}) {
  const blobs = new Map();
  const key = (container, name) => `${container}/${name}`;
  return {
    blobs,
    names: () => [...blobs.keys()].sort(),
    async put(container, name, data, contentType, { onlyIfNew = false } = {}) {
      if (onlyIfNew && blobs.has(key(container, name))) return { created: false };
      const updatedAt = new Date(now()).toISOString();
      blobs.set(key(container, name), { data: Buffer.from(data), contentType, updatedAt });
      return { created: true, updatedAt };
    },
    async list(container, prefix) {
      return [...blobs.entries()]
        .filter(([full]) => full.startsWith(key(container, prefix)))
        .map(([full, blob]) => ({ name: full.slice(container.length + 1), updatedAt: blob.updatedAt }));
    },
    async remove(container, name) {
      return blobs.delete(key(container, name));
    },
    async readUrl(container, name) {
      return `https://blob.teste/${container}/${name}?sas=1`;
    },
  };
}

/** Uma requisição no contrato do handler (parecido com o http do Node). */
export async function call(handler, { method = 'GET', url, headers = {}, body, chunks } = {}) {
  let status;
  let text = '';
  const responseHeaders = {};
  const parts = chunks ?? (body === undefined ? [] : [Buffer.from(body)]);
  const req = {
    method, url, headers,
    async *[Symbol.asyncIterator]() { for (const part of parts) yield part; },
  };
  const res = {
    setHeader(name, value) { responseHeaders[name] = value; },
    writeHead(code, extra) { status = code; Object.assign(responseHeaders, extra); },
    end(value) { text = value ?? ''; },
  };
  await handler(req, res);
  return { status, headers: responseHeaders, body: text && status !== 204 ? JSON.parse(text) : null };
}

/** JPEG mínimo: só os bytes que identificam o formato, no tamanho pedido. */
export function jpeg(size = 64) {
  const data = Buffer.alloc(size, 1);
  data.set([0xff, 0xd8, 0xff, 0xe0]);
  return data;
}
