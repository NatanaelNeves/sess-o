import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { criarMotor } from "./motor.js";
import { temExpressao } from "./expressoes.js";
import rig from "./camadas.json";

const BASE = "/assets/kit/vivo";
const url = nome => `${BASE}/${nome}.webp`;

// todas as peças prontas e decodificadas antes de aparecer: nunca um Lumi pela metade
let carregando;
const carregarPecas = () => (carregando ??= Promise.all(Object.keys(rig.pecas).map(async nome => {
  const img = new Image(); img.src = url(nome); await img.decode(); return img;
})).catch(erro => { carregando = null; throw erro; }));

const Peca = ({ nome, dx = 0, dy = 0 }) => {
  const [x, y, w, h] = rig.pecas[nome];
  return <image href={url(nome)} x={x - dx} y={y - dy} width={w} height={h}/>;
};

const Olho = ({ lado, id }) => {
  const [x, y, rx, ry] = rig.olho[lado];
  return (
    <g data-p={`olho${lado}`}>
      <clipPath id={`${id}olho${lado}`}><ellipse rx={rx + 2.2} ry={ry + 2.2}/></clipPath>
      <g data-p={`globo${lado}`}>
        <Peca nome={`olho${lado}`} dx={x} dy={y}/>
        <g data-p={`brilho${lado}`} fill="#fff">
          {rig.brilho[lado].map(([bx, by, bw, bh], i) => <ellipse key={i} cx={bx - x} cy={by - y} rx={bw} ry={bh}/>)}
        </g>
        <g data-p={`aro${lado}`} fill="none">
          <ellipse rx={rx + 1.9} ry={ry + 1.9} stroke="#fffaf2" strokeWidth="4.2"/>
          <ellipse rx={rx + 4.2} ry={ry + 4.2} stroke="#3a2018" strokeWidth="1.4"/>
        </g>
      </g>
      <g clipPath={`url(#${id}olho${lado})`}>
        <path data-p={`cima${lado}`} fill={`url(#${id}pele${lado})`}/>
        <path data-p={`baixo${lado}`} fill={`url(#${id}pele${lado})`}/>
        <path data-p={`cilio${lado}`} fill="none" stroke="#24130f" strokeLinecap="round"/>
      </g>
    </g>
  );
};

/**
 * O Lumi articulado: 19 camadas recortadas da pose original (scripts/lumi-camadas.mjs).
 * - humor: um humor de lumiMood.js; se o rig não souber fazê-lo, ele cede lugar à pose do kit
 * - gesto: { nome, n }: a cada n novo, faz o gesto (alegrar, festejar, acenar, piscadela, concordar, lamentar, assustar, irritar, emburrar)
 * - sozinho, de tempos em tempos, faz uma cena de cenas.js (o motor decide; nada passa por aqui)
 * - onPronto: avisa quando pode substituir a imagem estática
 */
export default function LumiVivo({ humor, gesto, onPronto }) {
  const id = useId().replace(/[^\w-]/g, "");
  const svg = useRef(null), motor = useRef(null), avisar = useRef(onPronto);
  const [pronto, setPronto] = useState(false);
  const mostra = pronto && temExpressao(humor);

  useEffect(() => { avisar.current = onPronto; });
  useEffect(() => {
    let vivo = true;
    carregarPecas().then(() => { if (vivo) { setPronto(true); avisar.current?.(); } }, () => {});
    return () => { vivo = false; };
  }, []);

  useLayoutEffect(() => {
    const pref = window.matchMedia("(prefers-reduced-motion: reduce)");
    const pecas = Object.fromEntries([...svg.current.querySelectorAll("[data-p]")].map(el => [el.dataset.p, el]));
    const m = motor.current = criarMotor(svg.current, pecas, { calmo: pref.matches });
    if (import.meta.env.DEV) svg.current.lumi = m;
    const mudou = () => m.acalmar(pref.matches);
    pref.addEventListener("change", mudou);
    return () => { pref.removeEventListener("change", mudou); m.destruir(); };
  }, []);

  useLayoutEffect(() => { if (temExpressao(humor)) motor.current.expressar(humor); }, [humor]);

  // só trabalha quando dá para ver: pose especial, aba escondida ou rolado para fora = parado
  useEffect(() => {
    let naTela = true;
    const conferir = () => motor.current.presente(mostra && naTela && document.visibilityState === "visible");
    const olheiro = new IntersectionObserver(([e]) => { naTela = e.isIntersecting; conferir(); });
    olheiro.observe(svg.current);
    document.addEventListener("visibilitychange", conferir);
    conferir();
    return () => { olheiro.disconnect(); document.removeEventListener("visibilitychange", conferir); };
  }, [mostra]);

  useEffect(() => {
    if (!mostra) return;
    const mouse = e => { if (e.pointerType !== "touch" || e.type === "pointerdown") motor.current.olharPara(e.clientX, e.clientY); };
    // no toque, pointermove morre quando a página começa a rolar; touchmove continua
    const dedo = e => { const t = e.touches[0]; if (t) motor.current.olharPara(t.clientX, t.clientY); };
    const op = { passive: true };
    window.addEventListener("pointermove", mouse, op);
    window.addEventListener("pointerdown", mouse, op);
    window.addEventListener("touchmove", dedo, op);
    return () => {
      window.removeEventListener("pointermove", mouse, op);
      window.removeEventListener("pointerdown", mouse, op);
      window.removeEventListener("touchmove", dedo, op);
    };
  }, [mostra]);

  const feito = useRef(gesto?.n);
  useEffect(() => { if (gesto && gesto.n !== feito.current) { feito.current = gesto.n; motor.current[gesto.nome]?.(); } }, [gesto]);

  return (
    <svg ref={svg} className={`lumi-vivo ${mostra ? "" : "lumi-vivo--fora"}`} viewBox="0 0 512 512" aria-hidden="true" focusable="false">
      <defs>
        {["E", "D"].map(l => (
          <linearGradient key={l} id={`${id}pele${l}`} gradientUnits="userSpaceOnUse" x1="0" y1="-23" x2="0" y2="23">
            {rig.pele[l].map((cor, i) => <stop key={i} offset={i / 2} stopColor={cor}/>)}
          </linearGradient>
        ))}
        <radialGradient id={`${id}luz`}>
          <stop offset="0" stopColor="#fff3cf"/><stop offset="0.35" stopColor="#ffc766" stopOpacity="0.75"/><stop offset="1" stopColor="#ffb54a" stopOpacity="0"/>
        </radialGradient>
        <radialGradient id={`${id}grao`}><stop offset="0" stopColor="#ffd98a" stopOpacity="0.85"/><stop offset="1" stopColor="#ffd98a" stopOpacity="0"/></radialGradient>
        <radialGradient id={`${id}bolha`} cx="0.4" cy="0.35"><stop offset="0" stopColor="#fff" stopOpacity="0.15"/><stop offset="0.7" stopColor="#a9e6cf" stopOpacity="0.45"/><stop offset="1" stopColor="#fbeecf" stopOpacity="0.8"/></radialGradient>
        <linearGradient id={`${id}fundo`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2c0a09"/><stop offset="1" stopColor="#4d100f"/></linearGradient>
        <clipPath id={`${id}boca`}><path data-p="recorte"/></clipPath>
      </defs>
      <g data-p="raiz">
        <g data-p="cabeca">
          <Peca nome="cabeca"/>
          <g data-p="furos"><Peca nome="furos"/></g>
          <g data-p="coracao"><Peca nome="coracao"/></g>
          <g data-p="lenteE"><Peca nome="lenteE"/><ellipse data-p="luzE" cx="108" cy="215" rx="17" ry="38" fill={`url(#${id}luz)`}/></g>
          <g data-p="lenteD"><Peca nome="lenteD"/><ellipse data-p="luzD" cx="396" cy="211" rx="22" ry="42" fill={`url(#${id}luz)`}/></g>
          <g data-p="bochechaE"><Peca nome="bochechaE"/></g>
          <g data-p="bochechaD"><Peca nome="bochechaD"/></g>
          <Olho lado="E" id={id}/>
          <Olho lado="D" id={id}/>
          {["E", "D"].map(l => (
            <g key={l} data-p={`sobr${l}`}><path d="M-13 2Q0 -4 13 1" fill="none" stroke="#2b1712" strokeWidth="4.2" strokeLinecap="round"/></g>
          ))}
          <g data-p="boca">
            <path data-p="labio" fill={`url(#${id}fundo)`}/>
            <g clipPath={`url(#${id}boca)`}><g data-p="lingua"><ellipse cy="-3" rx="13.6" ry="13.5" fill="#c93b3f"/><ellipse cy="-7" rx="9" ry="6" fill="#de5a5c" opacity="0.65"/></g></g>
            <path data-p="contorno" fill="none" stroke="#1d0a08" strokeWidth="3" strokeLinejoin="round"/>
            <path data-p="cantos" fill="none" stroke="#6b3a28" strokeWidth="2.4" strokeLinecap="round"/>
          </g>
        </g>
        <g data-p="cauda0"><Peca nome="cauda0"/>
          <g data-p="cauda1"><Peca nome="cauda1"/>
            <g data-p="cauda2"><Peca nome="cauda2"/>
              <g data-p="cauda3"><Peca nome="cauda3"/></g></g></g></g>
        <g data-p="bracoE"><Peca nome="bracoE"/><g data-p="maoE"><Peca nome="maoE"/></g></g>
        <g data-p="bracoD"><Peca nome="bracoD"/><g data-p="maoD"><Peca nome="maoD"/></g></g>
        <g data-p="corpo"><Peca nome="corpo"/></g>
        <g data-p="cachecol"><Peca nome="cachecol"/></g>
        <g data-p="sonho" visibility="hidden">
          <g data-p="bolha"><circle cx="-16" cy="4" r="19" fill={`url(#${id}bolha)`} stroke="#fff6e4" strokeOpacity="0.75" strokeWidth="1.6"/><ellipse cx="-22" cy="-4" rx="5" ry="3.4" transform="rotate(-35 -22 -4)" fill="#fff" opacity="0.85"/></g>
          {[0, 1, 2].map(i => (
            <g key={i} data-p={`z${i}`} fill="none" strokeLinecap="round" strokeLinejoin="round">
              <path d="M-8 -9H8L-8 9H8" stroke="#6a4a3c" strokeWidth="9.5"/><path d="M-8 -9H8L-8 9H8" stroke="#fdecd2" strokeWidth="6.4"/>
            </g>
          ))}
        </g>
        <g data-p="grao" visibility="hidden"><circle r="15" fill={`url(#${id}grao)`}/><circle r="4.2" fill="#fff3d6"/></g>
        <g data-p="notas" visibility="hidden">
          {[0, 1, 2].map(i => (
            <g key={i} data-p={`nota${i}`} strokeLinecap="round" strokeLinejoin="round">
              {[["#6a4a3c", 8], ["#fdecd2", 4.6]].map(([cor, traco]) => (
                <g key={cor} fill={cor} stroke={cor} strokeWidth={traco}>
                  <ellipse cx="-4" cy="10" rx="5.5" ry="4" transform="rotate(-20 -4 10)"/><path d="M1.5 8V-13Q4 -6 11 -4" fill="none"/>
                </g>
              ))}
            </g>
          ))}
        </g>
        <g data-p="fumaca" visibility="hidden" fill="#b9adab">
          {["E", "D"].flatMap(l => [0, 1, 2].map(i => (
            <g key={l + i} data-p={`fumo${l}${i}`}><circle r="12"/><circle cx="-9" cy="5" r="8" fill="#a3979a"/><circle cx="9" cy="4" r="9" fill="#a3979a"/><circle cx="-3" cy="-5" r="7" fill="#d3c9c5"/></g>
          )))}
        </g>
      </g>
    </svg>
  );
}
