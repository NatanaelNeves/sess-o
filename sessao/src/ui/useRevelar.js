import { useEffect, useRef, useState } from "react";

// Diz quando o elemento apareceu na tela pela primeira vez — para os gráficos
// crescerem quando a pessoa chega neles, e não escondidos lá embaixo.
// Sem IntersectionObserver (navegador antigo), já começa revelado.
export default function useRevelar(margem = "0px 0px -12% 0px") {
  const ref = useRef(null);
  const [revelado, setRevelado] = useState(() => typeof IntersectionObserver === "undefined");
  useEffect(() => {
    const el = ref.current;
    if (!el || revelado) return;
    const obs = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { setRevelado(true); obs.disconnect(); }
    }, { rootMargin: margem });
    obs.observe(el);
    return () => obs.disconnect();
  }, [revelado, margem]);
  return [ref, revelado];
}
