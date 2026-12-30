import { lumiSrc } from "../../lumi.jsx";
import "./casal.css";

/** Um quadro da parede. A moldura muda com a ala; sem conquistar, fica só o lugar marcado. */
export function Quadro({ c, legenda }) {
  const pct = Math.min(100, Math.round((c.progress / c.target) * 100));
  return (
    <span className={`moldura moldura--${c.ala} ${c.done ? "" : "moldura--vaga"}`}>
      <span className="moldura__q">
        <img src={lumiSrc(c.lumi)} alt="" loading="lazy"/>
        {!c.done && c.target > 1 && <span className="moldura__conta" style={{ "--pct": `${pct}%` }}>{c.progress}/{c.target}</span>}
      </span>
      <span className="moldura__placa">{c.label}</span>
      {legenda && <span className="moldura__como">{legenda}</span>}
    </span>
  );
}

/** "Na parede de vocês": papel de parede, luminária de galeria e as conquistas penduradas. */
export default function Parede({ quadros, feitas, total, onOpen }) {
  return (
    <section className="galeria" aria-labelledby="galeria-t">
      <span className="galeria__luz" aria-hidden="true"/>
      <h2 id="galeria-t" className="galeria__titulo">Na parede de vocês</h2>
      <p className="galeria__sub">{feitas} de {total} conquistas penduradas</p>
      <button type="button" className="galeria__quadros" onClick={onOpen} aria-label={`Ver a parede inteira: ${feitas} de ${total} conquistas`}>
        {quadros.map(c => <Quadro key={c.id} c={c}/>)}
      </button>
      <button type="button" className="galeria__ver" onClick={onOpen} tabIndex={-1} aria-hidden="true">Ver a parede inteira</button>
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
