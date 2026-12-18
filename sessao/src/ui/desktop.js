// Telas largas (a partir de 1024 px): o app ganha uma barra lateral no lugar da
// barra de abas, e a gaveta vira um painel ao lado. O resto do layout é CSS
// (src/ui/desktop.css); aqui ficam só as medidas e a regra de ordem das abas.

export const LARGURA_DESKTOP = 1024;
export const CONSULTA_DESKTOP = `(min-width: ${LARGURA_DESKTOP}px)`;
export const LARGURA_GAVETA = 440; // o mesmo número está em desktop.css e gaveta.css

// a janela é desktop? Sem matchMedia (testes, navegador antigo) vale o layout do celular
export const ehDesktop = (janela = typeof window !== "undefined" ? window : undefined) =>
  !!janela?.matchMedia?.(CONSULTA_DESKTOP)?.matches;

// No celular o "+" fica no meio da barra de abas; na barra lateral ele é o botão
// "Registrar" do pé da coluna. Reordenar aqui (e não só no CSS) mantém a ordem
// do teclado igual à que se vê.
export const ordenarAbas = (abas, desktop) =>
  desktop ? [...abas.filter(Boolean), ...abas.filter(a => !a)] : abas;
