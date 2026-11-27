import { useEffect } from "react";
import { travarRolagem, folgaDoTeclado } from "./janela.js";

// a página de trás não rola enquanto a janela está aberta
export function useTravaRolagem() {
  useEffect(() => travarRolagem(), []);
}

// Escreve no elemento quanto o teclado cobre (--teclado) e quanto da tela
// sobra visível (--visivel), para a janela subir junto com o teclado em vez
// de ficar atrás dele.
export function useTecladoVisivel(ref) {
  useEffect(() => {
    const vv = window.visualViewport;
    const el = ref.current;
    if (!vv || !el) return;
    const atualizar = () => {
      const folga = folgaDoTeclado({
        alturaJanela: window.innerHeight,
        alturaVisivel: vv.height,
        topoVisivel: vv.offsetTop,
        escala: vv.scale,
      });
      el.style.setProperty("--teclado", `${folga}px`);
      el.style.setProperty("--visivel", folga ? `${Math.round(vv.height)}px` : "100dvh");
    };
    atualizar();
    vv.addEventListener("resize", atualizar);
    vv.addEventListener("scroll", atualizar);
    return () => {
      vv.removeEventListener("resize", atualizar);
      vv.removeEventListener("scroll", atualizar);
    };
  }, [ref]);
}
