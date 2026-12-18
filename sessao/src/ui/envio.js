import { createContext, useEffect, useState } from "react";
import { faseDaBarra } from "../gravacao.js";

// ids das anotações do acervo cuja escrita, feita neste aparelho, ainda não chegou ao servidor
export const PendentesCtx = createContext(new Set());

// "enviando" | "enviado" | null: a barra só aparece se o envio demora e, quando termina,
// fica "Enviado ✓" por um instante. As regras estão em `faseDaBarra` (gravacao.js).
export function useFaseDaBarra(pendente, atrasoMs = 3000, fimMs = 1500) {
  const [fase, setFase] = useState(null);
  const [antes, setAntes] = useState(pendente);
  if (antes !== pendente) {
    setAntes(pendente);
    if (!pendente) setFase(f => faseDaBarra(f, "limpo"));
  }
  useEffect(() => {
    if (!pendente) return undefined;
    const t = setTimeout(() => setFase(f => faseDaBarra(f, "demorou")), atrasoMs);
    return () => clearTimeout(t);
  }, [pendente, atrasoMs]);
  useEffect(() => {
    if (fase !== "enviado") return undefined;
    const t = setTimeout(() => setFase(f => faseDaBarra(f, "fim")), fimMs);
    return () => clearTimeout(t);
  }, [fase, fimMs]);
  return fase;
}
