import "./cena.css";

/** O projetor da cabine de máquinas (Configurações): cada ajuste dá um tranco nos rolos. */
export default function Projetor({ giros = 0 }) {
  return (
    <svg className="projetor" viewBox="0 0 220 170" style={{ "--giro": `${giros * 144}deg` }} aria-hidden="true">
      {/* o feixe desce até o ingresso, que cobre a ponta dele: nenhuma aresta fica à mostra */}
      <defs><linearGradient id="projetor-luz" gradientUnits="userSpaceOnUse" x1="60" y1="118" x2="-150" y2="196"><stop offset="0" stopColor="#ffd79a" stopOpacity=".62"/><stop offset=".55" stopColor="#ffce82" stopOpacity=".22"/><stop offset="1" stopColor="#ffce82" stopOpacity="0"/></linearGradient></defs>
      <path d="M60 108L-190 150V230H46L60 130z" fill="url(#projetor-luz)"/>
      <path d="M112 150l-22 20M160 150l22 20M136 150v20" stroke="var(--cacau-500)" strokeWidth="7" strokeLinecap="round"/>
      <rect x="84" y="88" width="104" height="62" rx="12" fill="var(--cacau-600)"/>
      <rect x="84" y="88" width="104" height="20" rx="10" fill="var(--cacau-500)"/>
      <rect x="60" y="106" width="28" height="26" rx="5" fill="var(--cacau-500)"/>
      <rect x="56" y="102" width="9" height="34" rx="4" fill="var(--lente-400)"/>
      <circle cx="168" cy="130" r="5" fill="var(--lente-400)"/>
      <path d="M108 122h36M108 132h26" stroke="var(--cacau-800)" strokeWidth="4" strokeLinecap="round"/>
      <Rolo x={112} y={52} r={34}/>
      <Rolo x={176} y={64} r={26}/>
    </svg>
  );
}

function Rolo({ x, y, r }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="projetor__rolo">
        <circle r={r} fill="var(--cacau-700)" stroke="var(--cachecol-500)" strokeWidth="5"/>
        {[0, 72, 144, 216, 288].map(a => <circle key={a} r={r * 0.2} cx={r * 0.56 * Math.cos(a * Math.PI / 180)} cy={r * 0.56 * Math.sin(a * Math.PI / 180)} fill="var(--cacau-950)"/>)}
        <circle r={r * 0.14} fill="var(--lente-400)"/>
      </g>
    </g>
  );
}
