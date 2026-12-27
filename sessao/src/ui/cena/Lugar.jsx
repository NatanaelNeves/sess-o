import "./cena.css";

/**
 * O lugar do cinema em que cada aba acontece: a sala (Início), a cinemateca (Acervo),
 * a rua da fachada (Lista) e o palco (Casal). É só luz e cenário, atrás da tela.
 */
const LUGAR_DA_ABA = {
  home: "sala",
  diary: "cinemateca", acervo: "cinemateca",
  watchlist: "rua",
  profile: "palco", perfil: "palco",
};

export default function Lugar({ aba }) {
  const lugar = LUGAR_DA_ABA[aba];
  if (!lugar) return null;
  return (
    <div key={lugar} className={`lugar lugar--${lugar}`} aria-hidden="true">
      {lugar === "cinemateca" && <Bobina/>}
      {lugar === "palco" && <span className="lugar__sanefa"/>}
    </div>
  );
}

// a bobina gigante, saindo de quadro, que gira devagar enquanto se rola a cinemateca
function Bobina() {
  return (
    <svg className="lugar__bobina" viewBox="-100 -100 200 200">
      <circle r="96" fill="none" stroke="currentColor" strokeWidth="5"/>
      <circle r="88" fill="none" stroke="currentColor" strokeWidth="1"/>
      {Array.from({ length: 5 }, (_, i) => {
        const a = (i / 5) * 2 * Math.PI;
        return <circle key={i} cx={56 * Math.cos(a)} cy={56 * Math.sin(a)} r="24" fill="none" stroke="currentColor" strokeWidth="3"/>;
      })}
      <circle r="17" fill="none" stroke="currentColor" strokeWidth="3"/>
      <circle r="5" fill="currentColor"/>
    </svg>
  );
}
