import { useRetrato } from "./retratos.js";

/** <img> do Claqui com a roupa que a pessoa escolheu. `nome` é o mesmo de lumiSrc(nome). */
export default function Retrato({ nome, ...resto }) {
  return <img alt="" {...resto} src={useRetrato(nome)}/>;
}
