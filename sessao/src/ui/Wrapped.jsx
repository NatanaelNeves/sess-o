// Sessão Wrapped: a retrospectiva do ano do casal, em até 7 telas ("sessão de gala").
// Aqui só se desenha. Todos os números vêm de src/wrapped.js (testado); se um dado
// não existe, a tela dele não entra em `telas`.
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { toPng } from "html-to-image";
import useBackClose from "./useBackClose.js";
import { lumiSrc } from "../lumi.jsx";
import { shareImage } from "../nativeShare.js";
import { anosDaRetrospectiva } from "../retrospectiva.js";
import { estrelasDaNota } from "../estrelas.js";
import { capitalizarGenero } from "../formatos.js";
import { fraseDeApoio, itensDoCartaz, resumoDoAno, tituloDaTela } from "../wrapped.js";
import "./wrapped.css";

const TMDB = "https://image.tmdb.org/t/p";
const foto = (caminho, tamanho) => `${TMDB}/${tamanho}${caminho}`;
const nomesDoCasal = couple => [couple?.name1, couple?.name2].filter(Boolean).join(" & ");
const plural = (n, um, varios) => (n === 1 ? um : varios);

const TROCA_MS = 200;

// ---------- pequenos desenhos ----------
const Seta = ({ para }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={para === "esquerda" ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"} />
  </svg>
);
const Fechar = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
    <path d="M18 6L6 18M6 6l12 12" />
  </svg>
);
const CAMINHO_ESTRELA = "M12 2.6l2.9 6.2 6.8.8-5 4.7 1.3 6.7L12 17.5 6 21l1.3-6.7-5-4.7 6.8-.8z";
const Estrela = ({ className }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true"><path d={CAMINHO_ESTRELA} /></svg>
);

// 5 estrelas, com meias; a meia é a estrela cheia cortada ao meio sobre a vazia
function Estrelas({ nota, notaTexto, tamanho = 22 }) {
  return (
    <span className="wr-estrelas" role="img" aria-label={`${notaTexto} de 5 estrelas`} style={{ "--t": `${tamanho}px` }}>
      {estrelasDaNota(nota).map((estado, i) => (
        <span key={i} className={`wr-estrela wr-estrela--${estado === "cheia" ? "cheia" : estado === "meia" ? "meia" : "vazia"}`}>
          <Estrela />
          <Estrela className="wr-estrela__cheia" />
        </span>
      ))}
    </span>
  );
}

function useMovimentoReduzido() {
  return useSyncExternalStore(
    aviso => {
      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      mq.addEventListener("change", aviso);
      return () => mq.removeEventListener("change", aviso);
    },
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
}

// o número que sobe de 0 até o valor em 420 ms; o leitor de tela recebe só o valor final
function Contagem({ valor, reduzido }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (reduzido) return undefined;
    let quadro = 0;
    let inicio = null;
    const passo = agora => {
      if (inicio === null) inicio = agora;
      const p = Math.min(1, (agora - inicio) / 420);
      setN(Math.round(valor * (1 - (1 - p) ** 3)));
      if (p < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [valor, reduzido]);
  return (
    <>
      <span aria-hidden="true">{reduzido ? valor : n}</span>
      <span className="sr-only">{valor}</span>
    </>
  );
}

const Cortinas = () => (
  <>
    <div className="wr-cortina wr-cortina--e" />
    <div className="wr-cortina wr-cortina--d" />
    <div className="wr-sanefa" />
  </>
);

// ---------- as 7 telas ----------
function TelaEstreia({ resumo, nomes }) {
  return (
    <>
      <div className="wr-fundo wr-fundo--palco" />
      <div className="wr__corpo">
        <div className="wr-estreia__cartaz">
          <p className="wr-eyebrow wr-eyebrow--luz">Sessão apresenta</p>
          <p className="wr-numerao wr-estreia__ano">{resumo.ano}</p>
          {nomes && <p className="wr-estreia__casal">{nomes}</p>}
          <span className="wr-filete" />
          <p className="wr-estreia__frase">A história de vocês em cinema</p>
        </div>
        <div className="wr-estreia__lumi">
          <img src={lumiSrc("pointing")} alt="" />
          <p className="wr-balao">Apaguem as luzes. Eu apresento o ano de vocês.</p>
        </div>
      </div>
      <div className="wr__sala-dentro"><Cortinas /></div>
    </>
  );
}

function TelaNumeros({ resumo, reduzido }) {
  const { total, filmes, series, posteres, ano } = resumo;
  const tipos = filmes > 0 && series > 0
    ? `${filmes} ${plural(filmes, "filme", "filmes")} · ${series} ${plural(series, "série", "séries")}`
    : null;
  return (
    <>
      <div className="wr-fundo wr-fundo--palco" />
      {posteres.length >= 4 && (
        <div className="wr-colagem" aria-hidden="true">
          <div className="wr-colagem__grade">
            {posteres.map((p, i) => <img key={p} src={foto(p, "w185")} alt="" style={{ "--i": i }} loading="eager" />)}
          </div>
          <div className="wr-colagem__veu" />
        </div>
      )}
      <div className="wr__corpo">
        <div className="wr-letreiro">
          <p className="wr-eyebrow">Em {ano} vocês registraram</p>
          <p className="wr-numerao wr-letreiro__numero"><Contagem valor={total} reduzido={reduzido} /></p>
          <p className="wr-letreiro__titulos">{plural(total, "título", "títulos")}</p>
          {tipos && <p className="wr-letreiro__tipos">{tipos}</p>}
        </div>
        <p className="wr-numeros__frase">{fraseDeApoio(total)}</p>
      </div>
    </>
  );
}

function listaEmTexto(nomes) {
  if (nomes.length <= 1) return nomes.join("");
  return `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}`;
}

function TelaClima({ resumo }) {
  const g = resumo.generoDoAno;
  const nome = capitalizarGenero(g.nome);
  const barras = resumo.generosTop;
  const maior = barras[0]?.qtd || 1;
  return (
    <>
      <div className="wr-fundo" />
      <div className="wr__corpo">
        <p className="wr-eyebrow">O clima do ano</p>
        <div className="wr-clima__mascara">
          <h2 className="wr-clima__nome" style={{ fontSize: nome.length <= 10 ? "var(--tipo-61)" : "var(--tipo-49)" }}>{nome}</h2>
        </div>
        <p className="wr-clima__qtd">{g.qtd} {plural(g.qtd, "título", "títulos")}</p>
        {g.empatados.length > 0 && (
          <p className="wr-clima__empate">empatado com {listaEmTexto(g.empatados.map(capitalizarGenero))}</p>
        )}
        {barras.length >= 2 && (
          <div className="wr-barras">
            {barras.map((b, i) => (
              <div key={b.nome} className={`wr-barra${i === 0 ? " wr-barra--topo" : ""}`}>
                <span className="wr-barra__nome">{capitalizarGenero(b.nome)}</span>
                <span className="wr-barra__trilho">
                  <span className="wr-barra__preenchimento" style={{ width: `${Math.round((b.qtd / maior) * 100)}%`, "--i": i }} />
                </span>
                <span className="wr-barra__qtd">{b.qtd}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

function TelaFavorito({ resumo }) {
  const f = resumo.favorito;
  return (
    <>
      <div className="wr-fundo wr-fundo--palco" />
      {f.poster && <div className="wr-favorito__desfoque" style={{ backgroundImage: `url(${foto(f.poster, "w342")})` }} aria-hidden="true" />}
      <div className="wr-fundo wr-favorito__veu" />
      <div className="wr__corpo">
        <p className="wr-eyebrow wr-eyebrow--luz">{f.rotulo}</p>
        <div className="wr-favorito__moldura">
          {f.poster ? <img src={foto(f.poster, "w342")} alt="" /> : <span className="wr-favorito__tipo">{f.titulo}</span>}
        </div>
        <div className="wr-favorito__texto">
          <h2 className="wr-favorito__titulo">{f.titulo}</h2>
          <div className="wr-favorito__nota">
            <Estrelas nota={f.nota} notaTexto={f.notaTexto} />
            <b>{f.notaTexto}</b>
          </div>
          {f.critica && (
            <>
              <p className="wr-favorito__critica">“{f.critica.texto}”</p>
              <p className="wr-favorito__autor">— {f.critica.autor}</p>
            </>
          )}
        </div>
      </div>
    </>
  );
}

const PosterDoMeio = ({ poster, titulo }) => (
  <div className="wr-discordia__poster">
    {poster ? <img src={foto(poster, "w185")} alt="" /> : <span>{titulo}</span>}
  </div>
);

function TelaDiscordia({ resumo }) {
  const d = resumo.discordia;
  const [a, b] = d.notas;
  return (
    <>
      <div className="wr__lado-a" />
      <div className="wr__lado-b" />
      <div className="wr__corpo">
        <div className="wr-lado wr-lado--a">
          <p className="wr-eyebrow wr-eyebrow--pipoca">Cena da discórdia</p>
          <div className="wr-lado__grupo">
            <p className="wr-lado__quem">{a.nome}</p>
            <div className="wr-lado__nota wr-lado__nota--a">
              <b className="wr-numerao">{a.notaTexto}</b><Estrela />
            </div>
          </div>
        </div>
        <PosterDoMeio poster={d.poster} titulo={d.titulo} />
        <div className="wr-lado wr-lado--b">
          <h2 className="wr-discordia__titulo">{d.titulo}</h2>
          <p className="wr-discordia__dif">{d.diferencaTexto}</p>
          <div className="wr-lado__grupo">
            <p className="wr-lado__quem">{b.nome}</p>
            <div className="wr-lado__nota wr-lado__nota--b">
              <b className="wr-numerao">{b.notaTexto}</b><Estrela />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

function TelaSintonia({ resumo }) {
  const { qtd } = resumo.sintonia;
  return (
    <>
      <div className="wr-fundo wr-fundo--palco" />
      <div className="wr-sintonia__circulos" aria-hidden="true">
        <div className="wr-sintonia__circulo wr-sintonia__circulo--a" />
        <div className="wr-sintonia__circulo wr-sintonia__circulo--b" />
      </div>
      <div className="wr__corpo">
        <p className="wr-eyebrow wr-eyebrow--luz">Em sintonia</p>
        <div className="wr-sintonia__texto">
          <p className="wr-numerao wr-sintonia__numero">{qtd}</p>
          <p className="wr-sintonia__frase">{plural(qtd, "título com a mesma nota dos dois", "títulos com a mesma nota dos dois")}</p>
        </div>
      </div>
    </>
  );
}

const Quadro = ({ poster, titulo, etiqueta }) => (
  <div className="wr-quadro">
    {poster ? <img src={foto(poster, "w185")} alt="" /> : <span className="wr-quadro__titulo">{titulo}</span>}
    {etiqueta && <span className="wr-quadro__etiqueta">{etiqueta}</span>}
  </div>
);

function TelaMomento({ resumo }) {
  const m = resumo.momento;
  let quadros;
  if (m.tipo === "maratona") {
    const n = m.episodios;
    const visiveis = n > 6 ? 5 : n;
    quadros = Array.from({ length: visiveis }, (_, i) => (
      <Quadro key={i} poster={m.poster} titulo={m.titulo} etiqueta={m.etiquetas?.[i] || null} />
    ));
    if (n > 6) quadros.push(<div key="mais" className="wr-quadro wr-quadro--mais" aria-hidden="true">+{n - 5}</div>);
  } else {
    quadros = m.quadros.map((q, i) => <Quadro key={i} poster={q.poster} titulo={q.titulo} />);
  }
  return (
    <>
      <div className="wr-fundo wr-fundo--palco" />
      <div className="wr__corpo">
        <div className="wr-momento__topo">
          <p className="wr-eyebrow wr-eyebrow--luz">Momento especial</p>
        </div>
        <div className="wr-momento__grupo">
          {m.tipo === "maratona" ? (
            <div className="wr-momento__texto">
              <p className="wr-numerao wr-momento__numero">{m.episodios}</p>
              <p className="wr-momento__legenda">episódios num dia só</p>
              <p className="wr-momento__serie">{m.titulo}</p>
              <p className="wr-momento__data">{m.dataTexto}</p>
            </div>
          ) : (
            <div className="wr-momento__texto">
              <h2 className="wr-numerao wr-momento__mes">{m.mes}</h2>
              <p className="wr-momento__legenda wr-momento__legenda--menor">o mês mais cheio de vocês</p>
              <p className="wr-momento__total">{m.titulos} {plural(m.titulos, "título", "títulos")}</p>
            </div>
          )}
          <div className="wr-pelicula" aria-hidden="true">{quadros}</div>
        </div>
      </div>
    </>
  );
}

// o ingresso que vira imagem: 360×640, sem fotos de fora e nunca com crítica
function Ingresso({ resumo, nomes, cardRef }) {
  const c = resumo.cartaz;
  const itens = itensDoCartaz(resumo);
  return (
    <div className="wr-ingresso" ref={cardRef}>
      <div className="wr-ingresso__papel">
        <div className="wr-ingresso__corpo">
          <p className="wr-ingresso__selo">Sessão Wrapped</p>
          <p className="wr-ingresso__ano">{c.ano}</p>
          {nomes && <p className="wr-ingresso__nomes">{nomes}</p>}
          <div className="wr-ingresso__filete" />
          <div className="wr-ingresso__grade">
            {itens.map(it => (
              <div key={it.id} className="wr-ingresso__item">
                <span className={`wr-ingresso__valor${it.id === "genero" ? " wr-ingresso__valor--menor" : ""}`}>{it.valor}</span>
                <span className="wr-ingresso__rotulo">{it.rotulo}</span>
              </div>
            ))}
          </div>
          {c.favorito && (
            <div className="wr-ingresso__fav">
              <div className="wr-ingresso__filete" />
              <span className="wr-ingresso__rotulo">{c.favorito.rotulo}</span>
              <p className="wr-ingresso__fav-titulo">{c.favorito.titulo}</p>
              <p className="wr-ingresso__fav-nota"><Estrela />{c.favorito.notaTexto}</p>
            </div>
          )}
        </div>
        <div className="wr-ingresso__canhoto">
          <div>
            <p className="wr-ingresso__admite">Admite 2</p>
            <p className="wr-ingresso__sessao-do-ano">sessão do ano</p>
          </div>
          <div className="wr-ingresso__marca">
            Sessão <img src={lumiSrc("headHappy")} alt="" />
          </div>
        </div>
        <div className="wr-ingresso__picote" />
      </div>
    </div>
  );
}

function TelaCartaz({ resumo, nomes, cardRef }) {
  const vaoRef = useRef(null);
  // o ingresso tem tamanho fixo (360×640); quem cabe na tela é o invólucro, nunca o nó exportado
  useEffect(() => {
    const el = vaoRef.current;
    if (!el) return undefined;
    const medir = () => {
      const s = Math.min(1, el.clientHeight / 640, el.clientWidth / 360) || 1;
      el.style.setProperty("--escala", String(s));
      el.style.setProperty("--topo", `${Math.max(0, (el.clientHeight - 640 * s) / 2)}px`);
    };
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return (
    <>
      <div className="wr-fundo wr-fundo--palco" />
      <div className="wr__corpo">
        <div className="wr-cartaz__vao" ref={vaoRef}>
          <div className="wr-cartaz__escala">
            <Ingresso resumo={resumo} nomes={nomes} cardRef={cardRef} />
          </div>
          <img className="wr-cartaz__lumi" src={lumiSrc("clappingHands")} alt="" />
        </div>
      </div>
    </>
  );
}

function ConteudoDaTela({ tela, resumo, nomes, reduzido, cardRef }) {
  switch (tela) {
    case "estreia": return <TelaEstreia resumo={resumo} nomes={nomes} />;
    case "numeros": return <TelaNumeros resumo={resumo} reduzido={reduzido} />;
    case "clima": return <TelaClima resumo={resumo} />;
    case "favorito": return <TelaFavorito resumo={resumo} />;
    case "discordia": return <TelaDiscordia resumo={resumo} />;
    case "sintonia": return <TelaSintonia resumo={resumo} />;
    case "momento": return <TelaMomento resumo={resumo} />;
    case "cartaz": return <TelaCartaz resumo={resumo} nomes={nomes} cardRef={cardRef} />;
    default: return null;
  }
}

// ---------- a moldura ----------
const FOCAVEIS = 'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

function Sessao({ watched, users, couple, anos, anoInicial, onClose }) {
  useBackClose(onClose);
  const reduzido = useMovimentoReduzido();
  const [anoIdx, setAnoIdx] = useState(() => Math.max(0, anos.indexOf(String(anoInicial || ""))));
  const [idx, setIdx] = useState(0);
  const [saindo, setSaindo] = useState(false);
  const [exportando, setExportando] = useState(false);
  const raizRef = useRef(null);
  const cardRef = useRef(null);
  const alvoRef = useRef(0);
  const totalRef = useRef(1);
  const timerRef = useRef(0);

  const ano = anos[Math.min(anoIdx, anos.length - 1)];
  const resumo = useMemo(() => resumoDoAno(watched, users, ano), [watched, users, ano]);
  const telas = resumo.telas;
  const tela = telas[Math.min(idx, telas.length - 1)];
  const nomes = nomesDoCasal(couple);

  useEffect(() => { totalRef.current = telas.length; }, [telas.length]);
  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  // foco: entra no diálogo e volta para o botão que abriu
  useEffect(() => {
    const origem = document.activeElement;
    raizRef.current?.focus({ preventScroll: true });
    return () => { if (origem && origem.isConnected && typeof origem.focus === "function") origem.focus({ preventScroll: true }); };
  }, []);

  const ir = useCallback(alvo => {
    const limitado = Math.max(0, Math.min(totalRef.current - 1, alvo));
    if (limitado === alvoRef.current) return;
    alvoRef.current = limitado;
    window.clearTimeout(timerRef.current);
    if (reduzido) { setSaindo(false); setIdx(limitado); return; }
    setSaindo(true);
    timerRef.current = window.setTimeout(() => { setIdx(limitado); setSaindo(false); }, TROCA_MS);
  }, [reduzido]);

  const trocarAno = delta => {
    const novo = Math.max(0, Math.min(anos.length - 1, anoIdx + delta));
    if (novo === anoIdx) return;
    window.clearTimeout(timerRef.current);
    alvoRef.current = 0;
    setSaindo(false);
    setIdx(0);
    setAnoIdx(novo);
  };

  useEffect(() => {
    const tecla = e => {
      if (e.key === "Escape") { e.preventDefault(); onClose(); }
      else if (e.key === "ArrowRight") { e.preventDefault(); ir(alvoRef.current + 1); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); ir(alvoRef.current - 1); }
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [ir, onClose]);

  // Tab não escapa do diálogo
  const prenderTab = e => {
    if (e.key !== "Tab") return;
    const lista = [...raizRef.current.querySelectorAll(FOCAVEIS)].filter(el => el.offsetParent !== null || el === document.activeElement);
    if (!lista.length) { e.preventDefault(); return; }
    const primeiro = lista[0];
    const ultimo = lista[lista.length - 1];
    if (e.shiftKey && (document.activeElement === primeiro || document.activeElement === raizRef.current)) { e.preventDefault(); ultimo.focus(); }
    else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
  };

  // 30% da esquerda volta, o resto avança; botões cuidam de si
  const toque = e => {
    if (e.target.closest("button")) return;
    const r = e.currentTarget.getBoundingClientRect();
    ir(alvoRef.current + ((e.clientX - r.left) / r.width < 0.3 ? -1 : 1));
  };

  const compartilhar = async () => {
    if (!cardRef.current || exportando) return;
    setExportando(true);
    try {
      if (document.fonts?.ready) await document.fonts.ready;
      const url = await toPng(cardRef.current, { pixelRatio: 3, width: 360, height: 640 });
      await shareImage(url, `sessao-wrapped-${resumo.ano}.png`, `Sessão Wrapped ${resumo.ano}`);
    } catch (e) {
      console.error(e);
    } finally {
      setExportando(false);
    }
  };

  const primeira = idx === 0;
  const ultima = idx >= telas.length - 1;
  const familia = tela === "clima" ? ` wr-clima--${resumo.generoDoAno.familia}` : "";
  const contador = `${idx + 1} de ${telas.length}`;
  const botaoVoltar = (classe, extra) => (
    <button type="button" className={classe} onClick={() => ir(alvoRef.current - 1)} disabled={primeira} aria-label="Tela anterior">
      <Seta para="esquerda" />{extra}
    </button>
  );

  return createPortal(
    <div className="wr" ref={raizRef} role="dialog" aria-modal="true" aria-label={`Sessão Wrapped ${resumo.ano}`} tabIndex={-1} onKeyDown={prenderTab}>
      {tela === "estreia" && <div className="wr__sala" aria-hidden="true"><Cortinas /></div>}
      <div className="wr__coluna">
        <div className="wr__conjunto">
          <button type="button" className="wr__seta" onClick={() => ir(alvoRef.current - 1)} disabled={primeira} aria-label="Tela anterior"><Seta para="esquerda" /></button>
          <div className="wr__palco" onClick={toque}>
            <section key={`${resumo.ano}-${tela}`} className={`wr__tela wr__tela--${tela} wr-${tela}${familia}${saindo ? " wr__tela--saindo" : ""}`} aria-label={tituloDaTela(tela)}>
              <ConteudoDaTela tela={tela} resumo={resumo} nomes={nomes} reduzido={reduzido} cardRef={cardRef} />
            </section>

            <div className="wr__progresso" aria-hidden="true">
              {telas.map((t, i) => <span key={t} className={`wr__segmento${i <= idx ? " wr__segmento--feito" : ""}`} />)}
            </div>

            {anos.length > 1 && (
              <div className="wr__topo">
                <button type="button" className="wr__ano-botao" onClick={() => trocarAno(1)} disabled={anoIdx >= anos.length - 1} aria-label="Ano anterior"><Seta para="esquerda" /></button>
                <span className="wr__ano-rotulo">{resumo.ano}</span>
                <button type="button" className="wr__ano-botao" onClick={() => trocarAno(-1)} disabled={anoIdx <= 0} aria-label="Ano mais recente"><Seta para="direita" /></button>
              </div>
            )}

            {tela === "estreia" ? (
              <div className="wr__rodape wr__rodape--estreia">
                <button type="button" className="wr__pilula wr__pilula--creme" onClick={() => ir(alvoRef.current + 1)}>Começar a sessão</button>
              </div>
            ) : tela === "cartaz" ? (
              <div className="wr__rodape wr__rodape--cartaz">
                <div className="wr__linha-cartaz">
                  {botaoVoltar("wr__circulo wr__voltar-cartaz")}
                  <button type="button" className="wr__pilula wr__pilula--acao" onClick={compartilhar} disabled={exportando}>
                    {exportando ? "Preparando o ingresso…" : "Compartilhar"}
                  </button>
                </div>
                <button type="button" className="wr__rever" onClick={() => ir(0)}>Rever do início</button>
              </div>
            ) : (
              <div className="wr__rodape wr__rodape--nav">
                {botaoVoltar("wr__circulo")}
                <span className="wr__contador" aria-hidden="true">{contador}</span>
                <button type="button" className="wr__circulo" onClick={() => ir(alvoRef.current + 1)} disabled={ultima} aria-label="Próxima tela"><Seta para="direita" /></button>
              </div>
            )}
          </div>
          <button type="button" className="wr__seta" onClick={() => ir(alvoRef.current + 1)} disabled={ultima} aria-label="Próxima tela"><Seta para="direita" /></button>
        </div>
        <p className="wr__dica" aria-hidden="true">{contador} · ← → para navegar · Esc fecha</p>
      </div>

      <button type="button" className="wr__fechar" onClick={onClose} aria-label="Fechar"><Fechar /></button>
      <p className="sr-only" aria-live="polite">Tela {idx + 1} de {telas.length}: {tituloDaTela(tela)}</p>
    </div>,
    document.body
  );
}

// quando ainda não há nenhum ano liberado (antes de 1º de dezembro e sem anos passados)
function Bloqueado({ onClose }) {
  useBackClose(onClose);
  const ref = useRef(null);
  useEffect(() => {
    const origem = document.activeElement;
    ref.current?.focus({ preventScroll: true });
    const tecla = e => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", tecla);
    return () => {
      window.removeEventListener("keydown", tecla);
      if (origem && origem.isConnected && typeof origem.focus === "function") origem.focus({ preventScroll: true });
    };
  }, [onClose]);
  const anoAtual = String(new Date().getFullYear());
  return createPortal(
    <div className="retro-story retro-story--s5" ref={ref} role="dialog" aria-modal="true" aria-label="Retrospectiva anual" tabIndex={-1}>
      <button type="button" className="retro-story__close" onClick={onClose} aria-label="Fechar"><span aria-hidden="true">✕</span></button>
      <div className="retro-story__slide" style={{ justifyContent: "center" }}>
        <div className="retro-story__eyebrow" style={{ color: "var(--gold)" }}>Retrospectiva anual</div>
        <div className="retro-story__title" style={{ fontSize: "var(--tipo-39)", marginTop: 18 }}>A retrospectiva de {anoAtual} ainda não abriu</div>
        <p className="retro-story__sub" style={{ maxWidth: 320 }}>
          O Sessão Wrapped abre em 1º de dezembro, com tudo o que vocês assistiram no ano. Quando vocês registrarem a primeira sessão, ela já entra na conta.
        </p>
        <div className="retro-story__cta-stack">
          <button type="button" className="pill pill--primary pill--block" onClick={onClose}>Voltar para o perfil</button>
        </div>
      </div>
    </div>,
    document.body
  );
}

export default function Wrapped({ watched, users, couple, anoInicial, onClose }) {
  const anos = useMemo(() => anosDaRetrospectiva(watched), [watched]);
  if (!anos.length) return <Bloqueado onClose={onClose} />;
  return <Sessao watched={watched} users={users} couple={couple} anos={anos} anoInicial={anoInicial} onClose={onClose} />;
}
