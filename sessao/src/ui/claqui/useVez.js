import { useEffect, useState } from "react";

const VEZ_MS = 4600;

/** Numa fileira de `n` figuras, só uma ganha vida por vez, e só com a fileira à vista. Devolve qual (-1: nenhuma). */
export default function useVez(ref, n) {
  const [vez, setVez] = useState(-1);
  useEffect(() => {
    const el = ref.current;
    if (!el || !n || typeof IntersectionObserver === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let relogio = null;
    const passar = () => setVez(v => { if (n === 1) return 0; let p; do p = Math.floor(Math.random() * n); while (p === v); return p; });
    const olheiro = new IntersectionObserver(vistos => {
      clearInterval(relogio); relogio = null;
      if (vistos.at(-1).isIntersecting) { passar(); relogio = setInterval(passar, VEZ_MS); } else setVez(-1);
    }, { threshold: 0.2 });
    olheiro.observe(el);
    return () => { olheiro.disconnect(); clearInterval(relogio); };
  }, [ref, n]);
  return vez;
}
