import "./escolher.css";

/** O topo dos quatro jeitos de decidir: o nome, quem decide ali e a saída para outro jeito. */
export default function CabecaDoJogo({ titulo, quem, onClose, onOutroJeito }) {
  return (
    <div className="cfg-head jogo-topo">
      <button type="button" className="cfg-back" onClick={onClose} aria-label="Voltar">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
      </button>
      <div className="jogo-topo__txt">
        <h1 className="cfg-title">{titulo}</h1>
        <p>{quem}</p>
      </div>
      {onOutroJeito && <button type="button" className="jogo-topo__outro" onClick={onOutroJeito}>Outro jeito</button>}
    </div>
  );
}
