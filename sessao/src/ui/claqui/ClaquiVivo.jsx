import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { entrarNoPalco } from "./palco.js";
import "./claqui.css";

/**
 * O Claqui em 3D, no lugar de LumiVivo e com as mesmas props:
 * - humor: um humor de lumiMood.js
 * - gesto: { nome, n }: a cada n novo faz o gesto (alegrar, festejar, acenar, piscadela, concordar, lamentar, assustar, irritar, emburrar)
 * - onPronto(sim): true quando o 3D está aqui; false quando foi para outra tela e a figura precisa voltar
 * - traje: só para provar algo na lojinha; sem isso, o que estiver no guarda-roupa
 * - frente: está por cima do app inteiro (a abertura), então o 3D não vai para a tela de trás enquanto isso
 */
export default function ClaquiVivo({ humor = "happy", gesto, onPronto, traje = null, frente = false }) {
  const caixa = useRef(null), lugar = useRef(null), avisar = useRef(onPronto), inicial = useRef({ humor, traje, frente });
  const [aqui, setAqui] = useState(false);

  useEffect(() => { avisar.current = onPronto; });
  useLayoutEffect(() => {
    const l = lugar.current = entrarNoPalco({ el: caixa.current, ...inicial.current, aoVivo: sim => { setAqui(sim); avisar.current?.(sim); } });
    return () => l.sair();
  }, []);
  useEffect(() => { lugar.current.humor(humor); }, [humor]);
  useEffect(() => { lugar.current.traje(traje); }, [traje]);

  const feito = useRef(gesto?.n);
  useEffect(() => { if (gesto && gesto.n !== feito.current) { feito.current = gesto.n; lugar.current.gesto(gesto.nome); } }, [gesto]);

  // segue o mouse ou o dedo
  useEffect(() => {
    if (!aqui) return;
    const olhar = e => { const p = e.touches?.[0] || e; lugar.current.olhar(p.clientX, p.clientY); }, op = { passive: true };
    const eventos = ["pointermove", "pointerdown", "touchmove"];
    eventos.forEach(n => window.addEventListener(n, olhar, op));
    return () => eventos.forEach(n => window.removeEventListener(n, olhar, op));
  }, [aqui]);

  return <span className={`lumi-vivo claqui-vivo ${aqui ? "" : "lumi-vivo--fora"}`} aria-hidden="true"><span ref={caixa} className="claqui-vivo__caixa"/></span>;
}
