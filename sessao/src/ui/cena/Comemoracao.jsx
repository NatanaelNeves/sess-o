import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { TMDB_BG, TMDB_IMG } from "../../tmdb.js";
import { Lumi } from "../../lumi.jsx";
import { useTravaRolagem } from "../useJanela.js";
import { Letras } from "./Letreiro.jsx";
import "./momentos.css";

// as peças do confete são sorteadas uma vez, para o render continuar puro
const CORES = ["#c9394a", "#c9993a", "#8fd0c0", "#8b7ec8", "#dcb464"];
const CONFETES = Array.from({ length: 44 }, (_, i) => ({
  left: `${Math.random() * 100}%`,
  background: CORES[i % CORES.length],
  animationDelay: `${0.7 + Math.random() * 0.8}s`,
  animationDuration: `${2.6 + Math.random() * 1.8}s`,
}));

const semAspas = t => (t || "").replace(/^["“]+|["”]+$/g, "");
const cena = f => (f?.backdrop ? `${TMDB_BG}${f.backdrop}` : f?.poster ? `${TMDB_IMG}${f.poster}` : null);

/** A cena nova entra na película de vocês: a anterior de um lado, o quadro virgem do outro. */
function Rolo({ quadro, anterior, numero }) {
  return (
    <div className="revelar" aria-hidden="true">
      <div className="revelar__tira">
        <span className="revelar__q">{cena(anterior) && <img src={cena(anterior)} alt=""/>}{numero > 1 && <small>{numero - 1}</small>}</span>
        <span className="revelar__q revelar__q--nova">
          {cena(quadro) ? <img src={cena(quadro)} alt=""/> : <em>{quadro?.title}</em>}
          {numero && <small>{numero}</small>}
        </span>
        <span className="revelar__q">{numero && <small>{numero + 1}</small>}</span>
      </div>
    </div>
  );
}

/**
 * A comemoração em tela cheia. "episode": a memória é revelada na película. "milestone":
 * noite de gala, com cortina, letreiro e os cartazes do feito. Com `gerarArte`, dá para
 * montar a arte da memória ali mesmo e mandar com `enviarArte`.
 */
export default function Comemoracao({ variant = "episode", lumi, eyebrow, title, quote, nextLabel, nextValue, primaryLabel = "Continuar",
  onPrimary, onClose, confetti = false, quadro, anterior, numero, cartazes = [], gerarArte, enviarArte }) {
  const gala = variant === "milestone";
  const [arte, setArte] = useState(null); // null | "montando" | "falhou" | a imagem
  const raiz = useRef(null);
  const principal = useRef(null);
  const idTitulo = useId();
  const pronta = arte && arte !== "montando" && arte !== "falhou";
  useTravaRolagem();

  useEffect(() => {
    const antes = document.activeElement;
    principal.current?.focus({ preventScroll: true });
    return () => { if (antes?.isConnected) antes.focus?.({ preventScroll: true }); };
  }, []);

  const teclas = e => {
    if (e.key === "Escape") { e.stopPropagation(); onClose?.(); return; }
    if (e.key !== "Tab") return;
    const botoes = [...raiz.current.querySelectorAll("button:not([disabled])")];
    const ponta = e.shiftKey ? botoes[0] : botoes.at(-1);
    if (document.activeElement === ponta) { e.preventDefault(); (e.shiftKey ? botoes.at(-1) : botoes[0]).focus(); }
  };

  const montar = async () => {
    setArte("montando");
    try { setArte((await gerarArte()) || "falhou"); }
    catch (e) { console.error(e); setArte("falhou"); }
  };

  return createPortal(
    <div ref={raiz} className={`comemora ${gala ? "comemora--gala" : ""}`} role="dialog" aria-modal="true" aria-labelledby={idTitulo}
      onKeyDown={teclas} onClick={e => e.target === e.currentTarget && onClose?.()}>
      <div className="comemora__fundo" aria-hidden="true">
        {gala
          ? <><span className="comemora__foco"/><span className="comemora__foco comemora__foco--dir"/>
              <span className="comemora__pano"/><span className="comemora__pano comemora__pano--dir"/></>
          : <span className="comemora__feixe"/>}
        {confetti && <div className="confete">{CONFETES.map((c, i) => <i key={i} style={c}/>)}</div>}
      </div>

      <div className="comemora__cena">
        {gala && !pronta && (
          <div className="marquise marquise--gala">
            <span className="marquise__lampadas marquise__lampadas--cima" aria-hidden="true"/>
            <div className="marquise__painel">
              <h2 id={idTitulo} className="marquise__titulo" aria-label={title}><Letras linhas={[title]}/></h2>
              {eyebrow && <p className="marquise__anuncio">{eyebrow}</p>}
            </div>
            <span className="marquise__lampadas marquise__lampadas--baixo" aria-hidden="true"/>
          </div>
        )}

        {pronta && <img src={arte} alt={`A arte de ${quadro?.title || title}`} className="comemora__arte"/>}
        {!pronta && gala && (
          <div className="palco">
            {cartazes.length > 0 && (
              <div className="palco__cartazes" aria-hidden="true" style={{ "--n": cartazes.length }}>
                {cartazes.map((p, i) => <img key={`${p}-${i}`} src={`${TMDB_IMG}${p}`} alt="" style={{ "--p": i - (cartazes.length - 1) / 2, "--i": i }}/>)}
              </div>
            )}
            {lumi && <Lumi name={lumi} size={190} breathe className="palco__lumi"/>}
          </div>
        )}
        {!pronta && !gala && (
          <>
            {lumi && <Lumi name={lumi} size={128} breathe className="comemora__lumi"/>}
            <Rolo quadro={quadro} anterior={anterior} numero={numero}/>
          </>
        )}

        <div className="comemora__txt">
          {!gala && eyebrow && <p className="comemora__rotulo">{eyebrow}</p>}
          {(!gala || pronta) && <h2 id={idTitulo} className="comemora__titulo">{title}</h2>}
          {quote && !pronta && <p className="comemora__fala"><q>{semAspas(quote)}</q></p>}
          {nextValue && !pronta && <p className="comemora__selo">{nextLabel} <b>{nextValue}</b></p>}
        </div>

        <div className="comemora__acoes">
          {pronta
            ? <button type="button" className="pill pill--primary" onClick={() => enviarArte(arte)}>Compartilhar a arte</button>
            : null}
          <button ref={principal} type="button" className={`pill ${pronta ? "pill--outline" : "pill--primary"}`} onClick={onPrimary}>{primaryLabel}</button>
          {gerarArte && !pronta && (
            <button type="button" className="pill pill--outline" onClick={montar} disabled={arte === "montando"}>
              {arte === "montando" ? "Montando a arte…" : "Compartilhar"}
            </button>
          )}
        </div>
        <p className="comemora__aviso" role="status">{arte === "falhou" ? "Não deu para montar a arte agora. Tentem de novo." : ""}</p>
      </div>
    </div>,
    document.body
  );
}
