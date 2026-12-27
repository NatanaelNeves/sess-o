import { TMDB_BG, TMDB_IMG } from "../../tmdb.js";
import useRevelar from "../useRevelar.js";
import "./casal.css";

/**
 * A sintonia como o espaguete a dois: quanto mais parecidas as notas, mais curto o fio
 * entre os dois. `compat` vai de 0 a 100 (null = ainda sem notas em comum).
 */
export function Espaguete({ a, b, compat, fala }) {
  const [ref, visto] = useRevelar();
  const longe = 26 + (100 - (compat ?? 50)) * 0.9;      // meia distância entre os dois
  const xa = 170 - longe - 24, xb = 170 + longe + 24;
  const barriga = 78 + longe * 0.35;
  return (
    <div ref={ref} className={`espaguete ${visto ? "espaguete--visto" : ""}`}>
      <svg viewBox="0 0 340 210" aria-hidden="true">
        <defs>
          <pattern id="esp-toalha" width="26" height="26" patternUnits="userSpaceOnUse" patternTransform="skewX(-18)">
            <rect width="26" height="26" fill="#f7e6cf"/><path d="M0 0h13v13H0ZM13 13h13v13H13Z" fill="#c8323a"/>
          </pattern>
          <radialGradient id="esp-vela"><stop offset="0" stopColor="#ffcf7a" stopOpacity="0.55"/><stop offset="1" stopColor="#ffcf7a" stopOpacity="0"/></radialGradient>
        </defs>
        <circle cx="170" cy="62" r="128" fill="url(#esp-vela)"/>
        <path d="M0 160h340v50H0Z" fill="url(#esp-toalha)"/><path d="M0 160h340v6H0Z" fill="#2b1716" opacity="0.25"/>
        {/* a vela na garrafa */}
        <g><path d="M296 166v-30q0-8 5-12v-16h10v16q5 4 5 12v30Z" fill="#3f6b4c"/><path d="M302 108V86h8v22Z" fill="#fdf1dc"/><path className="espaguete__chama" d="M306 64q9 12 0 21-9-9 0-21Z" fill="#ffb54a"/></g>
        <ellipse cx="170" cy="176" rx="78" ry="17" fill="#fff6e8"/><ellipse cx="170" cy="173" rx="60" ry="11" fill="#e6d2b4"/>
        <g fill="none" stroke="#efc05a" strokeWidth="5" strokeLinecap="round">
          <path d="M120 170q20-34 48-24t52 24M126 164q34-40 66-12t18 14M134 172q34-24 72-2M146 156q20-20 44-2M138 160q10 18 34 8t30-12"/>
        </g>
        <g fill="#8e2f22"><circle cx="152" cy="146" r="9"/><circle cx="184" cy="143" r="10"/><circle cx="169" cy="156" r="8"/></g>
        <path className="espaguete__fio" d={`M${xa + 20} 74Q170 ${barriga} ${xb - 20} 74`} fill="none" stroke="#ffd77c" strokeWidth="4" strokeLinecap="round" pathLength="1"/>
        <g className="espaguete__um"><circle cx={xa} cy="70" r="27" fill="#a92c33"/><text x={xa} y="80">{a.name[0]}</text></g>
        <g className="espaguete__um espaguete__um--dir"><circle cx={xb} cy="70" r="27" fill="#7a4a30"/><text x={xb} y="80">{b.name[0]}</text></g>
        <path className="espaguete__coracao" transform="translate(170 34)" d="M0 12C-16 1-13-11-5-11-2-11 0-8 0-6 0-8 2-11 5-11 13-11 16 1 0 12Z" fill="#f2a7a0"/>
      </svg>
      <dl className="espaguete__notas">
        <div><dt>{a.name}</dt><dd>★ {a.nota}</dd></div>
        {compat !== null && <div className="espaguete__meio"><dt>em sintonia</dt><dd>{compat}%</dd></div>}
        <div><dt>{b.name}</dt><dd>★ {b.nota}</dd></div>
      </dl>
      <p className="espaguete__fala">{fala}</p>
    </div>
  );
}

/** O favorito do casal no cinema, projetado na tela grande, com a plateia embaixo. */
export function TelaGrande({ filme, nota, primeira }) {
  const fundo = filme?.backdrop ? `${TMDB_BG}${filme.backdrop}` : filme?.poster ? `${TMDB_IMG}${filme.poster}` : null;
  return (
    <div className="telona">
      {filme && (
        <div className="telona__tela">
          {fundo && <img src={fundo} alt="" loading="lazy"/>}
          <p><span>O favorito na tela grande</span><b>{filme.title}</b></p>
          <em>★ {nota}</em>
        </div>
      )}
      <span className="telona__plateia" aria-hidden="true">{Array.from({ length: 9 }, (_, i) => <i key={i} className={i === 4 || i === 5 ? "nossa" : ""}/>)}</span>
      {primeira && <p className="telona__primeira">{primeira}</p>}
    </div>
  );
}

/** Os números do casal como créditos finais: função à esquerda, nome à direita. */
export function CreditosFinais({ linhas }) {
  return (
    <dl className="rolagem">
      {linhas.map(([papel, nome, extra]) => (
        <div key={papel}><dt>{papel}</dt><dd>{nome}{extra && <small>{extra}</small>}</dd></div>
      ))}
    </dl>
  );
}
