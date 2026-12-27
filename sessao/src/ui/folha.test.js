import test from "node:test";
import assert from "node:assert/strict";
import { folhaDeContato, sessoesPorPoltrona, poltronasAcesas, vistosNaTemporada, colunasDaTira, anuncioDaSessao, lampadasAcesas, lampadasDaMoldura, proximosDias } from "./cena/folha.js";

const LARGURA = { alto: 1, largo: 2, cheio: 3 };

test("a folha de contato fecha todas as linhas de três colunas, sem buraco", () => {
  for (let n = 1; n <= 40; n++) {
    let coluna = 0;
    for (const forma of folhaDeContato(n)) {
      assert.ok(coluna + LARGURA[forma] <= 3, `mês com ${n}: a linha estourou`);
      coluna = (coluna + LARGURA[forma]) % 3;
    }
    assert.equal(coluna, 0, `mês com ${n}: sobrou espaço`);
  }
});

test("a folha tem uma posição por sessão, e mês vazio não quebra", () => {
  for (let n = 0; n <= 40; n++) assert.equal(folhaDeContato(n).length, n);
});

test("o mês mais cheio cabe nas fileiras e nenhum mês com sessão fica apagado", () => {
  for (let maior = 1; maior <= 60; maior++) {
    const por = sessoesPorPoltrona(maior, 6);
    for (let n = 1; n <= maior; n++) {
      const acesas = poltronasAcesas(n, por);
      assert.ok(acesas >= 1 && acesas <= 6, `${n} de ${maior}: ${acesas}`);
    }
  }
  assert.equal(poltronasAcesas(0, 1), 0);
});

test("a tira acende as temporadas passadas inteiras, a atual até o marcador e as próximas não", () => {
  const marcador = { season: 2, episode: 4 };
  assert.equal(vistosNaTemporada(1, 9, marcador), 9);
  assert.equal(vistosNaTemporada(2, 7, marcador), 4);
  assert.equal(vistosNaTemporada(3, 8, marcador), 0);
  assert.equal(vistosNaTemporada(2, 3, marcador), 3); // o catálogo encolheu a temporada
  assert.equal(vistosNaTemporada(1, 9, null), 0);
});

test("a tira nunca passa de 14 quadros por linha", () => {
  for (let n = 1; n <= 200; n++) {
    const c = colunasDaTira(n);
    assert.ok(c >= 1 && c <= 14, `${n}: ${c}`);
  }
  assert.equal(colunasDaTira(7), 7);
  assert.equal(colunasDaTira(24), 12);
});

test("as lâmpadas da moldura acendem de baixo para cima, conforme a vontade", () => {
  const l = lampadasDaMoldura(5, 8);
  assert.equal(l.length, 26);
  assert.ok(l.every((p, i) => i === 0 || p.y <= l[i - 1].y));
  assert.deepEqual([0, 1, 2, 3, 9].map(n => lampadasAcesas(26, n)), [0, 9, 17, 26, 26]);
});

test("os próximos dias seguem o relógio do aparelho, mesmo tarde da noite e na virada do ano", () => {
  const dias = proximosDias(new Date(2026, 11, 30, 23, 50), 4);
  assert.deepEqual(dias.map(d => d.iso), ["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]);
  assert.deepEqual(dias.map(d => d.rotulo), ["Hoje", "Amanhã", "sex", "sáb"]);
});

test("o letreiro anuncia a sessão por extenso e fica quieto sem data", () => {
  assert.equal(anuncioDaSessao("2026-12-27", "21:10"), "Domingo, 27 de dezembro, às 21:10");
  assert.equal(anuncioDaSessao("2026-12-27", ""), "Domingo, 27 de dezembro");
  assert.equal(anuncioDaSessao("", "21:10"), "");
});
