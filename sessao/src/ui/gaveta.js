// A gaveta do detalhe: as decisões do gesto ficam aqui, fora do DOM, para
// poderem ser testadas. Distâncias em px, tempos em ms, velocidades em px/ms.

const LIMIAR_INTENCAO = 4;     // abaixo disso ainda não dá para saber a direção do dedo
const VELOCIDADE_FECHA = 0.5;  // um "peteleco" para baixo fecha mesmo antes da metade
const VELOCIDADE_VOLTA = -0.3; // puxar de volta para cima devolve mesmo depois da metade
const RESISTENCIA_MAX = 40;    // quanto a gaveta deixa subir além de aberta

/**
 * O que fazer com um toque que começou na gaveta e já andou (dx, dy).
 * - "esperar": andou pouco, ainda não dá para saber
 * - "arrastar": a gaveta acompanha o dedo
 * - "soltar": o gesto é da rolagem do conteúdo ou de um carrossel, não da gaveta
 *
 * `naAlca`: começou na alça (ou fora da área que rola), então sempre arrasta.
 * `noTopo`: nada entre o dedo e a gaveta está rolado para baixo.
 */
export function decidirInicio({ dx, dy, naAlca, noTopo }) {
  if (Math.abs(dx) < LIMIAR_INTENCAO && Math.abs(dy) < LIMIAR_INTENCAO) return "esperar";
  if (Math.abs(dx) > Math.abs(dy)) return "soltar";
  if (naAlca) return "arrastar";
  if (dy < 0 || !noTopo) return "soltar";
  return "arrastar";
}

/** Para baixo a gaveta segue o dedo; para cima ela resiste, como um elástico. */
export function elastico(dy) {
  if (dy >= 0) return dy;
  // sempre anda menos que o dedo e nunca passa de RESISTENCIA_MAX
  return -RESISTENCIA_MAX * (1 - Math.exp(dy / 150));
}

/** Ao soltar: fecha se passou da metade ou se foi um peteleco para baixo; senão volta. */
export function decidirSoltura({ deslocamento, altura, velocidade }) {
  if (deslocamento <= 0) return "voltar";
  if (velocidade <= VELOCIDADE_VOLTA) return "voltar";
  if (velocidade >= VELOCIDADE_FECHA && deslocamento > 20) return "fechar";
  return deslocamento > altura / 2 ? "fechar" : "voltar";
}

/**
 * Velocidade do fim do gesto, a partir das amostras {t, y} dos últimos `janela` ms
 * antes de `agora`. Quem segura parado antes de soltar tem velocidade zero.
 */
export function velocidadeRecente(amostras, agora, janela = 100) {
  const recentes = amostras.filter(a => agora - a.t <= janela);
  if (recentes.length < 2) return 0;
  const a = recentes[0];
  const b = recentes[recentes.length - 1];
  const dt = b.t - a.t;
  return dt > 0 ? (b.y - a.y) / dt : 0;
}

/**
 * O que fazer com a tecla Tab dentro da gaveta.
 * - "livre": deixa o navegador andar (no painel lateral do computador o Tab pode sair)
 * - "primeiro" / "ultimo": prende o foco na gaveta (só no modo modal, no celular)
 * - "folha": não há nada focável, o foco fica no próprio painel
 */
export function decidirTab({ lateral, temItens, shift, dentro, noPrimeiro, noUltimo }) {
  if (lateral) return "livre";
  if (!temItens) return "folha";
  if (shift && (!dentro || noPrimeiro)) return "ultimo";
  if (!shift && (!dentro || noUltimo)) return "primeiro";
  return "livre";
}
