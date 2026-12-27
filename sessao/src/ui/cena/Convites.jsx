import { TMDB_MINI } from "../../tmdb.js";
import { lumiSrc } from "../../lumi.jsx";
import "./cena.css";

const Seta = () => (
  <svg className="convite__seta" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
);

/** O convite de gala da retrospectiva: veludo, moldura dourada e o ano em letras de estreia. */
export function ConviteWrapped({ ano, titulo = "Sessão Wrapped", onAbrir }) {
  return (
    <button type="button" className="gala" onClick={onAbrir}>
      <span className="gala__txt">
        {ano && <span className="gala__ano">{ano}</span>}
        <span className="gala__titulo">{titulo}</span>
        <span className="gala__sub">O ano de vocês em filmes, numa sessão especial</span>
      </span>
      <img src={lumiSrc("retrospective")} alt="" className="gala__lumi"/>
      <Seta/>
    </button>
  );
}

/** A porta para "Nossa história": uma tira com as primeiras e as últimas noites do casal. */
export function PortaHistoria({ cartazes, texto, onAbrir }) {
  return (
    <button type="button" className="porta-historia" onClick={onAbrir}>
      <span className="porta-historia__fita" aria-hidden="true">
        {cartazes.map((c, i) => <img key={`${c}-${i}`} src={`${TMDB_MINI}${c}`} alt="" loading="lazy"/>)}
      </span>
      <span className="porta-historia__txt">
        <span className="porta-historia__titulo">Nossa história</span>
        <span className="porta-historia__sub">{texto}</span>
      </span>
      <Seta/>
    </button>
  );
}
