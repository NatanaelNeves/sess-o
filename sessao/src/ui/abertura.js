// O roteiro da abertura (Abertura.jsx), sem tela: quanto falta para a próxima fase.
//
//   espera a vinheta do estúdio (index.html) já parou e fica de capa: o app monta e tudo se pinta por trás; nada se mexe até sossegar
//   aneis  os círculos abrem do centro
//   lumi   ele sobe pelo buraco e dá tchau; fica por ali enquanto o app não estiver pronto
//   pisca  a piscada para quem está do outro lado
//   sai    ele se abaixa e a câmera atravessa os círculos até o app
export const SEGUINTE = { espera: "aneis", aneis: "lumi", lumi: "pisca", pisca: "sai", sai: null };

export const ANEIS = 7;
export const LOGO_MIN_MS = 450;     // dá para ler o nome do estúdio
export const ESPERA_MAX_MS = 2600; // o app não chegou: abre assim mesmo, e o Lumi espera por ele
export const SOSSEGO_MAX_MS = 4000; // chegou, mas o aparelho ainda engasga: vale segurar a capa mais um pouco
export const SEM_RIG_MS = 600;     // sem o Lumi articulado até aqui, entra com as poses do kit

/**
 * Milissegundos até mudar de fase, ou null se depende de algo que ainda não aconteceu.
 * - passou: há quanto tempo a fase atual começou
 * - pronto: o app já tem o que mostrar; lumi: o Lumi articulado carregou
 * - fluido: a tela já está respondendo sem engasgar (quandoFluir)
 * - pressa: a pessoa tocou na tela; calmo: prefers-reduced-motion
 */
export function esperaMs({ fase, passou = 0, pronto = false, lumi = false, fluido = false, pressa = false, calmo = false }) {
  const falta = ms => Math.max(0, ms - passou);
  if (fase === "espera") return falta(!pronto || !lumi ? ESPERA_MAX_MS : !fluido ? SOSSEGO_MAX_MS : pressa ? 0 : LOGO_MIN_MS);
  if (fase === "aneis") return falta(!lumi ? SEM_RIG_MS : calmo ? 0 : 500);
  if (fase === "lumi") return pronto ? falta(calmo ? 600 : pressa ? 250 : 1100) : null;
  if (fase === "pisca") return falta(620);
  return falta(calmo ? 260 : 760);
}

/**
 * Chama `pronto` quando a tela desenhou alguns quadros seguidos no ritmo: sinal de que o trabalho
 * pesado (montar o app, pintar pela primeira vez) passou.
 * 16 quadros cabem no tempo mínimo do logo; com menos, a trégua entre duas travadas passava por sossego.
 * A folga de 70 ms é de propósito: celular lento nunca anda a 60, e a travada de verdade passa de 200. Devolve como desistir.
 */
export function quandoFluir(pronto, { quadro = requestAnimationFrame, cancela = cancelAnimationFrame, seguidos = 16, ritmoMs = 70 } = {}) {
  let antes = null, bons = 0, id = quadro(function mede(agora) {
    bons = antes !== null && agora - antes <= ritmoMs ? bons + 1 : 0;
    antes = agora;
    if (bons >= seguidos) pronto(); else id = quadro(mede);
  });
  return () => cancela(id);
}
