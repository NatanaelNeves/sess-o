import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import useBackClose from "../useBackClose.js";
import useVoltarDeslizando from "../useVoltarDeslizando.js";
import { hapticMedium, hapticSelect, hapticSuccess } from "../../nativeDevice.js";
import { lumiSrc } from "../../lumi.jsx";
import { daSecao, item, SECOES } from "../claqui/catalogo.js";
import { comItem, soOQueTem, tem, usando, useTraje, vestirClaqui } from "../claqui/guardaRoupa.js";
import Rig from "../lumivivo/Rig.jsx";
import { precoDe, TETO_SEMANA } from "../../pipocas.js";
import Balde from "./Balde.jsx";
import { Pipoca, Pipoqueira, Placa, Preco } from "./pecas.jsx";
import { acordarSom, calar, dormirSom, estaMudo, som } from "./sons.js";
import { gravarVisita, lerVisita } from "./visita.js";
import "./bomboniere.css";

const PRESENTE = "conjunto_estreia";
const calmo = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const nivel = (i, preco) => i.presente ? "ouro" : preco >= 150 ? "raro" : preco >= 60 ? "especial" : "comum";

/** O número do visor corre até o valor novo, em vez de pular. */
function useNumeroQueCorre(alvo, inicio) {
  const [n, setN] = useState(inicio);
  const atual = useRef(inicio);
  useEffect(() => {
    const de = atual.current, t0 = performance.now(), dura = calmo() ? 0 : 900;
    if (de === alvo) return;
    let id = requestAnimationFrame(function passo(t) {
      const p = dura ? Math.min(1, Math.max(0, t - t0) / dura) : 1;
      atual.current = Math.round(de + (alvo - de) * (1 - (1 - p) ** 3));
      setN(atual.current);
      if (p < 1) id = requestAnimationFrame(passo);
    });
    return () => cancelAnimationFrame(id);
  }, [alvo]);
  return n;
}

const Chuva = () => (
  <div className="bombo-chuva" aria-hidden="true">
    {Array.from({ length: 26 }, (_, i) => (
      <span key={i} style={{ left: `${(i * 37) % 100}%`, "--t": `${20 + (i * 7) % 18}px`, "--gira": `${(i * 83) % 540 - 270}deg`, animationDelay: `${(i * 53) % 620}ms` }}><Pipoca/></span>
    ))}
  </div>
);

/**
 * A bombonière: o balcão com o Claqui e a pipoqueira em cima, a vitrine embaixo.
 * Tocar no que já é de vocês veste na hora; no que não é, só experimenta e mostra quanto custa.
 * - conta: de contaDasPipocas(); meus: de guardaRoupaDoCasal()
 * - pronta: as trocas do casal já chegaram do banco (sem elas não dá para saber o saldo de verdade)
 * - onTrocar(item, preco): Promise<boolean>
 */
export default function Bomboniere({ conta, meus, presente, diario, pronta = true, onTrocar, onClose }) {
  useBackClose(onClose);
  const pagina = useRef(null);
  const voltar = useVoltarDeslizando(pagina, onClose);
  const [antes] = useState(() => lerVisita(diario));
  const [embrulho, setEmbrulho] = useState(presente && !antes.abriu);
  const vestido = soOQueTem(meus, useTraje());
  const [secao, setSecao] = useState("conjunto");
  const [provando, setProvando] = useState(null);
  const [aoVivo, setAoVivo] = useState(false);
  const [gesto, setGesto] = useState(null);
  const [estado, setEstado] = useState("");          // "", "trocando", "falhou"
  const [festa, setFesta] = useState(null);          // { nome, n } logo depois de uma troca
  const [balde, setBalde] = useState(false);
  const [estouro, setEstouro] = useState(0);
  const [mudo, setMudo] = useState(estaMudo);
  const visor = useNumeroQueCorre(conta.saldo, Math.min(antes.saldo ?? 0, conta.saldo));

  useEffect(() => { if (pronta) gravarVisita(diario, { ganho: conta.ganho, saldo: conta.saldo }); }, [pronta, diario, conta.ganho, conta.saldo]);
  useEffect(() => dormirSom, []);
  // quem usa teclado entra na loja pelo Voltar e, ao sair, volta para a fachada
  useEffect(() => {
    const antes = document.activeElement;
    pagina.current?.querySelector("button")?.focus({ preventScroll: true });
    return () => antes?.focus?.({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (balde) return;   // a gaveta fecha a si mesma
    const tecla = e => { if (e.key === "Escape") { e.preventDefault(); voltar(); } };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [balde, voltar]);
  useEffect(() => { if (!festa) return; const t = setTimeout(() => setFesta(null), 2600); return () => clearTimeout(t); }, [festa]);

  const emProva = provando && !tem(meus, provando) ? provando : null;
  const traje = emProva ? comItem(vestido, emProva) : vestido;
  const preco = emProva ? precoDe(emProva, meus) : null;
  const faltam = preco === null ? 0 : Math.max(0, preco - (conta.ganho - conta.gasto));   // a conta de verdade: apagar memórias pode deixar o casal devendo
  const sessoes = Math.ceil(faltam / 15), encheu = TETO_SEMANA - conta.semana < Math.min(faltam, 15);
  const fazer = nome => setGesto(g => ({ nome, n: (g?.n || 0) + 1 }));
  const comemorar = nome => { som("troca"); hapticSuccess(); fazer("festejar"); setFesta(f => ({ nome, n: (f?.n || 0) + 1 })); };

  const tocar = i => {
    hapticSelect(); setEstado("");
    if (tem(meus, i)) { vestirClaqui(comItem(vestido, i)); setProvando(null); fazer("alegrar"); }
    else { setProvando(i); fazer("concordar"); }
  };
  const trocar = async () => {
    const i = emProva;
    hapticMedium(); acordarSom(); setEstado("trocando");
    // a troca vira do casal neste aparelho antes de o servidor responder: sem vestir já, ele tiraria a roupa no meio
    vestirClaqui(comItem(vestido, i));
    const deu = await Promise.resolve(onTrocar(i, preco)).catch(() => false);
    if (!deu) { vestirClaqui(vestido); setEstado("falhou"); return; }
    setEstado(""); setProvando(null); comemorar(i.nome);
  };
  const abrirPresente = () => {
    setEmbrulho(false); gravarVisita(diario, { abriu: true });
    vestirClaqui(comItem(vestido, item(PRESENTE))); setSecao("conjunto"); setProvando(null); comemorar("Primeira fila");
  };
  const tocarPipoqueira = () => { hapticMedium(); som("pipoca"); setEstouro(n => n + 1); fazer("alegrar"); };

  const naVitrine = daSecao(secao).filter(i => !i.presente || (tem(meus, i) && !embrulho)).sort((a, b) => !!b.presente - !!a.presente);

  return createPortal(<>
    <div className="subpage bombo" ref={pagina} role="dialog" aria-label="Bombonière">
      <div className="subpage__inner bombo__loja">
        {/* no celular as duas divisórias não existem para o layout (display: contents); no computador viram colunas */}
        <div className="bombo__balcao">
        <div className="bombo__topo">
          <button type="button" className="bombo__redondo" onClick={voltar} aria-label="Voltar">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
          </button>
          <button type="button" className="bombo__redondo" aria-pressed={!mudo} aria-label="Sons da bombonière" onClick={() => { calar(!mudo); setMudo(!mudo); if (mudo) som("pipoca"); }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor"/>{mudo ? <path d="m16 9 5 6m0-6-5 6"/> : <path d="M15.5 9a4 4 0 0 1 0 6M18.300 6.300a8 8 0 0 1 0 11.400"/>}</svg>
          </button>
          <button type="button" className="bombo__carteira" onClick={() => setBalde(true)} aria-label={`${conta.saldo} pipocas. Como ganhar mais`}>
            <Pipoca/><b>{visor}</b><i aria-hidden="true">+</i>
          </button>
        </div>

        <div className="bombo__cena">
          <h1 className="sr-only">Bombonière</h1>
          <span className="bombo-toldo" aria-hidden="true"/>
          <div className="bombo__placa"><Placa id="pl"/></div>
          <button type="button" className="bombo__pipoqueira" onClick={tocarPipoqueira} aria-label="Estourar pipoca"><Pipoqueira id="ml" saldo={conta.saldo} visor={visor} estouro={estouro}/></button>
          <div className="bombo__claqui">
            <img src={lumiSrc("happy")} alt="" draggable={false} style={aoVivo ? { visibility: "hidden" } : undefined}/>
            <Rig humor="happy" gesto={gesto} traje={traje} onPronto={setAoVivo}/>
          </div>
          <span className="bombo__tampo" aria-hidden="true"/>
          {festa && <p key={festa.n} className="bombo__festa" role="status">{festa.nome}: é de vocês!</p>}
        </div>

        <div className="bombo__frente">
          <div className="bombo-semana">
            <p><span>Nesta semana</span><b>{conta.semana} de {TETO_SEMANA}</b></p>
            <div className="bombo-semana__trilho" role="img" aria-label={`${conta.semana} de ${TETO_SEMANA} pipocas nesta semana`}><i style={{ width: `${conta.semana / TETO_SEMANA * 100}%` }}/></div>
          </div>
          <button type="button" className="bombo__como" onClick={() => setBalde(true)}>Como ganhar</button>
        </div>
        </div>

        <div className="bombo__lado">
        {embrulho && (
          <button type="button" className="bombo-presente" onClick={abrirPresente}>
            <span className="bombo-presente__caixa" aria-hidden="true"><i/></span>
            <span className="bombo-presente__texto">
              <strong>Vocês chegaram na primeira fila</strong>
              <span>Um traje que não está à venda, só de quem estava aqui desde o começo.</span>
            </span>
            <span className="bombo-botao">Abrir</span>
          </button>
        )}

        <div className="bombo__secoes" role="group" aria-label="Seções da vitrine">
          {SECOES.map(s => (
            <button key={s.id} type="button" className="bombo__secao" aria-pressed={secao === s.id} onClick={() => { hapticSelect(); setSecao(s.id); }}>{s.nome}</button>
          ))}
        </div>

        <ul className="bombo-vitrine" key={secao}>
          {naVitrine.map((i, n) => {
            const meu = tem(meus, i), noCorpo = usando(traje, i), prova = emProva?.id === i.id, custa = precoDe(i, meus);
            return (
              <li key={i.id}>
                <button type="button" className={`bombo-peca bombo-peca--${nivel(i, custa)} ${noCorpo ? "bombo-peca--acesa" : ""}`} style={{ "--n": n }} aria-pressed={noCorpo} onClick={() => tocar(i)}>
                  <span className="bombo-peca__nome">{i.nome}</span>
                  <img src={i.mini} alt="" loading="lazy" draggable={false}/>
                  <span className={`bombo-peca__placa ${meu ? "bombo-peca__placa--meu" : ""}`}>
                    {prova ? "Provando" : noCorpo ? "Vestindo" : meu ? (i.gratis ? "Da casa" : "De vocês") : <Preco n={custa}/>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <p className="bombo__rodape">O que vocês trocam é dos dois. A roupa que o Claqui veste vale só neste aparelho.</p>
        </div>
      </div>
    </div>

    {festa && !calmo() && <Chuva key={festa.n}/>}

    {emProva && (
      <div className="bombo-barra">
        <div className="bombo-barra__dentro">
          <p aria-live="polite">
            <b>{emProva.nome}</b>
            {estado === "falhou" ? "A troca não saiu. As pipocas continuam com vocês."
              : !pronta ? "O caixa ainda não abriu. Confiram a internet."
              : faltam > 0 && encheu ? `Faltam ${faltam} pipocas. O balde desta semana encheu: segunda cabe mais.`
              : faltam > 0 ? `Faltam ${faltam} pipocas: ${sessoes === 1 ? "uma sessão com nota resolve" : `umas ${sessoes} sessões com nota`}.`
              : "O Claqui está só provando."}
          </p>
          {faltam > 0
            ? <button type="button" className="bombo-botao bombo-botao--calmo" onClick={() => setBalde(true)}>Como ganhar</button>
            : <button type="button" className="bombo-botao" disabled={!pronta || estado === "trocando"} onClick={trocar}>{estado === "trocando" ? "Trocando…" : <>Trocar por {preco} <Pipoca/></>}</button>}
          <button type="button" className="bombo-barra__tirar" onClick={() => { setProvando(null); setEstado(""); }} aria-label={`Tirar ${emProva.nome}`}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>
          </button>
        </div>
      </div>
    )}
    {balde && <Balde semana={conta.semana} onClose={() => setBalde(false)}/>}
  </>, document.body);
}
