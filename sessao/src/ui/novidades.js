// O que mudou desde a última vez que ESTE aparelho viu o diário? A nota do par costuma chegar
// com o app fechado, e ao abrir o diário inteiro chega de uma vez. Então guardamos um retrato
// (só ids) e comparamos com o de agora. Funções puras; quem guarda e avisa é useNovidades.js.
//
// Na dúvida, silêncio: sem retrato anterior, com outra pessoa no lugar do par ou com uma
// medalha que o app acabou de inventar, o retrato só é atualizado.

export const retratar = ({ parId, par, memorias, conquistas }) => ({
  par: parId || null,
  notas: par ? memorias.filter(m => m.reviews?.[par]?.rating > 0).map(m => m.id) : [],
  conquistas: Object.fromEntries(conquistas.map(c => [c.id, Boolean(c.done)])),
});

const valido = r => Boolean(r && Array.isArray(r.notas) && r.conquistas && typeof r.conquistas === "object");

/** Devolve { retrato, notas, conquistas }: o retrato a guardar e os ids do que é novidade. */
export function comparar(antes, agora) {
  if (!valido(antes)) return { retrato: agora, notas: [], conquistas: [] };
  const mesmoPar = Boolean(agora.par) && antes.par === agora.par;
  const vistas = new Set(mesmoPar ? antes.notas : []);
  return {
    notas: mesmoPar ? agora.notas.filter(id => !vistas.has(id)) : [],
    conquistas: Object.keys(agora.conquistas).filter(id => agora.conquistas[id] && antes.conquistas[id] === false),
    // o que já foi visto continua visto, mesmo que suma e volte: ninguém comemora duas vezes
    retrato: {
      par: agora.par,
      notas: mesmoPar ? [...new Set([...antes.notas, ...agora.notas])] : agora.notas,
      conquistas: Object.fromEntries(Object.entries(agora.conquistas).map(([id, feita]) => [id, feita || antes.conquistas[id] === true])),
    },
  };
}
