import Gaveta from "../Gaveta.jsx";
import { Pipoca } from "./pecas.jsx";
import { GANHOS, TETO_SEMANA } from "../../pipocas.js";

const LINHAS = [
  ["Registrar uma sessão", GANHOS.sessao],
  ["Dar nota a ela", GANHOS.notas],
  ["Guardar uma foto no álbum", GANHOS.foto],
  ["Desbloquear uma conquista", GANHOS.conquista],
];

/** "Como ganhar pipocas": a tabela inteira, sem letra miúda. */
export default function Balde({ semana, onClose }) {
  const cabem = TETO_SEMANA - semana;
  return (
    <Gaveta onClose={onClose} label="Como ganhar pipocas">
      <div className="bombo-balde">
        <h2>Como ganhar pipocas</h2>
        <p>Usando o Sessão. Pipoca não se compra.</p>
        <ul>
          {LINHAS.map(([texto, n]) => (
            <li key={texto}><span>{texto}</span><b><Pipoca/>{n}</b></li>
          ))}
        </ul>
        <div className="bombo-semana__trilho" role="img" aria-label={`${semana} de ${TETO_SEMANA} pipocas nesta semana`}><i style={{ width: `${semana / TETO_SEMANA * 100}%` }}/></div>
        <p className="bombo-balde__obs">
          {cabem > 0 ? `Nesta semana ainda cabem ${cabem}.` : `O balde desta semana encheu.`} As sessões rendem até {TETO_SEMANA} por semana, de segunda a domingo. A nota e a foto contam na semana em que a sessão foi registrada, e as conquistas entram por fora do limite.
        </p>
      </div>
    </Gaveta>
  );
}
