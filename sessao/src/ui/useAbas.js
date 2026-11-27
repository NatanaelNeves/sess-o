import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { hapticSelect } from "../nativeDevice.js";

// As abas do app, com o comportamento de app de verdade:
// - cada aba lembra onde a pessoa parou (trocar e voltar não joga para o topo);
// - tocar na aba que já está aberta sobe ao topo;
// - a luz da aba ativa desliza até a aba nova (a posição vai em --luz-x na barra).
export default function useAbas(inicial = "home") {
  const [page, setPage] = useState(inicial);
  const scrollPorAba = useRef({});
  const abaAtual = useRef(inicial);
  const navRef = useRef(null);

  useEffect(() => {
    const guardar = () => { scrollPorAba.current[abaAtual.current] = window.scrollY; };
    window.addEventListener("scroll", guardar, { passive: true });
    return () => window.removeEventListener("scroll", guardar);
  }, []);

  // "instant": o tema rola suave por padrão, e a volta para onde a pessoa parou
  // tem que ser imediata (rolando suave, a aba nova herdaria a posição no meio do caminho)
  useLayoutEffect(() => {
    abaAtual.current = page;
    window.scrollTo({ top: scrollPorAba.current[page] || 0, behavior: "instant" });
  }, [page]);

  // depois de cada render: a aba ativa pode ter mudado de lugar ou de tamanho
  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const posicionar = () => {
      const ativa = nav.querySelector(".v3-nav__item--active");
      if (!ativa) return;
      nav.style.setProperty("--luz-x", `${ativa.offsetLeft + ativa.offsetWidth / 2}px`);
      // a luz só desliza depois de achar o primeiro lugar (no início ela já nasce na aba)
      if (!nav.dataset.luz) requestAnimationFrame(() => { nav.dataset.luz = "pronta"; });
    };
    posicionar();
    window.addEventListener("resize", posicionar);
    return () => window.removeEventListener("resize", posicionar);
  });

  const irPara = useCallback(aba => {
    hapticSelect();
    if (aba === abaAtual.current) { window.scrollTo({ top: 0, behavior: "smooth" }); return; }
    setPage(aba);
  }, []);

  return { page, setPage, irPara, navRef };
}
