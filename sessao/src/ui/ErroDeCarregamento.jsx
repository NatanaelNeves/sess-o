import { Lumi } from "../lumi.jsx";

// Tela de erro das telas que montam cartazes (Match, Sessão de hoje, Adivinha):
// o mesmo desenho do erro do app (Lumi aflito centralizado, título, texto) e
// "Tentar de novo" como o botão principal cheio da tela.
export default function ErroDeCarregamento({ texto, onTentar }) {
  return (
    <div className="lumi-state erro-carregamento" role="alert">
      <Lumi name="error" size={160} breathe alt="Claqui aflito" />
      <div className="lumi-state__title">O projetor travou</div>
      <p className="lumi-state__text">{texto}</p>
      <button type="button" className="pill pill--primary" style={{ marginTop: 24 }} onClick={onTentar}>Tentar de novo</button>
    </div>
  );
}
