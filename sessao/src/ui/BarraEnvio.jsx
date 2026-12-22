import { lumiSrc } from "../lumi.jsx";
import "./envio.css";

// A barra de envio é outra coisa que a barra "Sem internet": aqui há internet, a crítica
// só ainda não chegou. Por isso tem o Lumi da claquete, um ponto âmbar que pulsa e texto
// simples, sem aspas e no singular (quem escreveu foi uma pessoa só).
export default function BarraEnvio({ fase, estatica = false, texto = "Enviando sua crítica…" }) {
  if (!fase) return null;
  return (
    <div className={`barra-envio barra-envio--${fase} ${estatica ? "barra-envio--estatica" : ""}`} role="status" aria-live="polite">
      <img src={lumiSrc("clapper")} alt="" className="barra-envio__lumi"/>
      {fase === "enviando" && <span className="barra-envio__ponto" aria-hidden="true"/>}
      <span className="barra-envio__texto">{fase === "enviando" ? texto : "Enviado ✓"}</span>
    </div>
  );
}
