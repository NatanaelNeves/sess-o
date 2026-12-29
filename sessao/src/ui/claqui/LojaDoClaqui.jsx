import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import useBackClose from "../useBackClose.js";
import useVoltarDeslizando from "../useVoltarDeslizando.js";
import { hapticMedium, hapticSelect, hapticSuccess } from "../../nativeDevice.js";
import { lumiSrc } from "../../lumi.jsx";
import { daSecao, SECOES } from "./catalogo.js";
import Rig from "../lumivivo/Rig.jsx";
import { comItem, soOQueTem, tem, usando, useTraje, vestirClaqui } from "./guardaRoupa.js";
import "./loja.css";

const NADA = [], SEM_PRECO = {};

/**
 * O camarim do Claqui. Tocar no que é seu veste na hora; tocar no que não é só experimenta.
 * - meus: ids já comprados (do servidor, nunca do aparelho)
 * - precos: { id: "R$ 0,00" } já formatado pela loja do celular. Sem preço, o item aparece como "Em breve"
 * - onComprar(id): Promise<boolean>; só devolve true depois que o servidor confirmar
 * - onRestaurar(): refaz a lista de compras (a App Store exige este botão quando há venda)
 */
export default function LojaDoClaqui({ meus = NADA, precos = SEM_PRECO, onComprar, onRestaurar, onClose }) {
  useBackClose(onClose);
  const pagina = useRef(null);
  const voltar = useVoltarDeslizando(pagina, onClose);
  const vestido = soOQueTem(meus, useTraje());
  const [secao, setSecao] = useState("conjunto");
  const [provando, setProvando] = useState(null);
  const [aoVivo, setAoVivo] = useState(false);
  const [gesto, setGesto] = useState(null);
  const [estado, setEstado] = useState("");          // "", "comprando", "falhou"

  const emProva = provando && !tem(meus, provando) ? provando : null;
  const traje = emProva ? comItem(vestido, emProva) : vestido;
  const fazer = nome => setGesto(g => ({ nome, n: (g?.n || 0) + 1 }));
  const preco = emProva && onComprar ? precos[emProva.id] : null;

  const tocar = i => {
    hapticSelect(); setEstado("");
    if (tem(meus, i)) { vestirClaqui(comItem(vestido, i)); setProvando(null); fazer("alegrar"); }
    else { setProvando(i); fazer("concordar"); }
  };
  const comprar = async () => {
    const i = emProva;
    hapticMedium(); setEstado("comprando");
    const deu = await Promise.resolve(onComprar(i.id)).catch(() => false);
    if (!deu) { setEstado("falhou"); return; }
    vestirClaqui(comItem(vestido, i)); hapticSuccess(); setEstado(""); setProvando(null); fazer("festejar");
  };

  return createPortal(<>
    <div className="subpage loja" ref={pagina}>
      <div className="subpage__inner">
        <div className="cfg-head">
          <button type="button" className="cfg-back" onClick={voltar} aria-label="Voltar">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
          </button>
          <h1 className="cfg-title">Camarim do Claqui</h1>
        </div>

        <div className="loja__frente">
          <div className="loja__palco">
            <div className="loja__claqui">
              <img src={lumiSrc("happy")} alt="" draggable={false} style={aoVivo ? { visibility: "hidden" } : undefined}/>
              <Rig humor="happy" gesto={gesto} traje={traje} onPronto={setAoVivo}/>
            </div>
          </div>
          <div className="loja__secoes" role="group" aria-label="Seções">
            {SECOES.map(s => (
              <button key={s.id} type="button" className="loja__secao" aria-pressed={secao === s.id} onClick={() => { hapticSelect(); setSecao(s.id); }}>{s.nome}</button>
            ))}
          </div>
        </div>

        <ul className="loja__itens">
          {daSecao(secao).map(i => {
            const meu = tem(meus, i), noCorpo = usando(traje, i);
            const situacao = emProva?.id === i.id ? "Provando" : noCorpo ? "Vestindo" : i.gratis ? "Grátis" : meu ? "É seu" : (onComprar && precos[i.id]) || "Em breve";
            return (
              <li key={i.id}>
                <button type="button" className={`loja__item ${noCorpo ? "loja__item--aceso" : ""}`} aria-pressed={noCorpo} onClick={() => tocar(i)}>
                  <img src={i.mini} alt="" loading="lazy" draggable={false}/>
                  <span className="loja__nome">{i.nome}</span>
                  <span className="loja__situacao">{situacao}</span>
                </button>
              </li>
            );
          })}
        </ul>
        {onRestaurar && <button type="button" className="loja__restaurar" onClick={onRestaurar}>Restaurar compras</button>}
      </div>
    </div>

      {emProva && (
        <div className="loja__barra">
          <div className="loja__barra-dentro">
            <p aria-live="polite"><b>{emProva.nome}</b>{estado === "falhou" ? "A compra não foi concluída." : "Só experimentando"}</p>
            <button type="button" className="loja__tirar" onClick={() => { setProvando(null); setEstado(""); }}>Tirar</button>
            <button type="button" className="loja__comprar" disabled={!preco || estado === "comprando"} onClick={comprar}>
              {estado === "comprando" ? "Comprando…" : preco ? `Comprar por ${preco}` : "Em breve"}
            </button>
          </div>
        </div>
      )}
    </>,
    document.body
  );
}
