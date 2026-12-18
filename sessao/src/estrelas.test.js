import test from "node:test";
import assert from "node:assert/strict";
import { notaEstrelas, estrelasDaNota, estrelasEmTexto, valorDoToque, passoDaNota, textoDaNota, MEDIA_CASAL, notaExterna, textoNotaExterna, valorDaPosicao } from "./estrelas.js";

test("a nota aparece na mesma escala em que foi dada: de 0 a 5 estrelas", () => {
  assert.equal(notaEstrelas(4), "4");
  assert.equal(notaEstrelas(4.5), "4,5");
  assert.equal(notaEstrelas(0.5), "0,5");
  assert.equal(notaEstrelas(5), "5");
});

test("a média dos dois mantém o que existe, sem arredondar para o lado errado", () => {
  assert.equal(notaEstrelas((4 + 4.5) / 2), "4,25");
  assert.equal(notaEstrelas((3.5 + 4) / 2), "3,75");
  assert.equal(notaEstrelas(4.333333), "4,33");
});

test("média do casal com 1 casa: 4,75 vira 4,8 e 4,31 vira 4,3", () => {
  const c1 = { casas: 1 };
  assert.equal(notaEstrelas(4.75, c1), "4,8");
  assert.equal(notaEstrelas(4.31, c1), "4,3");
  assert.equal(notaEstrelas((4 + 4.5) / 2, c1), "4,3");
  assert.equal(notaEstrelas((3.5 + 4) / 2, c1), "3,8");
});

test("com 1 casa, nota inteira e meia estrela ficam como estavam", () => {
  const c1 = { casas: 1 };
  assert.equal(notaEstrelas(4, c1), "4");
  assert.equal(notaEstrelas(5, c1), "5");
  assert.equal(notaEstrelas(4.5, c1), "4,5");
  assert.equal(notaEstrelas(0.5, c1), "0,5");
  assert.equal(notaEstrelas(0, c1), "0");
  assert.equal(notaEstrelas(undefined, c1), "0");
});

test("MEDIA_CASAL é a opção de 1 casa usada nas telas", () => {
  assert.equal(notaEstrelas(4.75, MEDIA_CASAL), "4,8");
  assert.equal(notaEstrelas(4.31, MEDIA_CASAL), "4,3");
  assert.equal(notaEstrelas(4.5, MEDIA_CASAL), "4,5");
});

test("com 1 casa, o texto da nota usa o mesmo arredondamento", () => {
  assert.equal(textoDaNota(4.75, { casas: 1 }), "4,8 de 5 estrelas");
  assert.equal(textoDaNota(4.5, { casas: 1 }), "4,5 de 5 estrelas");
  assert.equal(textoDaNota(0, { casas: 1 }), "sem nota");
});

test("sem nota, não inventa número", () => {
  assert.equal(notaEstrelas(0), "0");
  assert.equal(notaEstrelas(undefined), "0");
  assert.equal(notaEstrelas(null), "0");
});

test("cada estrela sai cheia, meia ou vazia", () => {
  assert.deepEqual(estrelasDaNota(3), ["cheia", "cheia", "cheia", "vazia", "vazia"]);
  assert.deepEqual(estrelasDaNota(3.5), ["cheia", "cheia", "cheia", "meia", "vazia"]);
  assert.deepEqual(estrelasDaNota(0.5), ["meia", "vazia", "vazia", "vazia", "vazia"]);
  assert.deepEqual(estrelasDaNota(5), ["cheia", "cheia", "cheia", "cheia", "cheia"]);
  assert.deepEqual(estrelasDaNota(0), ["vazia", "vazia", "vazia", "vazia", "vazia"]);
});

test("uma média quebrada desenha a meia estrela mais próxima", () => {
  assert.deepEqual(estrelasDaNota(4.25), ["cheia", "cheia", "cheia", "cheia", "meia"]);
  assert.deepEqual(estrelasDaNota(4.1), ["cheia", "cheia", "cheia", "cheia", "vazia"]);
  assert.deepEqual(estrelasDaNota(4.8), ["cheia", "cheia", "cheia", "cheia", "cheia"]);
});

test("nota fora da régua não quebra a tela", () => {
  assert.deepEqual(estrelasDaNota(9), ["cheia", "cheia", "cheia", "cheia", "cheia"]);
  assert.deepEqual(estrelasDaNota(-2), ["vazia", "vazia", "vazia", "vazia", "vazia"]);
  assert.deepEqual(estrelasDaNota(NaN), ["vazia", "vazia", "vazia", "vazia", "vazia"]);
});

test("tocar na metade esquerda da estrela dá meia estrela; na direita, a estrela inteira", () => {
  assert.equal(valorDoToque(3, true, 0), 2.5);
  assert.equal(valorDoToque(3, false, 0), 3);
  assert.equal(valorDoToque(1, true, 0), 0.5);
});

test("tocar de novo na mesma nota tira a nota", () => {
  assert.equal(valorDoToque(3, false, 3), 0);
  assert.equal(valorDoToque(3, true, 2.5), 0);
});

test("o teclado anda de meia em meia estrela, dentro de 0 a 5", () => {
  assert.equal(passoDaNota(3, 1), 3.5);
  assert.equal(passoDaNota(3, -1), 2.5);
  assert.equal(passoDaNota(5, 1), 5);
  assert.equal(passoDaNota(0, -1), 0);
  assert.equal(passoDaNota(0.5, -1), 0);
});

test("em texto, as estrelas e a meia estrela", () => {
  assert.equal(estrelasEmTexto(4), "★★★★");
  assert.equal(estrelasEmTexto(4.5), "★★★★½");
  assert.equal(estrelasEmTexto(0.5), "½");
  assert.equal(estrelasEmTexto(0), "");
});

test("a frase para leitor de tela diz quantas estrelas", () => {
  assert.equal(textoDaNota(4.5), "4,5 de 5 estrelas");
  assert.equal(textoDaNota(0), "sem nota");
});

// ---- T1: a nota de fora (TMDB, 0 a 10) nunca se confunde com a do casal (0 a 5) ----

test("a nota externa usa vírgula e uma casa, venha como texto da API ou como número", () => {
  assert.equal(notaExterna("8.3"), "8,3");
  assert.equal(notaExterna(8.34), "8,3");
  assert.equal(notaExterna(7), "7,0");
  assert.equal(notaExterna("7.96"), "8,0");
});

test("sem nota válida a nota externa não aparece", () => {
  assert.equal(notaExterna(null), "");
  assert.equal(notaExterna(undefined), "");
  assert.equal(notaExterna(""), "");
  assert.equal(notaExterna("abc"), "");
  assert.equal(notaExterna(0), "");
});

test("o texto da nota externa traz a fonte e nunca uma estrela", () => {
  assert.equal(textoNotaExterna("TMDB", "8.3"), "TMDB 8,3");
  assert.equal(textoNotaExterna("TMDB", 7.6), "TMDB 7,6");
  assert.equal(textoNotaExterna("TMDB", null), "");
  assert.ok(!textoNotaExterna("TMDB", 9).includes("★"));
});

// ---- T3: arrastar o dedo sobre as 5 estrelas (cada uma com 44 px) ----
test("a posição do dedo vira a nota, de meia em meia estrela", () => {
  const L = 220; // 5 estrelas de 44 px
  assert.equal(valorDaPosicao(0, L), 0.5);
  assert.equal(valorDaPosicao(21, L), 0.5);
  assert.equal(valorDaPosicao(23, L), 1);
  assert.equal(valorDaPosicao(44, L), 1);
  assert.equal(valorDaPosicao(45, L), 1.5);
  assert.equal(valorDaPosicao(100, L), 2.5);
  assert.equal(valorDaPosicao(219, L), 5);
});

test("o dedo que passa das pontas fica na primeira ou na última meia estrela", () => {
  assert.equal(valorDaPosicao(-30, 220), 0.5);
  assert.equal(valorDaPosicao(400, 220), 5);
  assert.equal(valorDaPosicao(10, 0), 0);
});

test("arrastar de uma ponta à outra passa por todas as meias estrelas", () => {
  const vistos = [];
  for (let x = 0; x <= 220; x += 2) {
    const v = valorDaPosicao(x, 220);
    if (vistos.at(-1) !== v) vistos.push(v);
  }
  assert.deepEqual(vistos, [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5]);
});

test("escolher 3,5 com o polegar: o centro de cada meia dá a nota certa", () => {
  // meia estrela = 22 px; o centro da meia de 3,5 está em 3*44 + 11
  assert.equal(valorDaPosicao(3 * 44 + 11, 220), 3.5);
  for (let m = 1; m <= 10; m++) assert.equal(valorDaPosicao((m - 1) * 22 + 11, 220), m / 2);
});
