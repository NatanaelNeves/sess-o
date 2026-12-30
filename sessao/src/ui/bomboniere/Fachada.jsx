import { Pipoca, Pipoqueira, Placa } from "./pecas.jsx";
import { lerVisita, novidadeDaLoja } from "./visita.js";
import { ITENS } from "../claqui/catalogo.js";
import { precoDe } from "../../pipocas.js";
import { tem } from "../claqui/guardaRoupa.js";

const NA_VITRINE = ["chapeu_cartola", "conjunto_vampiro", "conjunto_espaco", "conjunto_faroeste", "conjunto_gala", "conjunto_pijama"];

/** A bombonière vista da rua, no Início: a pipoqueira com o saldo e três roupas na vitrine. Sem as trocas (`pronta`) o visor fica apagado: o número seria maior que o de verdade. */
export default function FachadaDaBomboniere({ conta, meus, presente, pronta = true, diario, onAbrir }) {
  const selo = novidadeDaLoja({ ganho: conta.ganho, presente, visita: lerVisita(diario) });
  const pecas = [
    ...(presente ? ["conjunto_estreia"] : []),
    ...NA_VITRINE.filter(id => { const i = ITENS.find(x => x.id === id); return i.tipo === "conjunto" && !tem(meus, i) && precoDe(i, meus) !== null; }),
    ...NA_VITRINE,
  ].filter((id, i, l) => l.indexOf(id) === i).slice(0, 3);
  return (
    <button type="button" className="bombo-fachada" onClick={onAbrir}
      aria-label={`Bombonière.${pronta ? ` Vocês têm ${conta.saldo} pipocas.` : ""}${selo === "Um presente" ? " Há um presente esperando." : ""} Entrar`}>
      <span className="bombo-fachada__placa"><Placa id="pf"/></span>
      {selo && <span className="bombo-fachada__selo">{selo[0] === "+" && <Pipoca/>}{selo}</span>}
      <span className="bombo-toldo bombo-toldo--rua"/>
      <span className="bombo-fachada__janela">
        <span className="bombo-fachada__maquina"><Pipoqueira id="mf" saldo={pronta ? conta.saldo : 0} visor={pronta ? conta.saldo : ""}/></span>
        <span className="bombo-fachada__pecas">
          {pecas.map(id => <img key={id} src={`/assets/kit/claqui/loja/${id}.webp`} alt="" loading="lazy" draggable={false}/>)}
        </span>
      </span>
      <span className="bombo-fachada__balcao">
        <span className="bombo-fachada__frase">Troquem pipocas por roupas para o Claqui</span>
        <span className="bombo-botao">Entrar</span>
      </span>
    </button>
  );
}
