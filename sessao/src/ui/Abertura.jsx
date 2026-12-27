import { useEffect, useRef, useState } from "react";
import { lumiSrc } from "../lumi.jsx";
import { ANEIS, SEGUINTE, esperaMs } from "./abertura.js";
import "./abertura.css";

const semMovimento = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/**
 * A abertura do app, à moda dos desenhos de cinema: os círculos se abrem, o Lumi sai do
 * centro, pisca quando está tudo pronto e a câmera atravessa os círculos até a tela.
 * Fica por cima do app já montado; o tempo de cada fase está em abertura.js.
 * - pronto: o app já tem o que mostrar
 * - onFim: pode desmontar (função estável)
 */
export default function Abertura({ pronto, onFim }) {
  const [calmo] = useState(semMovimento);
  const [fase, setFase] = useState("aneis");
  const [pressa, setPressa] = useState(false);
  const [Rig, setRig] = useState(null);
  const [rigPronto, setRigPronto] = useState(false);
  const [comPose, setComPose] = useState(false);   // o rig demorou: vai de pose até o fim, sem troca no meio
  const [gesto, setGesto] = useState(null);
  const desde = useRef(0);

  useEffect(() => {
    let montado = true;
    for (const pose of ["waving", "winking"]) new Image().src = lumiSrc(pose);
    import("./lumivivo/LumiVivo.jsx").then(m => { if (montado) setRig(() => m.default); }, () => { /* sem rede: vai de pose */ });
    return () => { montado = false; };
  }, []);

  useEffect(() => { desde.current = performance.now(); }, [fase]);
  useEffect(() => {
    const falta = esperaMs({ fase, passou: performance.now() - desde.current, pronto, lumi: rigPronto, pressa, calmo });
    if (falta === null) return;
    const t = setTimeout(() => {
      if (fase === "aneis" && !rigPronto) setComPose(true);
      if (fase === "lumi") setGesto({ nome: "piscadela", n: 2 });
      if (SEGUINTE[fase]) setFase(SEGUINTE[fase]); else onFim();
    }, falta);
    return () => clearTimeout(t);
  }, [fase, pronto, rigPronto, pressa, calmo, onFim]);

  // o tchau começa quando ele já está quase todo para fora
  useEffect(() => {
    if (fase !== "lumi") return;
    const t = setTimeout(() => setGesto({ nome: "acenar", n: 1 }), 260);
    return () => clearTimeout(t);
  }, [fase]);

  const piscando = fase === "pisca" || fase === "sai";
  return (
    <div className={`abertura abertura--${fase}`} role="status" onPointerDown={() => setPressa(true)}>
      <span className="abertura__fala">Abrindo o Sessão</span>
      <div aria-hidden="true">
        <div className="abertura__fundo"/>
        {Array.from({ length: ANEIS }, (_, i) => <div key={i} className="abertura__anel" style={{ "--i": ANEIS - i }}/>)}
        <div className="abertura__furo"/>
        <div className="abertura__palco">
          <div className="abertura__lumi">
            {comPose
              ? <img src={lumiSrc(piscando ? "winking" : "waving")} alt="" className="abertura__pose"/>
              : Rig && <Rig humor={piscando ? "winking" : "waving"} gesto={gesto} onPronto={() => setRigPronto(true)}/>}
            <svg className="abertura__brilho" viewBox="-10 -10 20 20"><path d="M0 -10Q1.2 -1.2 10 0Q1.2 1.2 0 10Q-1.2 1.2 -10 0Q-1.2 -1.2 0 -10Z"/></svg>
          </div>
          <div className="abertura__borda"/>
        </div>
        <div className="abertura__letreiro">
          <div className="abertura__nome">Sessão</div>
          <div className="abertura__lema">o álbum de vocês</div>
          <div className="abertura__pontos"><span/><span/><span/></div>
        </div>
      </div>
    </div>
  );
}
