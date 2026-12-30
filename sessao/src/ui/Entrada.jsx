// A entrada do Sessão no site, para quem ainda está conhecendo: uma rua à noite, o
// cinema aceso e um casal chegando. Rolando, cada parte do app é um quadro colorido
// de um rolo de filme, e as cenas com instrução dá para usar de verdade.
// Quem chega por um convite vê o letreiro e o ingresso falando com ela.
// Quem já instalou não passa por aqui: abre direto na sala (EntradaApp.jsx).
import { useEffect, useRef, useState } from "react";
import { lumiSrc } from "../lumi.jsx";
import Retrato from "./claqui/Retrato.jsx";
import NotaDoCasal from "./NotaDoCasal.jsx";
import BotoesDeEntrar, { GoogleIcon } from "./BotoesDeEntrar.jsx";
import Fachada from "./cena/Fachada.jsx";
import { Quadro } from "./cena/Parede.jsx";
import Estudio from "./Estudio.jsx";
import { coupleAchievements } from "../conquistas.js";
import "./entrada.css";

const reduzMovimento = () =>
  typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// leva a uma parte da página (as seções e as fileiras da programação têm id "ent-…")
// O que cabe na tela vai para o meio; o que é mais alto que ela começa do topo
// (o CSS reserva o espaço da agenda fixa), para o título nunca ficar escondido.
const rolarAte = (el, block = "center") => {
  if (!el) return;
  const alto = el.getBoundingClientRect().height > window.innerHeight - 140;
  el.scrollIntoView({ behavior: reduzMovimento() ? "auto" : "smooth", block: alto ? "start" : block });
};

const HEART = "M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 5 6.4 5c2.1 0 3.6 1.2 4.4 2.6h2.4C14 6.2 15.5 5 17.6 5 21 5 23.1 8.4 21.6 11.8 19.5 16.4 12 21 12 21z";
const Coracao = ({ className }) => <svg viewBox="0 0 24 24" aria-hidden="true" className={className}><path d={HEART}/></svg>;
const Xis = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" fill="none"/></svg>;
const Visto = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none"/></svg>;
const Desce = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none"/></svg>;
const Poltrona = ({ acesa }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={`ent-poltrona ${acesa ? "is-acesa" : ""}`}>
    <path d="M6 4h12a2 2 0 0 1 2 2v7H4V6a2 2 0 0 1 2-2zM3 11h2v6H3zM19 11h2v6h-2zM5 13h14v4H5zM7 17h2v3H7zM15 17h2v3h-2z"/>
  </svg>
);

// O ingresso: a frente diz o que é a sessão; depois do picote, o canhoto com os
// botões de entrar. Quando o login começa, o canhoto se inclina como quem rasga.
const Ingresso = ({ onGoogle, onApple, onEmail, loading, convite, id, compacto = false }) => (
  <div className={`ent-ingresso ${compacto ? "ent-ingresso--compacto" : ""} ${loading ? "is-rasgando" : ""}`}>
    {!compacto && (
      <div className="ent-ingresso__frente">
        <div className="ent-ingresso__cabeca">
          <p className="ent-ingresso__titulo">{convite ? "Seu lugar está guardado" : "Sessão para dois"}</p>
          <span className="ent-ingresso__carimbo" aria-hidden="true">admite<br/>dois</span>
        </div>
        <dl className="ent-ingresso__campos">
          <div><dt>Sala</dt><dd>o sofá ou o cinema</dd></div>
          <div><dt>Lugares</dt><dd>2, lado a lado</dd></div>
          {convite
            ? <div><dt>Convite</dt><dd className="ent-ingresso__codigo">{convite}</dd></div>
            : <div><dt>Entrada</dt><dd>grátis</dd></div>}
        </dl>
      </div>
    )}
    {!compacto && <div className="ent-ingresso__picote" aria-hidden="true"><i/><i/></div>}
    <div className="ent-ingresso__canhoto" id={id}>
      <BotoesDeEntrar onGoogle={onGoogle} onApple={onApple} onEmail={onEmail} loading={loading} convite={convite}/>
      <p className="ent-ingresso__nota">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/></svg>
        Privado: só vocês dois veem o diário.
      </p>
    </div>
  </div>
);

// ── as cenas da programação (filmes e números de exemplo) ─────────────────

// 19h00: as três sugestões do Lumi, cada uma com o motivo (as frases seguem as
// que o app escreve de verdade em recs/ranking.js).
const SUGESTOES = [
  { titulo: "Whiplash", info: "2014, drama", tom: "whiplash", motivo: "Porque vocês dois amaram La La Land." },
  { titulo: "A Chegada", info: "2016, ficção", tom: "chegada", motivo: "Vocês dão notas altas para ficção científica." },
  { titulo: "Vidas Passadas", info: "2023, romance", tom: "vidas", motivo: "Está na lista de vocês dois há 2 meses, e já dá pra ver num streaming de vocês." },
];

const CenaSugestoes = () => {
  const [sala, setSala] = useState(0);
  const acesa = SUGESTOES[sala];
  return (
    <div className="ent-cena ent-cena--sugestoes">
      <p className="ent-cena__instrucao">Toque num cartaz pra ver por que o Claqui indicou.</p>
      <div className="ent-salas">
        {SUGESTOES.map((f, i) => (
          <button key={f.titulo} type="button" className={`ent-sala ent-cartaz--${f.tom} ${i === sala ? "is-acesa" : ""}`}
            aria-pressed={i === sala} aria-label={`Sala ${i + 1}: ${f.titulo}`} onClick={() => setSala(i)}>
            <span className="ent-sala__placa" aria-hidden="true">Sala {i + 1}</span>
            <span aria-hidden="true">{f.titulo}</span>
          </button>
        ))}
      </div>
      <p className="ent-sugestao" aria-live="polite">
        <strong>{acesa.titulo}</strong>
        <span className="ent-sugestao__info">{acesa.info}</span>
        <span className="ent-sugestao__motivo">{acesa.motivo}</span>
      </p>
    </div>
  );
};

// 19h30: o match de verdade. A pessoa é a Ana; o Léo já escolheu.
const BARALHO = [
  { titulo: "Duna", info: "2021, ficção", leo: true, tom: "duna" },
  { titulo: "La La Land", info: "2016, musical", leo: false, tom: "lalaland" },
  { titulo: "Interestelar", info: "2014, ficção", leo: true, tom: "interestelar" },
];

const Cartaz = ({ filme, atras = false, saida = null }) => (
  <div className={`ent-cartaz ent-cartaz--${filme.tom} ${atras ? "ent-cartaz--atras" : ""} ${saida ? `is-saindo-${saida}` : ""}`}>
    <span>{filme.titulo}</span>
    <small>{filme.info}</small>
  </div>
);

const CenaEscolher = () => {
  const [i, setI] = useState(0);
  const [saida, setSaida] = useState(null);
  const [matches, setMatches] = useState([]);
  const [aviso, setAviso] = useState("Toque no coração ou no x.");
  const atual = BARALHO[i];

  const escolher = quer => {
    if (!atual || saida) return;
    setSaida(quer ? "sim" : "nao");
    const fim = () => {
      if (quer && atual.leo) { setMatches(m => [...m, atual.titulo]); setAviso(`Deu match: ${atual.titulo}`); }
      else if (quer) setAviso(`O Léo não quis ${atual.titulo}.`);
      else setAviso("Próximo cartaz.");
      setI(n => n + 1);
      setSaida(null);
    };
    if (reduzMovimento()) fim(); else setTimeout(fim, 300);
  };
  const recomecar = () => { setI(0); setMatches([]); setAviso("Toque no coração ou no x."); };

  return (
    <div className="ent-cena ent-cena--escolher">
      <div className="ent-deck">
        {atual ? (
          <>
            {BARALHO[i + 1] && <Cartaz filme={BARALHO[i + 1]} atras/>}
            <Cartaz key={atual.titulo} filme={atual} saida={saida}/>
          </>
        ) : (
          <div className="ent-deck__fim">
            <strong>{matches.length ? `${matches.length} ${matches.length === 1 ? "match" : "matches"}` : "Sem match"}</strong>
            <span>{matches.length ? matches.join(" e ") : "Acontece. A roleta resolve."}</span>
            <button type="button" onClick={recomecar} className="ent-deck__de-novo">Jogar de novo</button>
          </div>
        )}
      </div>
      <div className="ent-deck__lado">
        <p className="ent-cena__instrucao">Você é a Ana. O Léo já escolheu.</p>
        <div className="ent-deck__botoes">
          <button type="button" className="ent-deck__botao ent-deck__botao--nao" onClick={() => escolher(false)} disabled={!atual}
            aria-label={atual ? `Não quero ver ${atual.titulo}` : "Os cartazes acabaram"}><Xis/></button>
          <button type="button" className="ent-deck__botao ent-deck__botao--sim" onClick={() => escolher(true)} disabled={!atual}
            aria-label={atual ? `Quero ver ${atual.titulo}` : "Os cartazes acabaram"}><Coracao/></button>
        </div>
        <p className={`ent-deck__aviso ${aviso.startsWith("Deu match") ? "is-match" : ""}`} aria-live="polite">{aviso}</p>
      </div>
    </div>
  );
};

const CenaSessao = () => (
  <div className="ent-cena ent-cena--sessao" aria-hidden="true">
    <div className="ent-memoria">
      <div className="ent-memoria__capa"><span>Ruptura</span></div>
      <div className="ent-memoria__info">
        <strong>Ruptura</strong>
        <span>série, assistindo juntos</span>
        <span className="ent-memoria__onde">vocês pararam em <b>T2 E4</b></span>
        <span className="ent-memoria__barra"><i style={{ width: "42%" }}/></span>
      </div>
    </div>
    <div className="ent-mini-ingresso">
      <span>cinema</span>
      <strong>sáb, 21h40</strong>
      <span>poltronas H7 e H8</span>
    </div>
  </div>
);

// Sexta: as poltronas acendem ao toque; com as duas acesas, o filme é dos dois.
const LISTA = [["Pecadores", true, false], ["Wicked", true, true], ["Anora", false, true]];

const CenaLista = () => {
  const [lista, setLista] = useState(LISTA);
  const alterna = (linha, pessoa) =>
    setLista(l => l.map((item, k) => (k === linha ? item.map((v, j) => (j === pessoa ? !v : v)) : item)));
  return (
    <div className="ent-cena ent-cena--lista">
      <p className="ent-cena__instrucao">Toque nas poltronas da Ana (A) e do Léo (L).</p>
      <ul className="ent-lista">
        {lista.map(([titulo, ana, leo], k) => (
          <li key={titulo} className={ana && leo ? "is-dos-dois" : ""}>
            <span className="ent-lista__titulo">{titulo}</span>
            <span className="ent-lista__poltronas">
              <button type="button" aria-pressed={ana} aria-label={`Ana quer ver ${titulo}`} onClick={() => alterna(k, 1)}>
                <Poltrona acesa={ana}/><small>A</small>
              </button>
              <button type="button" aria-pressed={leo} aria-label={`Léo quer ver ${titulo}`} onClick={() => alterna(k, 2)}>
                <Poltrona acesa={leo}/><small>L</small>
              </button>
            </span>
            <span className="ent-lista__selo" aria-live="polite">{ana && leo ? "os dois querem" : ""}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};

const CenaRetro = () => (
  <div className="ent-cena ent-cena--retro" aria-hidden="true">
    <div className="ent-story">
      <span className="ent-story__barras">{[1, 2, 3, 4, 5, 6].map(i => <i key={i} className={i <= 2 ? "is-vista" : ""}/>)}</span>
      <span className="ent-story__ano">2026 de vocês</span>
      <strong className="ent-story__numero">312h</strong>
      <span className="ent-story__legenda">juntos na frente da tela</span>
      <span className="ent-story__filme">filme do ano: <b>Aftersun</b></span>
    </div>
    <Retrato nome="retrospective" alt="" className="ent-cena__lumi"/>
  </div>
);

const CenaNesseDia = () => (
  <div className="ent-cena ent-cena--dia" aria-hidden="true">
    <figure className="ent-lembranca">
      <div className="ent-lembranca__foto"><span>Interestelar</span></div>
      <figcaption>há 2 anos, neste mesmo dia</figcaption>
    </figure>
    <Retrato nome="milestone365" alt="" className="ent-cena__lumi ent-cena__lumi--dia"/>
  </div>
);

// 23h00: um casal de exemplo para provar como a nota do casal nasce.
const VEREDITOS = ["Em perfeita sintonia", "Quase a mesma vibe", "Gostos diferentes", "Opiniões opostas", "Polos opostos"];
const NOTAS = [1, 2, 3, 4, 5];

const ProvaDaNota = () => {
  const [ana, setAna] = useState(4);
  const [leo, setLeo] = useState(3);
  const pessoa = (nome, valor, setValor, tipo) => (
    <div className="ent-prova__pessoa" role="group" aria-label={`Nota de ${nome}`}>
      <span className={`ent-prova__nome ent-prova__nome--${tipo}`}>{nome}</span>
      <span className="ent-prova__coracoes">
        {NOTAS.map(v => (
          <button key={v} type="button" aria-pressed={valor === v} aria-label={`${nome} dá ${v} ${v === 1 ? "estrela" : "estrelas"}`}
            className={`ent-prova__coracao ent-prova__coracao--${tipo} ${v <= valor ? "is-on" : ""}`}
            onClick={() => setValor(v)}>
            <Coracao/>
          </button>
        ))}
      </span>
    </div>
  );
  return (
    <div className="ent-cena ent-prova">
      <p className="ent-cena__instrucao">Toque nos corações e dê as duas notas.</p>
      {pessoa("Ana", ana, setAna, "eu")}
      {pessoa("Léo", leo, setLeo, "par")}
      <NotaDoCasal me={{ name: "Ana", rating: ana }} partner={{ name: "Léo", rating: leo }}
        verdict={VEREDITOS[Math.min(Math.abs(ana - leo), 4)]}/>
    </div>
  );
};

// Cada fileira diz, nesta ordem: quando acontece, que parte do app é, o que o
// casal ganha com ela e o que vem dentro. `rotulo` é o nome curto da agenda.
const PROGRAMACAO = [
  {
    id: "sugestoes", hora: "19h00", rotulo: "Sugestões", oque: "O que ver hoje", Cena: CenaSugestoes,
    titulo: "O Claqui indica três, e diz por quê.",
    texto: "Nada de catálogo pra rolar. O Claqui olha as notas de vocês e traz três títulos, cada um com o motivo, só dos streamings que vocês assinam. Não gostaram? Troquem as três.",
    tem: ["Só dos streamings de vocês", "O motivo de cada sugestão", "Trocar as três"],
  },
  {
    id: "decidir", hora: "19h30", rotulo: "Decidir", oque: "Decidir a dois", Cena: CenaEscolher,
    titulo: "Cada um quer uma coisa? Dá match.",
    texto: "Cada um diz sim ou não aos cartazes, passando o mesmo celular, e o que os dois querem vira a sessão. Sabem o clima, mas não o filme? O Claqui adivinha com perguntas de sim ou não. Já têm a lista? A roleta sorteia.",
    tem: ["Match a dois", "O Claqui adivinha", "Roleta"],
  },
  {
    id: "registrar", hora: "21h00", rotulo: "Diário", oque: "O diário", Cena: CenaSessao,
    titulo: "Cada sessão vira uma memória.",
    texto: "Filme ou série, no sofá ou no cinema: registrem em segundos, com capa, ano e duração. Nas séries, o diário guarda o episódio em que vocês pararam. Vai ser no cinema? Marquem a data e o ingresso fica guardado.",
    tem: ["Filmes e séries", "Onde vocês pararam", "Idas ao cinema"],
  },
  {
    id: "notas", hora: "23h00", rotulo: "Notas", oque: "As notas dos dois", Cena: ProvaDaNota,
    titulo: "Cada um dá a sua. Das duas nasce a de vocês.",
    texto: "Ninguém mexe na nota do outro. Das duas nasce a nota do casal, e o Claqui diz se vocês estavam em sintonia.",
    tem: ["A nota de cada um", "A nota do casal", "Compatibilidade"],
  },
  {
    id: "lista", hora: "Sexta", rotulo: "Lista", oque: "A lista a dois", Cena: CenaLista,
    titulo: "O que falta ver, e quem quer ver.",
    texto: "Guardem o que querem ver e quem quer. Quando os dois querem o mesmo filme, as duas poltronas acendem.",
    tem: ["Quem quer ver", "O que os dois querem", "Próximas idas ao cinema"],
  },
  {
    id: "retrospectiva", hora: "Dezembro", rotulo: "Retrospectiva", oque: "A retrospectiva", Cena: CenaRetro,
    titulo: "O ano de vocês, em cenas.",
    texto: "As horas juntos, o filme do ano, a maior discordância. No fim, um pôster pra guardar ou compartilhar.",
    tem: ["Horas juntos", "O filme do ano", "Pôster pra compartilhar"],
  },
  {
    id: "nesse-dia", hora: "Todo dia", rotulo: "Nesse dia", oque: "Nesse dia", Cena: CenaNesseDia,
    titulo: "O Claqui lembra por vocês.",
    texto: "O que vocês assistiram nesta mesma data, em anos anteriores, volta como lembrança.",
  },
];

// A programação: a luz do projetor acompanha a sessão no meio da tela, e a agenda
// fixa no topo mostra em que horário a pessoa está (e leva a qualquer outro).
const Programacao = () => {
  const [ativa, setAtiva] = useState(0);
  const linhas = useRef([]);
  const agenda = useRef(null);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(entradas => {
      entradas.forEach(e => { if (e.isIntersecting) setAtiva(Number(e.target.dataset.i)); });
    }, { rootMargin: "-45% 0px -50% 0px" });
    linhas.current.forEach(el => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  // a hora em cartaz fica sempre à vista na agenda (rola só a agenda, nunca a página)
  useEffect(() => {
    const barra = agenda.current;
    const pilula = barra?.children[ativa];
    if (barra && pilula && barra.scrollWidth > barra.clientWidth) {
      barra.scrollTo({ left: pilula.offsetLeft - 16, behavior: reduzMovimento() ? "auto" : "smooth" });
    }
  }, [ativa]);

  const ir = i => rolarAte(linhas.current[i]);

  return (
    <section className="ent-programacao" aria-labelledby="ent-prog-titulo">
      <div className="ent-programacao__cabeca">
        <h2 id="ent-prog-titulo" className="ent-h2">O que vocês fazem no Sessão</h2>
        <p className="ent-programacao__aviso">Filmes e números de exemplo. Os quadros com instrução dá pra usar.</p>
      </div>
      <nav className="ent-agenda" aria-label="Partes do Sessão">
        <div className="ent-agenda__trilho" ref={agenda}>
          {PROGRAMACAO.map((s, i) => (
            <button key={s.id} type="button" className={`ent-agenda__hora ${i === ativa ? "is-ativa" : ""}`}
              aria-current={i === ativa ? "true" : undefined} onClick={() => ir(i)}>
              {s.rotulo}
            </button>
          ))}
        </div>
      </nav>
      <ol className="ent-sessoes">
        {PROGRAMACAO.map(({ id, hora, oque, titulo, texto, tem, Cena }, i) => (
          <li key={id} id={`ent-${id}`} data-i={i} ref={el => { linhas.current[i] = el; }}
            className={`ent-sessao ${i === ativa ? "is-no-ar" : ""}`}>
            <p className="ent-sessao__hora">{hora} <span className="ent-sessao__oque">{oque}</span></p>
            <div className="ent-sessao__corpo">
              <h3 className="ent-sessao__titulo">{titulo}</h3>
              <p className="ent-sessao__texto">{texto}</p>
              {tem && (
                <ul className="ent-tem" aria-label="O que vem junto">
                  {tem.map(t => <li key={t}><Visto/>{t}</li>)}
                </ul>
              )}
            </div>
            <div className="ent-sessao__cena"><Cena/></div>
          </li>
        ))}
      </ol>
    </section>
  );
};

// O que não ganhou fileira própria, mas existe no app: uma lista curta, sem cards.
const TAMBEM = [
  ["Fotos da sessão", "As fotos daquele dia ficam guardadas junto do filme."],
  ["Críticas", "Além da nota, cada um escreve o que achou."],
  ["Sagas", "O diário acompanha as franquias que vocês estão maratonando."],
  ["Compatibilidade", "Quanto o gosto de vocês combina, nota a nota."],
  ["Nossos streamings", "Digam o que assinam e as sugestões vêm só de lá."],
  ["Exportar memórias", "O diário é de vocês: dá pra levar tudo embora."],
];

const TambemTem = () => (
  <section className="ent-tambem" aria-labelledby="ent-tambem-titulo">
    <h2 id="ent-tambem-titulo" className="ent-h2">E ainda cabe no diário</h2>
    <dl className="ent-tambem__lista">
      {TAMBEM.map(([nome, texto]) => (
        <div key={nome}>
          <dt>{nome}</dt>
          <dd>{texto}</dd>
        </div>
      ))}
    </dl>
  </section>
);

// As conquistas do app, penduradas na mesma parede que o casal vai ter.
const TODAS = coupleAchievements([], [], null);
const EXPOSTAS = ["galaxia", "namorados", "trilogia", "guerra-civil", "terror", "natal", "meia-noite", "semana7", "comedia"]
  .map(id => ({ ...TODAS.find(c => c.id === id), done: true }));

const ParedeDeAmostra = () => (
  <section className="ent-parede" id="ent-conquistas" aria-labelledby="ent-parede-titulo">
    <div className="ent-parede__txt">
      <h2 id="ent-parede-titulo" className="ent-h2">{TODAS.length} conquistas esperando moldura</h2>
      <p>De “Primeira sessão” a “100 filmes”, com uma ala inteira para quem ama os clássicos. O Claqui comemora cada uma e pendura na parede de vocês.</p>
    </div>
    <div className="galeria">
      <span className="galeria__luz" aria-hidden="true"/>
      <ul className="galeria__quadros">{EXPOSTAS.map(c => <li key={c.id}><Quadro c={c} legenda={c.como}/></li>)}</ul>
    </div>
  </section>
);

const PASSOS = [
  ["Entre com a sua conta", "Google, e-mail ou Apple. Cada pessoa tem a sua."],
  ["Crie o diário e chame sua pessoa", "Vocês recebem um código de convite pra mandar. Dá pra começar antes de ela chegar."],
  ["Ela entra com o código", "Pronto: o diário é dos dois, nos dois celulares."],
];

const REGRAS = [
  "Só vocês dois veem o diário.",
  "Cada nota é de quem deu: ninguém altera a do outro.",
  "Nada de anúncios, e os dados de vocês não são vendidos.",
  "Querem parar? Exportem as memórias, saiam do diário ou apaguem a conta quando quiserem.",
];

const DUVIDAS = [
  ["É grátis mesmo?", "É. Os dois usam tudo, sem pagar nada."],
  ["Os dois precisam ter conta?", "Sim. Cada um entra com a própria conta e as duas se ligam pelo código de convite. Dá pra começar sozinho enquanto a outra pessoa não chega."],
  ["A minha pessoa vê a minha nota?", "Vê, depois que você der. Cada um escreve só a própria nota e a própria crítica, e ninguém consegue mudar a do outro."],
  ["Funciona no iPhone e no Android?", "Funciona no navegador dos dois e instala como app na tela de início, sem passar por loja."],
  ["Dá pra registrar séries?", "Dá. O diário guarda o episódio em que vocês pararam e o ritmo da maratona."],
  ["E se um de nós quiser sair?", "Nas configurações dá pra sair do diário ou excluir a conta. As suas notas saem das memórias, e o diário fica com a outra pessoa. Antes, dá pra exportar tudo."],
  ["De onde vêm os filmes?", "Do TMDB, um catálogo aberto de filmes e séries, com capa, ano e duração."],
];

export default function Entrada({ onGoogle, onApple, onEmail, loading = false, convite = "", onInstall = null, onPagina, contato }) {
  const ingresso = { onGoogle, onApple, onEmail, loading, convite };
  const [barra, setBarra] = useState(false);

  // no celular, a barra de entrar fica à mão sempre que nenhum canhoto (o da
  // bilheteria ou o do fim da página) está na tela
  useEffect(() => {
    const canhotos = ["bilheteria", "canhoto-final"].map(id => document.getElementById(id)).filter(Boolean);
    if (!canhotos.length || typeof IntersectionObserver === "undefined") return;
    const naTela = new Set();
    const io = new IntersectionObserver(entradas => {
      entradas.forEach(e => { if (e.isIntersecting) naTela.add(e.target); else naTela.delete(e.target); });
      setBarra(naTela.size === 0);
    });
    canhotos.forEach(el => io.observe(el));
    return () => io.disconnect();
  }, []);

  const irParaBilheteria = () => {
    document.getElementById("bilheteria")?.scrollIntoView({ behavior: reduzMovimento() ? "auto" : "smooth", block: "center" });
    document.querySelector("#bilheteria .ent-botao")?.focus({ preventScroll: true });
  };

  return (
    <div className="ent">
      <header className="ent-topo">
        <span className="ent-marca"><img src={lumiSrc("headHappy")} alt=""/> Sessão</span>
        <button type="button" className="ent-topo__entrar" onClick={irParaBilheteria}>Já tenho conta</button>
      </header>

      <main>
        <Fachada convite={convite}>
          <p className="ent-oque__frase">
            {convite ? "Um diário de filmes e séries, só de vocês dois." : "O diário de filmes e séries de vocês dois."}
          </p>
          <p className="ent-oque__texto">
            {convite
              ? "Sua pessoa te chamou. Entre com a sua conta e o convite já vem preenchido."
              : "Guardem cada sessão, deem as duas notas e deixem o Claqui ajudar a escolher o próximo."}
          </p>
          {/* quem veio por convite recebe o ingresso com o código */}
          {convite
            ? <Ingresso {...ingresso} id="bilheteria"/>
            : <div className="ent-oque__entrar" id="bilheteria"><BotoesDeEntrar {...ingresso} escuro/></div>}
          <ul className="ent-garantias">
            <li><Visto/>Grátis para os dois</li>
            <li><Visto/>Só vocês veem</li>
            <li><Visto/>Sem anúncios</li>
          </ul>
          <button type="button" className="ent-oque__desce" onClick={() => rolarAte(document.querySelector(".ent-programacao"), "start")}>Ver o que tem dentro<Desce/></button>
        </Fachada>

        <Programacao/>

        <TambemTem/>

        <ParedeDeAmostra/>

        {/* entrada franca: como o casal começa */}
        <section className="ent-franca" aria-labelledby="ent-franca-titulo">
          <h2 id="ent-franca-titulo" className="ent-h2">Entrada franca. Para os dois.</h2>
          <ol className="ent-fila">
            {PASSOS.map(([t, d], i) => (
              <li key={t} className="ent-fila__passo">
                <span className="ent-fila__num" aria-hidden="true">{i + 1}</span>
                <h3 className="ent-fila__titulo">{t}</h3>
                <p className="ent-fila__texto">{d}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* regras da casa: privacidade, numa placa iluminada */}
        <section className="ent-regras" aria-labelledby="ent-regras-titulo">
          <div className="ent-placa">
            <h2 id="ent-regras-titulo" className="ent-placa__titulo">Regras da casa</h2>
            <ul className="ent-placa__lista">
              {REGRAS.map(r => <li key={r}><Coracao/>{r}</li>)}
            </ul>
            {onPagina && (
              <button type="button" className="ent-placa__link" onClick={() => onPagina("/privacy.html")}>
                Ler a política de privacidade
              </button>
            )}
          </div>
        </section>

        {/* dúvidas: perguntas reais, respostas curtas */}
        <section className="ent-duvidas" id="ent-duvidas" aria-labelledby="ent-duvidas-titulo">
          <h2 id="ent-duvidas-titulo" className="ent-h2">Dúvidas na fila da pipoca</h2>
          <div className="ent-duvidas__lista">
            {DUVIDAS.map(([pergunta, resposta]) => (
              <details key={pergunta} className="ent-duvida">
                <summary>
                  {pergunta}
                  <span className="ent-duvida__sinal" aria-hidden="true"/>
                </summary>
                <p>{resposta}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="ent-instalar" aria-labelledby="ent-instalar-titulo">
          <Retrato nome="projector" alt="" className="ent-instalar__lumi"/>
          <div>
            <h2 id="ent-instalar-titulo" className="ent-h2">A cabine no seu celular</h2>
            <p className="ent-instalar__intro">O Sessão abre no navegador e instala como app, sem passar por loja.</p>
            {onInstall && (
              <button type="button" className="ent-botao ent-botao--contorno-escuro ent-instalar__agora" onClick={onInstall}>
                Instalar agora
              </button>
            )}
            <dl className="ent-instalar__jeitos">
              <div>
                <dt>Android</dt>
                <dd>No Chrome, toque nos três pontinhos e em <b>Instalar app</b>.</dd>
              </div>
              <div>
                <dt>iPhone</dt>
                <dd>No Safari, toque em Compartilhar e em <b>Adicionar à Tela de Início</b>.</dd>
              </div>
            </dl>
          </div>
        </section>

        {/* a última chamada: o canhoto de novo */}
        <section className="ent-fim" aria-labelledby="ent-fim-titulo">
          <h2 id="ent-fim-titulo" className="ent-fim__titulo">A sala está pronta.</h2>
          <p className="ent-fim__texto">{convite ? "Sua pessoa já guardou o lugar ao lado." : "Falta só a pipoca e a sua pessoa."}</p>
          <Ingresso {...ingresso} id="canhoto-final" compacto/>
        </section>
      </main>

      <footer className="ent-rodape">
        <p>Sessão, feito para assistir junto.</p>
        <Estudio/>
        <nav aria-label="Links do Sessão" className="ent-rodape__links">
          {onPagina && <button type="button" onClick={() => onPagina("/privacy.html")}>Privacidade</button>}
          {onPagina && <button type="button" onClick={() => onPagina("/credits.html")}>Créditos</button>}
          {contato && <a href={`mailto:${contato}`}>Fale com a gente</a>}
        </nav>
        <p className="ent-rodape__tmdb">Filmes e séries do TMDB. O Sessão usa a API do TMDB, mas não é endossado nem certificado por ele.</p>
      </footer>

      {/* no celular: a bilheteria acompanha quem lê a página */}
      <div className={`ent-barra ${barra ? "is-visivel" : ""}`} inert={!barra}>
        <span className="ent-barra__texto"><b>{convite ? "Seu lugar está guardado" : "Sessão para dois"}</b>{convite ? `convite ${convite}` : "grátis, para os dois"}</span>
        {/* com mais de um jeito de entrar à vista (Apple no iPhone), a barra leva à bilheteria */}
        <button type="button" className="ent-barra__botao" onClick={onApple ? irParaBilheteria : onGoogle} disabled={loading}>
          {!onApple && <GoogleIcon/>} Entrar
        </button>
      </div>
    </div>
  );
}
