export const GoogleIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
  </svg>
);

const AppleIcon = () => (
  <svg width="16" height="19" viewBox="0 0 814 1000" aria-hidden="true">
    <path fill="currentColor" d="M788 341c-6 4-108 62-108 190 0 149 131 202 135 203-1 3-21 72-69 142-43 62-88 124-156 124s-86-40-165-40c-77 0-104 41-166 41s-106-57-156-127C45 792 0 668 0 551c0-189 123-289 244-289 64 0 118 42 158 42 38 0 98-45 171-45 28 0 128 3 194 82zM554 165c30-36 52-86 52-136 0-7-1-14-2-19-49 2-108 33-143 74-28 32-54 82-54 133 0 8 1 15 2 18 3 1 9 1 14 1 44 0 99-29 131-71z"/>
  </svg>
);

/** Os jeitos de entrar, iguais no site e no app: Google, Apple (só no iPhone) e e-mail. */
export default function BotoesDeEntrar({ onGoogle, onApple, onEmail, loading, convite, escuro = false }) {
  return (
    <>
      <button type="button" className="ent-botao ent-botao--google" onClick={onGoogle} disabled={loading}>
        {loading ? <span className="login-google__spinner" aria-hidden="true"/> : <GoogleIcon/>}
        {loading ? "Entrando…" : convite ? "Entrar com Google e aceitar" : "Continuar com Google"}
      </button>
      {onApple && (
        <button type="button" className="ent-botao ent-botao--google" onClick={onApple} disabled={loading}>
          <AppleIcon/> Continuar com a Apple
        </button>
      )}
      <button type="button" className={`ent-botao ${escuro ? "ent-botao--contorno-escuro" : "ent-botao--contorno"}`} onClick={onEmail} disabled={loading}>
        Entrar com e-mail
      </button>
    </>
  );
}
