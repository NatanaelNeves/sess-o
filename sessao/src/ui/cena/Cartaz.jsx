import { useState } from "react";
import { hapticSelect } from "../../nativeDevice.js";
import { CARTAZES, cartazDoGenero } from "../referencias.js";
import CenaDoCartaz from "./CenaDoCartaz.jsx";
import "./casal.css";

const GUARDADO = "sessao-cartaz";
const lerCartaz = () => { try { return CARTAZES.findIndex(c => c.id === localStorage.getItem(GUARDADO)); } catch { return -1; } };

/**
 * O casal em cartaz: a tela abre com o pôster do filme deles. A cena combina com o gênero
 * favorito; cada toque troca o cartaz, e o escolhido fica guardado neste aparelho.
 */
export default function Cartaz({ nome1, nome2, genero, creditos = [], festa = false }) {
  const [i, setI] = useState(() => { const g = lerCartaz(); return g >= 0 ? g : cartazDoGenero(genero); });
  const [trocas, setTrocas] = useState(0);
  const { id, filme, frase } = CARTAZES[i];
  const trocar = () => {
    const n = (i + 1) % CARTAZES.length;
    hapticSelect();
    setI(n); setTrocas(t => t + 1);
    try { localStorage.setItem(GUARDADO, CARTAZES[n].id); } catch { /* sem storage: vale enquanto a tela estiver aberta */ }
  };
  const longo = Math.max(nome1?.length || 0, nome2?.length || 0) > 8;
  return (
    <div className={`cartaz cartaz--${id}`}>
      <h1 className="sr-only">{nome2 ? `${nome1} e ${nome2}` : nome1}</h1>
      <button type="button" className="cartaz__caixa" onClick={trocar} aria-label={`Cartaz de vocês, inspirado em ${filme}. Trocar o cartaz`}>
        <span key={trocas} className={`cartaz__folha ${trocas ? "cartaz__folha--nova" : ""}`}>
          <CenaDoCartaz id={id} className="cartaz__cena"/>
          <span className="cartaz__letras" aria-hidden="true">
            <span className="cartaz__frase">{frase}</span>
            <span className={`cartaz__nomes ${longo ? "cartaz__nomes--longo" : ""}`}>{nome1}{nome2 && <> <i>&amp;</i> {nome2}</>}</span>
            <span className="cartaz__creditos">{creditos.map(c => <span key={c}>{c}</span>)}</span>
          </span>
        </span>
        {festa && <span className="cartaz__coracoes" aria-hidden="true"><i/><i/><i/><i/><i/><i/></span>}
      </button>
      <p className="cartaz__dica" aria-live="polite">
        <span>Inspirado em <b>{filme}</b>. Toque para trocar.</span>
        <span className="cartaz__pontos" aria-hidden="true">{CARTAZES.map((c, n) => <i key={c.id} className={n === i ? "on" : ""}/>)}</span>
      </p>
    </div>
  );
}
