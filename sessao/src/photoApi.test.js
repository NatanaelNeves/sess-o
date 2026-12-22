import { test } from "node:test";
import assert from "node:assert/strict";
import { createPhotoApi, isPermanent, PhotoApiError } from "./photoApi.js";

function setup(respond = () => Response.json({ photos: { couple: { url: "u", updatedAt: "d" } } })) {
  const calls = [];
  const api = createPhotoApi({
    baseUrl: "https://api.teste/",
    getToken: async () => "token-da-pessoa",
    fetchImpl: async (url, init) => { calls.push({ url, ...init }); return respond(); },
  });
  return { api, calls };
}

test("manda o token e usa as rotas do casal", async () => {
  const { api, calls } = setup();
  assert.deepEqual(await api.list("c1", "a1"), { couple: { url: "u", updatedAt: "d" } });
  await api.upload("c1", "a1", "couple", new Uint8Array([1]));
  await api.remove("c1", "a1", "couple");
  await api.removeCouple("c1");
  await api.backup("c1", { couple: {} });
  assert.deepEqual(calls.map(c => `${c.method} ${c.url}`), [
    "GET https://api.teste/v1/couples/c1/albums/a1/photos",
    "PUT https://api.teste/v1/couples/c1/albums/a1/photos/couple",
    "DELETE https://api.teste/v1/couples/c1/albums/a1/photos/couple",
    "DELETE https://api.teste/v1/couples/c1/data",
    "PUT https://api.teste/v1/couples/c1/backup",
  ]);
  assert.ok(calls.every(c => c.headers.Authorization === "Bearer token-da-pessoa"));
  assert.equal(calls[1].headers["Content-Type"], "image/jpeg");
  assert.equal(calls[4].headers["Content-Type"], "application/json");
});

test("o link de leitura é baixado sem o token", async () => {
  const { api, calls } = setup(() => new Response(new Uint8Array([7, 8])));
  assert.deepEqual([...await api.download("https://blob.teste/x?sas")], [7, 8]);
  assert.equal(calls[0].headers, undefined);
});

test("separa o que adianta tentar de novo do que não adianta", async () => {
  for (const status of [403, 413, 415, 400]) assert.ok(isPermanent(new PhotoApiError(status)), `${status}`);
  for (const status of [0, 401, 429, 500, 503]) assert.ok(!isPermanent(new PhotoApiError(status)), `${status}`);
  const { api } = setup(() => new Response("{}", { status: 503 }));
  await assert.rejects(api.list("c", "a"), error => error.status === 503);
  const offline = createPhotoApi({ baseUrl: "https://x", getToken: async () => "t", fetchImpl: async () => { throw new TypeError("sem rede"); } });
  await assert.rejects(offline.list("c", "a"), error => error.status === 0);
  const signedOut = createPhotoApi({ baseUrl: "https://x", getToken: async () => null, fetchImpl: async () => Response.json({}) });
  await assert.rejects(signedOut.list("c", "a"), error => error.status === 401);
});
