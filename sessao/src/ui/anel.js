// Um círculo da abertura, pintado uma vez só num canvas pequeno. Em CSS cada um virava dezenas de
// blocos na resolução cheia do celular, com degradê e sombra borrada, e a primeira abertura engasgava.
export const SOMBRA_PX = 26;   // quanto a sombra passa da borda (o mesmo valor está em abertura.css)
const LADO_MAX = 1400;

/** Pixels do canvas por pixel da tela: nítido o bastante, sem gastar a memória da placa de vídeo. */
export const nitidez = (lado, dpr = 1) => Math.min(dpr, 1.5, LADO_MAX / lado);

export function pintarAnel(cv, dpr = window.devicePixelRatio || 1) {
  const lado = cv.offsetWidth;
  if (!lado) return;
  const estilo = getComputedStyle(cv), cor = nome => estilo.getPropertyValue(nome).trim();
  const k = nitidez(lado, dpr), meio = lado / 2, raio = meio - SOMBRA_PX, faixa = cv.parentElement.querySelector(".abertura__regua").offsetWidth;
  cv.width = cv.height = Math.round(lado * k);
  const x = cv.getContext("2d");
  if (!x) return;
  x.scale(cv.width / lado, cv.width / lado);
  const disco = (r, tinta) => { x.fillStyle = tinta; x.beginPath(); x.arc(meio, meio, r, 0, 7); x.fill(); };
  const degrade = (de, ate, ...paradas) => { const g = x.createRadialGradient(meio, meio, de, meio, meio, ate); paradas.forEach(([p, c]) => g.addColorStop(p, c)); return g; };
  disco(meio, degrade(raio - 1, meio, [0, "rgb(0 0 0 / 0.26)"], [0.35, "rgb(0 0 0 / 0.13)"], [0.7, "rgb(0 0 0 / 0.03)"], [1, "rgb(0 0 0 / 0)"]));
  disco(raio, cor("--cachecol-300"));
  disco(raio - 2, degrade(raio - faixa, raio - 3, [0, cor("--sombra")], [1, cor("--claro")]));
  x.globalCompositeOperation = "destination-out";
  disco(raio - faixa * 1.5, "#000");
}
