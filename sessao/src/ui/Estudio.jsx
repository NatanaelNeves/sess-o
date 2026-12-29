import { STUDIO_SITE, openExternal } from "../nativeShare.js";
import "./estudio.css";

/** A assinatura de quem fez o app; leva ao site do estúdio. `frase`: com o bordão da dupla, para onde há espaço. */
export default function Estudio({ frase = false }) {
  return (
    <button type="button" className={`estudio ${frase ? "estudio--placa" : ""}`} onClick={() => openExternal(STUDIO_SITE)}
      aria-label="Um app da Dois Parafusos. Abrir o site do estúdio">
      {frase && <img src="/assets/estudio/simbolo.svg" alt="" className="estudio__cara"/>}
      <span className="estudio__texto">
        <span className="estudio__um">um app da</span>
        <img src="/assets/estudio/dois-parafusos.svg" alt="" className="estudio__nome"/>
        {frase && <span className="estudio__frase">Dois amigos, dois parafusos a menos.</span>}
      </span>
    </button>
  );
}
