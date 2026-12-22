import { test } from "node:test";
import assert from "node:assert/strict";
import { planAlbumSave } from "./albumPlan.js";

const kinds = ["couple", "tickets", "popcorn"];
const plan = over => planAlbumSave({ kinds, photos: {}, saved: {}, initialKinds: [], ...over });

test("foto que não carregou nunca é apagada", () => {
  // editar sem rede: a memória diz ter duas fotos, nenhuma chegou
  assert.deepEqual(plan({ initialKinds: ["couple", "tickets"] }),
    { saves: [], deletes: [], flags: { couple: true, tickets: true } });
});

test("só apaga o que a pessoa tirou", () => {
  assert.deepEqual(plan({ initialKinds: ["couple", "tickets"], saved: { couple: "a" }, photos: { couple: "a", tickets: null } }),
    { saves: [], deletes: ["tickets"], flags: { couple: true } });
});

test("grava só o que mudou", () => {
  assert.deepEqual(plan({ initialKinds: ["couple"], saved: { couple: "a" }, photos: { couple: "a", popcorn: "b" } }),
    { saves: ["popcorn"], deletes: [], flags: { couple: true, popcorn: true } });
});

test("tirar e escolher outra troca a foto, e tirar o que nunca foi guardado não apaga nada", () => {
  assert.deepEqual(plan({ initialKinds: ["couple"], saved: { couple: "a" }, photos: { couple: "novo" } }),
    { saves: ["couple"], deletes: [], flags: { couple: true } });
  assert.deepEqual(plan({ photos: { popcorn: null } }), { saves: [], deletes: [], flags: {} });
});
