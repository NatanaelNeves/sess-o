// A pilha de avisos no padrão do Sonner: o aviso mais novo fica na frente e os
// anteriores se escondem atrás dele, um pouco acima e um pouco menores. Ao tocar
// ou passar o mouse a pilha se abre e cada aviso mostra a altura que tem.

export const VISIVEIS = 3;      // quantos avisos aparecem na pilha; o resto espera escondido
export const GAP = 10;          // espaço entre os avisos quando a pilha está aberta (px)
export const ESPIA = 12;        // quanto cada aviso de trás aparece acima do da frente (px)
export const ENCOLHE = 0.05;    // quanto cada aviso de trás diminui
export const SAIDA_MS = 320;    // tempo da animação de saída antes de o aviso sair da tela
export const ALTURA_PADRAO = 60;

// o arrasto para o lado dispensa quando passa da distância ou quando é um peteleco
export const ARRASTO_MIN = 45;  // px
export const PETELECO = 0.11;   // px/ms
export const PETELECO_MIN = 18; // px: um toque trêmulo não é peteleco

const DURACAO = { success: 4000, info: 4000, warning: 5000, warn: 5000, error: 6000 };
// o "desfazer" precisa de tempo para a pessoa ler, entender e alcançar o botão
export const DURACAO_DESFAZER = 6000;

export const duracaoDoAviso = ({ type, desfazer, duration } = {}) =>
  duration ?? (desfazer ? DURACAO_DESFAZER : DURACAO[type] ?? DURACAO.success);

// erro interrompe o leitor de tela; o resto espera a pessoa terminar o que está ouvindo
export const tomDoAviso = ({ type } = {}) => (type === "error" ? "assertive" : "polite");

export const dispensaPorArrasto = (dx, ms) => {
  const distancia = Math.abs(dx);
  if (distancia >= ARRASTO_MIN) return true;
  return distancia >= PETELECO_MIN && distancia / Math.max(ms, 1) > PETELECO;
};

// enquanto um aviso novo não foi medido, as contas usam a altura do anterior
const medidas = (ativos, alturas) => {
  const conhecida = ativos.map(a => alturas[a.id]).find(h => h > 0) ?? ALTURA_PADRAO;
  return id => (alturas[id] > 0 ? alturas[id] : conhecida);
};

/**
 * Posição de cada aviso. `ativos` vem do mais novo para o mais antigo; `alturas` é a
 * altura natural medida de cada um (id → px). Devolve id → { indice, frente, visivel,
 * y, escala, altura, z }, com `y` negativo porque a pilha cresce para cima. `altura`
 * fica vazia num aviso ainda sem medida: ele nasce na altura do próprio conteúdo.
 */
export function arrumarPilha(ativos, alturas, aberta) {
  const alturaDe = medidas(ativos, alturas);
  const frente = ativos.length ? alturaDe(ativos[0].id) : 0;
  const pos = {};
  let acima = 0;
  ativos.forEach((a, i) => {
    const propria = alturas[a.id] > 0 ? alturas[a.id] : undefined;
    pos[a.id] = {
      indice: i,
      frente: i === 0,
      visivel: i < VISIVEIS,
      z: ativos.length - i,
      ...(aberta || i === 0
        ? { y: 0 - acima, escala: 1, altura: propria }
        : { y: 0 - ESPIA * i, escala: 1 - ENCOLHE * i, altura: frente }),
    };
    acima += alturaDe(a.id) + GAP;
  });
  return pos;
}

/** Altura que a pilha ocupa na tela: é a área que mantém a pilha aberta sob o mouse. */
export function alturaDaPilha(ativos, alturas, aberta) {
  const alturaDe = medidas(ativos, alturas);
  const visiveis = ativos.slice(0, VISIVEIS);
  if (!visiveis.length) return 0;
  if (!aberta) return alturaDe(visiveis[0].id) + ESPIA * (visiveis.length - 1);
  return visiveis.reduce((soma, a) => soma + alturaDe(a.id), 0) + GAP * (visiveis.length - 1);
}
