import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { TMDB_MINI } from "../tmdb.js";
import LumiEmCena from "./cena/LumiEmCena.jsx";
import useBackClose from "./useBackClose.js";
import "./escolher.css";
import Retrato from "./claqui/Retrato.jsx";

/**
 * "O que vamos ver hoje?": os quatro jeitos de escolher, todos à vista. O que separa
 * um do outro é quem decide, então é isso que cada sala diz em letra grande. Um toque
 * já entra; o jeito que ainda não dá para usar explica o que falta.
 */
export default function Escolher({ users, watchlist = [], streamings = [], onSessao, onAdivinha, onMatch, onRoleta, onClose }) {
  useBackClose(onClose);
  const cartazes = watchlist.filter(w => w.poster).map(w => w.poster);
  const naLista = watchlist.length;

  const jeitos = [
    {
      id: "sessao", quem: "O Claqui decide", nome: "Sessão de hoje", tempo: "Na hora",
      quando: "Sem ideia nenhuma?",
      texto: `Ele separa três filmes pelo gosto de vocês, ${streamings.length ? "nos streamings que vocês assinam" : "depois que vocês marcarem os streamings"}.`,
      arte: <ArteSalas cartazes={cartazes}/>, abrir: onSessao,
    },
    {
      id: "adivinha", quem: "O clima decide", nome: "O Claqui adivinha", tempo: "2 minutos",
      quando: "Só sabem o clima?",
      texto: "Respondam sim ou não, juntos. Cada resposta apaga cartazes, até sobrar um.",
      arte: <ArteParede cartazes={cartazes}/>, abrir: onAdivinha,
    },
    {
      id: "match", quem: "Os dois decidem", nome: "Match a dois", tempo: "3 minutos",
      quando: "Cada um quer uma coisa?",
      texto: "Cada um vota em segredo, no mesmo celular. Ganha o filme que os dois quiserem.",
      arte: <ArteIngresso iniciais={users.map(u => u[0])}/>, abrir: onMatch,
      bloqueio: users.length >= 2 ? null : "Abre quando sua pessoa entrar no diário.",
    },
    {
      id: "roleta", quem: "A sorte decide", nome: "Roleta da lista", tempo: "Na hora",
      quando: "Já têm a lista cheia?",
      texto: naLista >= 2 ? `${naLista > 12 ? "Doze" : "Os"} títulos da lista de vocês entram na roda. É só girar.` : "Os títulos da lista de vocês entram na roda. É só girar.",
      arte: <ArteRoleta/>, abrir: onRoleta,
      bloqueio: naLista >= 2 ? null : "Abre com dois títulos guardados na lista.",
    },
  ];

  return createPortal(
    <div className="subpage esc">
      <div className="subpage__inner">
        <div className="cfg-head">
          <button type="button" className="cfg-back" onClick={onClose} aria-label="Voltar"><Icone n="voltar"/></button>
          <h1 className="cfg-title">O que vamos ver hoje?</h1>
        </div>
        <div className="esc__topo">
          <p className="esc__sub">São quatro jeitos de escolher. O que muda é <b>quem decide</b>.</p>
          <LumiEmCena className="esc__lumi" humor="thinking" pose="thinking" gesto="concordar"/>
        </div>

        <ul className="esc__salas">
          {jeitos.map((j, i) => (
            <li key={j.id} style={{ "--i": i }}>
              <button type="button" className={`esc__sala esc__sala--${j.id}`} onClick={j.abrir} disabled={!!j.bloqueio}>
                <span className="esc__txt">
                  <span className="esc__quando">{j.quando}</span>
                  <span className="esc__quem">{j.quem}</span>
                  <span className="esc__como">{j.bloqueio || j.texto}</span>
                  <span className="esc__nome"><b>{j.nome}</b> {j.tempo}</span>
                </span>
                <span className="esc__arte">{j.arte}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>,
    document.body,
  );
}

const ATALHOS = [["sessao", "O Claqui"], ["adivinha", "O clima"], ["match", "Nós dois"], ["roleta", "A sorte"]];

/**
 * "Não conseguem decidir?", no Início e na Lista: os quatro jeitos no balcão, a um toque
 * de cada um. onAbrir(jeito) entra direto; sem jeito, abre a tela que explica todos.
 * Com `seguir`, um atalho pequeno aparece quando a faixa já passou e a pessoa volta a subir;
 * descendo a lista ele some, para não ficar na frente dos títulos.
 */
export function FaixaEscolher({ onAbrir, iniciais, cartazes = [], seguir = false, fina = false }) {
  const faixa = useRef(null);
  const [passou, setPassou] = useState(false);
  const [subindo, setSubindo] = useState(false);
  useEffect(() => {
    if (!seguir || !faixa.current || !("IntersectionObserver" in window)) return;
    // só depois que a faixa sobe e some: ela embaixo da dobra ainda não foi vista
    const olho = new IntersectionObserver(([e]) => setPassou(!e.isIntersecting && e.boundingClientRect.top < 0));
    olho.observe(faixa.current);
    return () => olho.disconnect();
  }, [seguir]);
  useEffect(() => {
    if (!passou) return;
    let antes = window.scrollY;
    const rolou = () => {
      const y = window.scrollY;
      if (Math.abs(y - antes) < 12) return;          // tremida do dedo não conta
      setSubindo(y < antes); antes = y;
    };
    window.addEventListener("scroll", rolou, { passive: true });
    return () => { window.removeEventListener("scroll", rolou); setSubindo(false); };
  }, [passou]);
  const artes = {
    sessao: <ArteSalas cartazes={cartazes}/>, adivinha: <ArteParede cartazes={cartazes}/>,
    match: <ArteIngresso iniciais={iniciais}/>, roleta: <ArteRoleta/>,
  };
  return (
    <section ref={faixa} className={`esc-faixa ${fina ? "esc-faixa--fina" : ""}`} aria-labelledby="esc-faixa-titulo">
      <button type="button" className="esc-faixa__topo" onClick={() => onAbrir()}>
        <span>
          <span id="esc-faixa-titulo" className="esc-faixa__titulo">Não conseguem decidir?</span>
          {!fina && <span className="esc-faixa__sub">Toquem em quem vai escolher o filme. <b>Ver como funciona</b></span>}
        </span>
        <Retrato nome="thinking" alt="" className="esc-faixa__lumi"/>
      </button>
      <div className="esc-faixa__balcao">
        {ATALHOS.map(([id, rotulo]) => (
          <button key={id} type="button" className="esc-faixa__jeito" onClick={() => onAbrir(id)}>
            <span className="esc-faixa__objeto">{artes[id]}</span>
            <span className="esc-faixa__placa">{rotulo}</span>
          </button>
        ))}
      </div>
      {seguir && passou && subindo && createPortal(
        <button type="button" className="esc-atalho" onClick={() => onAbrir()} aria-label="Não conseguem decidir? Escolher o filme">
          <Retrato nome="headNeutral" alt=""/>
        </button>, document.body)}
    </section>
  );
}

/* ---------- as miniaturas: cada uma mostra o jeito de escolher ---------- */

function ArteSalas({ cartazes = [] }) {
  return (
    <span className="arte-salas" aria-hidden="true">
      {[0, 1, 2].map(i => (
        <span key={i} className={`arte-salas__sala ${i === 1 ? "arte-salas__sala--frente" : ""}`}>
          {/* sem pôster na lista, cada sala ganha um cartaz de cor, nunca uma moldura vazia */}
          {cartazes[i] ? <img src={`${TMDB_MINI}${cartazes[i]}`} alt=""/> : <i className={`arte-salas__cor arte-salas__cor--${i}`}/>}
        </span>
      ))}
    </span>
  );
}

const ACESOS = new Set([1, 6, 8, 11]);
function ArteParede({ cartazes = [] }) {
  const acesos = [...ACESOS];
  return (
    <span className="arte-parede" aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => {
        const capa = cartazes[acesos.indexOf(i)];
        return <i key={i} className={ACESOS.has(i) ? "acesa" : ""}>{ACESOS.has(i) && capa && <img src={`${TMDB_MINI}${capa}`} alt=""/>}</i>;
      })}
    </span>
  );
}

function ArteIngresso({ iniciais = [] }) {
  return (
    <span className="arte-ingresso" aria-hidden="true">
      <i>{iniciais[0] || "A"}</i>
      <i>{iniciais[1] || "B"}</i>
    </span>
  );
}

const FATIAS = ["#d23a3f", "#2b1716", "#fbefdf", "#4a2a20", "#d23a3f", "#2b1716", "#fbefdf", "#4a2a20"];
function ArteRoleta() {
  const r = 30;
  return (
    <span className="arte-roleta" aria-hidden="true">
      <svg viewBox="-36 -36 72 72">
        {FATIAS.map((cor, i) => {
          const a = (i / FATIAS.length) * 2 * Math.PI - Math.PI / 2;
          const b = ((i + 1) / FATIAS.length) * 2 * Math.PI - Math.PI / 2;
          return <path key={i} d={`M0 0L${r * Math.cos(a)} ${r * Math.sin(a)}A${r} ${r} 0 0 1 ${r * Math.cos(b)} ${r * Math.sin(b)}Z`} fill={cor}/>;
        })}
        <circle r={r + 2.5} fill="none" stroke="#4a2a20" strokeWidth="5"/>
        {Array.from({ length: 16 }, (_, i) => {
          const a = (i / 16) * 2 * Math.PI;
          return <circle key={i} cx={(r + 2.5) * Math.cos(a)} cy={(r + 2.5) * Math.sin(a)} r="1.3" fill="#ffd58a"/>;
        })}
        <circle r="6" fill="#170f12" stroke="#ffb54a" strokeWidth="1.5"/>
        <path d="M-4 -40L4 -40L0 -31Z" fill="#ffb54a"/>
      </svg>
    </span>
  );
}

const CAMINHOS = {
  voltar: "M19 12H5M12 19l-7-7 7-7",
};
function Icone({ n }) {
  return (
    <svg className={`esc-ic esc-ic--${n}`} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={CAMINHOS[n]}/>
    </svg>
  );
}
