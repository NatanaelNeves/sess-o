import { useRef } from "react";
import { PADRAO } from "../claqui/catalogo.js";
import Retrato from "../claqui/Retrato.jsx";
import useVez from "../claqui/useVez.js";
import "./casal.css";

/** Um quadro da parede. A moldura muda com a ala; sem conquistar, fica só o lugar marcado. `vivo`: o retrato se mexe. */
export function Quadro({ c, legenda, vivo = false }) {
  const pct = Math.min(100, Math.round((c.progress / c.target) * 100));
  return (
    <span className={`moldura moldura--${c.ala} ${c.done ? "" : "moldura--vaga"}`}>
      <span className="moldura__q">
        <Retrato nome={c.lumi} traje={PADRAO} vivo={vivo && c.done} alt="" loading="lazy"/>
        {!c.done && c.target > 1 && <span className="moldura__conta" style={{ "--pct": `${pct}%` }}>{c.progress}/{c.target}</span>}
      </span>
      <span className="moldura__placa">{c.label}</span>
      {legenda && <span className="moldura__como">{legenda}</span>}
    </span>
  );
}

/** O quadro que se toca para ver de perto (QuadroAberto). */
const QuadroTocavel = ({ c, onAbrir, ...resto }) => (
  <button type="button" className="moldura-botao" onClick={() => onAbrir(c)} aria-haspopup="dialog"
    aria-label={`${c.label}. ${c.done ? "Na parede" : c.target > 1 ? `${c.progress} de ${c.target}` : "Ainda falta"}`}>
    <Quadro c={c} {...resto}/>
  </button>
);

/** Os quadros de uma ala: os conquistados primeiro, com um retrato se mexendo por vez. */
export function Quadros({ feitos = [], faltam, onAbrir }) {
  const lista = useRef(null), vez = useVez(lista, feitos.length);
  return (
    <ul ref={lista} className="galeria__lista">
      {feitos.map((c, i) => <li key={c.id}><QuadroTocavel c={c} legenda={c.prova} vivo={i === vez} onAbrir={onAbrir}/></li>)}
      {faltam.map(c => <li key={c.id}><QuadroTocavel c={c} legenda={c.como} onAbrir={onAbrir}/></li>)}
    </ul>
  );
}

/** "Na parede de vocês": papel de parede, luminária de galeria e as conquistas penduradas. */
export default function Parede({ quadros, feitas, total, onOpen, onAbrir }) {
  const parede = useRef(null), prontos = quadros.filter(c => c.done), vez = useVez(parede, prontos.length);
  return (
    <section className="galeria" aria-labelledby="galeria-t">
      <span className="galeria__luz" aria-hidden="true"/>
      <h2 id="galeria-t" className="galeria__titulo">Na parede de vocês</h2>
      <p className="galeria__sub">{feitas} de {total} conquistas penduradas. Toquem num quadro para ver de perto.</p>
      <ul ref={parede} className="galeria__quadros">
        {quadros.map(c => <li key={c.id}><QuadroTocavel c={c} vivo={c === prontos[vez]} onAbrir={onAbrir}/></li>)}
      </ul>
      <button type="button" className="galeria__ver" onClick={onOpen}>Ver as {total} conquistas</button>
    </section>
  );
}

/** No Início: o quadro que está mais perto de ir para a parede e o que falta para isso. */
export function ProximoQuadro({ c, onOpen }) {
  return (
    <button type="button" className="proximo" onClick={onOpen}>
      <Quadro c={c}/>
      <span className="proximo__texto">
        <strong>Falta pouco para mais um quadro</strong>
        <span>{c.como}</span>
        <span className="proximo__trilho" aria-hidden="true"><i style={{ width: `${Math.min(100, c.progress / c.target * 100)}%` }}/></span>
      </span>
    </button>
  );
}
