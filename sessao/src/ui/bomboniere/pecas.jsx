// As peças da bombonière, desenhadas em SVG: a pipoca (a moeda), a placa de lâmpadas, a pipoqueira e o toldo.
import { useRef } from "react";
import usePausaForaDaTela from "../usePausaForaDaTela.js";
import "./bomboniere.css";

/** Uma pipoca. É o símbolo da moeda em todo o app. */
export function Pipoca({ className = "" }) {
  return (
    <svg className={`pip ${className}`} viewBox="0 0 24 24" aria-hidden="true">
      <g fill="#a9661f"><circle cx="8.2" cy="8.4" r="6.5"/><circle cx="16" cy="8" r="6.3"/><circle cx="17.4" cy="15" r="5.8"/><circle cx="9" cy="16" r="6.6"/></g>
      <circle cx="8.2" cy="8.4" r="5.6" fill="#fff1d2"/><circle cx="16" cy="8" r="5.4" fill="#fffaf0"/><circle cx="17.4" cy="15" r="4.9" fill="#ffe8bb"/><circle cx="9" cy="16" r="5.7" fill="#ffdf9f"/>
      <path d="M11 10.2q3.4-.6 3.6 2.4-.6 3-3.6 2.6-2.4-1.4 0-5z" fill="#dd8f2c"/>
      <g fill="none" stroke="#c98435" strokeWidth=".9" strokeLinecap="round" opacity=".75"><path d="M5 11.6q2.4 1.4 4.4-.4M13.6 10.6q2.8 1.4 5.4-.2M14.6 17.4q1.8 1.4 4 .4M6 18.6q2.4 1.4 4.6-.6"/></g>
    </svg>
  );
}

/** "120 pipocas" na forma curta: o número e a pipoca. */
export const Preco = ({ n }) => <span className="bombo-preco"><Pipoca/>{n}<span className="sr-only"> pipocas</span></span>;

const naCurva = (a, b, c, t) => [0, 1].map(i => (1 - t) ** 2 * a[i] + 2 * t * (1 - t) * b[i] + t * t * c[i]);
const LAMPADAS = (() => {
  const luz = [[20.5, 68], [299.5, 68]];
  for (let i = 0; i <= 15; i++) {
    luz.push(naCurva([15, 45], [160, -11], [305, 45], i / 15));
    if (i % 15) luz.push(naCurva([26, 92], [160, 47], [294, 92], i / 15));
  }
  return luz.map(([x, y]) => ({ x: +x.toFixed(1), y: +y.toFixed(1), atraso: `${(-(Math.round(x / 19) % 3) * 0.3).toFixed(1)}s` }));
})();

/** A placa em arco, com as lâmpadas correndo em volta. `id` separa as curvas quando há duas na tela. */
export function Placa({ id, children = "Bombonière" }) {
  const ref = useRef(null);
  usePausaForaDaTela(ref);
  return (
    <svg ref={ref} className="bombo-placa" viewBox="0 0 320 104" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-o`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffe9ae"/><stop offset=".5" stopColor="#ffc24f"/><stop offset="1" stopColor="#b9701c"/></linearGradient>
        <linearGradient id={`${id}-v`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e2484a"/><stop offset="1" stopColor="#8f1722"/></linearGradient>
      </defs>
      <path d="M8 43Q160-18 312 43L302 101Q160 50 18 101Z" fill="#3a1210"/>
      <path d="M12 42Q160-14 308 42L299 95Q160 46 21 95Z" fill={`url(#${id}-o)`}/>
      <path d="M22 48Q160-3 298 48L291 86Q160 42 29 86Z" fill={`url(#${id}-v)`} stroke="#5f0f19" strokeWidth="2"/>
      <path d="M27 50Q160 3 293 50L292 57Q160 12 28 57Z" fill="#fff" opacity=".2"/>
      <path id={`${id}-a`} d="M20 82Q160 33 300 82" fill="none"/>
      <text className="bombo-placa__t" textAnchor="middle"><textPath href={`#${id}-a`} startOffset="50%">{children}</textPath></text>
      {LAMPADAS.map((l, i) => <circle key={i} className="bombo-lampada" cx={l.x} cy={l.y} r="4.3" style={{ animationDelay: l.atraso }}/>)}
    </svg>
  );
}

const CHEIA = 520;   // a partir daqui o vidro já está cheio
function graosPara(saldo) {
  const linhas = Math.round(Math.min(1, 0.2 + saldo / CHEIA) * 9), graos = [];
  for (let l = 0; l < linhas; l++) {
    const falta = l > linhas - 4 ? (l - linhas + 4) * 1.7 : 0, n = Math.round(11 - falta);
    for (let c = 0; c < n; c++) {
      const x = Math.round(100 + (c - (n - 1) / 2) * 15.5 - 12 + (l % 2) * 7 - 3 + ((l * 7 + c * 5) % 5));
      const y = Math.round(178 - l * 10.5 + ((c * 3 + l) % 5));
      graos.push({ x, y, giro: (c * 71 + l * 43) % 360 });
    }
  }
  return graos;
}

/** A pipoqueira: o vidro enche conforme o saldo, e o visor mostra quantas são. */
export function Pipoqueira({ id, saldo, visor = saldo, estouro }) {
  const u = n => `url(#${id}-${n})`;
  return (
    <svg className="bombo-maquina" viewBox="0 0 200 262" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-lata`} x1="0" x2="1"><stop offset="0" stopColor="#8f1f27"/><stop offset=".25" stopColor="#e2484a"/><stop offset=".6" stopColor="#c4322f"/><stop offset="1" stopColor="#7a1622"/></linearGradient>
        <linearGradient id={`${id}-vidro`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff0c0"/><stop offset="1" stopColor="#ffb44f"/></linearGradient>
        <clipPath id={`${id}-corte`}><rect x="17" y="64" width="166" height="140"/></clipPath>
        <symbol id={`${id}-grao`} viewBox="0 0 24 24"><circle cx="8.2" cy="8.4" r="6.4" fill="#fff1d2" stroke="#a9661f"/><circle cx="16" cy="8" r="6.2" fill="#fffaf0" stroke="#a9661f"/><circle cx="17.4" cy="15" r="5.7" fill="#ffe8bb" stroke="#a9661f"/><circle cx="9" cy="16" r="6.5" fill="#ffdf9f" stroke="#a9661f"/><circle cx="12.4" cy="11.8" r="4.4" fill="#fff1d2"/><path d="M11 10.2q3.4-.6 3.6 2.4-.6 3-3.6 2.6-2.4-1.4 0-5z" fill="#dd8f2c"/></symbol>
      </defs>
      <path d="M24 60Q28 6 100 6T176 60Z" fill={u("lata")}/><path d="M6 58H194L186 76H14Z" fill={u("lata")}/><path d="M6 58H194" stroke="#ffc774" strokeWidth="3"/>
      <rect x="14" y="74" width="172" height="132" fill={u("vidro")}/>
      <path d="M100 74V88" stroke="#6b5148" strokeWidth="5"/><path d="M70 88H130L122 118Q100 126 78 118Z" fill="#8a7a76"/><path d="M70 88H130L128 95H72Z" fill="#c9bcb4"/><path d="M130 92h16" stroke="#6b5148" strokeWidth="4" strokeLinecap="round"/>
      <g clipPath={u("corte")}>
        {graosPara(saldo).map((g, i) => <use key={i} href={`#${id}-grao`} x={g.x} y={g.y} width="22" height="22" transform={`rotate(${g.giro} ${g.x + 11} ${g.y + 11})`}/>)}
        {estouro > 0 && <g key={estouro} className="bombo-estouro">{Array.from({ length: 12 }, (_, i) => <use key={i} href={`#${id}-grao`} x="89" y="84" width="20" height="20" style={{ "--dx": `${((i * 47) % 130) - 65}px`, "--alto": `${-12 - (i * 5) % 14}px`, "--cai": `${62 + (i * 7) % 20}px`, animationDelay: `${i * 55}ms` }}/>)}</g>}
      </g>
      <path d="M30 78L62 78 34 202 20 202V120Z" fill="#fff" opacity=".2"/><path d="M14 74V206M186 74V206" stroke="#d9a552" strokeWidth="7"/>
      <path d="M8 204H192V254Q192 260 186 260H14Q8 260 8 254Z" fill={u("lata")}/><path d="M8 206H192" stroke="#ffc774" strokeWidth="4"/><path d="M62 222h76v28H62z" fill="#6d141f"/><path d="M90 236h20" stroke="#ffc774" strokeWidth="4" strokeLinecap="round"/>
      <rect x="38" y="17" width="124" height="40" rx="6" fill="#7a1622" stroke="#ffc774" strokeWidth="2.5"/><text x="100" y="49" textAnchor="middle" className="bombo-maquina__n">{visor}</text>
    </svg>
  );
}
