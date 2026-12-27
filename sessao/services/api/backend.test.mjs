import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHandler, saoPauloDate } from './backend.mjs';
import {
  ORIGIN, PROJECT_ID, call, createFakeFirestore, createMemoryBlobStore, jpeg, keySet, makeToken,
} from './testSupport.mjs';

const couples = {
  'casal-ab': { uid1: 'alice', uid2: 'bob', name1: 'Alice', inviteCode: 'ABC123' },
  'casal-c': { uid1: 'carla', uid2: null, name1: 'Carla' },
};

const env = {
  FIREBASE_PROJECT_ID: PROJECT_ID,
  STORAGE_ACCOUNT_NAME: 'conta',
  ALLOWED_ORIGINS: `${ORIGIN},https://localhost,capacitor://localhost`,
};

function setup({ limit, today } = {}) {
  const firestore = createFakeFirestore(couples);
  const blobStore = createMemoryBlobStore();
  const handler = createHandler({ env, fetchImpl: firestore.fetchImpl, keySet, blobStore, limit, today });
  return { firestore, blobStore, handler };
}

const auth = async (uid, extra = {}) => ({ authorization: `Bearer ${await makeToken(uid)}`, ...extra });
const PHOTO = '/v1/couples/casal-ab/albums/alb1/photos/couple';
const ALBUM = '/v1/couples/casal-ab/albums/alb1/photos';
const DATA = '/v1/couples/casal-ab/data';
const BACKUP = '/v1/couples/casal-ab/backup';

const putPhoto = async (handler, uid = 'alice', { url = PHOTO, body = jpeg(), type = 'image/jpeg' } = {}) =>
  call(handler, { method: 'PUT', url, headers: await auth(uid, { 'content-type': type }), body });

const backupBody = JSON.stringify({
  couple: { uid1: 'alice', inviteCode: 'ABC123', name1: 'Alice' },
  watched: [{ id: 'w1', title: 'Filme' }], watchlist: [], sugestoes: [],
});
const putBackup = async (handler, uid = 'alice', body = backupBody) =>
  call(handler, { method: 'PUT', url: BACKUP, headers: await auth(uid, { 'content-type': 'application/json' }), body });

test('health responde sem login', async () => {
  const { handler } = setup();
  const res = await call(handler, { url: '/health' });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { status: 'ready' });
});

test('sem configuração, health diz e o resto responde 503', async () => {
  const handler = createHandler({ env: {}, blobStore: createMemoryBlobStore() });
  assert.deepEqual((await call(handler, { url: '/health' })).body, { status: 'unconfigured' });
  assert.equal((await call(handler, { url: ALBUM, headers: await auth('alice') })).status, 503);
});

const everyRoute = [
  ['PUT', PHOTO, { 'content-type': 'image/jpeg' }, jpeg()],
  ['GET', ALBUM],
  ['DELETE', PHOTO],
  ['DELETE', DATA],
  ['PUT', BACKUP, { 'content-type': 'application/json' }, backupBody],
];

test('todas as rotas exigem token válido', async () => {
  const { handler, firestore } = setup();
  const bad = [
    {},
    { authorization: 'Bearer nada' },
    { authorization: `Bearer ${await makeToken('alice', { signWithOtherKey: true })}` },
    { authorization: `Bearer ${await makeToken('alice', { project: 'outro-projeto' })}` },
    { authorization: `Bearer ${await makeToken('alice', { expiresIn: -60 })}` },
  ];
  for (const [method, url, headers, body] of everyRoute) {
    for (const authorization of bad) {
      const res = await call(handler, { method, url, headers: { ...headers, ...authorization }, body });
      assert.equal(res.status, 401, `${method} ${url} ${authorization.authorization ?? 'sem token'}`);
    }
  }
  assert.equal(firestore.calls.length, 0);
});

test('outro casal recebe 403 em todas as rotas e nada muda', async () => {
  const { handler, blobStore } = setup();
  assert.equal((await putPhoto(handler)).status, 200);
  await putBackup(handler);
  const before = blobStore.names();
  for (const [method, url, headers, body] of everyRoute) {
    const res = await call(handler, { method, url, headers: await auth('carla', headers), body });
    assert.equal(res.status, 403, `${method} ${url}`);
  }
  assert.deepEqual(blobStore.names(), before);
});

test('o Firestore é lido com o token da própria pessoa', async () => {
  const { handler, firestore } = setup();
  const headers = await auth('bob');
  await call(handler, { url: ALBUM, headers });
  assert.deepEqual(firestore.calls, [{ method: 'GET', path: 'couples/casal-ab', authorization: headers.authorization }]);
});

test('casal que não existe responde 403 e Firestore fora responde 503', async () => {
  const { handler, firestore } = setup();
  const headers = await auth('alice');
  assert.equal((await call(handler, { url: '/v1/couples/nao-existe/albums/a/photos', headers })).status, 403);
  firestore.state.down = true;
  assert.equal((await call(handler, { url: ALBUM, headers })).status, 503);
});

test('guarda a foto no caminho do casal e devolve links de leitura', async () => {
  const { handler, blobStore } = setup();
  const saved = await putPhoto(handler);
  assert.equal(saved.status, 200);
  assert.ok(saved.body.updatedAt);
  assert.deepEqual(blobStore.names(), ['fotos/casais/casal-ab/albuns/alb1/couple.jpg']);
  assert.equal(blobStore.blobs.get('fotos/casais/casal-ab/albuns/alb1/couple.jpg').contentType, 'image/jpeg');

  const list = await call(handler, { url: ALBUM, headers: await auth('bob') });
  assert.equal(list.status, 200);
  assert.deepEqual(Object.keys(list.body.photos), ['couple']);
  assert.match(list.body.photos.couple.url, /casais\/casal-ab\/albuns\/alb1\/couple\.jpg\?/);
  assert.equal(list.body.photos.couple.updatedAt, saved.body.updatedAt);
});

test('o álbum não mistura outro álbum com nome parecido', async () => {
  const { handler } = setup();
  await putPhoto(handler, 'alice', { url: '/v1/couples/casal-ab/albums/alb10/photos/tickets' });
  const list = await call(handler, { url: ALBUM, headers: await auth('alice') });
  assert.deepEqual(list.body.photos, {});
});

test('recusa o que não é JPEG, o que passa de 1,5 MB e tipo de foto desconhecido', async () => {
  const { handler, blobStore } = setup();
  assert.equal((await putPhoto(handler, 'alice', { type: 'image/png' })).status, 415);
  assert.equal((await putPhoto(handler, 'alice', { body: Buffer.from('<html>oi</html>') })).status, 415);
  assert.equal((await putPhoto(handler, 'alice', { body: jpeg(1.5 * 1024 * 1024 + 1) })).status, 413);
  assert.equal((await putPhoto(handler, 'alice', { url: '/v1/couples/casal-ab/albums/alb1/photos/outra' })).status, 404);
  assert.equal((await putPhoto(handler, 'alice', { url: '/v1/couples/casal-ab/albums/..%2F..%2Fx/photos/couple' })).status, 400);
  assert.deepEqual(blobStore.names(), []);
  assert.equal((await putPhoto(handler, 'alice', { body: jpeg(1.5 * 1024 * 1024) })).status, 200);
});

test('para de ler o corpo assim que passa do limite', async () => {
  const { handler } = setup();
  let read = 0;
  const chunks = (function* () {
    for (let i = 0; i < 100; i += 1) { read += 1; yield jpeg(256 * 1024); }
  })();
  const res = await call(handler, { method: 'PUT', url: PHOTO, headers: await auth('alice', { 'content-type': 'image/jpeg' }), chunks });
  assert.equal(res.status, 413);
  assert.ok(read <= 7, `leu ${read} pedaços`);
});

test('apaga uma foto, e apagar de novo não é erro', async () => {
  const { handler, blobStore } = setup();
  await putPhoto(handler);
  for (const deleted of [true, false]) {
    const res = await call(handler, { method: 'DELETE', url: PHOTO, headers: await auth('alice') });
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { deleted });
  }
  assert.deepEqual(blobStore.names(), []);
});

test('apagar tudo do casal leva fotos e cópias, e só as dele', async () => {
  const { handler, blobStore } = setup();
  await putPhoto(handler);
  await putPhoto(handler, 'alice', { url: '/v1/couples/casal-ab/albums/alb2/photos/popcorn' });
  await putBackup(handler);
  await putPhoto(handler, 'carla', { url: '/v1/couples/casal-c/albums/alb9/photos/couple' });
  const res = await call(handler, { method: 'DELETE', url: DATA, headers: await auth('alice') });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { deleted: 3 });
  assert.deepEqual(blobStore.names(), ['fotos/casais/casal-c/albuns/alb9/couple.jpg']);
});

test('uma cópia de segurança por dia, sem o código de convite', async () => {
  const { handler, blobStore } = setup({ today: () => Date.parse('2027-03-02T01:30:00Z') });
  const first = await putBackup(handler);
  assert.deepEqual(first.body, { saved: true, date: '2027-03-01' });
  const second = await putBackup(handler, 'bob', backupBody.replace('Filme', 'Outro'));
  assert.deepEqual(second.body, { saved: false, date: '2027-03-01' });
  assert.deepEqual(blobStore.names(), ['backups/casais/casal-ab/2027-03-01.json']);
  const stored = JSON.parse(blobStore.blobs.get('backups/casais/casal-ab/2027-03-01.json').data);
  assert.equal(stored.watched[0].title, 'Filme');
  assert.equal(stored.couple.inviteCode, undefined);
  assert.equal(stored.couple.name1, 'Alice');
});

test('o dia da cópia é o de São Paulo', () => {
  assert.equal(saoPauloDate(Date.parse('2027-03-02T01:30:00Z')), '2027-03-01');
  assert.equal(saoPauloDate(Date.parse('2027-03-02T03:30:00Z')), '2027-03-02');
});

test('cópia de segurança inválida ou grande demais é recusada', async () => {
  const { handler, blobStore } = setup();
  assert.equal((await putBackup(handler, 'alice', '{"couple":')).status, 400);
  assert.equal((await putBackup(handler, 'alice', '[]')).status, 400);
  assert.equal((await putBackup(handler, 'alice', JSON.stringify({ couple: {}, watched: 'x', watchlist: [], sugestoes: [] }))).status, 400);
  const huge = JSON.stringify({ couple: {}, watched: ['x'.repeat(5 * 1024 * 1024)], watchlist: [], sugestoes: [] });
  assert.equal((await putBackup(handler, 'alice', huge)).status, 413);
  assert.deepEqual(blobStore.names(), []);
});

test('CORS só para as origens do app', async () => {
  const { handler } = setup();
  for (const origin of [ORIGIN, 'https://localhost', 'capacitor://localhost']) {
    const res = await call(handler, { method: 'OPTIONS', url: PHOTO, headers: { origin } });
    assert.equal(res.status, 204);
    assert.equal(res.headers['Access-Control-Allow-Origin'], origin);
    assert.match(res.headers['Access-Control-Allow-Methods'], /PUT/);
    assert.match(res.headers['Access-Control-Allow-Methods'], /DELETE/);
  }
  const blocked = await call(handler, { url: ALBUM, headers: await auth('alice', { origin: 'https://mau.exemplo' }) });
  assert.equal(blocked.status, 403);
  assert.equal(blocked.headers['Access-Control-Allow-Origin'], undefined);
});

test('limite por pessoa contra laço', async () => {
  const { handler } = setup({ limit: 3 });
  const headers = await auth('alice');
  for (let i = 0; i < 3; i += 1) assert.equal((await call(handler, { url: ALBUM, headers })).status, 200);
  const res = await call(handler, { url: ALBUM, headers });
  assert.equal(res.status, 429);
  assert.ok(Number(res.headers['Retry-After']) > 0);
  assert.equal((await call(handler, { url: ALBUM, headers: await auth('bob') })).status, 200);
});

test('falha do armazenamento vira 503 sem vazar detalhe', async () => {
  const blobStore = createMemoryBlobStore();
  blobStore.put = async () => { throw new Error('segredo interno'); };
  const handler = createHandler({ env, fetchImpl: createFakeFirestore(couples).fetchImpl, keySet, blobStore, log: () => {} });
  const res = await putPhoto(handler);
  assert.equal(res.status, 503);
  assert.doesNotMatch(JSON.stringify(res.body), /segredo/);
});
