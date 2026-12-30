import { useEffect, useState } from "react";
import { temExpressao } from "../claqui/humores.js";
import { useRetrato } from "../claqui/retratos.js";
import { RECEITAS } from "../claqui/poses.js";
import { LUMI } from "../../lumi.jsx";
import Rig from "../lumivivo/Rig.jsx";
import "./lumiEmCena.css";

const CHEGADA_MS = 350, REPETE_MS = 5200;
const semMovimento = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * O Lumi vivo como parte do cenário: enfeite, sem botão nem fala (para conversar com ele,
 * LumiCompanion). Enquanto o rig não chega, nos humores que ele não faz e para quem pediu
 * menos movimento, fica a `pose` do kit.
 * - humor: um humor de lumiMood.js; sem ele, ele faz ao vivo a própria `pose` (o humor e o gesto dela, repetido)
 * - gesto: o que ele faz ao chegar e a cada `vez` nova (os nomes estão em LumiVivo.jsx)
 * O lugar e o tamanho são de quem chama, pela className.
 */
export default function LumiEmCena({ humor: pedido, pose, gesto: chegada, vez = 0, className = "" }) {
  const [doModelo, gestoDaPose] = RECEITAS[LUMI[pose] || pose] || [];
  const humor = pedido || doModelo, gesto = chegada || (pedido ? null : gestoDaPose), repete = !pedido && !!gestoDaPose;
  const [calmo] = useState(semMovimento);
  const [pronto, setPronto] = useState(false);
  const [feito, setFeito] = useState(null);
  const vivo = pronto && (!pedido || temExpressao(pedido));
  const figura = useRetrato(pose, { parado: vivo, espera: 1200 });
  const fazer = nome => setFeito(f => ({ nome, n: (f?.n || 0) + 1 }));

  useEffect(() => {
    if (!vivo || !gesto) return;
    let t;
    const r = repete ? setInterval(() => fazer(gesto), REPETE_MS) : null;
    // atrás da abertura ninguém vê: espera ela sair
    const chegar = () => { t = setTimeout(() => (document.querySelector(".abertura") ? chegar() : fazer(gesto)), CHEGADA_MS); };
    chegar();
    return () => { clearTimeout(t); clearInterval(r); };
  }, [vivo, gesto, vez, repete]);

  return (
    <span className={`lumi-cena ${vivo ? "lumi-cena--vivo" : ""} ${className}`} aria-hidden="true" onClick={() => fazer("alegrar")}>
      {!calmo && <Rig humor={humor} gesto={feito} onPronto={setPronto}/>}
      <img src={figura} alt="" draggable={false}/>
    </span>
  );
}
