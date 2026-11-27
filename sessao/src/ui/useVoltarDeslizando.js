import { useCallback, useEffect, useRef } from "react";
import { comecaVolta, decidirVolta, velocidadeHorizontal } from "./gestos.js";
import { hapticSelect } from "../nativeDevice.js";

const SAIDA = "transform 260ms cubic-bezier(0.32, 0.72, 0, 1)";
const VOLTA = "transform 340ms cubic-bezier(0.34, 1.32, 0.64, 1)";
const reduzido = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// A subpágina se fecha puxando pela borda esquerda, como no iPhone: ela
// acompanha o dedo, e ao soltar sai de lado ou volta com um quique curto.
// Devolve fechar(), que faz a mesma saída de lado (para o botão de voltar).
export default function useVoltarDeslizando(ref, onClose) {
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; });
  const saindo = useRef(false);

  const fechar = useCallback(() => {
    const el = ref.current;
    if (saindo.current) return;
    saindo.current = true;
    if (!el || reduzido()) { onCloseRef.current?.(); return; }
    let feito = false;
    const fim = () => { if (!feito) { feito = true; onCloseRef.current?.(); } };
    el.style.transition = SAIDA;
    el.style.transform = "translate3d(100%, 0, 0)";
    el.addEventListener("transitionend", fim, { once: true });
    setTimeout(fim, 320);
  }, [ref]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let g = null;

    const aoTocar = e => {
      g = null;
      if (e.touches.length !== 1 || saindo.current) return;
      const t = e.touches[0];
      if (comecaVolta({ x0: t.clientX, dx: 0, dy: 0 }) === "ignorar") return;
      g = { x0: t.clientX, y0: t.clientY, estado: "esperar", dx: 0, amostras: [{ t: performance.now(), x: t.clientX }] };
    };
    const aoMover = e => {
      if (!g) return;
      const t = e.touches[0];
      const dx = t.clientX - g.x0;
      const dy = t.clientY - g.y0;
      if (g.estado === "esperar") {
        const d = comecaVolta({ x0: g.x0, dx, dy });
        if (d === "esperar") return;
        if (d === "ignorar") { g = null; return; }
        g.estado = "arrastar";
        el.style.transition = "none";
      }
      if (e.cancelable) e.preventDefault();
      g.dx = Math.max(0, dx);
      g.amostras.push({ t: performance.now(), x: t.clientX });
      if (g.amostras.length > 10) g.amostras.shift();
      el.style.transform = `translate3d(${g.dx}px, 0, 0)`;
    };
    const terminar = cancelado => {
      const gesto = g;
      g = null;
      if (!gesto || gesto.estado !== "arrastar") return;
      const velocidade = velocidadeHorizontal(gesto.amostras, performance.now());
      const decisao = cancelado ? "ficar" : decidirVolta({ dx: gesto.dx, largura: el.clientWidth, velocidade });
      if (decisao === "voltar") { hapticSelect(); fechar(); return; }
      el.style.transition = VOLTA;
      el.style.transform = "";
    };
    const aoSoltar = () => terminar(false);
    const aoCancelar = () => terminar(true);

    el.addEventListener("touchstart", aoTocar, { passive: true });
    el.addEventListener("touchmove", aoMover, { passive: false });
    el.addEventListener("touchend", aoSoltar);
    el.addEventListener("touchcancel", aoCancelar);
    return () => {
      el.removeEventListener("touchstart", aoTocar);
      el.removeEventListener("touchmove", aoMover);
      el.removeEventListener("touchend", aoSoltar);
      el.removeEventListener("touchcancel", aoCancelar);
    };
  }, [ref, fechar]);

  return fechar;
}
