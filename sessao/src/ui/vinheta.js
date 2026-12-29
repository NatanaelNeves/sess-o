// A vinheta da Dois Parafusos mora no index.html, para aparecer antes de o app baixar.
// Aqui fica só o acordo com ela: o app monta depois que ela para de se mexer (montar junto
// a fazia engasgar) e a abertura (Abertura.jsx) a recebe parada, como capa.
export const ESTUDIO_MS = 1340;   // a última animação da vinheta acaba aqui

export const vinheta = () => document.getElementById("vinheta");
export const tirarVinheta = () => vinheta()?.remove();

/** Quanto falta para ela parar. A primeira animação dela só termina quando ela vence: é o seu relógio. */
export function faltaDaVinheta() {
  const v = vinheta();
  if (!v || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return 0;
  return Math.max(0, ESTUDIO_MS - (v.getAnimations?.()[0]?.currentTime ?? 0));
}
