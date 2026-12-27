import { useState } from "react";
import Gaveta from "../Gaveta.jsx";
import { hapticSelect } from "../../nativeDevice.js";
import CenaDoCartaz from "./CenaDoCartaz.jsx";
import LumiEmCena from "./LumiEmCena.jsx";
import "./balcao.css";

/**
 * O + é o balcão da bilheteria. Três objetos, um para cada tempo: o canhoto já
 * rasgado (viram), o letreiro aceso com a data de hoje (vão ao cinema) e o cartaz
 * de "em breve" (querem ver). Embaixo, para quem não sabe, a tela já está ligada.
 * Vai num portal para ficar acima da barra de navegação de qualquer tela.
 */
export default function Balcao({ onEscolha, onClose }) {
  const [hoje] = useState(() => new Date());
  const mes = hoje.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "");
  const escolher = acao => { hapticSelect(); onEscolha(acao); };
  return (
    <Gaveta onClose={onClose} label="Adicionar">
      <p className="balcao__titulo">O que vocês querem guardar?</p>

      <div>
        <div className="balcao">
          <button type="button" className="balcao__obj balcao__obj--canhoto" onClick={() => escolher("watched")}>
            <span className="balcao__arte" aria-hidden="true"><span className="balcao__carimbo">★</span></span>
            <span className="balcao__nome">Já vimos</span>
            <span className="balcao__oque">Registrar e dar a nota</span>
          </button>
          <button type="button" className="balcao__obj balcao__obj--letreiro" onClick={() => escolher("cinema")}>
            <span className="balcao__arte balcao__data" aria-hidden="true"><b>{hoje.getDate()}</b><small>{mes}</small></span>
            <span className="balcao__nome">Vamos ao cinema</span>
            <span className="balcao__oque">Guardar o ingresso</span>
          </button>
          <button type="button" className="balcao__obj balcao__obj--cartaz" onClick={() => escolher("watchlist")}>
            <span className="balcao__arte" aria-hidden="true"><CenaDoCartaz id="lua" recorte="40 40 220 190"/></span>
            <span className="balcao__nome">Queremos ver</span>
            <span className="balcao__oque">Guardar na lista a dois</span>
          </button>
        </div>
        <span className="balcao__tampo" aria-hidden="true"/>
      </div>

      <button type="button" className="telinha" onClick={() => escolher("escolher")}>
        <span className="telinha__tela">
          <span className="telinha__txt">
            <span className="telinha__pergunta">Não sabem o que ver?</span>
            <span className="telinha__acao">Escolher para hoje
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
            </span>
          </span>
          <LumiEmCena className="telinha__lumi" humor="thinking" pose="thinking" gesto="concordar"/>
        </span>
        <span className="telinha__cortina telinha__cortina--e" aria-hidden="true"/>
        <span className="telinha__cortina telinha__cortina--d" aria-hidden="true"/>
      </button>
    </Gaveta>
  );
}
