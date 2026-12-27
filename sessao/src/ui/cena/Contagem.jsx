import "./cena.css";

/** A contagem que abre o rolo do filme (o ponteiro varrendo a mira), enquanto o diário carrega. */
export default function Contagem({ children, legenda }) {
  return (
    <div className="contagem" role="status">
      <div className="contagem__quadro">
        <span className="contagem__ponteiro" aria-hidden="true"/>
        <span className="contagem__mira" aria-hidden="true"/>
        <div className="contagem__lumi">{children}</div>
      </div>
      <p className="contagem__legenda">{legenda}</p>
    </div>
  );
}
