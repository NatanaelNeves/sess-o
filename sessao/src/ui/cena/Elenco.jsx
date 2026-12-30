import { useRef } from "react";
import { PADRAO } from "../claqui/catalogo.js";
import Retrato from "../claqui/Retrato.jsx";
import useVez from "../claqui/useVez.js";
import { caraDaEmocao } from "./emocoes.js";
import "./cena.css";

/** O que vocês sentiram, como elenco: o Lumi interpreta cada emoção, da mais frequente à mais rara. */
export default function Elenco({ emocoes }) {
  const elenco = useRef(null), vez = useVez(elenco, emocoes.length);
  return (
    <ul ref={elenco} className="elenco">
      {emocoes.map((em, i) => (
        <li key={em.id} className={`elenco__papel ${i === 0 ? "elenco__papel--principal" : ""}`}>
          <span className="elenco__foto"><Retrato nome={caraDaEmocao(em.id)} traje={PADRAO} vivo={i === vez} alt="" loading="lazy"/></span>
          <span className="elenco__nome">{em.label}</span>
          {em.count > 0 && <span className="elenco__vezes">{em.count} {em.count === 1 ? "noite" : "noites"}</span>}
        </li>
      ))}
    </ul>
  );
}
