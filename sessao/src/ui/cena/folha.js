// As contas dos cenários (sem React, para testar com node --test).

/**
 * A folha de contato: como os cartazes de um mês ocupam três colunas sem deixar buraco.
 * Devolve, por posição, "alto" (um cartaz em pé), "largo" (um fotograma de duas colunas)
 * ou "cheio" (a linha inteira). Sobrou um: dois fotogramas; sobraram dois: um fotograma.
 */
export const folhaDeContato = n => {
  const formas = Array.from({ length: Math.max(0, n) }, () => "alto");
  if (n === 1) return ["cheio"];
  if (n % 3 === 2) formas[0] = "largo";
  if (n % 3 === 1 && n > 1) { formas[0] = "largo"; formas[3] = "largo"; }
  return formas;
};

/** Quantas sessões cada poltrona vale, para o mês mais cheio caber em `fileiras`. */
export const sessoesPorPoltrona = (maior, fileiras = 6) => Math.max(1, Math.ceil(maior / fileiras));

/** Quantas poltronas acendem num mês com `n` sessões (uma sessão sempre acende uma). */
export const poltronasAcesas = (n, porPoltrona) => (n > 0 ? Math.max(1, Math.round(n / porPoltrona)) : 0);

/** Quantos episódios da temporada ficam acesos com o marcador onde está. */
export const vistosNaTemporada = (temporada, total, marcador) => {
  if (!marcador || temporada > marcador.season) return 0;
  return temporada < marcador.season ? total : Math.min(total, marcador.episode || 0);
};

/** Colunas da tira de episódios: uma linha até 14; depois, linhas quase iguais. */
export const colunasDaTira = total => Math.ceil(total / Math.ceil(total / 14));

/**
 * As lâmpadas em volta de uma moldura, em % dela. Vêm de baixo para cima e alternando
 * os lados: acender só as primeiras faz a luz subir pela moldura.
 */
export const lampadasDaMoldura = (colunas, linhas) => {
  const pontos = [];
  for (let c = 0; c < colunas; c++) {
    const x = ((c + 0.5) / colunas) * 100;
    pontos.push({ x, y: 0 }, { x, y: 100 });
  }
  for (let l = 0; l < linhas; l++) {
    const y = ((l + 0.5) / linhas) * 100;
    pontos.push({ x: 0, y }, { x: 100, y });
  }
  return pontos.sort((a, b) => b.y - a.y || Math.abs(a.x - 50) - Math.abs(b.x - 50) || a.x - b.x);
};

/** Quantas lâmpadas acendem para uma vontade de 1 a 3. */
export const lampadasAcesas = (total, nivel) => Math.round((total * Math.min(3, Math.max(0, nivel))) / 3);

/** Os próximos `n` dias a partir de `hoje`, na data do aparelho (e não em UTC). */
export const proximosDias = (hoje, n) => Array.from({ length: n }, (_, i) => {
  const d = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + i, 12);
  const dois = v => String(v).padStart(2, "0");
  return {
    iso: `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`,
    dia: d.getDate(),
    rotulo: i === 0 ? "Hoje" : i === 1 ? "Amanhã" : d.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", ""),
  };
});

/** O que o letreiro anuncia: "Sábado, 27 de dezembro, às 21:10". Sem data, nada. */
export const anuncioDaSessao = (data, hora) => {
  if (!data) return "";
  const d = new Date(`${data}T12:00:00`);
  if (Number.isNaN(d.getTime())) return "";
  const texto = d.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  return `${texto[0].toUpperCase()}${texto.slice(1)}${hora ? `, às ${hora}` : ""}`;
};
