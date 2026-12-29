import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { lumiSrc } from "../lumi.jsx";
import { ANEIS, SEGUINTE, esperaMs, quandoFluir } from "./abertura.js";
import { pintarAnel } from "./anel.js";
import Rig from "./lumivivo/Rig.jsx";
import { vinheta } from "./vinheta.js";
import "./abertura.css";
import Retrato from "./claqui/Retrato.jsx";

const semMovimento = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/** Vazado, para o de dentro aparecer; o tamanho vem do CSS e a pintura é refeita se a tela virar. */
function Anel({ i }) {
  const cv = useRef(null);
  useLayoutEffect(() => {
    const pintar = () => pintarAnel(cv.current);
    pintar();
    window.addEventListener("resize", pintar);
    return () => window.removeEventListener("resize", pintar);
  }, []);
  return <canvas ref={cv} className="abertura__anel" style={{ "--i": i }}/>;
}

/**
 * A abertura do app, à moda dos desenhos de cinema: os círculos se abrem, o Lumi sai do
 * centro, pisca quando está tudo pronto e a câmera atravessa os círculos até a tela.
 * Antes vem a vinheta do estúdio, que já está na tela desde o index.html e cobre a preparação.
 * Fica por cima do app já montado; o tempo de cada fase está em abertura.js.
 * - pronto: o app já tem o que mostrar
 * - onFim: pode desmontar (função estável)
 */
export default function Abertura({ pronto, onFim }) {
  const [calmo] = useState(semMovimento);
  const [fase, setFase] = useState("espera");
  const [pressa, setPressa] = useState(false);
  const [rigPronto, setRigPronto] = useState(false);
  const [comPose, setComPose] = useState(false);   // o rig demorou: vai de pose até o fim, sem troca no meio
  const [fluido, setFluido] = useState(false);
  const [gesto, setGesto] = useState(null);
  const desde = useRef(0);
  const estudio = useRef(null);

  useEffect(() => {
    for (const pose of ["waving", "winking"]) new Image().src = lumiSrc(pose);
  }, []);

  // só vale medir depois que o app e o Lumi chegaram: são eles que dão trabalho
  useEffect(() => { if (pronto && rigPronto) return quandoFluir(() => setFluido(true)); }, [pronto, rigPronto]);

  // a vinheta passa para dentro da abertura: os círculos se abrem por cima dela
  useLayoutEffect(() => {
    const v = vinheta();
    if (!v) return;
    v.classList.add("vinheta--parada");
    estudio.current.append(v);
  }, []);

  useEffect(() => { desde.current = performance.now(); }, [fase]);
  useEffect(() => {
    const falta = esperaMs({ fase, passou: performance.now() - desde.current, pronto, lumi: rigPronto, fluido, pressa, calmo });
    if (falta === null) return;
    const t = setTimeout(() => {
      if (fase === "aneis" && !rigPronto) setComPose(true);
      if (fase === "lumi") setGesto({ nome: "piscadela", n: 2 });
      if (SEGUINTE[fase]) setFase(SEGUINTE[fase]); else onFim();
    }, falta);
    return () => clearTimeout(t);
  }, [fase, pronto, rigPronto, fluido, pressa, calmo, onFim]);

  // o tchau começa quando ele já está quase todo para fora
  useEffect(() => {
    if (fase !== "lumi") return;
    const t = setTimeout(() => setGesto({ nome: "acenar", n: 1 }), 260);
    return () => clearTimeout(t);
  }, [fase]);

  const piscando = fase === "pisca" || fase === "sai";
  return (
    <div className={`abertura abertura--${fase}`} role="status" onPointerDown={() => setPressa(true)}>
      <span className="abertura__fala">Dois Parafusos apresenta: Sessão. Abrindo…</span>
      <div aria-hidden="true">
        <div className="abertura__fundo"/>
        {fase !== "pisca" && fase !== "sai" && <div className="abertura__estudio" ref={estudio}/>}
        {Array.from({ length: ANEIS }, (_, i) => <Anel key={i} i={ANEIS - i}/>)}
        <i className="abertura__regua"/>
        <div className="abertura__furo"/>
        <div className="abertura__palco">
          <div className="abertura__lumi">
            {comPose
              ? <Retrato nome={piscando ? "winking" : "waving"} alt="" className="abertura__pose"/>
              : <Rig frente humor={piscando ? "winking" : "waving"} gesto={gesto} onPronto={() => setRigPronto(true)}/>}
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
