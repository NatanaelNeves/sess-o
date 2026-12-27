import CenaDoCartaz from "./CenaDoCartaz.jsx";
import { Letras } from "./Letreiro.jsx";
import LumiEmCena from "./LumiEmCena.jsx";
import "./fachada.css";

// os prédios da rua: [x, largura, altura]; as janelas acesas saem da conta, sempre iguais
const PREDIOS = [[0, 120, 190], [112, 90, 260], [196, 130, 150], [318, 84, 225], [396, 140, 300], [528, 100, 180], [622, 120, 250], [736, 96, 160], [826, 130, 280], [950, 90, 200], [1034, 130, 240], [1158, 100, 170], [1252, 124, 290], [1370, 90, 210], [1454, 146, 160]];

const Cidade = () => (
  <svg className="rua__cidade" viewBox="0 0 1600 320" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    {PREDIOS.map(([x, w, h], p) => (
      <g key={x}>
        <path d={`M${x} 320V${320 - h}h${w}v${h}Z`} fill={p % 2 ? "#1d2147" : "#161937"}/>
        {Array.from({ length: Math.floor(h / 34) * Math.floor(w / 26) }, (_, n) => {
          const cols = Math.floor(w / 26), cx = x + 10 + (n % cols) * 26, cy = 334 - h + Math.floor(n / cols) * 34;
          return (n * 7 + p * 5) % 11 < 3 ? <rect key={n} x={cx} y={cy} width="11" height="15" fill="#ffc774" opacity={0.25 + ((n + p) % 3) * 0.2}/> : null;
        })}
      </g>
    ))}
  </svg>
);

// o casal chega de costas, dividindo o guarda-chuva
const Casal = () => (
  <svg className="fachada__casal" viewBox="0 0 120 150" aria-hidden="true">
    <path d="M14 48a46 44 0 0192 0q-11-7-21 0-12-8-25 0-13-8-25 0-10-7-21 0Z" fill="#d23a3f"/><path d="M60 4v44M60 40v52" stroke="#120c18" strokeWidth="3" strokeLinecap="round"/>
    <g fill="#120c18">
      <circle cx="44" cy="62" r="10"/><path d="M30 80q14-10 28 0l3 34-7 1-2 33h-7l-2-28-3 28h-7l-1-33-5-1Z"/>
      <circle cx="76" cy="66" r="9.5"/><path d="M63 83q13-9 26 0l6 42H84l-1 23h-6l-1-22-2 22h-6l-2-23h-7Z"/><path d="M56 88l6-2 4 12-7 1Z"/>
    </g>
  </svg>
);

/**
 * A primeira tela do site: a rua, o cinema aceso com o letreiro (que é o título da página),
 * dois cartazes na parede e a porta aberta. `children` é o que o Sessão é e como entrar.
 */
export default function Fachada({ convite, children }) {
  const titulo = convite ? ["Guardaram um", "lugar pra você"] : ["Em cartaz:", "vocês dois"];
  return (
    <section className="rua" aria-labelledby="ent-titulo">
      <span className="rua__estrelas" aria-hidden="true"/>
      <Cidade/>
      <span className="rua__chao" aria-hidden="true"/>
      <div className="rua__palco">
        <div className={`fachada ${convite ? "fachada--convite" : ""}`}>
          <LumiEmCena className="fachada__lumi" {...(convite ? { humor: "excited", pose: "hugHeart", gesto: "festejar" } : { humor: "waving", pose: "acenando", gesto: "acenar" })}/>
          <span className="fachada__lamina" aria-hidden="true">{[..."SESSÃO"].map((l, i) => <b key={i} style={{ "--i": i }}>{l}</b>)}</span>
          <div className="ent-letreiro">
            <span className="ent-letreiro__lampadas ent-letreiro__lampadas--cima" aria-hidden="true"/>
            <span className="ent-letreiro__lampadas ent-letreiro__lampadas--baixo" aria-hidden="true"/>
            <h1 id="ent-titulo" className="ent-letreiro__painel" aria-label={titulo.join(" ")}><Letras linhas={titulo}/></h1>
          </div>
          <div className="fachada__parede" aria-hidden="true">
            <span className="fachada__cartaz"><CenaDoCartaz id="proa"/></span>
            <span className="fachada__porta"><i/><i/><i/><i/></span>
            <span className="fachada__cartaz"><CenaDoCartaz id="lua"/></span>
          </div>
          <Casal/>
        </div>
        <div className="ent-oque">{children}</div>
      </div>
    </section>
  );
}
