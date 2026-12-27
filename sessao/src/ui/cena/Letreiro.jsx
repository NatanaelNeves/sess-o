import "./cena.css";

/** Letras de encaixe do letreiro: cada uma um pouco torta e desalinhada, sempre do mesmo jeito. */
export function Letras({ linhas }) {
  let n = 0;
  return (
    <span className="ent-letras" aria-hidden="true">
      {linhas.map((linha, l) => (
        <span key={l} className="ent-letras__linha">
          {linha.split(" ").map((palavra, p) => (
            <span key={p} className="ent-letras__palavra">
              {[...palavra].map((ch, i) => {
                n += 1;
                const giro = ((n * 37) % 7 - 3) * 0.5;
                const desce = ((n * 53) % 5 - 2) * 0.6;
                return <span key={i} className="ent-letra" style={{ "--giro": `${giro}deg`, "--desce": `${desce}px` }}>{ch}</span>;
              })}
            </span>
          ))}
        </span>
      ))}
    </span>
  );
}

/**
 * A marquise da Lista: o painel aceso com o nome da tela e, no trilho de baixo,
 * o que está anunciado (a próxima sessão marcada, quando existe).
 */
export default function Marquise({ titulo, anuncio, children }) {
  return (
    <header className="marquise">
      <span className="marquise__lampadas marquise__lampadas--cima" aria-hidden="true"/>
      <div className="marquise__painel">
        <h1 className="marquise__titulo" aria-label={titulo}><Letras linhas={[titulo]}/></h1>
        {anuncio && <p className="marquise__anuncio">{anuncio}</p>}
      </div>
      <span className="marquise__lampadas marquise__lampadas--baixo" aria-hidden="true"/>
      {children && <p className="marquise__sub">{children}</p>}
    </header>
  );
}
