import { useEffect } from "react";

/** Marca o elemento com data-fora enquanto ele não está na tela: o CSS pausa o que se mexe ali. Não redesenha nada. */
export default function usePausaForaDaTela(ref) {
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const olheiro = new IntersectionObserver(vistos => el.toggleAttribute("data-fora", !vistos.at(-1).isIntersecting));
    olheiro.observe(el);
    return () => olheiro.disconnect();
  }, [ref]);
}
