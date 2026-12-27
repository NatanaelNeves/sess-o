// A entrada de quem já instalou o Sessão. Nada de propaganda: a pessoa já está
// dentro da sala, com um filme na tela, e o Lumi conta em quatro quadros o que
// acontece ali. Os botões de entrar ficam sempre à vista, perto do polegar.
import { useEffect, useState } from "react";
import BotoesDeEntrar from "./BotoesDeEntrar.jsx";
import CenaDoCartaz from "./cena/CenaDoCartaz.jsx";
import LumiCompanion from "./LumiCompanion.jsx";
import { hapticSelect } from "../nativeDevice.js";
import "./entrada.css";
import "./entradaApp.css";

const QUADROS = [
  { cena: "lua", humor: "happy", fala: "Oi! Aqui mora o diário de filmes e séries de vocês dois." },
  { cena: "proa", humor: "loving", fala: "Cada um dá a sua nota. Das duas nasce a de vocês." },
  { cena: "relogio", humor: "thinking", fala: "Não sabem o que ver hoje? Eu ajudo a escolher." },
  { cena: "sois", humor: "popcorn", fala: "E no fim do ano, a história de vocês vira filme." },
];
const TEMPO = 6000;
const parado = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export default function EntradaApp({ onGoogle, onApple, onEmail, loading = false, convite = "", onPagina, contato }) {
  const [i, setI] = useState(0);
  const [sozinho, setSozinho] = useState(() => !parado());

  // passa sozinho uma vez, do primeiro ao último quadro; quem toca assume o controle
  useEffect(() => {
    if (!sozinho || loading || i === QUADROS.length - 1) return;
    const t = setTimeout(() => setI(n => n + 1), TEMPO);
    return () => clearTimeout(t);
  }, [sozinho, loading, i]);

  const ir = n => { hapticSelect(); setSozinho(false); setI(n % QUADROS.length); };
  const { cena, humor, fala } = QUADROS[i];
  const dizer = convite && i === 0 ? "Sua pessoa guardou um lugar pra você. É só entrar!" : fala;

  return (
    <main className="ent sala-app">
      <h1 className="sala-app__nome">Sessão</h1>
      <div className="sala-app__palco">
        <button type="button" className="sala-app__tela" onClick={() => ir(i + 1)} aria-label={`Próxima cena. Agora: ${dizer}`}>
          <span key={cena} className="sala-app__filme"><CenaDoCartaz id={cena} recorte="0 44 300 212" encaixe="xMidYMid slice"/></span>
        </button>
        <span className="sala-app__cortina sala-app__cortina--e" aria-hidden="true"/>
        <span className="sala-app__cortina sala-app__cortina--d" aria-hidden="true"/>
        <span className="sala-app__bando" aria-hidden="true"/>
      </div>
      <div className="sala-app__plateia">
        <LumiCompanion mood={humor} line={dizer} size={104} vivo/>
        <span className="sala-app__poltronas" aria-hidden="true">{Array.from({ length: 7 }, (_, n) => <i key={n} className={n === 3 || n === 4 ? "nossa" : ""}/>)}</span>
      </div>
      <div className="sala-app__passos" role="group" aria-label="Cenas de apresentação">
        {QUADROS.map((q, n) => <button key={q.cena} type="button" className={n === i ? "on" : ""} aria-current={n === i ? "true" : undefined} aria-label={`Cena ${n + 1} de ${QUADROS.length}`} onClick={() => ir(n)}/>)}
      </div>
      <div className="sala-app__entrar">
        {convite && <p className="sala-app__convite">Convite <b>{convite}</b></p>}
        <BotoesDeEntrar onGoogle={onGoogle} onApple={onApple} onEmail={onEmail} loading={loading} convite={convite} escuro/>
        <p className="sala-app__nota">Grátis e privado: só vocês dois veem o diário.</p>
        <p className="sala-app__links">
          {onPagina && <button type="button" onClick={() => onPagina("/privacy.html")}>Privacidade</button>}
          {onPagina && <button type="button" onClick={() => onPagina("/credits.html")}>Créditos</button>}
          {contato && <a href={`mailto:${contato}`}>Ajuda</a>}
        </p>
      </div>
    </main>
  );
}
