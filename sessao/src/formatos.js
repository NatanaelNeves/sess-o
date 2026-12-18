// Formatos de texto para o que o casal lê na tela: datas curtas e gêneros.
// Sem depender do idioma do navegador: o que aparece é igual em todo aparelho.

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

// aceita "2026-06-03", "2026-06-03T21:30:00Z" ou um Date; devolve null se não for uma data
function partes(valor) {
  let a, m, d;
  if (valor instanceof Date) {
    if (Number.isNaN(valor.getTime())) return null;
    a = valor.getFullYear(); m = valor.getMonth() + 1; d = valor.getDate();
  } else if (typeof valor === "string") {
    const achou = /^(\d{4})-(\d{2})-(\d{2})/.exec(valor);
    if (!achou) return null;
    a = +achou[1]; m = +achou[2]; d = +achou[3];
  } else return null;
  const dia = new Date(Date.UTC(a, m - 1, d));
  if (dia.getUTCFullYear() !== a || dia.getUTCMonth() !== m - 1 || dia.getUTCDate() !== d) return null;
  return { a, m, d, dow: dia.getUTCDay() };
}

// "3 de jun", "3 de jun de 2026", "qua, 3 de jun": o dia nunca tem zero à esquerda
export function dataCurta(valor, { ano = false, semana = false } = {}) {
  const p = partes(valor);
  if (!p) return "";
  const base = `${p.d} de ${MESES[p.m - 1]}${ano ? ` de ${p.a}` : ""}`;
  return semana ? `${SEMANA[p.dow]}, ${base}` : base;
}

// "ficção científica" vira "Ficção científica": só a primeira letra muda
export function capitalizarGenero(genero) {
  const texto = typeof genero === "string" ? genero.trim() : "";
  return texto ? texto.charAt(0).toLocaleUpperCase("pt-BR") + texto.slice(1) : "";
}

// "Romance · Musical": gêneros capitalizados, sem vazios, no máximo `max`
export function generosEmTexto(lista, max = Infinity, separador = " · ") {
  return (Array.isArray(lista) ? lista : []).map(capitalizarGenero).filter(Boolean).slice(0, max).join(separador);
}
