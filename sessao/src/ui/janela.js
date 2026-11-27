// Peças comuns das janelas que sobem sobre a tela (busca, registro, gaveta, +).

// Trava a rolagem da página enquanto uma janela está aberta. Pode haver mais de
// uma aberta ao mesmo tempo (a busca abre o registro por cima), então a trava
// conta quantas pediram e só devolve a rolagem quando a última fecha.
export function criarTrava(doc) {
  let abertas = 0;
  let antes = "";
  return function travar() {
    const html = doc.documentElement;
    if (abertas === 0) antes = html.style.overflow;
    abertas += 1;
    html.style.overflow = "hidden";
    let solta = false;
    return function soltar() {
      if (solta) return;
      solta = true;
      abertas = Math.max(0, abertas - 1);
      if (abertas === 0) html.style.overflow = antes;
    };
  };
}

export const travarRolagem = typeof document !== "undefined" ? criarTrava(document) : () => () => {};

// Quanto do fundo da tela o teclado está cobrindo. No iPhone (e no Chrome novo
// do Android) o teclado não encolhe a página: só a área visível. Uma janela
// presa no fundo da tela ficaria atrás dele, então ela sobe essa folga.
// O zoom de pinça também encolhe a área visível, mas não é teclado.
export function folgaDoTeclado({ alturaJanela, alturaVisivel, topoVisivel, escala = 1 }) {
  if (escala > 1.01) return 0;
  const folga = alturaJanela - (alturaVisivel + topoVisivel);
  return folga > 1 ? Math.round(folga) : 0;
}
