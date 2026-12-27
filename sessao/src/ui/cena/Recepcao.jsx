import { lumiSrc } from "../../lumi.jsx";
import "./cena.css";

/** O saguão onde o casal retira o ingresso: o Lumi no guichê e o papel creme embaixo. */
export function Saguao({ pose, titulo, texto, children, rodape }) {
  return (
    <main className="saguao">
      <span className="lugar__sanefa" aria-hidden="true"/>
      <div className="saguao__miolo">
        <h1 className="saguao__titulo">{titulo}</h1>
        <p className="saguao__texto">{texto}</p>
        <div className="saguao__guiche"><img src={lumiSrc(pose)} alt="" className="saguao__lumi"/></div>
        {children}
        {rodape}
      </div>
    </main>
  );
}

/** As duas poltronas do casal: acende a de quem já tem nome; a outra fica guardada. */
export function DoisLugares({ nome, par, espera = "sua pessoa" }) {
  const lugar = (n, vazio) => (
    <span className={`lugares__um ${n ? "lugares__um--aceso" : ""}`}>
      <i key={n ? "sim" : "nao"}>{n ? n.trim()[0]?.toUpperCase() : ""}</i>
      <small>{n?.trim() || vazio}</small>
    </span>
  );
  return <div className="lugares" aria-hidden="true">{lugar(nome, "você")}{lugar(par, espera)}</div>;
}
