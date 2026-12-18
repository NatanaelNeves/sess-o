import { textoNotaExterna } from "../estrelas.js";

// A nota de fora do app (TMDB, de 0 a 10) é só texto cinza, "TMDB 8,3": sem estrela, para
// nunca ser confundida com a nota do casal (estrelas, de 0 a 5).
export default function NotaExterna({ fonte = "TMDB", valor, className = "" }) {
  const texto = textoNotaExterna(fonte, valor);
  if (!texto) return null;
  return <span className={`nota-externa ${className}`.trim()} title={`Nota no ${fonte}, de 0 a 10`}>{texto}</span>;
}
