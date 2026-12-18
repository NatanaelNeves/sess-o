// Regras da Retrospectiva (Sessão Wrapped): quais anos já podem ser abertos
// e quando oferecer a surpresa. Sem React, para poder testar.

// O ano atual abre na temporada do Wrapped: de 1 de dezembro em diante.
// Anos que já terminaram ficam sempre abertos.
const MES_DA_TEMPORADA = 11; // dezembro (0 = janeiro)

export function dataDaSessao(w) {
  return w?.date || (w?.createdAt || "").slice(0, 10) || "";
}

export function temporadaDoWrapped(agora = new Date()) {
  return agora.getMonth() >= MES_DA_TEMPORADA;
}

export function anoLiberado(ano, agora = new Date()) {
  const y = Number(ano);
  const atual = agora.getFullYear();
  if (!Number.isFinite(y) || y > atual) return false;
  if (y < atual) return true;
  return temporadaDoWrapped(agora);
}

// anos com pelo menos uma sessão e já liberados, do mais novo ao mais velho
export function anosDaRetrospectiva(watched, agora = new Date()) {
  const anos = new Set();
  for (const w of watched || []) {
    const ano = dataDaSessao(w).slice(0, 4);
    if (/^\d{4}$/.test(ano)) anos.add(ano);
  }
  return [...anos].filter(a => anoLiberado(a, agora)).sort((a, b) => b.localeCompare(a));
}

// a surpresa ("preparei algo especial...") aparece uma vez por ano, na temporada,
// e só se o ano atual já tem sessões para contar
export function deveOferecerSurpresa({ agora = new Date(), anos = [], jaVista = false }) {
  return !jaVista && temporadaDoWrapped(agora) && anos.includes(String(agora.getFullYear()));
}
