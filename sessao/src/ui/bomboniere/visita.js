// O que este aparelho já viu da bombonière: quantas pipocas tinham entrado na última visita e se o presente foi aberto.
// Só serve para mostrar "+25" e o embrulho; perder isto não muda nada do que é do casal.
const CHAVE = "sessao-bomboniere-";

export function lerVisita(diario) {
  try {
    const v = JSON.parse(localStorage.getItem(CHAVE + diario) || "null");
    return { ganho: Number.isFinite(v?.ganho) ? v.ganho : null, saldo: Number.isFinite(v?.saldo) ? v.saldo : null, abriu: v?.abriu === true };
  } catch { return { ganho: null, saldo: null, abriu: false }; }
}
export function gravarVisita(diario, mudou) {
  try { localStorage.setItem(CHAVE + diario, JSON.stringify({ ...lerVisita(diario), ...mudou })); } catch { /* sem espaço: mostra de novo na próxima */ }
}

/** O selo da fachada: o presente vem antes; depois, as pipocas que entraram desde a última visita. */
export function novidadeDaLoja({ ganho, presente, visita }) {
  if (presente && !visita.abriu) return "Um presente";
  if (visita.ganho === null) return ganho > 0 ? "Abriu!" : null;
  return ganho > visita.ganho ? `+${ganho - visita.ganho}` : null;
}
