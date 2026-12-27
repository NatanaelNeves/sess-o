import { TMDB_IMG, TMDB_QUADRO } from "../../tmdb.js";
import "./modais.css";

const ficha = r => [r.media_type === "tv" ? "Série" : "Filme", (r.release_date || r.first_air_date || "").slice(0, 4)].filter(Boolean).join(", ");
const nome = r => r.title || r.name;

/** O achado mais provável, de frente para o balcão: um quadro largo com o nome por cima. */
export function Destaque({ r, pegando, ocupado, onPegar }) {
  return (
    <button type="button" className={`destaque ${pegando === r.id ? "destaque--pego" : ""}`} disabled={ocupado} onClick={() => onPegar(r)}>
      {(r.backdrop_path || r.poster_path) && <img src={`${TMDB_QUADRO}${r.backdrop_path || r.poster_path}`} alt="" className="destaque__fundo"/>}
      <span className="destaque__luz"/>
      <span className="destaque__txt"><b>{nome(r)}</b><small>{ficha(r)}</small></span>
    </button>
  );
}

/** A prateleira da locadora: capas em pé, de três em três, com a etiqueta embaixo. */
export default function Estante({ itens, pegando, ocupado, onPegar }) {
  return (
    <ul className={`estante ${pegando ? "estante--escolhida" : ""}`}>
      {itens.map((r, i) => (
        <li key={`${r.media_type}-${r.id}`} className="estante__vaga" style={{ "--i": i }}>
          <button type="button" className={`estante__caixa ${pegando === r.id ? "estante__caixa--pega" : ""}`} disabled={ocupado} onClick={() => onPegar(r)}>
            <span className="estante__capa">
              {r.poster_path
                ? <img src={`${TMDB_IMG}${r.poster_path}`} alt="" loading={i < 6 ? "eager" : "lazy"}/>
                : <span className="estante__sem">{nome(r)}</span>}
            </span>
            <span className="estante__etiqueta"><b>{nome(r)}</b><small>{ficha(r)}</small></span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** A prateleira enquanto o Lumi procura. */
export function EstanteVazia({ vagas = 6 }) {
  return (
    <ul className="estante estante--vazia" aria-hidden="true">
      {Array.from({ length: vagas }, (_, i) => (
        <li key={i} className="estante__vaga" style={{ "--i": i }}><span className="estante__caixa"><span className="estante__capa"/><span className="estante__etiqueta"/></span></li>
      ))}
    </ul>
  );
}
