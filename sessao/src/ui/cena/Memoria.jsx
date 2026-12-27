import { TMDB_BG, TMDB_IMG } from "../../tmdb.js";
import { dataCurta } from "../../formatos.js";
import "./modais.css";

/** O topo de uma gaveta: a cena em cheio, entrando em foco como no projetor. */
export function CenaTopo({ fundo, src, poster, rotulo, titulo, meta, baixa = false, carregando = false, children }) {
  const imagem = src || (fundo ? `${TMDB_BG}${fundo}` : null);
  return (
    <div className={`cena-topo ${baixa ? "cena-topo--baixa" : ""} ${carregando ? "cena-topo--carregando" : ""}`}>
      {imagem && <img key={imagem} src={imagem} alt="" className="cena-topo__img"/>}
      <span className="cena-topo__luz"/>
      <div className="cena-topo__linha">
        {poster && <img src={`${TMDB_IMG}${poster}`} alt="" className="cena-topo__poster"/>}
        <div className="cena-topo__txt">
          {rotulo && <p className="cena-topo__rotulo">{rotulo}</p>}
          <h2 className="cena-topo__titulo">{titulo}</h2>
          {meta && <p className="cena-topo__meta">{meta}</p>}
          {children}
        </div>
      </div>
    </div>
  );
}

/** O canhoto daquela noite: o dia em número grande, onde foi e qual sessão de vocês. */
export function Canhoto({ data, lugar, detalhe, numero, especial }) {
  const [dia, mes] = dataCurta(data).split(" de ");
  if (!dia) return null;
  const semana = new Date(`${String(data).slice(0, 10)}T12:00`).toLocaleDateString("pt-BR", { weekday: "long" });
  return (
    <div className="talao">
      <p className="talao__data"><b>{dia}</b><span>{mes} {String(data).slice(0, 4)}</span></p>
      <div className="talao__onde">
        <p className="talao__lugar">{lugar}</p>
        <p className="talao__detalhe">{[semana, detalhe].filter(Boolean).join(", ")}</p>
      </div>
      {(numero || especial) && (
        <p className="talao__numero">{especial && <em>Especial</em>}{numero && <span>Nº <b>{numero}</b></span>}</p>
      )}
    </div>
  );
}

/** Uma fala da crítica do casal, como no cartaz: o par responde do outro lado. */
export function Fala({ lado, avatar, nome, estrelas, texto, children }) {
  return (
    <figure className={`fala fala--${lado}`}>
      {texto
        ? <blockquote className={`fala__texto ${texto.length > 110 ? "fala__texto--longo" : ""}`}><q>{texto}</q></blockquote>
        : <p className="fala__silencio">Deixou só as estrelas.</p>}
      <figcaption className="fala__quem">{avatar}<span>{nome}</span>{estrelas}</figcaption>
      {children}
    </figure>
  );
}

/** Os créditos, como sobem no fim do filme: função de um lado, nomes do outro. */
export function Creditos({ direcao, elenco = [] }) {
  if (!direcao && !elenco.length) return null;
  return (
    <dl className="creditos">
      {direcao && <div><dt>Direção</dt><dd>{direcao}</dd></div>}
      {elenco.length > 0 && <div><dt>Elenco</dt><dd>{elenco.map(n => <span key={n}>{n}</span>)}</dd></div>}
    </dl>
  );
}
