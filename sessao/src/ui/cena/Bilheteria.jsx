import { TMDB_IMG } from "../../tmdb.js";
import { lumiSrc } from "../../lumi.jsx";
import { Letras } from "./Letreiro.jsx";
import "./modais.css";
import "./momentos.css";

/** O letreiro da bilheteria anuncia a sessão de vocês enquanto o ingresso é preenchido. */
export default function Bilheteria({ titulo, fala, filme, anuncio, lugar }) {
  return (
    <div className="guiche">
      <div className="balconista">
        <img src={lumiSrc("cinemaSign")} alt="" className="balconista__lumi"/>
        <div className="balconista__txt">
          <h2 className="balconista__titulo">{titulo}</h2>
          <p className="balconista__fala">{fala}</p>
        </div>
      </div>
      <div className="marquise marquise--sessao">
        <span className="marquise__lampadas marquise__lampadas--cima" aria-hidden="true"/>
        <div className="marquise__painel">
          <p className={`marquise__titulo ${filme.length > 24 ? "marquise__titulo--longo" : ""}`}>
            <span className="sr-only">{filme}</span><Letras linhas={[filme]}/>
          </p>
          <p className="marquise__anuncio" aria-live="polite">
            <span key={anuncio}>{anuncio || "Quando vai ser?"}</span>
            {lugar && <small>{lugar}</small>}
          </p>
        </div>
        <span className="marquise__lampadas marquise__lampadas--baixo" aria-hidden="true"/>
      </div>
    </div>
  );
}

/** Os próximos dias, como folhinhas de calendário. Outra data se escolhe no ingresso. */
export function Dias({ dias, valor, onEscolher }) {
  return (
    <div className="dias" role="group" aria-label="Quando é a sessão">
      {dias.map(d => (
        <button key={d.iso} type="button" aria-pressed={valor === d.iso} className={`dias__dia ${valor === d.iso ? "dias__dia--on" : ""}`}
          onClick={() => onEscolher(d.iso)}>
          <span>{d.rotulo}</span><b>{d.dia}</b>
        </button>
      ))}
    </div>
  );
}

/** A parte do ingresso que se destaca ao guardar: quanto falta e "admite dois". */
export function Admite({ poster, contagem, destacado }) {
  return (
    <div className={`admite ${destacado ? "admite--destacado" : ""}`}>
      {poster && <img src={`${TMDB_IMG}${poster}`} alt="" className="admite__poster"/>}
      <p className="admite__txt"><b key={contagem}>{contagem || "Escolham o dia"}</b><span>Admite dois</span></p>
      <span className="admite__barras" aria-hidden="true"/>
    </div>
  );
}
