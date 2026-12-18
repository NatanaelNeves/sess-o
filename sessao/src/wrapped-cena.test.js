// A linha do tempo de cada cena do Wrapped (modo filme): quanto dura, o que um toque faz,
// quando cada palavra aparece e onde caem as partículas. Sem React, para poder testar.
import test from "node:test";
import assert from "node:assert/strict";
import {
  DURACAO_CENA, CORTE_MS, duracaoDaCena, acaoDoAvancar, direcaoDoCorte, alvoDaNavegacao,
  indiceAposTrocaDeAno, atrasosEscalonados, progressoDaContagem, valorContado, formatarContagem,
  posterDaColagem, particulas, pipocas, tipoDeParticula,
} from "./wrapped-cena.js";

test("cada cena dura o que a direção de movimento manda", () => {
  assert.deepEqual(DURACAO_CENA, {
    estreia: 3400, numeros: 3200, clima: 3000, favorito: 3200,
    discordia: 3000, sintonia: 2800, momento: 3000, cartaz: 3400,
  });
  assert.equal(duracaoDaCena("numeros"), 3200);
  assert.equal(duracaoDaCena("nao-existe"), 3000);
  assert.equal(CORTE_MS, 520);
});

test("o primeiro toque pula para o fim da cena e o segundo avança", () => {
  assert.equal(acaoDoAvancar(false), "pular");
  assert.equal(acaoDoAvancar(true), "avancar");
});

test("a direção do corte segue a ordem das telas", () => {
  assert.equal(direcaoDoCorte(1, 2), "avanca");
  assert.equal(direcaoDoCorte(3, 2), "volta");
  assert.equal(direcaoDoCorte(2, 2), null);
});

test("navegar nunca passa dos extremos", () => {
  assert.equal(alvoDaNavegacao(0, -1, 5), 0);
  assert.equal(alvoDaNavegacao(4, 1, 5), 4);
  assert.equal(alvoDaNavegacao(2, 1, 5), 3);
  assert.equal(alvoDaNavegacao(2, -1, 5), 1);
});

test("trocar de ano repete a mesma tela, se o outro ano a tiver", () => {
  const a = ["estreia", "numeros", "clima", "favorito", "cartaz"];
  const b = ["estreia", "numeros", "cartaz"];
  assert.equal(indiceAposTrocaDeAno(a, 3, a), 3);
  assert.equal(indiceAposTrocaDeAno(a, 1, b), 1);
  assert.equal(indiceAposTrocaDeAno(a, 4, b), 2, "o cartaz muda de lugar, a tela é a mesma");
  assert.equal(indiceAposTrocaDeAno(a, 2, b), 0, "sem a tela no outro ano, volta para a estreia");
});

test("atrasos escalonados: cabem na janela e nunca passam do passo máximo", () => {
  assert.deepEqual(atrasosEscalonados({ n: 0, inicio: 100, fim: 900, duracao: 200, passoMax: 50 }), []);
  assert.deepEqual(atrasosEscalonados({ n: 1, inicio: 100, fim: 900, duracao: 200, passoMax: 50 }), [100]);
  const folgado = atrasosEscalonados({ n: 4, inicio: 1000, fim: 3000, duracao: 200, passoMax: 60 });
  assert.deepEqual(folgado, [1000, 1060, 1120, 1180]);
  // 20 palavras não cabem a 60 ms: o passo encolhe para a última terminar até o fim
  const apertado = atrasosEscalonados({ n: 20, inicio: 2000, fim: 3000, duracao: 200, passoMax: 60 });
  assert.equal(apertado.length, 20);
  assert.equal(apertado[0], 2000);
  assert.ok(apertado.at(-1) + 200 <= 3000, "a última palavra termina dentro da janela");
  for (let i = 1; i < apertado.length; i++) assert.ok(apertado[i] > apertado[i - 1], "ordem crescente");
});

test("atrasos escalonados: janela menor que a duração não vira número estranho", () => {
  const r = atrasosEscalonados({ n: 3, inicio: 500, fim: 600, duracao: 400, passoMax: 40 });
  assert.deepEqual(r, [500, 500, 500]);
});

test("a contagem usa a curva 1-(1-t)^4 entre o início e o fim", () => {
  const c = { inicio: 1400, duracao: 1500 };
  assert.equal(progressoDaContagem(0, c), 0);
  assert.equal(progressoDaContagem(1400, c), 0);
  assert.equal(progressoDaContagem(2900, c), 1);
  assert.equal(progressoDaContagem(5000, c), 1);
  assert.ok(Math.abs(progressoDaContagem(2150, c) - (1 - 0.5 ** 4)) < 1e-9);
  assert.equal(progressoDaContagem(-50, c), 0);
});

test("o valor contado arredonda no passo e chega exato ao final", () => {
  assert.equal(valorContado(42, 0), 0);
  assert.equal(valorContado(42, 1), 42);
  assert.equal(valorContado(42, 0.5), 21);
  assert.equal(valorContado(4.5, 1, 0.5), 4.5);
  assert.equal(valorContado(4.5, 0.55, 0.5), 2.5);
  assert.equal(valorContado(3, 0.4), 1);
});

test("a contagem aparece com vírgula, como o resto do app", () => {
  assert.equal(formatarContagem(4.5), "4,5");
  assert.equal(formatarContagem(12), "12");
  assert.equal(formatarContagem(0), "0");
});

test("cada pôster da colagem chega de um lado com a própria rotação", () => {
  const vistos = new Set();
  for (let i = 0; i < 12; i++) {
    const p = posterDaColagem(i);
    assert.ok(p.rx >= -25 && p.rx <= 25, `rotação ${p.rx}`);
    assert.ok(Math.abs(p.dx) >= 200 && Math.abs(p.dx) <= 400, `dx ${p.dx}`);
    assert.ok(Math.abs(p.dy) >= 200 && Math.abs(p.dy) <= 400, `dy ${p.dy}`);
    assert.deepEqual(posterDaColagem(i), p, "sempre o mesmo para o mesmo pôster");
    vistos.add(`${p.rx}|${p.dx}|${p.dy}`);
  }
  assert.ok(vistos.size >= 10, "não são todos iguais");
});

test("cada gênero tem a sua partícula, no máximo 16 por tela", () => {
  const tipos = ["romance", "drama", "comedia", "acao", "terror", "ficcao", "outros", "po"];
  for (const t of tipos) {
    const lista = particulas(t);
    assert.ok(lista.length >= 3 && lista.length <= 16, `${t}: ${lista.length}`);
    assert.deepEqual(particulas(t), lista, `${t}: sempre as mesmas posições`);
    for (const p of lista) {
      assert.ok(p.x >= 0 && p.x <= 100 && p.y >= 0 && p.y <= 100, `${t}: dentro da tela`);
      assert.ok(p.dur >= 2000 && p.dur <= 14000, `${t}: duração ${p.dur}`);
      assert.ok(p.atraso >= 0 && p.atraso <= p.dur, `${t}: atraso ${p.atraso}`);
    }
  }
  assert.equal(particulas("terror").length, 3, "terror são 3 manchas de névoa");
  assert.equal(particulas("romance").length, 12);
  assert.ok(particulas("romance").every(p => p.tam >= 10 && p.tam <= 16));
  assert.ok(particulas("acao").every(p => p.tam === 3 && p.dur === 2500));
  assert.ok(particulas("ficcao").every(p => p.tam >= 2 && p.tam <= 3 && p.dur >= 2000 && p.dur <= 4000));
  assert.ok(particulas("po").every(p => p.tam >= 2 && p.tam <= 4 && p.dur >= 6000 && p.dur <= 9000));
  assert.deepEqual(particulas("desconhecido"), particulas("outros"));
});

test("a família do gênero escolhe a partícula; o resto vira poeira", () => {
  assert.equal(tipoDeParticula("romance"), "romance");
  assert.equal(tipoDeParticula("terror"), "terror");
  assert.equal(tipoDeParticula("outros"), "outros");
  assert.equal(tipoDeParticula(undefined), "outros");
  assert.equal(tipoDeParticula("qualquer"), "outros");
});

test("são 16 pipocas, cada uma com o seu arco, e só sobem uma vez", () => {
  const lista = pipocas();
  assert.equal(lista.length, 16);
  assert.deepEqual(pipocas(), lista);
  for (const p of lista) {
    assert.ok(p.x >= 0 && p.x <= 100);
    assert.ok(p.alto >= 80, "sobe pelo menos 80 px");
    assert.ok(p.queda > p.alto * 0.3, "cai além do ponto de partida");
    assert.ok(Math.abs(p.dx) >= 30, "anda para o lado");
    assert.ok(p.dur >= 1200 && p.dur <= 1500, `duração ${p.dur}`);
    assert.ok(p.atraso >= 0 && p.atraso + p.dur <= 1500, "cada pipoca termina dentro da janela de 1,5 s");
  }
  assert.ok(new Set(lista.map(p => p.dx)).size > 8, "não vão todas para o mesmo lado");
});
