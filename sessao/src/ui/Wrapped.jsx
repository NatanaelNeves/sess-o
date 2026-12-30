// Sessão Wrapped: a retrospectiva do ano do casal, em até 7 telas ("sessão de gala").
// Aqui só se desenha. Todos os números vêm de src/wrapped.js (testado); se um dado
// não existe, a tela dele não entra em `telas`.
// Modo filme: cada tela é uma cena que toca sozinha (src/wrapped-cena.js tem os tempos), mas
// nunca avança sozinha. O primeiro toque pula para o fim da cena, o segundo vai para a próxima.
// Com movimento reduzido toda cena já abre no estado final, como antes.
import { createContext, Fragment, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { toPng } from "html-to-image";
import useBackClose from "./useBackClose.js";
import { lumiSrc } from "../lumi.jsx";
import Retrato from "./claqui/Retrato.jsx";
import { shareImage } from "../nativeShare.js";
import { anosDaRetrospectiva } from "../retrospectiva.js";
import { estrelasDaNota } from "../estrelas.js";
import { capitalizarGenero } from "../formatos.js";
import { fraseDeApoio, itensDoCartaz, resumoDoAno, tituloDaTela } from "../wrapped.js";
import {
  CORTE_MS, acaoDoAvancar, alvoDaNavegacao, atrasosEscalonados, direcaoDoCorte, duracaoDaCena,
  formatarContagem, indiceAposTrocaDeAno, particulas, pipocas, posterDaColagem, progressoDaContagem,
  tipoDeParticula, valorContado,
} from "../wrapped-cena.js";
import "./wrapped.css";

const TMDB = "https://image.tmdb.org/t/p";
const foto = (caminho, tamanho) => `${TMDB}/${tamanho}${caminho}`;
const nomesDoCasal = couple => [couple?.name1, couple?.name2].filter(Boolean).join(" & ");
const plural = (n, um, varios) => (n === 1 ? um : varios);

// ---------- a cena em cartaz ----------
// `fim` é verdadeiro quando a cena acabou ou foi pulada; `reduzido` é o movimento reduzido
const CenaCtx = createContext({ reduzido: false, fim: true });
const useCena = () => useContext(CenaCtx);
const CENA_PARADA = { reduzido: false, fim: true }; // a tela que está saindo no corte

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
        <span key={i} className={`wr-estrela wr-estrela--${estado === "cheia" ? "cheia" : estado === "meia" ? "meia" : "vazia"}`} style={{ "--k": i }}>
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

// aba em segundo plano: as animações em laço param (o CSS lê a classe wr--oculto)
function usePaginaOculta() {
  return useSyncExternalStore(
    aviso => {
      document.addEventListener("visibilitychange", aviso);
      return () => document.removeEventListener("visibilitychange", aviso);
    },
    () => document.hidden,
    () => false,
  );
}

// o número que sobe de 0 até o valor, no tempo da cena; o leitor de tela recebe só o valor final.
// `texto` é como o valor final aparece (ex.: "4,5"); `passo` é de quanto em quanto ele sobe.
function Contagem({ valor, texto, inicio = 0, duracao = 1500, passo = 1 }) {
  const { reduzido, fim } = useCena();
  const final = texto ?? formatarContagem(valor);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (reduzido || fim) return undefined;
    const t0 = performance.now();
    let quadro = 0;
    const tique = agora => {
      const p = progressoDaContagem(agora - t0, { inicio, duracao });
      setN(valorContado(valor, p, passo));
      if (p < 1) quadro = requestAnimationFrame(tique);
    };
    quadro = requestAnimationFrame(tique);
    return () => cancelAnimationFrame(quadro);
  }, [reduzido, fim, valor, inicio, duracao, passo]);
  return (
    <>
      <span aria-hidden="true">{reduzido || fim ? final : formatarContagem(n)}</span>
      <span className="sr-only">{final}</span>
    </>
  );
}

// o texto aparece palavra por palavra; com movimento reduzido é só o texto
function Palavras({ texto, inicio, ate, passoMax, duracao = 260 }) {
  const { reduzido } = useCena();
  if (reduzido) return texto;
  const palavras = texto.split(" ");
  const atrasos = atrasosEscalonados({ n: palavras.length, inicio, fim: ate, duracao, passoMax });
  return palavras.map((p, i) => (
    <Fragment key={i}>
      <span className="wr-pal" style={{ "--d": `${atrasos[i]}ms`, "--dur": `${duracao}ms` }}>{p}</span>
      {i < palavras.length - 1 ? " " : null}
    </Fragment>
  ));
}

// o texto aparece letra por letra, subindo de uma máscara; o leitor de tela lê o texto inteiro uma vez
function Letras({ texto, inicio, ate, passoMax, duracao = 320 }) {
  const { reduzido } = useCena();
  if (reduzido) return texto;
  const palavras = texto.split(" ");
  const total = palavras.reduce((s, p) => s + [...p].length, 0);
  const atrasos = atrasosEscalonados({ n: total, inicio, fim: ate, duracao, passoMax });
  return (
    <>
      <span className="sr-only">{texto}</span>
      <span aria-hidden="true">
        {palavras.map((p, i) => {
          const antes = palavras.slice(0, i).reduce((s, q) => s + [...q].length, 0);
          return (
            <Fragment key={i}>
              <span className="wr-letras__palavra">
                {[...p].map((c, j) => (
                  <span key={j} className="wr-letra" style={{ "--d": `${atrasos[antes + j]}ms`, "--dur": `${duracao}ms` }}>{c}</span>
                ))}
              </span>
              {i < palavras.length - 1 ? " " : null}
            </Fragment>
          );
        })}
      </span>
    </>
  );
}

// no máximo 16 por tela; sem movimento reduzido não existem
function Particulas({ tipo }) {
  const { reduzido } = useCena();
  if (reduzido) return null;
  return (
    <div className={`wr-particulas wr-particulas--${tipo}`} aria-hidden="true">
      {particulas(tipo).map((p, i) => (
        <i key={i} style={{ "--x": `${p.x}%`, "--y": `${p.y}%`, "--t": `${p.tam}px`, "--dur": `${p.dur}ms`, "--atraso": `${-p.atraso}ms`, "--lado": p.lado, "--rot": `${p.rot}deg` }} />
      ))}
    </div>
  );
}

const Cortinas = () => (
  <>
    <div className="wr-cortina wr-cortina--e" />
    <div className="wr-cortina wr-cortina--d" />
    <div className="wr-sanefa" />
  </>
);

// ---------- as telas ----------
function TelaEstreia({ resumo, nomes }) {
  return (
    <>
      <div className="wr-fundo wr-fundo--palco" />
      <Particulas tipo="outros" />
      <div className="wr__corpo">
        <div className="wr-estreia__cartaz">
          <p className="wr-eyebrow wr-eyebrow--luz">Sessão apresenta</p>
          <p className="wr-numerao wr-estreia__ano"><Letras texto={String(resumo.ano)} inicio={1700} ate={2400} passoMax={70} duracao={400} /></p>
          {nomes && <p className="wr-estreia__casal">{nomes}</p>}
          <span className="wr-filete" />
          <p className="wr-estreia__frase">A história de vocês em cinema</p>
        </div>
        <div className="wr-estreia__lumi">
          <span className="wr-lumi-balanco"><Retrato nome="pointing" alt=""/></span>
          <p className="wr-balao"><Palavras texto="Apaguem as luzes. Eu apresento o ano de vocês." inicio={2700} ate={3400} passoMax={60} /></p>
        </div>
      </div>
      <div className="wr__sala-dentro"><Cortinas /></div>
    </>
  );
}

// as 58 lâmpadas do letreiro, em volta do quadro, na ordem do relógio
const LADOS_DAS_LAMPADAS = [["topo", 16], ["direita", 13], ["base", 16], ["esquerda", 13]];
function Lampadas() {
  const { reduzido } = useCena();
  if (reduzido) return null;
  const total = LADOS_DAS_LAMPADAS.reduce((s, [, n]) => s + n, 0);
  const atrasos = atrasosEscalonados({ n: total, inicio: 1000, fim: 1800, duracao: 160, passoMax: 30 });
  return (
    <span className="wr-lampadas" aria-hidden="true">
      {LADOS_DAS_LAMPADAS.map(([lado, n], l) => {
        const ini = LADOS_DAS_LAMPADAS.slice(0, l).reduce((s, [, q]) => s + q, 0);
        return (
          <span key={lado} className={`wr-lampadas__${lado}`}>
            {Array.from({ length: n }, (_, j) => (
              <span key={j} className="wr-lampa" style={{ "--k": ini + j, "--d": `${atrasos[ini + j]}ms` }}><i /></span>
            ))}
          </span>
        );
      })}
    </span>
  );
}

function TelaNumeros({ resumo }) {
  const { reduzido } = useCena();
  const { total, filmes, series, posteres, ano } = resumo;
  const tipos = filmes > 0 && series > 0
    ? `${filmes} ${plural(filmes, "filme", "filmes")} · ${series} ${plural(series, "série", "séries")}`
    : null;
  const atrasos = atrasosEscalonados({ n: posteres.length, inicio: 0, fim: 1200, duracao: 700, passoMax: 60 });
  return (
    <>
      <div className="wr-fundo wr-fundo--palco" />
      {posteres.length >= 4 && (
        <div className="wr-colagem" aria-hidden="true">
          <div className="wr-colagem__grade">
            {posteres.map((p, i) => {
              const { rx, dx, dy } = posterDaColagem(i);
              return <img key={p} src={foto(p, "w185")} alt="" style={{ "--i": i, "--rx": `${rx}deg`, "--dx": `${dx}px`, "--dy": `${dy}px`, "--d": `${atrasos[i]}ms` }} loading="eager" />;
            })}
          </div>
          <div className="wr-colagem__veu" />
        </div>
      )}
      <div className="wr__corpo">
        <div className="wr-letreiro">
          <Lampadas />
          {!reduzido && <span className="wr-letreiro__brilho" aria-hidden="true" />}
          <p className="wr-eyebrow">Em {ano} vocês registraram</p>
          <p className="wr-numerao wr-letreiro__numero"><Contagem valor={total} inicio={1400} duracao={1500} /></p>
          <p className="wr-letreiro__titulos">{plural(total, "título", "títulos")}</p>
          {tipos && <p className="wr-letreiro__tipos">{tipos}</p>}
        </div>
        <p className="wr-numeros__frase"><Palavras texto={fraseDeApoio(total)} inicio={2700} ate={3200} passoMax={50} /></p>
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
  const atrasos = atrasosEscalonados({ n: barras.length, inicio: 1600, fim: 2600, duracao: 500, passoMax: 120 });
  return (
    <>
      <div className="wr-fundo" />
      <Particulas tipo={tipoDeParticula(g.familia)} />
      <div className="wr__corpo">
        <p className="wr-eyebrow wr-clima__rotulo">O clima do ano</p>
        <div className="wr-clima__mascara">
          <h2 className="wr-clima__nome" style={{ fontSize: nome.length <= 10 ? "var(--tipo-61)" : "var(--tipo-49)" }}>
            <Letras texto={nome} inicio={600} ate={1400} passoMax={35} />
          </h2>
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
                  <span className="wr-barra__preenchimento" style={{ width: `${Math.round((b.qtd / maior) * 100)}%`, "--i": i, "--d": `${atrasos[i]}ms` }} />
                </span>
                <span className="wr-barra__qtd"><Contagem valor={b.qtd} inicio={2400} duracao={500} /></span>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

function TelaFavorito({ resumo }) {
  const { reduzido } = useCena();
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
          {!reduzido && <span className="wr-favorito__brilho" aria-hidden="true" />}
        </div>
        <div className="wr-favorito__texto">
          <h2 className="wr-favorito__titulo">{f.titulo}</h2>
          <div className="wr-favorito__nota">
            <Estrelas nota={f.nota} notaTexto={f.notaTexto} />
            <b><Contagem valor={f.nota} texto={f.notaTexto} inicio={2300} duracao={200} passo={0.5} /></b>
          </div>
          {f.critica && (
            <>
              <p className="wr-favorito__critica"><Palavras texto={`“${f.critica.texto}”`} inicio={2400} ate={3000} passoMax={40} duracao={200} /></p>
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
  const { reduzido } = useCena();
  const d = resumo.discordia;
  const [a, b] = d.notas;
  const aMaior = a.nota >= b.nota;
  return (
    <>
      <div className="wr__lado-a" />
      <div className="wr__lado-b" />
      {!reduzido && <span className="wr-discordia__luz" aria-hidden="true" />}
      <div className="wr__corpo">
        <div className="wr-lado wr-lado--a">
          <p className="wr-eyebrow wr-eyebrow--pipoca">Cena da discórdia</p>
          <div className="wr-lado__grupo">
            <p className="wr-lado__quem">{a.nome}</p>
            <div className={`wr-lado__nota wr-lado__nota--a${aMaior ? " wr-lado__nota--maior" : ""}`}>
              <b className="wr-numerao"><Contagem valor={a.nota} texto={a.notaTexto} inicio={1100} duracao={aMaior ? 1000 : 600} passo={0.5} /></b><Estrela />
            </div>
          </div>
        </div>
        <PosterDoMeio poster={d.poster} titulo={d.titulo} />
        <div className="wr-lado wr-lado--b">
          <h2 className="wr-discordia__titulo">{d.titulo}</h2>
          <p className="wr-discordia__dif">{d.diferencaTexto}</p>
          <div className="wr-lado__grupo">
            <p className="wr-lado__quem">{b.nome}</p>
            <div className={`wr-lado__nota wr-lado__nota--b${aMaior ? "" : " wr-lado__nota--maior"}`}>
              <b className="wr-numerao"><Contagem valor={b.nota} texto={b.notaTexto} inicio={1100} duracao={aMaior ? 600 : 1000} passo={0.5} /></b><Estrela />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

function TelaSintonia({ resumo }) {
  const { reduzido } = useCena();
  const { qtd } = resumo.sintonia;
  return (
    <>
      <div className="wr-fundo wr-fundo--palco" />
      <div className="wr-sintonia__circulos" aria-hidden="true">
        <div className="wr-sintonia__circulo wr-sintonia__circulo--a" />
        <div className="wr-sintonia__circulo wr-sintonia__circulo--b" />
        {!reduzido && <div className="wr-sintonia__brilho" />}
      </div>
      <div className="wr__corpo">
        <p className="wr-eyebrow wr-eyebrow--luz">Em sintonia</p>
        <div className="wr-sintonia__texto">
          <p className="wr-numerao wr-sintonia__numero"><Contagem valor={qtd} inicio={1400} duracao={800} /></p>
          <p className="wr-sintonia__frase"><Palavras texto={plural(qtd, "título com a mesma nota dos dois", "títulos com a mesma nota dos dois")} inicio={2000} ate={2800} passoMax={60} /></p>
        </div>
      </div>
    </>
  );
}

const Quadro = ({ poster, titulo, etiqueta, atraso }) => (
  <div className="wr-quadro" style={{ "--d": `${atraso}ms` }}>
    {poster ? <img src={foto(poster, "w185")} alt="" /> : <span className="wr-quadro__titulo">{titulo}</span>}
    {etiqueta && <span className="wr-quadro__etiqueta">{etiqueta}</span>}
  </div>
);

function TelaMomento({ resumo }) {
  const m = resumo.momento;
  let dados;
  if (m.tipo === "maratona") {
    const n = m.episodios;
    const visiveis = n > 6 ? 5 : n;
    dados = Array.from({ length: visiveis }, (_, i) => ({ poster: m.poster, titulo: m.titulo, etiqueta: m.etiquetas?.[i] || null }));
    if (n > 6) dados.push({ mais: n - 5 });
  } else {
    dados = m.quadros.map(q => ({ poster: q.poster, titulo: q.titulo }));
  }
  const atrasos = atrasosEscalonados({ n: dados.length, inicio: 1200, fim: 2200, duracao: 300, passoMax: 120 });
  const quadros = dados.map((q, i) => (q.mais !== undefined
    ? <div key="mais" className="wr-quadro wr-quadro--mais" aria-hidden="true" style={{ "--d": `${atrasos[i]}ms` }}>+{q.mais}</div>
    : <Quadro key={i} poster={q.poster} titulo={q.titulo} etiqueta={q.etiqueta} atraso={atrasos[i]} />));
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
              <p className="wr-numerao wr-momento__numero"><Contagem valor={m.episodios} inicio={400} duracao={1000} /></p>
              <p className="wr-momento__legenda"><Palavras texto="episódios num dia só" inicio={1600} ate={2400} passoMax={60} /></p>
              <p className="wr-momento__serie"><Palavras texto={m.titulo} inicio={1850} ate={2400} passoMax={60} /></p>
              <p className="wr-momento__data"><Palavras texto={m.dataTexto} inicio={2100} ate={2400} passoMax={60} /></p>
            </div>
          ) : (
            <div className="wr-momento__texto">
              <h2 className="wr-numerao wr-momento__mes"><Letras texto={m.mes} inicio={400} ate={1400} passoMax={60} duracao={400} /></h2>
              <p className="wr-momento__legenda wr-momento__legenda--menor"><Palavras texto="o mês mais cheio de vocês" inicio={1600} ate={2400} passoMax={60} /></p>
              <p className="wr-momento__total"><Palavras texto={`${m.titulos} ${plural(m.titulos, "título", "títulos")}`} inicio={1950} ate={2400} passoMax={60} /></p>
            </div>
          )}
          <div className="wr-pelicula" aria-hidden="true">{quadros}</div>
        </div>
      </div>
    </>
  );
}

// o ingresso que vira imagem: 360×640, sem fotos de fora e nunca com crítica.
// Nada aqui dentro anima: a imagem é sempre o estado final.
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

// 16 pipocas pulam do ingresso uma vez só; quando a cena acaba (ou é pulada) elas somem
const Pipoca = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="8" cy="14" r="5.2" />
    <circle cx="15.5" cy="13" r="5.6" />
    <circle cx="12" cy="8" r="5" />
    <path className="wr-pipoca__miolo" d="M8 17.5l1.4 4.5h5.2l1.4-4.5z" />
  </svg>
);
function Pipocas() {
  const { reduzido, fim } = useCena();
  if (reduzido || fim) return null;
  return (
    <div className="wr-pipocas" aria-hidden="true">
      {pipocas().map((p, i) => (
        <span key={i} className="wr-pipoca" style={{ "--x": `${p.x}%`, "--alto": `${p.alto}px`, "--queda": `${p.queda}px`, "--dx": `${p.dx}px`, "--rot": `${p.rot}deg`, "--dur": `${p.dur}ms`, "--d": `${1700 + p.atraso}ms` }}>
          <Pipoca />
        </span>
      ))}
    </div>
  );
}

function TelaCartaz({ resumo, nomes, cardRef }) {
  const { reduzido } = useCena();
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
            {!reduzido && <span className="wr-cartaz__selo" aria-hidden="true">Admite 2</span>}
          </div>
          <Pipocas />
          <img className="wr-cartaz__lumi" src={lumiSrc("clappingHands")} alt="" />
        </div>
      </div>
    </>
  );
}

function ConteudoDaTela({ tela, resumo, nomes, cardRef }) {
  switch (tela) {
    case "estreia": return <TelaEstreia resumo={resumo} nomes={nomes} />;
    case "numeros": return <TelaNumeros resumo={resumo} />;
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
const doisQuadros = () => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok)));

function Sessao({ watched, users, couple, anos, anoInicial, onClose }) {
  useBackClose(onClose);
  const reduzido = useMovimentoReduzido();
  const oculta = usePaginaOculta();
  const [anoIdx, setAnoIdx] = useState(() => Math.max(0, anos.indexOf(String(anoInicial || ""))));
  const [idx, setIdx] = useState(0);
  const [fimDe, setFimDe] = useState(null); // a chave da cena que já acabou (ou foi pulada)
  const [corte, setCorte] = useState(null); // { dir, saida: nome da tela, n } enquanto a tira de filme passa
  const [exportando, setExportando] = useState(false);
  const raizRef = useRef(null);
  const cardRef = useRef(null);
  const alvoRef = useRef(0);
  const totalRef = useRef(1);
  const telasRef = useRef([]);
  const fimRef = useRef(false);
  const chaveRef = useRef("");
  const timerRef = useRef(0);

  const ano = anos[Math.min(anoIdx, anos.length - 1)];
  const resumo = useMemo(() => resumoDoAno(watched, users, ano), [watched, users, ano]);
  const telas = resumo.telas;
  const tela = telas[Math.min(idx, telas.length - 1)];
  const nomes = nomesDoCasal(couple);
  const chave = `${resumo.ano}-${tela}`;
  const fim = reduzido || fimDe === chave;
  const ctx = useMemo(() => ({ reduzido, fim }), [reduzido, fim]);

  useEffect(() => { totalRef.current = telas.length; telasRef.current = telas; }, [telas]);
  useEffect(() => { fimRef.current = fim; chaveRef.current = chave; }, [fim, chave]);
  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  // a cena toca sozinha e para no fim; nunca passa para a próxima tela sozinha
  useEffect(() => {
    if (reduzido) return undefined;
    // o relógio manda (a barra de progresso avisa quando chega ao fim); este prazo só garante o fim se a barra não rodar
    const t = window.setTimeout(() => setFimDe(chave), duracaoDaCena(tela) + 400);
    return () => window.clearTimeout(t);
  }, [chave, tela, reduzido]);

  // foco: entra no diálogo e volta para o botão que abriu
  useEffect(() => {
    const origem = document.activeElement;
    raizRef.current?.focus({ preventScroll: true });
    return () => { if (origem && origem.isConnected && typeof origem.focus === "function") origem.focus({ preventScroll: true }); };
  }, []);

  const ir = useCallback(alvo => {
    const de = alvoRef.current;
    const limitado = alvoDaNavegacao(de, alvo - de, totalRef.current);
    if (limitado === de) return;
    const dir = direcaoDoCorte(de, limitado);
    const saida = telasRef.current[de];
    alvoRef.current = limitado;
    fimRef.current = false;
    window.clearTimeout(timerRef.current);
    setFimDe(null);
    setIdx(limitado);
    if (reduzido) { setCorte(null); return; }
    setCorte(c => ({ dir, saida, n: (c?.n ?? 0) + 1 }));
    timerRef.current = window.setTimeout(() => setCorte(null), CORTE_MS);
  }, [reduzido]);

  // avançar: no meio da cena só pula para o fim dela; com a cena no fim, vai para a próxima
  const avancar = useCallback(() => {
    if (acaoDoAvancar(fimRef.current) === "pular") {
      fimRef.current = true;
      setFimDe(chaveRef.current);
    } else {
      ir(alvoRef.current + 1);
    }
  }, [ir]);

  // trocar o ano toca de novo a cena em que vocês estão, agora com os números do outro ano
  const trocarAno = delta => {
    const novo = Math.max(0, Math.min(anos.length - 1, anoIdx + delta));
    if (novo === anoIdx) return;
    const novasTelas = resumoDoAno(watched, users, anos[novo]).telas;
    const i = indiceAposTrocaDeAno(telas, idx, novasTelas);
    window.clearTimeout(timerRef.current);
    alvoRef.current = i;
    fimRef.current = false;
    setCorte(null);
    setFimDe(null);
    setIdx(i);
    setAnoIdx(novo);
  };

  useEffect(() => {
    const tecla = e => {
      if (e.key === "Escape") { e.preventDefault(); onClose(); }
      else if (e.key === "ArrowRight") { e.preventDefault(); avancar(); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); ir(alvoRef.current - 1); }
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [ir, avancar, onClose]);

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
    if ((e.clientX - r.left) / r.width < 0.3) ir(alvoRef.current - 1);
    else avancar();
  };

  // a imagem é sempre o estado final: pula a cena e espera 2 quadros antes de fotografar
  const compartilhar = async () => {
    if (!cardRef.current || exportando) return;
    setExportando(true);
    try {
      fimRef.current = true;
      setFimDe(chaveRef.current);
      await doisQuadros();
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
  const familiaDe = t => (t === "clima" ? ` wr-clima--${resumo.generoDoAno.familia}` : "");
  const contador = `${idx + 1} de ${telas.length}`;
  const cenaClasse = fim ? "wr-cena wr-cena--fim" : "wr-cena wr-cena--tocando";
  // o botão de avançar "acorda" quando a cena acaba, para lembrar que o próximo toque avança
  const acorda = fim && !reduzido && !ultima ? " wr__acorda" : "";
  const botaoVoltar = (classe, extra) => (
    <button type="button" className={classe} onClick={() => ir(alvoRef.current - 1)} disabled={primeira} aria-label="Tela anterior">
      <Seta para="esquerda" />{extra}
    </button>
  );

  return createPortal(
    <div className={`wr${oculta ? " wr--oculto" : ""}`} ref={raizRef} role="dialog" aria-modal="true" aria-label={`Sessão Wrapped ${resumo.ano}`} tabIndex={-1} onKeyDown={prenderTab}>
      {tela === "estreia" && <div key={`sala-${chave}`} className={`wr__sala ${cenaClasse}`} aria-hidden="true"><Cortinas /></div>}
      {corte?.saida === "estreia" && tela !== "estreia" && (
        <div key="sala-saida" className="wr__sala wr__sala--sai wr-cena wr-cena--fim" aria-hidden="true"><Cortinas /></div>
      )}
      <div className="wr__coluna">
        <div className="wr__conjunto">
          <button type="button" className="wr__seta" onClick={() => ir(alvoRef.current - 1)} disabled={primeira} aria-label="Tela anterior"><Seta para="esquerda" /></button>
          <div className="wr__palco" onClick={toque}>
            {corte && (
              <section key={`saida-${corte.n}`} className={`wr__tela wr__tela--${corte.saida} wr__tela--sai wr__tela--sai-${corte.dir} wr-${corte.saida}${familiaDe(corte.saida)} wr-cena wr-cena--fim`} aria-hidden="true">
                <CenaCtx.Provider value={CENA_PARADA}>
                  <ConteudoDaTela tela={corte.saida} resumo={resumo} nomes={nomes} cardRef={null} />
                </CenaCtx.Provider>
              </section>
            )}
            <section key={chave} className={`wr__tela wr__tela--${tela} wr-${tela}${familiaDe(tela)} ${cenaClasse}${corte ? ` wr__tela--entra-${corte.dir}` : ""}`} aria-label={tituloDaTela(tela)}>
              <CenaCtx.Provider value={ctx}>
                <ConteudoDaTela tela={tela} resumo={resumo} nomes={nomes} cardRef={cardRef} />
              </CenaCtx.Provider>
            </section>
            {corte && !reduzido && <span key={`veu-${corte.n}`} className="wr__veu-corte" aria-hidden="true" />}

            <div className="wr__progresso" aria-hidden="true">
              {telas.map((t, i) => (
                <span key={t} className={`wr__segmento${i < idx || (i === idx && fim) ? " wr__segmento--feito" : ""}`}>
                  {i === idx && !reduzido && <i key={chave} className="wr__segmento-enche" style={{ "--dur": `${duracaoDaCena(tela)}ms` }} onAnimationEnd={() => setFimDe(chave)} />}
                </span>
              ))}
            </div>

            {anos.length > 1 && (
              <div className="wr__topo">
                <button type="button" className="wr__ano-botao" onClick={() => trocarAno(1)} disabled={anoIdx >= anos.length - 1} aria-label="Ano anterior"><Seta para="esquerda" /></button>
                <span className="wr__ano-rotulo">{resumo.ano}</span>
                <button type="button" className="wr__ano-botao" onClick={() => trocarAno(-1)} disabled={anoIdx <= 0} aria-label="Ano mais recente"><Seta para="direita" /></button>
              </div>
            )}

            {tela === "estreia" ? (
              <div key={`rodape-${chave}`} className={`wr__rodape wr__rodape--estreia ${cenaClasse}`}>
                <button type="button" className={`wr__pilula wr__pilula--creme${acorda}`} onClick={avancar}>Começar a sessão</button>
              </div>
            ) : tela === "cartaz" ? (
              <div key={`rodape-${chave}`} className={`wr__rodape wr__rodape--cartaz ${cenaClasse}`}>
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
                <button type="button" className={`wr__circulo${acorda}`} onClick={avancar} disabled={ultima && fim} aria-label="Próxima tela"><Seta para="direita" /></button>
              </div>
            )}
          </div>
          <button type="button" className={`wr__seta${acorda}`} onClick={avancar} disabled={ultima && fim} aria-label="Próxima tela"><Seta para="direita" /></button>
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
