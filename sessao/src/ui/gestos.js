// As decisões do gesto de voltar deslizando (puxar a subpágina pela borda
// esquerda, como no iPhone). Funções puras: o componente só aplica.

// Começa só perto da borda esquerda, e só quando o dedo anda mais para o lado
// do que para baixo (para baixo é rolar a página).
export function comecaVolta({ x0, dx, dy, borda = 28 }) {
  if (x0 > borda) return "ignorar";
  if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return "esperar";
  return dx > 0 && Math.abs(dx) > Math.abs(dy) * 1.2 ? "arrastar" : "ignorar";
}

// Ao soltar: volta se passou de um terço da tela, ou se o dedo saiu rápido.
export function decidirVolta({ dx, largura, velocidade }) {
  if (dx <= 0) return "ficar";
  if (velocidade > 0.45 && dx > 24) return "voltar";
  return dx > largura * 0.33 ? "voltar" : "ficar";
}

// px/ms nos últimos 100ms do gesto
export function velocidadeHorizontal(amostras, agora) {
  const recentes = amostras.filter(a => agora - a.t <= 100);
  if (recentes.length < 2) return 0;
  const a = recentes[0];
  const b = recentes[recentes.length - 1];
  return b.t > a.t ? (b.x - a.x) / (b.t - a.t) : 0;
}
