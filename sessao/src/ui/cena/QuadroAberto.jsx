import { useMemo } from "react";
import { ALAS, quemPendurou } from "../../conquistas.js";
import { dataCurta } from "../../formatos.js";
import { GANHOS } from "../../pipocas.js";
import { TMDB_SM } from "../../tmdb.js";
import Gaveta from "../Gaveta.jsx";
import { Pipoca } from "../bomboniere/pecas.jsx";
import { PADRAO } from "../claqui/catalogo.js";
import Retrato from "../claqui/Retrato.jsx";

const faltando = n => n === 1 ? "Falta 1." : `Faltam ${n}.`;

/** Um quadro visto de perto: o que é, como se ganha e a memória que o pendurou (ou quanto falta). */
export default function QuadroAberto({ c, watched, users, couple, onClose }) {
  const memoria = useMemo(() => c.done ? quemPendurou(c.id, watched, users, couple) : null, [c, watched, users, couple]);
  // a data de uma série é a do registro, não a do episódio que completou a conta: só filme leva data
  const data = memoria?.type === "movie" ? dataCurta(memoria.date || (memoria.createdAt || "").slice(0, 10), { ano: true }) : "";
  return (
    <Gaveta centro onClose={onClose} label={c.label}>
      <article className="quadro-aberto">
        <div className={`quadro-aberto__parede moldura moldura--${c.ala} ${c.done ? "" : "moldura--vaga"}`}>
          <span className="galeria__luz" aria-hidden="true"/>
          <span className="moldura__q"><Retrato nome={c.lumi} traje={PADRAO} vivo={c.done} alt=""/></span>
        </div>
        <h2>{c.label}</h2>
        <p className="quadro-aberto__ala">{c.done ? "Na parede de vocês" : "Ainda não está na parede"}, ala {ALAS.find(a => a.id === c.ala).nome}</p>

        <dl>
          <div><dt>Como se ganha</dt><dd>{c.como}</dd></div>
          <div><dt>Quanto vale</dt><dd className="quadro-aberto__vale"><Pipoca/>{GANHOS.conquista} pipocas{c.done ? ", já no balde" : ""}</dd></div>
        </dl>

        {!c.done && c.target > 1 && (
          <div className="quadro-aberto__conta">
            <p><b>{c.progress} de {c.target}</b><span>{faltando(c.target - c.progress)}</span></p>
            <div className="quadro-aberto__trilho" role="progressbar" aria-label="Progresso" aria-valuemin={0} aria-valuemax={c.target} aria-valuenow={c.progress}><i style={{ width: `${c.progress / c.target * 100}%` }}/></div>
          </div>
        )}
        {memoria && (
          <div className="quadro-aberto__memoria">
            {memoria.poster && <img src={`${TMDB_SM}${memoria.poster}`} alt="" loading="lazy"/>}
            <p><span>Foi pendurado com</span><b>{memoria.title}</b>{data && <span>{data}</span>}</p>
          </div>
        )}
      </article>
    </Gaveta>
  );
}
