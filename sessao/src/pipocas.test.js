import test from "node:test";
import assert from "node:assert/strict";
import { chegouPrimeiro, contaDasPipocas, GANHOS, guardaRoupaDoCasal, precoDe, semanaDe, TETO_SEMANA, valorDaMemoria } from "./pipocas.js";
import { ITENS, item } from "./ui/claqui/catalogo.js";

const users = ["Ana", "Léo"];
const mem = (createdAt, extra = {}) => ({ id: createdAt, createdAt, ...extra });
const notas = { reviews: { Ana: { rating: 4 }, Léo: { rating: 5 } } };
const conta = (watched, mais = {}) => contaDasPipocas({ watched, users, conquistas: [], agora: Date.parse("2026-12-30T12:00:00Z"), ...mais });

test("uma memória vale o registro, a nota e a foto", () => {
  assert.equal(valorDaMemoria(mem("2026-12-29T20:00:00Z"), users), GANHOS.sessao);
  assert.equal(valorDaMemoria(mem("x", { reviews: { Ana: { rating: 0 } } }), users), GANHOS.sessao, "nota zero é sem nota");
  assert.equal(valorDaMemoria(mem("x", { ...notas, photos: { sala: true } }), users), 20);
  assert.equal(valorDaMemoria(mem("x", { photos: { sala: false } }), users), 10);
  const dela = mem("x", { reviews: { Ana: { rating: 4 } } });
  assert.equal(valorDaMemoria(dela, ["Ana"]), 15);
  assert.equal(valorDaMemoria(dela, users), 15, "o par entrar no diário não diminui o que ela já tinha");
});

test("a semana vai de segunda a domingo", () => {
  const s = d => semanaDe(Date.parse(d));
  assert.equal(s("2026-12-28T00:00:00-03:00"), s("2027-01-03T23:59:59-03:00"));
  assert.notEqual(s("2026-12-27T23:59:59-03:00"), s("2026-12-28T00:00:00-03:00"), "domingo à noite ainda é a semana que termina");
});

test("a semana tem teto, e a conquista não conta nele", () => {
  const dez = Array.from({ length: 10 }, (_, i) => mem(`2026-12-29T20:0${i}:00Z`, notas));
  assert.equal(conta(dez).ganho, TETO_SEMANA);
  assert.equal(conta(dez).semana, TETO_SEMANA);
  assert.equal(conta([...dez, mem("2026-12-15T20:00:00Z")]).ganho, TETO_SEMANA + 10, "outra semana soma à parte");
  assert.equal(conta(dez, { conquistas: [{ done: true }, { done: false }] }).ganho, TETO_SEMANA + 30);
  assert.equal(conta([mem("2026-12-15T20:00:00Z")]).semana, 0);
});

test("o saldo desconta as trocas e nunca fica negativo", () => {
  const w = [mem("2026-12-29T20:00:00Z", notas)];
  assert.deepEqual(conta(w, { compras: [{ id: "tela_azul", preco: 10 }] }), { ganho: 15, gasto: 10, saldo: 5, semana: 15 });
  assert.equal(conta([], { compras: [{ id: "tela_azul", preco: 30 }] }).saldo, 0);
  assert.equal(conta(w, { compras: [{ id: "x", preco: -500 }, { id: "y", preco: "9" }] }).saldo, 15, "preço estranho não vira pipoca");
  assert.equal(conta([{ id: "velha" }, { id: "velha2", date: "2025-01-02" }]).ganho, 20, "memória antiga sem createdAt também vale");
});

test("tudo que está à venda tem preço; grátis e presente, nunca", () => {
  for (const i of ITENS) {
    const p = precoDe(i);
    if (i.gratis || i.presente) assert.equal(p, null, i.id);
    else assert.ok(Number.isInteger(p) && p >= 30 && p <= 400, `${i.id}: ${p}`);
  }
});

test("o conjunto sai mais barato que as peças e desconta o que já é do casal", () => {
  const gala = item("conjunto_gala"), cheio = precoDe(gala);
  const soma = ["roupa_gala", "haste_ouro", "tela_rosa", "chapeu_cartola", "mao_coracao"].reduce((a, id) => a + precoDe(item(id)), 0);
  assert.ok(cheio < soma);
  assert.ok(precoDe(gala, ["roupa_gala"]) < cheio);
  assert.equal(precoDe(gala, ["roupa_gala", "haste_ouro", "tela_rosa", "chapeu_cartola", "mao_coracao"]), null);
});

test("a coleção Primeira fila é de quem criou o diário até março de 2027, e não se compra", () => {
  assert.ok(chegouPrimeiro({ createdAt: "2026-05-02T10:00:00Z" }));
  assert.ok(chegouPrimeiro({ name1: "Ana" }), "diário antigo, de antes de guardar a data");
  assert.equal(chegouPrimeiro({ createdAt: "2027-04-01T03:00:00.000Z" }), false);
  assert.equal(chegouPrimeiro(null), false);
  assert.deepEqual(guardaRoupaDoCasal({ createdAt: "2026-05-02T10:00:00Z" }, [{ id: "tela_azul" }]), ["conjunto_estreia", "tela_azul"]);
  assert.deepEqual(guardaRoupaDoCasal({ createdAt: "2028-01-01T10:00:00Z" }, [{ id: "conjunto_estreia" }, { id: "nao_existe" }]), []);
});
