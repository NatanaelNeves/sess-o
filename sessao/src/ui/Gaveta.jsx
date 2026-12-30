import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import useBackClose from "./useBackClose.js";
import { travarRolagem } from "./janela.js";
import { ehDesktop } from "./desktop.js";
import { decidirInicio, decidirSoltura, elastico, velocidadeRecente, decidirTab } from "./gaveta.js";
import "./gaveta.css";

// A gaveta: no celular sobe de baixo e se fecha puxando a alça (ou o conteúdo,
// quando ele está no topo); a partir de 720px vira um painel centralizado; a
// partir de 1024px é um painel de 440px à direita, sem escurecer nem travar a
// tela de trás (a grade continua à vista e clicável: desktop.css abre espaço).
// `centro`: continua no meio também no computador, para telas que não cabem espremidas.
// Fecha também com Esc, com o fundo e com o "voltar" do celular, e devolve o
// foco a quem a abriu.
const MARCA_LATERAL = "data-gaveta-lateral";

const PAINEL = "(min-width: 720px)";
const MENOS_MOVIMENTO = "(prefers-reduced-motion: reduce)";
const FOCAVEIS = "a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex='-1'])";
const CAMPOS = "input, textarea, select, [contenteditable='true']";
const INTERATIVOS = "a, button, label, summary, [role='button']";
const SAIDA_MAX_MS = 450; // rede de segurança se o transitionend não vier

const combina = q => typeof window !== "undefined" && !!window.matchMedia?.(q).matches;

// algo entre o dedo e a gaveta está rolado para baixo?
const roladoParaBaixo = (alvo, raiz) => {
  for (let el = alvo; el && el !== raiz; el = el.parentElement) {
    if (el.scrollTop > 0 && el.scrollHeight > el.clientHeight + 1) {
      const oy = getComputedStyle(el).overflowY;
      if (oy === "auto" || oy === "scroll") return true;
    }
  }
  return false;
};

export default function Gaveta({ onClose, label, banner, centro = false, children }) {
  const raizRef = useRef(null);
  const fundoRef = useRef(null);
  const folhaRef = useRef(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; });
  const saindo = useRef(false);
  const timer = useRef(0);
  // painel lateral? Vale a largura de quando abriu (é ela que decide travar a rolagem e prender o foco)
  const [lateral] = useState(() => !centro && ehDesktop());

  const pedirFechar = useCallback(() => {
    const raiz = raizRef.current;
    const folha = folhaRef.current;
    if (saindo.current || !raiz || !folha) return;
    saindo.current = true;
    document.documentElement.removeAttribute(MARCA_LATERAL); // a tela de trás reocupa o espaço junto com a saída
    const terminar = () => {
      clearTimeout(timer.current);
      folha.removeEventListener("transitionend", aoTerminar);
      onCloseRef.current?.();
    };
    const aoTerminar = e => { if (e.target === folha) terminar(); };
    raiz.removeAttribute("data-arrastando");
    folha.style.transform = "";
    if (fundoRef.current) fundoRef.current.style.opacity = "";
    raiz.dataset.estado = "saindo";
    if (combina(MENOS_MOVIMENTO)) { terminar(); return; }
    folha.addEventListener("transitionend", aoTerminar);
    timer.current = setTimeout(terminar, SAIDA_MAX_MS);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  // o "voltar" do celular fecha a gaveta com a mesma animação
  useBackClose(pedirFechar);

  // entra a partir da posição fechada (a transição do CSS faz o resto)
  useLayoutEffect(() => {
    const raiz = raizRef.current;
    raiz.dataset.estado = "entrando";
    void raiz.offsetHeight;
    raiz.dataset.estado = "aberta";
  }, []);

  // painel lateral: avisa a página para abrir 440px de espaço à direita
  useEffect(() => {
    if (!lateral) return undefined;
    const html = document.documentElement;
    html.setAttribute(MARCA_LATERAL, "");
    return () => html.removeAttribute(MARCA_LATERAL);
  }, [lateral]);

  // foco: entra na gaveta, fica preso nela e volta ao pôster na saída;
  // a página de trás não rola enquanto a gaveta está aberta
  // (no painel lateral nada disso: a grade ao lado continua em uso)
  useEffect(() => {
    const retorno = document.activeElement;
    const folha = folhaRef.current;
    folha.focus({ preventScroll: true });
    const soltarRolagem = lateral ? () => {} : travarRolagem();

    const aoTeclar = e => {
      if (e.key === "Escape") { e.preventDefault(); pedirFechar(); return; }
      if (e.key !== "Tab" || lateral) return; // painel lateral: o Tab sai livre
      const itens = [...folha.querySelectorAll(FOCAVEIS)].filter(el => el.getClientRects().length > 0);
      const primeiro = itens[0];
      const ultimo = itens[itens.length - 1];
      const atual = document.activeElement;
      const acao = decidirTab({
        lateral, temItens: itens.length > 0, shift: e.shiftKey,
        dentro: folha.contains(atual), noPrimeiro: atual === primeiro || atual === folha, noUltimo: atual === ultimo,
      });
      if (acao === "livre") return;
      e.preventDefault();
      if (acao === "folha") folha.focus();
      else (acao === "primeiro" ? primeiro : ultimo).focus();
    };
    document.addEventListener("keydown", aoTeclar);
    return () => {
      document.removeEventListener("keydown", aoTeclar);
      soltarRolagem();
      if (retorno?.isConnected && typeof retorno.focus === "function") retorno.focus({ preventScroll: true });
    };
  }, [pedirFechar, lateral]);

  // o arrasto: dedo por touch events (para poder impedir a rolagem nativa só
  // quando a gaveta é que deve andar), mouse e caneta por pointer events
  useEffect(() => {
    const raiz = raizRef.current;
    const folha = folhaRef.current;
    const fundo = fundoRef.current;
    let g = null;
    let engolirClique = false;

    const comecar = (x, y, alvo, porMouse) => {
      g = null;
      if (saindo.current || combina(PAINEL) || !(alvo instanceof Element)) return;
      if (alvo.closest(CAMPOS)) return;
      if (porMouse && alvo.closest(INTERATIVOS)) return; // com mouse, botão é clique
      g = {
        x0: x, y0: y, porMouse,
        naAlca: !!alvo.closest("[data-gaveta-alca]"),
        noTopo: !roladoParaBaixo(alvo, folha),
        estado: "esperar", desloc: 0, altura: 1,
        amostras: [{ t: performance.now(), y }],
      };
    };

    // devolve true enquanto a gaveta está acompanhando o gesto
    const mover = (x, y, podeImpedir = true) => {
      if (!g) return false;
      if (g.estado === "esperar") {
        g.estado = decidirInicio({ dx: x - g.x0, dy: y - g.y0, naAlca: g.naAlca, noTopo: g.noTopo });
        if (g.estado === "esperar") return false;
        if (g.estado === "soltar" || !podeImpedir) { g = null; return false; }
        g.altura = Math.max(1, folha.getBoundingClientRect().height);
        raiz.removeAttribute("data-soltou");
        raiz.setAttribute("data-arrastando", "");
        if (g.porMouse) window.getSelection?.()?.removeAllRanges();
      }
      g.desloc = elastico(y - g.y0);
      g.amostras.push({ t: performance.now(), y });
      if (g.amostras.length > 16) g.amostras.shift();
      folha.style.transform = `translate3d(0, ${g.desloc}px, 0)`;
      fundo.style.opacity = String(Math.max(0, 1 - Math.max(0, g.desloc) / g.altura));
      return true;
    };

    const terminar = (cancelado = false) => {
      const gesto = g;
      g = null;
      if (!gesto || gesto.estado !== "arrastar") return;
      if (gesto.porMouse) { engolirClique = true; setTimeout(() => { engolirClique = false; }, 0); }
      const velocidade = velocidadeRecente(gesto.amostras, performance.now());
      const decisao = cancelado ? "voltar"
        : decidirSoltura({ deslocamento: gesto.desloc, altura: gesto.altura, velocidade });
      if (decisao === "fechar") { pedirFechar(); return; }
      raiz.removeAttribute("data-arrastando");
      raiz.setAttribute("data-soltou", "");
      folha.style.transform = "";
      fundo.style.opacity = "";
    };

    const aoTocar = e => {
      if (e.touches.length !== 1) { terminar(true); return; }
      const t = e.touches[0];
      comecar(t.clientX, t.clientY, e.target, false);
    };
    const aoMoverDedo = e => {
      if (!g) return;
      const t = e.touches[0];
      if (mover(t.clientX, t.clientY, e.cancelable)) e.preventDefault();
    };
    const aoSoltarDedo = () => terminar(false);
    const aoCancelarDedo = () => terminar(true);

    const aoApertar = e => {
      if (e.pointerType === "touch" || e.button !== 0) return;
      // apertar a barra de rolagem é rolar, não arrastar
      const el = e.target;
      if (el instanceof Element && el.scrollHeight > el.clientHeight
        && e.clientX > el.getBoundingClientRect().left + el.clientLeft + el.clientWidth) return;
      comecar(e.clientX, e.clientY, e.target, true);
    };
    const aoMoverPonteiro = e => {
      if (!g || e.pointerType === "touch") return;
      if (mover(e.clientX, e.clientY)) {
        e.preventDefault();
        if (!folha.hasPointerCapture(e.pointerId)) folha.setPointerCapture(e.pointerId);
      }
    };
    const aoSoltarPonteiro = e => { if (e.pointerType !== "touch") terminar(e.type === "pointercancel"); };
    // depois de arrastar com o mouse, o clique que o navegador dispara não vale
    const aoClicar = e => { if (engolirClique) { e.preventDefault(); e.stopPropagation(); engolirClique = false; } };

    folha.addEventListener("touchstart", aoTocar, { passive: true });
    folha.addEventListener("touchmove", aoMoverDedo, { passive: false });
    folha.addEventListener("touchend", aoSoltarDedo);
    folha.addEventListener("touchcancel", aoCancelarDedo);
    folha.addEventListener("pointerdown", aoApertar);
    folha.addEventListener("pointermove", aoMoverPonteiro);
    folha.addEventListener("pointerup", aoSoltarPonteiro);
    folha.addEventListener("pointercancel", aoSoltarPonteiro);
    folha.addEventListener("click", aoClicar, true);
    return () => {
      folha.removeEventListener("touchstart", aoTocar);
      folha.removeEventListener("touchmove", aoMoverDedo);
      folha.removeEventListener("touchend", aoSoltarDedo);
      folha.removeEventListener("touchcancel", aoCancelarDedo);
      folha.removeEventListener("pointerdown", aoApertar);
      folha.removeEventListener("pointermove", aoMoverPonteiro);
      folha.removeEventListener("pointerup", aoSoltarPonteiro);
      folha.removeEventListener("pointercancel", aoSoltarPonteiro);
      folha.removeEventListener("click", aoClicar, true);
    };
  }, [pedirFechar]);

  return createPortal(
    <div className={`gaveta ${centro ? "gaveta--centro" : ""}`} ref={raizRef}>
      <div className="gaveta__fundo" ref={fundoRef} onClick={pedirFechar} aria-hidden="true"/>
      <div className="gaveta__folha" ref={folhaRef} role="dialog" aria-modal={lateral ? "false" : "true"} aria-label={label} tabIndex={-1}>
        <div className="gaveta__alca" data-gaveta-alca aria-hidden="true"><span/></div>
        <button type="button" className="modal-close-float gaveta__fechar" onClick={pedirFechar} aria-label="Fechar">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <path d="M18 6L6 18"/><path d="M6 6l12 12"/>
          </svg>
        </button>
        <div className="gaveta__corpo"
          onScroll={e => folhaRef.current?.toggleAttribute("data-rolou", e.currentTarget.scrollTop > 48)}>
          {banner}
          <div className="gaveta__conteudo">{children}</div>
        </div>
      </div>
    </div>,
    document.body
  );
}
