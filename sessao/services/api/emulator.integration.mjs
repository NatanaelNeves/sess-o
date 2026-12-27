// De ponta a ponta, sem Azure: as Rules reais no emulador do Firestore, a API atrás de um
// servidor HTTP local, o Blob em memória e, do lado do app, o mesmo photoApi/photoSync.
// Rode da pasta sessao/ com: npm run test:api-emulator
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import test, { after, before, beforeEach } from 'node:test';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { deleteDoc, deleteField, doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { createPhotoApi } from '../../src/photoApi.js';
import { createMemoryStore } from '../../src/photoStore.js';
import { bytesToDataUrl, createPhotoSync } from '../../src/photoSync.js';
import { createHandler } from './backend.mjs';
import { createMemoryBlobStore, jpeg, makeUnsignedToken, ORIGIN } from './testSupport.mjs';

const PROJECT = 'demo-sessao-api';
const OLD_PHOTO = bytesToDataUrl(jpeg(300));
const NEW_PHOTO = bytesToDataUrl(jpeg(500));

let env;
let server;
let base;
let blobs;
let failPuts = false;

before(async () => {
  assert.ok(process.env.FIRESTORE_EMULATOR_HOST, 'rode pelo emulador: npm run test:api-emulator');
  env = await initializeTestEnvironment({
    projectId: PROJECT,
    firestore: { rules: readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8') },
  });

  const memory = createMemoryBlobStore();
  blobs = {
    ...memory,
    put: (...args) => (failPuts ? Promise.reject(new Error('Blob fora do ar')) : memory.put(...args)),
    readUrl: async (container, name) => `${base}/blob/${container}/${name}`,
  };
  const handler = createHandler({
    env: {
      FIREBASE_PROJECT_ID: PROJECT,
      STORAGE_ACCOUNT_NAME: 'emulador',
      ALLOWED_ORIGINS: ORIGIN,
      FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099',
      FIRESTORE_EMULATOR_HOST: process.env.FIRESTORE_EMULATOR_HOST,
    },
    blobStore: blobs,
    log: () => {},
  });
  server = createServer((req, res) => {
    if (req.url.startsWith('/blob/')) {
      const blob = memory.blobs.get(req.url.slice('/blob/'.length));
      res.writeHead(blob ? 200 : 404);
      return res.end(blob?.data);
    }
    return handler(req, res);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  server?.closeAllConnections();
  server?.close();
  await env?.cleanup();
});

beforeEach(async () => {
  failPuts = false;
  blobs.blobs.clear();
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'couples/casal1'), { uid1: 'ana', name1: 'Ana', uid2: 'leo', name2: 'Léo', inviteCode: 'PIPOCA42' });
    await setDoc(doc(db, 'couples/casal2'), { uid1: 'bia', name1: 'Bia', uid2: 'caio', name2: 'Caio', inviteCode: 'SOFA1234' });
  });
});

const request = (uid, method, path, { body, type } = {}) => fetch(`${base}${path}`, {
  method,
  headers: {
    ...(uid ? { Authorization: `Bearer ${makeUnsignedToken(uid, PROJECT)}` } : {}),
    ...(type ? { 'Content-Type': type } : {}),
  },
  body,
});

const BACKUP = JSON.stringify({ couple: { uid1: 'ana' }, watched: [], watchlist: [], sugestoes: [] });
const everyRoute = (coupleId) => [
  ['PUT', `/v1/couples/${coupleId}/albums/a1/photos/couple`, { body: jpeg(), type: 'image/jpeg' }],
  ['GET', `/v1/couples/${coupleId}/albums/a1/photos`],
  ['DELETE', `/v1/couples/${coupleId}/albums/a1/photos/couple`],
  ['PUT', `/v1/couples/${coupleId}/backup`, { body: BACKUP, type: 'application/json' }],
  ['DELETE', `/v1/couples/${coupleId}/data`],
];

async function assertAllRoutes(uid, coupleId, status) {
  for (const [method, path, options] of everyRoute(coupleId)) {
    const response = await request(uid, method, path, options);
    assert.equal(response.status, status, `${uid ?? 'sem conta'} ${method} ${path}`);
  }
}

test('as duas pessoas do casal usam todas as rotas', async () => {
  await assertAllRoutes('ana', 'casal1', 200);
  await assertAllRoutes('leo', 'casal1', 200);
});

test('outro casal, conta solta e casal inexistente levam 403 em todas as rotas, sem tocar no Blob', async () => {
  await request('ana', 'PUT', '/v1/couples/casal1/albums/a1/photos/couple', { body: jpeg(), type: 'image/jpeg' });
  await request('ana', 'PUT', '/v1/couples/casal1/backup', { body: BACKUP, type: 'application/json' });
  const before = blobs.names();
  assert.equal(before.length, 2);

  await assertAllRoutes('bia', 'casal1', 403);
  await assertAllRoutes('estranho', 'casal1', 403);
  await assertAllRoutes('ana', 'casal2', 403);
  await assertAllRoutes('ana', 'nao-existe', 403);
  await assertAllRoutes(null, 'casal1', 401);

  assert.deepEqual(blobs.names(), before);
});

test('quem saiu do diário perde o acesso na hora', async () => {
  await env.withSecurityRulesDisabled((context) =>
    updateDoc(doc(context.firestore(), 'couples/casal1'), { uid2: deleteField(), name2: deleteField() }));
  await assertAllRoutes('leo', 'casal1', 403);
});

// --- o app, ponta a ponta --------------------------------------------------

/** O mesmo que src/photoAlbum.js faz, só que com o SDK preso ao emulador. */
function appFor(uid, { store = createMemoryStore(), online = () => true } = {}) {
  const db = env.authenticatedContext(uid).firestore();
  const legacyDoc = (coupleId, albumId, kind) => doc(db, 'couples', coupleId, 'photos', `${albumId}__${kind}`);
  const removed = [];
  const legacy = {
    read: async (...ids) => {
      const snapshot = await getDoc(legacyDoc(...ids));
      return snapshot.exists() ? snapshot.data() : null;
    },
    // guarda se o arquivo já existia no Blob quando o documento antigo foi apagado
    remove: async (coupleId, albumId, kind) => {
      removed.push(blobs.blobs.has(`fotos/casais/${coupleId}/albuns/${albumId}/${kind}.jpg`));
      await deleteDoc(legacyDoc(coupleId, albumId, kind));
    },
  };
  const api = createPhotoApi({
    baseUrl: base,
    getToken: async () => makeUnsignedToken(uid, PROJECT),
    fetchImpl: (url, init) => (online() ? fetch(url, init) : Promise.reject(new TypeError('sem rede'))),
  });
  const sync = createPhotoSync({ api, legacy, store, getUid: () => uid, isOnline: online, log: () => {} });
  const legacyExists = async (albumId, kind) => (await getDoc(legacyDoc('casal1', albumId, kind))).exists();
  return { sync, store, removed, legacyExists };
}

const seedLegacy = () => env.withSecurityRulesDisabled((context) =>
  setDoc(doc(context.firestore(), 'couples/casal1/photos/a1__couple'),
    { albumId: 'a1', kind: 'couple', data: OLD_PHOTO, createdAt: '2026-05-01T12:00:00.000Z' }));

async function until(check) {
  for (let i = 0; i < 100; i += 1) {
    if (await check()) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  assert.fail('a condição não aconteceu a tempo');
}

test('migração: se o envio falha, a foto antiga continua no Firestore', async () => {
  await seedLegacy();
  failPuts = true;
  const app = appFor('ana');

  assert.deepEqual(await app.sync.load('casal1', 'a1', ['couple']), { couple: OLD_PHOTO });
  await new Promise((resolve) => setTimeout(resolve, 500));

  assert.equal(await app.legacyExists('a1', 'couple'), true);
  assert.deepEqual(app.removed, []);
  assert.deepEqual(blobs.names(), []);
});

test('migração: o documento antigo só sai depois de o Blob confirmar', async () => {
  await seedLegacy();
  const app = appFor('ana');

  assert.deepEqual(await app.sync.load('casal1', 'a1', ['couple']), { couple: OLD_PHOTO });
  await until(async () => !(await app.legacyExists('a1', 'couple')));

  assert.deepEqual(app.removed, [true]);
  assert.deepEqual(blobs.names(), ['fotos/casais/casal1/albuns/a1/couple.jpg']);
  // a outra pessoa do casal lê a mesma foto, agora do Blob
  assert.deepEqual(await appFor('leo').sync.load('casal1', 'a1', ['couple']), { couple: OLD_PHOTO });
});

test('foto tirada sem rede fica no aparelho e é enviada quando a rede volta, mesmo reabrindo o app', async () => {
  let online = false;
  const store = createMemoryStore();
  const first = appFor('ana', { store, online: () => online });

  assert.equal(await first.sync.save('casal1', 'a1', 'tickets', NEW_PHOTO), 'pendente');
  assert.equal(await first.sync.pendingCount(), 1);
  assert.deepEqual(blobs.names(), []);

  // "reabre o app": mesma fila do aparelho, agora com rede
  online = true;
  const second = appFor('ana', { store, online: () => online });
  await second.sync.flush();

  assert.equal(await second.sync.pendingCount(), 0);
  assert.deepEqual(blobs.names(), ['fotos/casais/casal1/albuns/a1/tickets.jpg']);
  assert.deepEqual(await appFor('leo').sync.load('casal1', 'a1', ['tickets']), { tickets: NEW_PHOTO });
});
