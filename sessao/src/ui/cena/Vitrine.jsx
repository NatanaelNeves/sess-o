import { TMDB_BG, TMDB_IMG } from "../../tmdb.js";
import { lumiSrc } from "../../lumi.jsx";
import { Letras } from "./Letreiro.jsx";
import { lampadasAcesas, lampadasDaMoldura } from "./folha.js";
import "./momentos.css";

const LAMPADAS = lampadasDaMoldura(5, 8);
const POSES = { 1: "thinking", 2: "happy", 3: "inLove" };

/**
 * A vitrine de "Em breve" na calçada do cinema: o cartaz escolhido entra na moldura e
 * as lâmpadas acendem conforme a vontade (1 a 3). Com `pilha`, a saga inteira vai junto.
 */
export default function Vitrine({ rotulo, titulo, meta, poster, fundo, nivel, pilha = [], guardando }) {
  const acesas = guardando ? LAMPADAS.length : lampadasAcesas(LAMPADAS.length, nivel);
  return (
    <div className={`vitrine vitrine--${guardando ? 3 : nivel} ${guardando ? "vitrine--guardando" : ""}`}>
      {fundo && <img src={`${TMDB_BG}${fundo}`} alt="" className="vitrine__fundo"/>}
      <div className="vitrine__moldura" aria-hidden="true">
        {LAMPADAS.map((l, i) => (
          <i key={i} className={i < acesas ? "acesa" : ""} style={{ left: `${l.x}%`, top: `${l.y}%`, "--i": i }}/>
        ))}
        <p className="vitrine__placa"><Letras linhas={["Em breve"]}/></p>
        <div className={`vitrine__cartazes ${pilha.length ? "vitrine__cartazes--pilha" : ""}`}>
          {pilha.slice(0, 2).map(p => <img key={p} src={`${TMDB_IMG}${p}`} alt=""/>)}
          {poster ? <img src={`${TMDB_IMG}${poster}`} alt=""/> : <span className="vitrine__sem-cartaz">{titulo}</span>}
        </div>
      </div>
      <div className="vitrine__txt">
        <img key={nivel} src={lumiSrc(guardando ? "hearts" : POSES[nivel])} alt="" className="vitrine__lumi"/>
        <p className="vitrine__rotulo">{rotulo}</p>
        <h2 className={`vitrine__titulo ${titulo.length > 26 ? "vitrine__titulo--longo" : ""}`}>{titulo}</h2>
        <p className="vitrine__meta">{meta}</p>
      </div>
    </div>
  );
}

/** A saga na ordem certa, cartaz por cartaz. */
export function FilaDaSaga({ partes }) {
  return (
    <ol className="saga-fila" aria-label="Os filmes da saga, em ordem" tabIndex={0}>
      {partes.map((p, i) => (
        <li key={p.id} style={{ "--i": Math.min(i, 8) }}>
          {p.poster ? <img src={`${TMDB_IMG}${p.poster}`} alt="" loading="lazy"/> : <span className="saga-fila__sem"/>}
          <b aria-hidden="true">{i + 1}</b>
          <span className="sr-only">{p.title}</span>
        </li>
      ))}
    </ol>
  );
}
