import { sessoesPorPoltrona, poltronasAcesas } from "./folha.js";
import useRevelar from "../useRevelar.js";
import "./cena.css";

const LETRAS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
const FILEIRAS = 6;

/** O ano visto da cabine: doze colunas de poltronas, e cada sessão acende um lugar. */
export default function Plateia({ porMes, agora, rotulo }) {
  const [ref, visto] = useRevelar();
  const por = sessoesPorPoltrona(Math.max(1, ...porMes), FILEIRAS);
  return (
    <div ref={ref} className={`plateia ${visto ? "plateia--vista" : ""}`}>
      <span className="plateia__tela" aria-hidden="true"/>
      <div className="plateia__salao" role="img" aria-label={rotulo}>
        {LETRAS.map((letra, m) => {
          const n = porMes[m] || 0;
          const acesas = poltronasAcesas(n, por);
          return (
            <span key={m} className={`plateia__mes ${m === agora ? "plateia__mes--agora" : ""} ${m > agora ? "plateia__mes--futuro" : ""}`} style={{ "--m": m }}>
              <b>{n || ""}</b>
              {Array.from({ length: FILEIRAS }, (_, f) => (
                <i key={f} className={FILEIRAS - f <= acesas ? "acesa" : ""} style={{ "--f": FILEIRAS - f }}/>
              ))}
              <span>{letra}</span>
            </span>
          );
        })}
      </div>
      {por > 1 && <p className="plateia__legenda">Cada lugar aceso vale {por} sessões.</p>}
    </div>
  );
}
