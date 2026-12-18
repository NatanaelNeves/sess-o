import LumiCompanion from "./LumiCompanion.jsx";
import { ESQUELETOS } from "./carregamento.js";
import "./esqueleto.css";

const QUANTOS = { cartas: 3, posteres: 3, parede: 18 };

/**
 * O esqueleto único de Match, Sessão de hoje e Adivinha: o Lumi fala e, embaixo,
 * a silhueta do que vai chegar (baralho, três salas ou parede de cartazes), com o
 * brilho do projetor passando. Aparece no primeiro quadro, antes de qualquer rede.
 */
export default function Esqueleto({ jogo, talk = true }) {
  const { forma, humor, fala } = ESQUELETOS[jogo];
  return (
    <div className={`esqueleto-tela esqueleto-tela--${forma}`} role="status" aria-busy="true" aria-live="polite">
      <div className="esqueleto-lumi">
        <LumiCompanion mood={humor} size={56} className="lumi-co--inline" talk={talk} line={fala}/>
      </div>
      <span className="sr-only">{fala}</span>
      <div className={`esqueleto-forma esqueleto-forma--${forma}`} aria-hidden="true">
        {Array.from({ length: QUANTOS[forma] }, (_, i) => <i key={i} className="esqueleto" style={{ "--i": i }}/>)}
      </div>
    </div>
  );
}
