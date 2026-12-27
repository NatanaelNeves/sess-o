import { TMDB_QUADRO } from "../../tmdb.js";
import "./cena.css";

/**
 * As últimas sessões num pedaço de película de verdade: puxa-se para o lado, cada
 * quadro é uma noite e o número impresso na borda é o da memória, como em filme 35 mm.
 * itens: [{ id, titulo, imagem, numero, quando, nota, critica, autor, notas, entry }]
 */
export default function RoloRecente({ itens, onSelect }) {
  return (
    <section className="rolo" aria-label="As últimas sessões">
      <div className="rolo__trilho">
        <ol className="rolo__fita">
          {itens.map((it, i) => (
            <li key={it.id} className="rolo__item">
              <span className="rolo__borda" aria-hidden="true"><b>{it.numero}</b><i>Sessão 35</i><b>{it.numero}A</b></span>
              <button type="button" className="rolo__quadro" onClick={() => onSelect(it.entry)}>
                {it.imagem && <img src={`${TMDB_QUADRO}${it.imagem}`} alt="" className="rolo__img" loading={i ? "lazy" : "eager"}/>}
                <span className="rolo__luz"/>
                {it.nota && <span className="rolo__nota">★ {it.nota}</span>}
                <span className="rolo__txt">
                  <span className="rolo__quando">{it.quando}</span>
                  <span className="rolo__titulo">{it.titulo}</span>
                  {it.critica && <span className="rolo__critica"><q>{it.critica}</q>{it.autor && <small>{it.autor}</small>}</span>}
                  {it.notas.length > 0 && (
                    <span className="rolo__notas">
                      {it.notas.map(x => <span key={x.nome} className="nota-pessoa"><span className="nota-pessoa__nome">{x.nome}</span> ★ {x.nota}</span>)}
                    </span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
