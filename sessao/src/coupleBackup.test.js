import { test } from "node:test";
import assert from "node:assert/strict";
import { backupOncePerDay } from "./coupleBackup.js";

function setup() {
  const flags = new Map();
  const sent = [];
  const storage = { getItem: key => flags.get(key) ?? null, setItem: (key, value) => flags.set(key, value) };
  const run = (coupleId, today, send = async data => sent.push(data)) =>
    backupOncePerDay({ coupleId, today, storage, collect: async () => ({ de: coupleId }), send });
  return { run, sent };
}

test("uma cópia por dia e por casal", async () => {
  const { run, sent } = setup();
  assert.equal(await run("c1", "2027-01-01"), true);
  assert.equal(await run("c1", "2027-01-01"), false);
  assert.equal(await run("c2", "2027-01-01"), true);
  assert.equal(await run("c1", "2027-01-02"), true);
  assert.equal(sent.length, 3);
});

test("se o envio falha, tenta de novo depois", async () => {
  const { run, sent } = setup();
  await assert.rejects(run("c1", "2027-01-01", async () => { throw new Error("rede"); }));
  assert.equal(await run("c1", "2027-01-01"), true);
  assert.equal(sent.length, 1);
});
