import { useState } from "react";
import { lumiSrc } from "../../lumi.jsx";
import { hapticSelect } from "../../nativeDevice.js";
import { CARTAZES, cartazDoGenero } from "../referencias.js";
import "./casal.css";

/* ---------- as cenas: silhuetas desenhadas aqui, inspiradas em cenas famosas (300 x 400) ---------- */

// uma pessoa de costas, com os pés em (x, y)
const Pessoa = ({ x, y, s = 1, cor = "#140b12", giro = 0 }) => (
  <g transform={`translate(${x} ${y}) rotate(${giro}) scale(${s})`} fill={cor}>
    <circle cx="0" cy="-54" r="7.4"/>
    <path d="M-10-42Q0-49 10-42L11.5-20 7.5-18 6.5 0H1L0-17-1 0H-6.5L-7.5-18-11.5-20Z"/>
  </g>
);
const Estrelas = ({ ate = 200, n = 34 }) => Array.from({ length: n }, (_, i) => (
  <circle key={i} cx={(i * 83 + 17) % 300} cy={(i * 47 + 9) % ate} r={i % 5 === 0 ? 1.5 : 0.8} fill="#fff3d6" opacity={0.35 + (i % 4) * 0.18}/>
));

function Lua() {
  return (
    <>
      <rect width="300" height="400" fill="url(#ct-lua)"/>
      <Estrelas/>
      <circle cx="158" cy="132" r="104" fill="#ffe9b8" opacity="0.14"/>
      <circle cx="158" cy="132" r="88" fill="#fdeec9"/>
      <g fill="#e9d2a0" opacity="0.7"><circle cx="118" cy="98" r="13"/><circle cx="196" cy="94" r="8"/><circle cx="204" cy="168" r="17"/><circle cx="136" cy="190" r="9"/></g>
      {/* a bicicleta de dois lugares, com o Lumi na cestinha */}
      <g className="cartaz__voo">
        <g fill="none" stroke="#141a3a" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="116" cy="168" r="14"/><circle cx="194" cy="156" r="14"/>
          <path d="M116 168l12-22 24 19 12-22 24 2 6 11M128 146l36-3M152 165l-36 3M186 145l-4-10 8-2M128 146l-3-7M164 143l-3-7"/>
        </g>
        <g fill="#141a3a">
          <circle cx="133" cy="107" r="7.5"/><path d="M124 140q0-22 9-25 8 1 10 12l16 4-1 5-20-2 2 8 10 18-5 3-14-20Z"/>
          <circle cx="169" cy="103" r="7.5"/><path d="M160 137q0-22 9-25 7 1 9 11l11 7-2 5-13-5 2 9 9 17-5 3-13-19Z"/>
          <path d="M189 132h17l-2 13h-13Z"/>
        </g>
        <image href={lumiSrc("headHappy")} x="186" y="112" width="24" height="24"/>
      </g>
      <path d="M0 262l14-32 12 26 16-44 18 46 14-26 16 34 22-18 20 16 24-10 26 12 18-28 14 24 18-42 18 46 14-24 16 28 12-20v150H0Z" fill="#0c1026"/>
    </>
  );
}

function Proa() {
  return (
    <>
      <rect width="300" height="400" fill="url(#ct-proa)"/>
      <circle cx="96" cy="176" r="34" fill="#fff0c4"/>
      <g stroke="#ffe3a8" strokeWidth="2" opacity="0.55" strokeLinecap="round"><path d="M0 96h84M36 112h96M196 70h104M214 86h70M0 58h46"/></g>
      <rect y="206" width="300" height="194" fill="#3b1e45"/>
      <g stroke="#ffbf86" strokeWidth="2" strokeLinecap="round" opacity="0.7"><path d="M66 214h62M74 224h44M52 236h34M84 248h30M10 230h22"/></g>
      {/* a proa avança da direita; os dois na ponta, de braços abertos */}
      <path d="M300 190L176 214Q150 220 142 212l24 74Q186 340 214 400H300Z" fill="#170d1c"/>
      <g fill="none" stroke="#170d1c" strokeWidth="2.4"><path d="M150 196l150-30M150 206l150-28M172 212v-20M200 206v-21M230 200v-22M262 194v-23"/></g>
      <g transform="translate(168 200)" fill="#170d1c">
        <circle cx="0" cy="-56" r="7.4"/><path d="M-9-45Q0-51 9-45L11 0H-10Z"/>
        <circle cx="14" cy="-61" r="7.6"/><path d="M6-50Q15-56 24-49L26 0H8Z"/>
        <path d="M-6-44L-44-54l1-5 38 6ZM20-48l36-12 2 5-35 16Z"/>
        <path className="cartaz__pano" d="M-10-30Q-26-24-36-31-28-14-10-12Z"/>
      </g>
    </>
  );
}

function Sois() {
  return (
    <>
      <rect width="300" height="400" fill="url(#ct-sois)"/>
      <circle cx="112" cy="128" r="60" fill="#ffdf9e" opacity="0.2"/>
      <circle cx="112" cy="128" r="36" fill="#fff4d2"/>
      <circle cx="196" cy="166" r="27" fill="#ff8a55"/>
      <path d="M0 218q70-22 150-8t150-10v200H0Z" fill="#a8543a"/>
      <path d="M0 246q90-26 180-6t120-6v170H0Z" fill="#6f3130"/>
      <g fill="#2a1220"><path d="M14 252a34 30 0 0168 0Z"/><path d="M41 252v-15a7 7 0 0114 0v15Z" fill="#ffb765"/><path d="M224 246h5l2-62h-3l1-16h-3l1 16h-3ZM216 206h20v3h-20Z"/></g>
      <path d="M0 268q120-34 300-6v138H0Z" fill="#2a1220"/>
      <Pessoa x="140" y="258" s="1.12" cor="#2a1220"/><Pessoa x="168" y="257" s="1.02" cor="#2a1220"/>
      <path d="M149 226l11 3" stroke="#2a1220" strokeWidth="5" strokeLinecap="round"/>
    </>
  );
}

function Chuva() {
  return (
    <>
      <rect width="300" height="400" fill="url(#ct-chuva)"/>
      <g fill="#0d2536"><path d="M0 60h54v212H0ZM62 96h46v176H62ZM222 44h78v228h-78Z"/></g>
      <g fill="#ffcf7a" opacity="0.75"><path d="M10 84h12v18H10ZM32 84h12v18H32ZM10 126h12v18H10ZM74 120h10v16H74ZM240 72h14v20h-14ZM268 72h14v20h-14ZM268 116h14v20h-14ZM240 160h14v20h-14Z"/></g>
      <circle cx="196" cy="86" r="74" fill="#ffd98f" opacity="0.2"/><circle cx="196" cy="86" r="36" fill="#ffe3a3" opacity="0.45"/>
      <g fill="#071521"><path d="M193 104h6v168h-6ZM184 268h24v8h-24Z"/><path d="M184 104l-4-28h32l-4 28ZM182 72q14-16 28 0Z"/></g>
      <path d="M186 78h20l-3 22h-14Z" fill="#fff0bd"/>
      {/* um pendurado no poste, o outro com o guarda-chuva */}
      <g fill="#071521">
        <circle cx="166" cy="184" r="7.6"/><path d="M174 193l20-13 3 5-19 17 5 22 13 24-6 4-17-23-4 27h-7l1-40-2-15Z"/>
        <path d="M166 200l-26-14 2-5 28 11Z"/>
        <circle cx="106" cy="206" r="7.6"/><path d="M96 218q10-6 20 0l1 22-3 32h-6l-1-28-3 28h-6l-3-32Z"/><path d="M114 219l6-20 5 1-5 24Z"/>
      </g>
      <g className="cartaz__pano"><path d="M84 184a38 34 0 0176-6q-10-6-18 0-10-7-20 0-10-5-19 3-10-5-19 3Z" fill="#c8323a"/><path d="M121 148v52" stroke="#071521" strokeWidth="2.4"/></g>
      <rect y="272" width="300" height="128" fill="#071521"/>
      <g fill="#ffd98f" opacity="0.45"><ellipse cx="196" cy="290" rx="52" ry="5"/><ellipse cx="180" cy="304" rx="30" ry="3"/><ellipse cx="106" cy="294" rx="26" ry="3"/></g>
      <g className="cartaz__chuva" stroke="#cfe8f2" strokeWidth="1.3" strokeLinecap="round" opacity="0.5">
        {Array.from({ length: 38 }, (_, i) => { const x = (i * 61) % 310, y = (i * 97) % 290; return <path key={i} d={`M${x} ${y}l-5 16`}/>; })}
      </g>
    </>
  );
}

function Estrada() {
  return (
    <>
      <rect width="300" height="400" fill="url(#ct-estrada)"/>
      <circle cx="152" cy="150" r="96" fill="#d8ffb8" opacity="0.28"/>
      <g fill="#1c7a56"><path d="M96 204v-52l9-20 9 20v52ZM118 204v-84l11-28 11 28v84ZM144 204V96l12-36 12 36v108ZM172 204v-78l10-26 10 26v78ZM196 204v-48l8-18 8 18v48Z"/></g>
      <g fill="#c9ffb0"><path d="M126 130h5v12h-5ZM153 104h6v14h-6ZM153 130h6v14h-6ZM179 138h5v12h-5ZM103 160h4v9h-4ZM202 164h4v9h-4Z"/></g>
      <path d="M0 214q60-24 150-14t150-6v206H0Z" fill="#14573f"/>
      <path d="M0 236q90-20 300 0v164H0Z" fill="#0f3f33"/>
      {/* a estrada de tijolos vem em curva até quem olha */}
      <path d="M148 204q34 14 6 34t-50 48-30 114h176q-4-70-28-104t-34-54-28-38Z" fill="#f0b83a"/>
      <g fill="none" stroke="#b67c1c" strokeWidth="2"><path d="M150 214l16 1M146 226l26 2M128 242l54 2M112 260l84 2M98 282l116 2M88 306l140 2M80 334l160 2M158 204l6 12-8 14M140 234l-4 10 8 18M170 228l0 18M160 244l-4 18-22 22M178 262l2 22 20 24M150 284l-6 24M126 308l-8 28M170 308l2 28"/></g>
      <g fill="#e8434a"><circle cx="34" cy="262" r="5"/><circle cx="58" cy="284" r="6"/><circle cx="20" cy="298" r="7"/><circle cx="262" cy="258" r="5"/><circle cx="282" cy="282" r="6"/><circle cx="250" cy="292" r="7"/><circle cx="72" cy="256" r="4"/><circle cx="236" cy="262" r="4"/></g>
      <Pessoa x="138" y="272" s="1.08" cor="#0b241f"/><Pessoa x="166" y="271" s="0.98" cor="#0b241f"/>
      <path d="M147 241l11 3" stroke="#0b241f" strokeWidth="5" strokeLinecap="round"/>
      <path d="M131 273h6M140 273h6" stroke="#ff4d57" strokeWidth="4" strokeLinecap="round"/>
      <image href={lumiSrc("em_pe")} x="180" y="242" width="34" height="34"/>
    </>
  );
}

function Relogio() {
  return (
    <>
      <rect width="300" height="400" fill="url(#ct-relogio)"/>
      <g fill="#2b2152" opacity="0.9"><path d="M-10 50q40-34 80-10 30-34 74-12 40-26 76 4 40-20 90 14v34H-10Z"/></g>
      <path className="cartaz__raio" d="M214 0l-34 46 20-3-34 40 16-3-22 26" fill="none" stroke="#dff4ff" strokeWidth="4" strokeLinejoin="round"/>
      <g fill="#120d26"><path d="M92 246V132h116v114ZM84 132l66-44 66 44ZM60 246v-60h180v60ZM54 186h192v8H54Z"/><path d="M148 92h4V72h-4Z"/></g>
      <circle cx="150" cy="152" r="24" fill="#ffeec0"/><circle cx="150" cy="152" r="24" fill="none" stroke="#6d5a8e" strokeWidth="3"/>
      {/* dez e quatro */}
      <path d="M150 152l-13-8M150 152l7 17" stroke="#120d26" strokeWidth="3" strokeLinecap="round"/>
      <g fill="#ffcf7a" opacity="0.8"><path d="M76 206h10v24H76ZM98 206h10v24H98ZM192 206h10v24h-10ZM214 206h10v24h-10ZM140 210h20v36h-20Z"/></g>
      <path d="M0 246h300v154H0Z" fill="#0b0819"/>
      {/* os dois rastros de fogo saem dos pés deles rumo à torre */}
      <g className="cartaz__fogo"><path d="M142 250Q124 290 76 400h26q30-90 46-150ZM158 250q18 50 66 150h-26q-30-90-46-150Z" fill="#ff7a2f"/><path d="M145 254q-14 50-52 146h9q30-90 46-146ZM155 254q14 50 52 146h-9q-30-90-46-146Z" fill="#ffe08a"/></g>
      <Pessoa x="136" y="278" s="1.08" cor="#07050f"/><Pessoa x="166" y="277" s="0.98" cor="#07050f"/>
    </>
  );
}

const CENAS = { lua: Lua, proa: Proa, sois: Sois, chuva: Chuva, estrada: Estrada, relogio: Relogio };
const CEUS = {
  lua: ["#1b2457", "#3a3f86", "#12183c"], proa: ["#e8637a", "#ffb56b", "#5b2a52"], sois: ["#7a3b63", "#f08a55", "#ffce85"],
  chuva: ["#17415a", "#2b6c80", "#0c2434"], estrada: ["#1f8d6b", "#8fd38a", "#d8f2a0"], relogio: ["#1a1440", "#4a3a8a", "#241a52"],
};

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
  const Cena = CENAS[id];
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
          <svg className="cartaz__cena" viewBox="0 0 300 400" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
            <defs><linearGradient id={`ct-${id}`} x1="0" y1="0" x2="0" y2="0.7">{CEUS[id].map((c, n) => <stop key={c} offset={n / 2} stopColor={c}/>)}</linearGradient></defs>
            <Cena/>
          </svg>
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
