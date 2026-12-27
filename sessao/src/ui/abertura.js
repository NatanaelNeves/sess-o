// O roteiro da abertura (Abertura.jsx), sem tela: quanto falta para a próxima fase.
//
//   aneis  os círculos abrem do centro; espera o Lumi articulado carregar, mas não muito
//   lumi   ele sobe pelo buraco e dá tchau; fica por ali enquanto o app não estiver pronto
//   pisca  a piscada para quem está do outro lado
//   sai    ele se abaixa e a câmera atravessa os círculos até o app
export const SEGUINTE = { aneis: "lumi", lumi: "pisca", pisca: "sai", sai: null };

export const ANEIS = 7;
export const SEM_RIG_MS = 1200;   // passou disso, entra com as poses do kit

/**
 * Milissegundos até mudar de fase, ou null se depende de algo que ainda não aconteceu.
 * - passou: há quanto tempo a fase atual começou
 * - pronto: o app já tem o que mostrar; lumi: o Lumi articulado carregou
 * - pressa: a pessoa tocou na tela; calmo: prefers-reduced-motion
 */
export function esperaMs({ fase, passou = 0, pronto = false, lumi = false, pressa = false, calmo = false }) {
  const falta = ms => Math.max(0, ms - passou);
  if (fase === "aneis") return falta(!lumi ? SEM_RIG_MS : calmo ? 0 : 500);
  if (fase === "lumi") return pronto ? falta(calmo ? 600 : pressa ? 250 : 1100) : null;
  if (fase === "pisca") return falta(620);
  return falta(calmo ? 260 : 760);
}
