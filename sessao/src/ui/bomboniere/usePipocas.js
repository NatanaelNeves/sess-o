import { useEffect, useMemo } from "react";
import { chegouPrimeiro, contaDasPipocas, guardaRoupaDoCasal } from "../../pipocas.js";
import { soOQueTem, trajeAtual, vestirClaqui } from "../claqui/guardaRoupa.js";

/** A conta e o guarda-roupa do casal. `compras`: as trocas vindas do banco; null enquanto não chegaram. */
export default function usePipocas({ watched, users, couple, conquistas, compras }) {
  const nomes = users.join("\n");
  const conta = useMemo(
    () => contaDasPipocas({ watched, users: nomes ? nomes.split("\n") : [], conquistas, compras: compras || [] }),
    [watched, nomes, conquistas, compras],
  );
  const meus = useMemo(() => guardaRoupaDoCasal(couple, compras || []), [couple, compras]);
  // outra conta no mesmo aparelho: o Claqui não fica com a roupa de outro casal
  // (ao sair da conta o casal some antes das trocas: sem ele não dá para saber o que é presente, então nada muda)
  useEffect(() => { if (compras && couple) vestirClaqui(soOQueTem(meus, trajeAtual())); }, [compras, couple, meus]);
  return { conta, meus, presente: chegouPrimeiro(couple), pronta: !!compras };
}
