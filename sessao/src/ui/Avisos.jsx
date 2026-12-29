import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { SAIDA_MS, alturaDaPilha, arrumarPilha, dispensaPorArrasto, duracaoDoAviso, tomDoAviso } from "./avisosPilha.js";
import "./avisos.css";
import Retrato from "./claqui/Retrato.jsx";

// o Lumi dá o recado: feliz quando deu certo, tristinho quando algo falhou
const poseDoLumi = type => (type === "error" ? "headSad" : (type || "success") === "success" ? "headHappy" : "headNeutral");

const semChave = (obj, chave) => {
  if (!(chave in obj)) return obj;
  const copia = { ...obj };
  delete copia[chave];
  return copia;
};

// quem estava com o foco dentro da pilha volta para onde estava antes
const devolverFoco = ultimoFoco => {
  const anterior = ultimoFoco.current;
  ultimoFoco.current = null;
  if (anterior?.isConnected && typeof anterior.focus === "function") anterior.focus({ preventScroll: true });
  else document.activeElement?.blur?.();
};

const POS_RESERVA = { indice: 0, frente: true, visivel: true, y: 0, escala: 1, z: 1 };

const IconeDesfazer = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>
  </svg>
);

const IconeFechar = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
    strokeLinecap="round" aria-hidden="true">
    <path d="M18 6 6 18M6 6l12 12"/>
  </svg>
);

function Aviso({ aviso, pos, pausado, saida, onFechar, onAltura, onInteragir, onToque }) {
  const { id } = aviso;
  const ref = useRef(null);
  const corpoRef = useRef(null);
  const arrasto = useRef(null);
  const restante = useRef(duracaoDoAviso(aviso));
  const saindo = !!saida;

  // a pilha fechada achata os avisos de trás na altura do da frente; por isso cada
  // aviso informa a altura natural do conteúdo, que a pilha aberta devolve
  useLayoutEffect(() => {
    const corpo = corpoRef.current;
    const medir = () => onAltura(id, corpo.offsetHeight);
    medir();
    if (typeof ResizeObserver === "undefined") return undefined;
    const observador = new ResizeObserver(medir);
    observador.observe(corpo);
    return () => observador.disconnect();
  }, [id, onAltura]);

  // o tempo só corre com a pilha fechada, a tela à vista e ninguém mexendo nela
  useEffect(() => {
    if (pausado || saindo || !Number.isFinite(restante.current)) return undefined;
    const inicio = Date.now();
    const timer = setTimeout(() => onFechar(id, "tempo"), Math.max(0, restante.current));
    return () => { clearTimeout(timer); restante.current -= Date.now() - inicio; };
  }, [pausado, saindo, id, onFechar]);

  // o arrasto mexe direto no estilo: re-renderizar a cada pixel travaria o dedo
  const moverArrasto = dx => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty("--arrasto", `${dx}px`);
    el.style.setProperty("--arrasto-opacidade", String(Math.max(0.15, 1 - Math.abs(dx) / (el.offsetWidth || 320))));
  };

  const aoPressionar = e => {
    if (saindo || (e.pointerType === "mouse" && e.button !== 0) || e.target.closest("button")) return;
    arrasto.current = { pointerId: e.pointerId, x0: e.clientX, y0: e.clientY, t0: performance.now(), eixo: null, dx: 0, tipo: e.pointerType };
    onInteragir(true);
  };

  const aoMover = e => {
    const a = arrasto.current;
    if (!a || a.pointerId !== e.pointerId) return;
    const dx = e.clientX - a.x0;
    const dy = e.clientY - a.y0;
    if (!a.eixo) {
      if (Math.hypot(dx, dy) < 8) return;
      // só o arrasto para o lado é nosso; na vertical a página continua rolando
      a.eixo = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      if (a.eixo === "x") {
        e.currentTarget.setPointerCapture?.(e.pointerId);
        e.currentTarget.dataset.arrastando = "true";
      }
    }
    if (a.eixo !== "x") return;
    a.dx = dx;
    moverArrasto(dx);
  };

  const aoSoltar = e => {
    const a = arrasto.current;
    if (!a || a.pointerId !== e.pointerId) return;
    arrasto.current = null;
    onInteragir(false);
    if (a.eixo === "x") {
      // tira a trava antes de mexer no estilo, para a volta (ou a saída) animar
      delete e.currentTarget.dataset.arrastando;
      if (e.type === "pointerup" && dispensaPorArrasto(a.dx, performance.now() - a.t0)) {
        onFechar(id, "arrasto", a.dx > 0 ? "direita" : "esquerda");
      } else {
        moverArrasto(0);
      }
    } else if (!a.eixo && e.type === "pointerup" && a.tipo !== "mouse") {
      onToque();
    }
  };

  const desfazer = () => {
    if (saindo) return;
    try { aviso.desfazer(); } finally { onFechar(id, "desfazer"); }
  };

  const estilo = { "--y": `${pos.y}px`, "--escala": pos.escala, "--z": pos.z };
  if (pos.altura > 0) estilo["--altura"] = `${pos.altura}px`;

  return (
    <li ref={ref} className={`aviso aviso--${aviso.type || "success"}`} style={estilo}
      data-frente={pos.frente} data-visivel={pos.visivel} data-saida={saida || undefined}
      onPointerDown={aoPressionar} onPointerMove={aoMover} onPointerUp={aoSoltar} onPointerCancel={aoSoltar}>
      <div ref={corpoRef} className="aviso__corpo">
        <Retrato nome={poseDoLumi(aviso.type)} alt="" className="aviso__lumi"/>
        <p className="aviso__msg">{aviso.message}</p>
        {aviso.desfazer ? (
          <button type="button" className="aviso__desfazer" onClick={desfazer}>
            <IconeDesfazer/>Desfazer
          </button>
        ) : (
          <button type="button" className="aviso__fechar" aria-label="Fechar aviso" onClick={() => onFechar(id, "fechar")}>
            <IconeFechar/>
          </button>
        )}
      </div>
    </li>
  );
}

/**
 * Os avisos do app, empilhados no padrão do Sonner. Recebe a fila de `useAvisos`
 * e chama `onRemover(id)` quando a animação de saída de um aviso termina.
 */
export default function Avisos({ avisos, onRemover }) {
  const [alturas, setAlturas] = useState({});
  const [saidas, setSaidas] = useState({}); // id → { direcao, pos } enquanto o aviso sai
  const [mouse, setMouse] = useState(false);
  const [foco, setFoco] = useState(false);
  const [tocado, setTocado] = useState(false);
  const [interagindo, setInteragindo] = useState(false);
  const [oculto, setOculto] = useState(() => typeof document !== "undefined" && document.hidden);
  const listaRef = useRef(null);
  const ultimoFoco = useRef(null);
  const fechados = useRef(new Set());
  const atual = useRef({ avisos, pos: {}, onRemover });

  const ordem = useMemo(() => [...avisos].reverse(), [avisos]); // o mais novo primeiro
  const ativos = useMemo(() => ordem.filter(a => !saidas[a.id]), [ordem, saidas]);
  const aberta = ativos.length > 0 && (mouse || foco || tocado);
  const pos = useMemo(() => arrumarPilha(ativos, alturas, aberta), [ativos, alturas, aberta]);
  const alturaPilha = useMemo(() => alturaDaPilha(ativos, alturas, aberta), [ativos, alturas, aberta]);
  const pausado = aberta || interagindo || oculto;

  useEffect(() => { atual.current = { avisos, pos, onRemover }; });

  // com o app em segundo plano ninguém está lendo: o tempo espera
  useEffect(() => {
    const aoMudar = () => setOculto(document.hidden);
    document.addEventListener("visibilitychange", aoMudar);
    return () => document.removeEventListener("visibilitychange", aoMudar);
  }, []);

  // Alt+T leva o teclado até os avisos sem precisar atravessar a página
  useEffect(() => {
    const aoTeclar = e => {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.code !== "KeyT" || !listaRef.current) return;
      e.preventDefault();
      listaRef.current.focus();
      // o navegador não conta atalho com Alt como teclado no :focus-visible; aqui é teclado
      setFoco(true);
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, []);

  // no celular a pilha abre com um toque e fecha com um toque fora dela
  useEffect(() => {
    if (!tocado) return undefined;
    const fora = e => { if (!listaRef.current?.contains(e.target)) setTocado(false); };
    document.addEventListener("pointerdown", fora, true);
    return () => document.removeEventListener("pointerdown", fora, true);
  }, [tocado]);

  const medir = useCallback((id, h) => setAlturas(a => (a[id] === h ? a : { ...a, [id]: h })), []);

  const fechar = useCallback((id, motivo, direcao = "baixo") => {
    if (fechados.current.has(id)) return;
    fechados.current.add(id);
    const { avisos: lista, pos: posicoes } = atual.current;
    const aviso = lista.find(a => a.id === id);
    // o botão que tinha o foco vai sumir: o foco fica na pilha ou volta para onde estava
    const listaEl = listaRef.current;
    if (listaEl?.contains(document.activeElement)) {
      if (lista.some(a => !fechados.current.has(a.id))) listaEl.focus({ preventScroll: true });
      else devolverFoco(ultimoFoco);
    }
    setSaidas(s => ({ ...s, [id]: { direcao, pos: posicoes[id] } }));
    try { aviso?.onClose?.(motivo); } catch (erro) { console.error(erro); }
    setTimeout(() => {
      fechados.current.delete(id);
      setSaidas(s => semChave(s, id));
      setAlturas(a => semChave(a, id));
      atual.current.onRemover(id);
      if (!atual.current.avisos.some(a => a.id !== id)) {
        setTocado(false);
        setMouse(false);
        setFoco(false);
      }
    }, SAIDA_MS);
  }, []);

  const aoFocar = e => {
    // só o foco do teclado segura a pilha aberta; o que sobra de um clique não pode prender o tempo
    setFoco(e.target.matches?.(":focus-visible") ?? true);
    const de = e.relatedTarget;
    if (de && !e.currentTarget.contains(de)) ultimoFoco.current = de;
  };
  const aoDesfocar = e => { if (!e.currentTarget.contains(e.relatedTarget)) setFoco(false); };
  const aoTeclarNaLista = e => {
    if (e.key !== "Escape") return;
    e.stopPropagation();
    setTocado(false);
    devolverFoco(ultimoFoco);
  };

  // o leitor de tela ouve uma cópia escondida: erro interrompe, o resto espera a vez
  const leitor = tom => avisos.filter(a => tomDoAviso(a) === tom).map(a => (
    <p key={a.id}>{a.message}{a.desfazer ? ". Dá para desfazer." : ""}</p>
  ));

  return (
    <section className="avisos" aria-label="Avisos (Alt+T)">
      {avisos.length > 0 && (
        <ol ref={listaRef} className="avisos__lista" tabIndex={-1} data-aberta={aberta} data-teclado={foco}
          style={{ "--altura-pilha": `${alturaPilha}px` }}
          onPointerEnter={e => { if (e.pointerType === "mouse") setMouse(true); }}
          onPointerLeave={e => { if (e.pointerType === "mouse" && !interagindo) setMouse(false); }}
          onFocus={aoFocar} onBlur={aoDesfocar} onKeyDown={aoTeclarNaLista}>
          {ordem.map(a => {
            const sai = saidas[a.id];
            return (
              <Aviso key={a.id} aviso={a} pos={sai?.pos ?? pos[a.id] ?? POS_RESERVA} pausado={pausado}
                saida={sai?.direcao} onFechar={fechar} onAltura={medir} onInteragir={setInteragindo}
                onToque={() => setTocado(true)}/>
            );
          })}
        </ol>
      )}
      <div className="avisos__leitor" aria-live="polite">{leitor("polite")}</div>
      <div className="avisos__leitor" aria-live="assertive">{leitor("assertive")}</div>
    </section>
  );
}
