import test from "node:test";
import assert from "node:assert/strict";
import { relationshipDuration, relationshipLine, daysOnSessao, sessaoDaysLine, proximoMesversario, mesversarioLine } from "./coupleDates.js";

const now = new Date("2026-10-28T20:00:00");

test("relationship duration reads as relationship, not app usage", () => {
  assert.equal(relationshipLine("2025-03-10", now), "1 ano e 7 meses de relacionamento");
  assert.equal(relationshipDuration("2025-10-28", now), "1 ano");
  assert.equal(relationshipDuration("2026-10-20", now), "menos de um mês");
});

test("no relationship date means no relationship line", () => {
  assert.equal(relationshipLine(null, now), null);
  assert.equal(relationshipLine("2027-01-01", now), null);
});

test("days on Sessão count from the diary creation, never from the relationship", () => {
  assert.equal(daysOnSessao("2026-10-28T09:00:00.000Z", now), 0);
  assert.equal(sessaoDaysLine("2026-10-27T18:00:00", now), "1 dia de Sessão");
  assert.equal(sessaoDaysLine("2025-10-28T18:00:00", now), "365 dias de Sessão");
  assert.equal(sessaoDaysLine(undefined, now), "juntos no Sessão");
});

test("the next monthiversary counts the days and the months it will mark", () => {
  const hoje = new Date("2026-11-27T20:00:00");
  assert.deepEqual(proximoMesversario("2025-03-10", hoje), { meses: 21, dias: 13, hoje: false, aniversario: false });
  assert.equal(mesversarioLine(proximoMesversario("2025-03-10", hoje)), "13 dias para o mesversário de 21 meses");
});

test("on the day it is a monthiversary, and every twelve months an anniversary", () => {
  const hoje = new Date("2026-11-27T09:00:00");
  assert.deepEqual(proximoMesversario("2026-04-27", hoje), { meses: 7, dias: 0, hoje: true, aniversario: false });
  assert.equal(mesversarioLine(proximoMesversario("2026-04-27", hoje)), "Hoje é mesversário: 7 meses juntos");
  assert.deepEqual(proximoMesversario("2024-11-27", hoje), { meses: 24, dias: 0, hoje: true, aniversario: true });
  assert.equal(mesversarioLine(proximoMesversario("2024-11-27", hoje)), "Hoje faz 2 anos que vocês estão juntos");
  assert.equal(mesversarioLine(proximoMesversario("2025-11-28", hoje)), "Amanhã faz 1 ano que vocês estão juntos");
  assert.equal(mesversarioLine(proximoMesversario("2026-10-28", hoje)), "Amanhã é mesversário: 1 mês juntos");
});

test("whoever started on the 31st celebrates on the last day of shorter months", () => {
  assert.deepEqual(proximoMesversario("2025-01-31", new Date("2026-02-15T12:00:00")), { meses: 13, dias: 13, hoje: false, aniversario: false });
  assert.equal(proximoMesversario("2025-01-31", new Date("2026-02-28T12:00:00")).hoje, true);
});

test("no date, a future date or the very first day means no monthiversary yet", () => {
  const hoje = new Date("2026-11-27T12:00:00");
  assert.equal(proximoMesversario(null, hoje), null);
  assert.equal(proximoMesversario("2027-01-01", hoje), null);
  assert.equal(mesversarioLine(proximoMesversario("2026-11-27", hoje)), null);
});
