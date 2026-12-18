import { useEffect, useState } from "react";
import { CONSULTA_DESKTOP, ehDesktop } from "./desktop.js";

// true enquanto a janela tem 1024 px ou mais (acompanha o redimensionar)
export default function useDesktop() {
  const [desktop, setDesktop] = useState(() => ehDesktop());
  useEffect(() => {
    const mq = window.matchMedia?.(CONSULTA_DESKTOP);
    if (!mq) return undefined;
    const aoMudar = () => setDesktop(mq.matches);
    aoMudar();
    mq.addEventListener("change", aoMudar);
    return () => mq.removeEventListener("change", aoMudar);
  }, []);
  return desktop;
}
