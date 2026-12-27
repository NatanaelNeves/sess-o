import { colunasDaTira, vistosNaTemporada } from "./folha.js";
import "./modais.css";

/**
 * A temporada como tira de filme: um quadro por episódio, aceso até onde vocês pararam.
 * O próximo pisca devagar; ao concluir um episódio, o quadro dele acende.
 */
export default function TiraDeEpisodios({ temporada, marcador, proximo, resumo }) {
  const total = temporada?.episodeCount || 0;
  if (!total) return null;
  const vistos = vistosNaTemporada(temporada.season, total, marcador);
  const agora = proximo?.season === temporada.season ? proximo.episode : 0;
  return (
    <div className="tira">
      <p className="tira__legenda"><b>Temporada {temporada.season}</b><span>{vistos} de {total}{resumo ? `, ${resumo}` : ""}</span></p>
      <div className="tira__fita" role="img" aria-label={`Temporada ${temporada.season}: ${vistos} de ${total} episódios vistos`} style={{ "--colunas": colunasDaTira(total) }}>
        {Array.from({ length: total }, (_, i) => (
          <i key={i} className={i < vistos ? "tira__q tira__q--visto" : i + 1 === agora ? "tira__q tira__q--agora" : "tira__q"}/>
        ))}
      </div>
    </div>
  );
}
