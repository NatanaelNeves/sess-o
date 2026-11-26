import { useCallback, useState } from "react";
import { hapticError, hapticSuccess } from "../nativeDevice.js";

let sequencia = 0;

/**
 * A fila de avisos do app. `avisar(mensagem, tipo, opcoes)` põe um aviso na pilha:
 *  - `desfazer()` mostra o botão "Desfazer" e roda quando a pessoa toca nele;
 *  - `onClose(motivo)` roda quando o aviso sai: "desfazer", "tempo", "arrasto" ou "fechar";
 *  - `duration` troca o tempo padrão do tipo.
 */
export default function useAvisos() {
  const [avisos, setAvisos] = useState([]);
  const avisar = useCallback((message, type = "success", opcoes = {}) => {
    if (type === "success") hapticSuccess();
    else if (type === "error") hapticError();
    const id = `aviso-${Date.now()}-${++sequencia}`;
    setAvisos(lista => [...lista, { ...opcoes, id, message, type }]);
    return id;
  }, []);
  const remover = useCallback(id => setAvisos(lista => lista.filter(a => a.id !== id)), []);
  return { avisos, avisar, remover };
}
