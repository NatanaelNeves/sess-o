// Limite de espera das telas que montam cartazes (Match, Sessão de hoje, Adivinha).
// O esqueleto aparece na hora; se o catálogo não responder em 8 s, a tela vira erro com
// "Tentar de novo" em vez de ficar carregando para sempre (rede travada ou cortada).

export const LIMITE_CARREGAMENTO_MS = 8000;
export const MENSAGEM_DEMOROU = "Demorou demais para responder. Confira a internet e tente de novo.";

export class TempoEsgotado extends Error {
  constructor(ms = LIMITE_CARREGAMENTO_MS) {
    super(`Sem resposta em ${ms} ms`);
    this.name = "TempoEsgotado";
    this.code = "TEMPO_ESGOTADO";
  }
}

/**
 * Espera `trabalho` (promessa ou função que devolve uma) por no máximo `ms`.
 * Se passar do limite, rejeita com TempoEsgotado; se falhar antes, repassa o erro real.
 * `agendar`/`cancelar` existem para os testes controlarem o relógio.
 */
export function comLimite(trabalho, ms = LIMITE_CARREGAMENTO_MS, { agendar = setTimeout, cancelar = clearTimeout } = {}) {
  return new Promise((ok, falhou) => {
    const relogio = agendar(() => falhou(new TempoEsgotado(ms)), ms);
    let promessa;
    try { promessa = Promise.resolve(typeof trabalho === "function" ? trabalho() : trabalho); }
    catch (e) { cancelar(relogio); falhou(e); return; }
    promessa.then(
      valor => { cancelar(relogio); ok(valor); },
      erro => { cancelar(relogio); falhou(erro); },
    );
  });
}

/** Texto do erro para o usuário: cada causa conhecida tem o seu, o resto cai no `padrao` da tela. */
export function erroDoCarregamento(erro, padrao) {
  if (erro?.code === "TEMPO_ESGOTADO") return MENSAGEM_DEMOROU;
  if (erro?.message === "TMDB_AUTH_MISSING") return "O catálogo de filmes não está configurado neste app.";
  return padrao;
}

/** O esqueleto de cada jogo: a forma do que vai aparecer e o que o Lumi diz enquanto espera. */
export const ESQUELETOS = {
  match:    { forma: "cartas",   humor: "popcorn",  fala: "Embaralhando os cartazes…" },
  sessao:   { forma: "posteres", humor: "popcorn",  fala: "Escolhendo a sessão de vocês…" },
  adivinha: { forma: "parede",   humor: "thinking", fala: "Acendendo os cartazes…" },
};
