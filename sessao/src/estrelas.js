// A nota do casal é dada em estrelas, de meia em meia, de 0 a 5. Esta é a única
// escala do app: o que se dá é o que se vê (antes a tela multiplicava por 2 e
// mostrava "8,0", e ninguém sabia quantas estrelas aquilo era).

const limitar = v => (Number.isFinite(v) ? Math.min(5, Math.max(0, v)) : 0);

// opção para a média do casal: 1 casa decimal (4,75 vira "4,8", 4,31 vira "4,3")
export const MEDIA_CASAL = { casas: 1 };

// "4", "4,5", "4,25": a média dos dois pode cair entre as meias estrelas.
// `casas` limita as casas decimais (a média do casal usa 1: 4,75 vira "4,8");
// sem `casas` mantém até 2. Zeros à direita nunca aparecem ("4", não "4,0").
export function notaEstrelas(v, { casas = 2 } = {}) {
  const fator = 10 ** casas;
  const n = Math.round(limitar(Number(v)) * fator) / fator;
  return String(n).replace(".", ",");
}

// cada uma das 5 estrelas: cheia, meia ou vazia (média quebrada vai para a meia mais próxima)
export function estrelasDaNota(v) {
  const metades = Math.round(limitar(Number(v)) * 2);
  return [0, 1, 2, 3, 4].map(i => (metades >= (i + 1) * 2 ? "cheia" : metades === i * 2 + 1 ? "meia" : "vazia"));
}

// "★★★★½" para o que não é tela (texto do relatório)
export function estrelasEmTexto(v) {
  const metades = Math.round(limitar(Number(v)) * 2);
  return "★".repeat(Math.floor(metades / 2)) + (metades % 2 ? "½" : "");
}

// o que o toque na estrela `indice` (1 a 5) grava: a metade esquerda é meia estrela;
// tocar de novo na nota que já está dada tira a nota
export function valorDoToque(indice, metadeEsquerda, atual) {
  const novo = metadeEsquerda ? indice - 0.5 : indice;
  return novo === atual ? 0 : novo;
}

// seta do teclado: meia estrela para cada lado
export function passoDaNota(atual, direcao) {
  return limitar(limitar(Number(atual)) + (direcao > 0 ? 0.5 : -0.5));
}

export function textoDaNota(v, opcoes) {
  return limitar(Number(v)) > 0 ? `${notaEstrelas(v, opcoes)} de 5 estrelas` : "sem nota";
}

// ---- nota de fora do app (TMDB, de 0 a 10) ----
// Não é estrela e não é a escala do casal: aparece como texto, "TMDB 8,3", com vírgula.
export function notaExterna(v) {
  const n = typeof v === "number" ? v : parseFloat(v);
  return Number.isFinite(n) && n > 0 ? n.toFixed(1).replace(".", ",") : "";
}

export function textoNotaExterna(fonte, v) {
  const nota = notaExterna(v);
  return nota ? `${fonte} ${nota}` : "";
}

// ---- arrastar o dedo sobre as estrelas ----
// `x` é a posição do dedo desde a borda esquerda das 5 estrelas, `largura` a largura delas.
// Cada estrela tem duas metades; passar das pontas fica na primeira ou na última.
export function valorDaPosicao(x, largura) {
  if (!(largura > 0)) return 0;
  const metades = Math.min(10, Math.max(1, Math.ceil(x / (largura / 10))));
  return metades / 2;
}
