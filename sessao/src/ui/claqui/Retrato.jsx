import { useRetrato } from "./retratos.js";

/**
 * <img> do Claqui com a roupa que a pessoa escolheu. `nome` é o mesmo de lumiSrc(nome).
 * - vivo: false deixa só a figura parada (veja useVez.js: numa fileira, um por vez)
 * - traje: uma roupa fixa, para retrato que já está na parede
 */
export default function Retrato({ nome, vivo = true, traje, ...resto }) {
  return <img alt="" {...resto} src={useRetrato(nome, { parado: !vivo, traje })}/>;
}
