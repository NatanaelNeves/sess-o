import { TMDB_BG, TMDB_IMG } from "../../tmdb.js";
import "./modais.css";

/**
 * A claquete: cada resposta do formulário aparece escrita nela na hora, e ela bate
 * quando a memória é guardada. campos: [{ rotulo, valor (nó ou null), chave }]
 */
export default function Claquete({ rotulo, titulo, meta, poster, fundo, campos, bateu, onTrocar }) {
  return (
    <div className={`claquete ${bateu ? "claquete--bateu" : ""}`}>
      <div className="claquete__hastes" aria-hidden="true"><span className="claquete__braco"/><span className="claquete__base"/></div>
      <div className="claquete__lousa">
        {fundo && <img src={`${TMDB_BG}${fundo}`} alt="" className="claquete__fundo"/>}
        <div className="claquete__filme">
          {poster
            ? <img src={`${TMDB_IMG}${poster}`} alt="" className="claquete__poster"/>
            : <span className="claquete__poster" aria-hidden="true"/>}
          <div className="claquete__quem">
            <p className="claquete__rotulo">{rotulo}</p>
            <h2 className="claquete__titulo">{titulo}</h2>
            <p className="claquete__meta">{meta}</p>
            {onTrocar && <button type="button" className="claquete__trocar" onClick={onTrocar}>Trocar o título</button>}
          </div>
        </div>
        <dl className="claquete__campos">
          {campos.map(c => (
            <div key={c.rotulo} className="claquete__campo">
              <dt>{c.rotulo}</dt>
              <dd key={c.chave}>{c.valor || <span className="claquete__vazio"><span className="sr-only">em branco</span></span>}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

/** Assistimos juntos? As duas poltronas: a sua está sempre ocupada, a do par acende. */
export function Juntos({ eu, par, juntos, onMudar }) {
  const letra = n => (n?.trim()[0] || "?").toUpperCase();
  return (
    <button type="button" role="switch" aria-checked={juntos} aria-label="Assistimos juntos" className={`juntos ${juntos ? "juntos--sim" : ""}`} onClick={() => onMudar(!juntos)}>
      <span className="juntos__fila" aria-hidden="true">
        <i className="juntos__lugar juntos__lugar--ocupado">{letra(eu)}</i>
        <i key={juntos ? "sim" : "nao"} className={`juntos__lugar ${juntos ? "juntos__lugar--ocupado" : ""}`}>{juntos ? letra(par) : ""}</i>
      </span>
      <span className="juntos__txt">
        <b>{juntos ? "Vimos juntos" : "Cada um no seu tempo"}</b>
        <small>{juntos ? "Conta nas estatísticas do casal" : "Fica guardada, fora das estatísticas do casal"}</small>
      </span>
      <span className="juntos__chave" aria-hidden="true"/>
    </button>
  );
}

/** O ingresso de verdade, para preencher à mão. Com `onData`, a data também vai nele. */
export function Bilhete({ data, sala, hora, lugares, especial, carimbado = "carimbado", onData, onSala, onHora, onLugares, onEspecial }) {
  const campoHora = (
    <label className="bilhete__campo"><span>Horário</span>
      <input type="time" value={hora} onChange={e => onHora(e.target.value)}/>
    </label>
  );
  return (
    <div className="bilhete">
      {onData && (
        <>
          <label className="bilhete__campo"><span>Data</span>
            <input type="date" value={data} onChange={e => onData(e.target.value)} required/>
          </label>
          {campoHora}
        </>
      )}
      <label className="bilhete__campo bilhete__campo--largo"><span>Cinema</span>
        <input value={sala} onChange={e => onSala(e.target.value)} placeholder="ex.: Kinoplex, sala 3"/>
      </label>
      {!onData && campoHora}
      <label className={`bilhete__campo ${onData ? "bilhete__campo--largo" : ""}`}><span>Lugares</span>
        <input value={lugares} onChange={e => onLugares(e.target.value)} placeholder="ex.: H7 e H8"/>
      </label>
      <button type="button" aria-pressed={especial} className="bilhete__carimbo" onClick={() => onEspecial(!especial)}>
        <b key={especial ? "sim" : "nao"}>Sessão especial</b>
        <small>{especial ? carimbado : "IMAX, 3D ou estreia? Toquem para carimbar"}</small>
      </button>
    </div>
  );
}
