# Sessão · Revisão de design e experiência premium

> Autor: Postal (Design Director) · 18/12/2026
> Base: código local com as mudanças ainda não commitadas do Motor (estrelas de 0 a 5 com meia estrela, selo da nota do casal, barra "Ainda enviando…").
> Como foi visto: `npm run dev` em modo demo (`?v3demo&p=…`), Chrome em 390×844 (iPhone, toque) e 1440×900, mais leitura dos CSS e JSX.
> Nenhum arquivo do app foi alterado. Este é o único arquivo criado na pasta do projeto.

**Capturas:** ficam fora do projeto, para não sujar o repositório, em
`C:\Users\Opn_Natan\OpenBot\Shared\sessao-revisao-design\`
(nome `tela-390.png` / `tela-1440.png`; os estados com interação começam com `x-`).

---

## 0. Resumo em uma frase

O Sessão **já tem uma identidade própria e boa** (a cabine do Lumi: cacau, cachecol, luz da lente, Fraunces macia, ingressos e cortinas). O que impede o "premium" **não é falta de ideia, é falta de disciplina**: a mesma estrela significa duas notas diferentes, duas cores disputam o papel de botão principal, a escala de tipo e de raios tem dezenas de valores, e o CSS tem 17 arquivos que se sobrescrevem. O caminho é **consolidar, não redesenhar**.

### Top 5 de maior impacto

| # | Melhoria | Prioridade | Esforço |
|---|---|---|---|
| 1 | Uma só linguagem de nota: estrela dourada = só a nota do casal; nota do TMDB vira selo neutro "TMDB 8,3"; filtro "Nota 9+" vira "★ 4,5+"; média com 1 casa ("4,8") | P0 | P |
| 2 | Estrelas de avaliar maiores (40 px cada, meia estrela com 20 px de toque), arrastar para escolher, vibração a cada meia estrela, estrela vazia visível | P0 | M |
| 3 | Estados de envio claros na crítica: "Enviando…", "Chegou para o Léo ✓", "Guardada só neste aparelho"; barra "Ainda enviando" com visual próprio, diferente do offline | P0 | M |
| 4 | Um papel por cor: cachecol (vermelho) é a única cor de botão principal; a luz da lente (âmbar) é só nota, seleção e destaque. Hoje Escolher e Roleta usam âmbar como botão principal | P1 | P |
| 5 | Tokens únicos em `src/design/tokens.css` com `@layer`, escala de tipo 1,25 (fim do 11 px), 4 raios, 3 sombras, 4 durações; os 17 CSS passam a ler só esses tokens | P1 | G |

---

## 1. Medições do estado atual

| O quê | Valor medido | Onde | Por que pesa |
|---|---|---|---|
| Arquivos de CSS carregados juntos | 17 arquivos, 8.520 linhas | `theme.css`, `typography.css`, `index.css`, `v3.css` (1.948), `App.css` (1.123), `ui/telas.css` (1.806), `ui/entrada.css` (906) e mais 10 | Ninguém sabe qual regra vence. Ajuste em um lugar quebra outro |
| Seletores definidos em mais de um arquivo | **135** | ex.: `.toggle`, `.chip--active`, `.v3-nav`, `.critica-row__date` em 3 arquivos | Cada tela tem "camadas de remendo" (`v3` → `identity` → `telas` → `nativo`) |
| `.stars__icon` | definido em **4 lugares** | `App.css:188`, `App.css:397`, `v3.css:1875`, `ui/telas.css:1785` | A estrela, peça central do app, não tem dono |
| Token redefinido por cima | `--teal` nasce verde em `v3.css:7` e vira âmbar em `ui/identity.css:263` | | Nome mente sobre a cor. Confunde quem implementa |
| Cores fixas (hex) distintas | **220** | todos os CSS | Paleta oficial tem ~15 |
| `rgba()` distintos | **274** | | Transparências inventadas tela a tela |
| `box-shadow` distintos | **142** | | Profundidade sem regra: nada parece "do mesmo material" |
| `border-radius` distintos | **54** (2, 3, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 26, 999, 9999, 50%…) | | Cantos levemente diferentes são o sinal nº 1 de "feito aos pedaços" |
| `font-size` distintos | **46** (de 8 px a 36 px, incluindo 12,5 px) | | Sem escala, sem ritmo |
| Texto abaixo de 12 px | 11 px em todas as telas (rótulos da barra de abas); 9 e 10 px no ingresso de cinema | `.v3-nav__label`, ingresso | Ilegível no iPhone para muita gente |
| `style={{…}}` dentro do JSX | **146** em `App.jsx` | | Estilo fora do sistema, impossível de padronizar |
| Pausa de animação para quem pede menos movimento | existe, mas arquivo por arquivo (19 blocos) | | Fácil esquecer em tela nova |
| Layout para telas largas | nenhum `@media (min-width…)`; o app é uma coluna de ~480 px no meio de 1440 px | `v3.css` | No site, o app parece um celular perdido no meio da tela |

### Contraste (WCAG AA)

| Par | Contraste | Mínimo | Situação |
|---|---|---|---|
| Estrela vazia (`rgba(255,255,255,.18)`) sobre o cartão | **1,76:1** | 3:1 (elemento gráfico) | ❌ falha: a meia estrela de leitura some (ver `x-critica2-390.png`, linha do Léo) |
| Texto terciário `#a08a81` sobre o fundo | 5,79:1 | 4,5:1 | ✅ |
| Texto secundário `#c4b0a6` sobre o fundo | 9,08:1 | 4,5:1 | ✅ |
| Contorno de foco (cachecol) sobre o fundo | 3,97:1 | 3:1 | ✅ |
| Branco sobre botão cachecol | 4,75:1 | 4,5:1 | ✅ (no limite) |
| Âmbar `#ffb54a` usado como texto sobre o creme do ingresso | 1,55:1 | 4,5:1 | ⚠️ evitar essa combinação (hoje o creme usa texto escuro; manter assim) |
| Borda padrão (11 %) sobre o fundo | 1,30:1 | decorativa | ⚠️ cartões dependem de borda quase invisível para existir |

### Área de toque no iPhone (390 px, medido)

| Elemento | Tamanho | Mínimo Apple (44×44) |
|---|---|---|
| **Cada estrela de avaliar** | **24×28 px; meia estrela = 12×28 px** | ❌ crítico para a nova meia estrela |
| Botão fechar das janelas (`.modal-close-float`) | 40×40 | ❌ |
| Chips de filtro (Acervo, Lista) | altura 40 | ⚠️ |
| Interruptores das Configurações (`.toggle`) | 44×26 | ❌ (a linha inteira deveria ser tocável) |
| Tipo na Roleta (`.rol__tipo`) | altura 38 | ❌ |
| Abas da barra inferior | 60×56 | ✅ |
| Campos de texto | 16 px de fonte | ✅ (o iPhone não dá zoom ao tocar) |

---

## 2. Diagnóstico por tela

Legenda: ✅ bom · ⚠️ melhorar · ❌ problema

### 2.1 Entrada (`ui/Entrada.jsx`, `ui/entrada.css`) · `entrada-1440.png`, `x-entrada-390.png`
- ✅ É a tela mais forte do app: letreiro "Em cartaz: vocês dois", bilheteria com o Lumi espiando, botão "Entrar" fixo embaixo no celular.
- ⚠️ **Fundo roxo-ameixa** (`--lilac` misturado) é de outro mundo: ao entrar, o app vira cacau. Parece outro produto.
- ⚠️ No celular, a bilheteria (o momento mais bonito) fica abaixo da dobra; o primeiro toque é num botão genérico.
- ⚠️ Seis chips "O que tem no Sessão" com seta parecem filtros; são acordeões. Pesam mais que o texto principal.

### 2.2 Início / Cabine (`ui/Cabine.jsx`, `ui/cabine.css`) · `home-390.png`, `home-1440.png`
- ✅ Ingresso de "Hoje é dia de cinema", feixe do projetor e as poltronas com A e L são memoráveis.
- ⚠️ Média "★ 4,75" nos canhotos: duas casas decimais parecem planilha.
- ⚠️ Três estilos de cartão numa só tela (ingresso creme, cartão escuro com borda âmbar, canhoto com rodapé). Ok como narrativa, mas sombras e raios diferem sem motivo.
- ❌ Desktop: coluna estreita com 480 px de vazio de cada lado.

### 2.3 Registrar e avaliar (`WatchedForm` em `App.jsx`, `v3.css` `.ns-*`) · `registrar-390.png`, `x-rate-half-390.png`
- ❌ **Duas notas com o mesmo desenho:** o cabeçalho mostra "★ 8.3" (TMDB, de 0 a 10, com ponto) logo acima das estrelas de 0 a 5 do casal (com vírgula). `App.jsx:1366`.
- ❌ Estrelas de 24 px; a meia estrela é um alvo de 12 px. No iPhone, errar a metade é fácil e não há retorno tátil.
- ⚠️ Mistura de pessoa: título "Sua crítica do filme", ajuda "o que **vocês** acharam dele", campo "o que **você** achou".
- ⚠️ Os passos (Filme · Emoções · Avaliação · Guardar) parecem um assistente, mas a tela é uma rolagem só. O passo ativo não acompanha a rolagem de forma evidente.
- ✅ O Lumi espiando por cima do cartão de avaliação é um ótimo detalhe.

### 2.4 Crítica do casal (gaveta do acervo + `ui/NotaDoCasal.jsx`) · `x-critica-390.png`, `x-critica2-390.png`
- ✅ A régua com dois corações que se juntam é a melhor ideia de UI do app.
- ❌ Estrela vazia com contraste 1,76:1: em "Léo ★★★★½" a meia estrela parece uma estrela quebrada.
- ⚠️ "juntos ★ 4,75" em 40 px compete com o veredito ("Quase a mesma vibe"). O sentimento deveria vir antes do número.
- ⚠️ Escala "0 · 2,5 · 5 ★": a estrela só no fim parece erro. Melhor sem rótulos, ou com 5 marcas de estrela.
- ⚠️ Data "03 de jun" com zero à esquerda.
- ⚠️ Não há sinal de que a crítica **chegou** para o outro. É exatamente a dúvida do Natan e da Dandara.

### 2.5 Acervo (`DiaryPage` em `App.jsx`) · `acervo-390.png`, `x-acervo-lista-390.png`, `x-acervo-vazio-390.png`
- ❌ Filtro **"Nota 9+"** ficou da escala antiga (`App.jsx:3682`); o filtro real é ≥ 4,5 estrelas.
- ✅ Agrupado por mês com a bobina, destaque em filme 35 mm: muito bom.
- ⚠️ Estado vazio da busca diz "Adicionar à **watchlist**" (`App.jsx:3763`); no resto do app é "Lista".
- ⚠️ Na lista, gêneros em minúscula ("drama, romance"); no perfil, maiúscula ("Drama").
- ⚠️ Grade de 2 colunas também em 1440 px: pôsteres de 150 px num monitor grande.

### 2.6 Lista a dois (`WatchlistPage`) · `watchlist-390.png`
- ❌ Nota do TMDB "★ 7,5", "★ 8,7" com a mesma estrela âmbar das notas do casal. Lado a lado com o Acervo, "8,7" parece melhor que "5".
- ✅ Ingressos "Sessões marcadas" com data grande: lindo.
- ⚠️ Chips de filtro em duas camadas (pessoa + tipo + gênero) numa rolagem horizontal só, todos com o mesmo peso.

### 2.7 Casal / Perfil (`ProfilePage`) · `perfil-390.png`, `x-perfil-fim-390.png`
- ✅ Tira de fotos A, Lumi, L e a "Ficha técnica" pontilhada têm muita personalidade.
- ⚠️ Números com duas casas ("4,31", "nota 4,41").
- ⚠️ "O ano de vocês": meses futuros aparecem como barras vazias e o "D" em destaque está sem dado. O gráfico parece quebrado em dezembro.
- ⚠️ Selo bloqueado "Primeira sessão especial" quase ilegível (cinza sobre cinza).

### 2.8 Retrospectiva (`RetroStory`) · `retro-390.png`
- ✅ Cortinas que se abrem, barra de stories e o Lumi espiando: nível de produto grande.
- ⚠️ O botão creme "Abrir as cortinas" é um terceiro estilo de botão principal (além do vermelho e do âmbar).

### 2.9 Escolher / Sessão de hoje / Roleta / Match / Adivinha (`ui/Escolher.jsx`, `Programacao.jsx`, `Roleta.jsx`, `Match.jsx`, `Adivinha.jsx`)
`escolher-390.png`, `sugestoes-390.png`, `roleta-390.png`, `match-390.png`, `adivinha-390.png`
- ❌ **Botão principal âmbar** em Escolher, Roleta e Adivinha ("Sim"); **vermelho** em Sessão de hoje ("Assistir no Prime Video"). O casal aprende duas cores para "faça isso".
- ❌ "Sessão de hoje" mostra "★ 8,5" (TMDB) com a estrela do casal.
- ⚠️ Match em carregamento: só o Lumi e "Embaralhando os cartazes…" numa tela vazia. Falta um esqueleto do baralho e um limite de tempo com mensagem de erro.
- ⚠️ Adivinha: "Tanto faz" é um link pequeno; deveria ser um terceiro botão discreto, com 44 px.
- ⚠️ Roleta: abas "Tudo/Filmes/Séries" com 38 px.
- ✅ Sessão de hoje com as três "salas" e as lâmpadas no pôster: excelente.

### 2.10 Botão + ("O que vocês querem guardar?") · `mais-390.png`
- ⚠️ "Vamos ao cinema" aparece destacado, mas a ação mais comum é "Já vimos". A hierarquia deveria seguir a frequência.

### 2.11 Configurações (`SettingsPage`) · `settings-390.png`
- ❌ Interruptores com 26 px de altura; a linha toda deveria ligar e desligar.
- ⚠️ Espaço entre o ingresso do casal e "O Lumi" menor que entre as outras seções.

### 2.12 Avisos, offline e "Ainda enviando…" (`ui/Avisos.jsx`, `App.jsx:6915-6928`, `.offline-bar` em `v3.css:651`) · `x-avisos-390.png`
- ✅ Pilha de avisos com "Desfazer" é muito boa.
- ❌ "Ainda enviando…" usa **o mesmo Lumi e a mesma barra do "Sem internet"**. Com internet, a pessoa lê "offline" e não entende.
- ⚠️ Texto entre aspas e no plural ("o que vocês escreveram"), mas quem escreveu foi uma pessoa só.
- ⚠️ Quando o envio termina, a barra só some. Falta o momento "chegou".

### 2.13 Erro de carregamento (`LumiState`) · `erro-390.png`
- ✅ Lumi aflito, texto humano, "Tentar de novo".
- ⚠️ Botão "Tentar de novo" em contorno fino: no erro, ele é a única ação e deveria ser o principal.

---

## 3. Problemas priorizados

Esforço: **P** até meio dia · **M** 1 a 2 dias · **G** 3 dias ou mais.

### P0 · quebra a confiança ou a clareza agora
| ID | Problema | Telas | Esforço |
|---|---|---|---|
| P0-1 | Nota do TMDB (0-10) com a mesma estrela âmbar da nota do casal (0-5); ponto e vírgula misturados | Registrar, Lista, Sessão de hoje, detalhe do filme | P |
| P0-2 | Filtro "Nota 9+" da escala antiga | Acervo | P |
| P0-3 | Estrelas de avaliar pequenas; meia estrela com 12 px de toque, sem arrastar e sem vibração | Registrar, editar crítica | M |
| P0-4 | Estrela vazia com contraste 1,76:1: a meia estrela some na leitura | Crítica do casal, Acervo | P |
| P0-5 | Envio da crítica sem estado claro; "Ainda enviando…" igual ao offline | Registrar, crítica, barra global | M |

### P1 · tira a sensação de premium
| ID | Problema | Esforço |
|---|---|---|
| P1-1 | Duas (três) cores de botão principal: vermelho, âmbar e creme | P |
| P1-2 | 46 tamanhos de fonte; 11 px na barra de abas; 9-10 px no ingresso | M |
| P1-3 | 54 raios, 142 sombras, 274 transparências: sem material comum | M |
| P1-4 | CSS em 17 arquivos com 135 seletores repetidos; `--teal` que é âmbar | G |
| P1-5 | Áreas de toque abaixo de 44 px (fechar, chips, interruptores, roleta) | P |
| P1-6 | Médias com 2 casas ("4,75", "4,31") | P |
| P1-7 | Desktop: coluna de celular no meio de 1440 px | G |
| P1-8 | Carregando sem esqueleto (Match, Sessão de hoje, Adivinha) | M |
| P1-9 | Textos: "watchlist" × "Lista", "você" × "vocês", "03 de jun", gêneros em minúscula | P |
| P1-10 | Entrada roxa × app cacau | P |

### P2 · acabamento
| ID | Problema | Esforço |
|---|---|---|
| P2-1 | Tamanhos em px: o texto não cresce com o ajuste de tamanho do iPhone | M |
| P2-2 | 146 `style={{}}` em `App.jsx` | M |
| P2-3 | Pausa de animação (`prefers-reduced-motion`) espalhada em 19 blocos | P |
| P2-4 | Cartões dependem de borda de 1,3:1 para existir | P |
| P2-5 | Gráfico "O ano de vocês" com meses futuros vazios | P |
| P2-6 | Botão + com hierarquia invertida ("Vamos ao cinema" em destaque) | P |
| P2-7 | Erro de carregamento com botão em contorno | P |

---

## 4. Direção premium: "A sala escura"

**Ideia:** o Sessão é uma sala de cinema às escuras. Tudo é cacau; a luz só aparece onde importa. Premium aqui é **restrição**: menos cores, menos tamanhos, um único material, e a luz da lente reservada para a nota de vocês.

### 4.1 Princípios
1. **Uma luz, um sentido.** O âmbar da lente é só para a nota do casal, para o que está selecionado e para o "agora". Nunca é botão.
2. **Uma ação, uma cor.** O vermelho do cachecol é a única cor de "faça isso". Um botão principal por tela.
3. **Uma escala de nota.** O que se dá é o que se vê: estrelas de 0 a 5. Nota de fora (TMDB) é informação, não opinião: cinza, com nome, sem estrela.
4. **Material único.** Três alturas de superfície, quatro raios, três sombras. Papel creme (ingresso) é o único material "claro" e fica para momentos especiais.
5. **O Lumi reage, não decora.** Ele aparece quando há algo a dizer (salvou, chegou, erro, vazio) e some quando a tela é de trabalho.
6. **Toque generoso.** Nada tocável abaixo de 44×44 px; a linha inteira é tocável quando a ação é da linha.
7. **Confirmação do outro lado.** Toda ação do casal termina com "chegou para o(a) parceiro(a)" ou com o motivo de não ter chegado.

### 4.2 Tokens (arquivo novo proposto: `src/design/tokens.css`)

```css
@layer reset, tokens, base, components, screens, overrides;

@layer tokens {
  :root {
    /* ---- cor: paleta (não usar direto nas telas) ---- */
    --cacau-950: #110b0d;
    --cacau-900: #170f12;   /* fundo */
    --cacau-850: #1d1316;
    --cacau-800: #221619;   /* cartão */
    --cacau-700: #2a1c1f;   /* cartão elevado, gaveta */
    --cacau-600: #36262a;   /* hover, trilhos */
    --cacau-500: #4a3437;   /* interruptor desligado, estrela vazia sólida */
    --cachecol-500: #d23a3f;
    --cachecol-600: #b8302f;
    --cachecol-300: #ef6b6f;
    --lente-400: #ffb54a;
    --lente-300: #ffc774;
    --bochecha-300: #f2a7a0;
    --pipoca-50: #fbefdf;
    --creme-100: #f4ebd8;
    --tinta-900: #2b1716;   /* texto sobre creme e sobre âmbar */

    /* ---- cor: papéis (é isto que as telas usam) ---- */
    --cor-fundo: var(--cacau-900);
    --cor-superficie-1: var(--cacau-800);
    --cor-superficie-2: var(--cacau-700);
    --cor-superficie-3: var(--cacau-600);
    --cor-papel: var(--creme-100);          /* ingresso, letreiro, cartão de cinema */
    --cor-texto: var(--pipoca-50);          /* 16,6:1 */
    --cor-texto-2: #c4b0a6;                 /* 9,1:1 */
    --cor-texto-3: #a08a81;                 /* 5,8:1 (mínimo para texto) */
    --cor-texto-sobre-papel: var(--tinta-900);
    --cor-acao: var(--cachecol-500);
    --cor-acao-pressionada: var(--cachecol-600);
    --cor-acao-texto: #ffffff;              /* 4,75:1 */
    --cor-perigo-texto: var(--cachecol-300);
    --cor-luz: var(--lente-400);            /* nota do casal, seleção, "agora" */
    --cor-luz-fundo: rgb(255 181 74 / 0.14);
    --cor-afeto: var(--bochecha-300);       /* corações, "juntos" */
    --cor-estrela-cheia: var(--lente-400);
    --cor-estrela-vazia: #806a6e;           /* 3,5:1 sobre superfície-1 e 3,3:1 sobre a 2 (antes 1,76:1) */
    --cor-nota-externa: var(--cor-texto-2); /* TMDB: neutro, sem estrela */
    --cor-sucesso: #7fd49a;                 /* 9,9:1 sobre superfície-1 */
    --cor-aviso: var(--lente-400);
    --cor-borda: rgb(255 236 220 / 0.10);
    --cor-borda-forte: rgb(255 236 220 / 0.20);
    --cor-foco: var(--lente-400);           /* 10,7:1 sobre o fundo; mais visível que o vermelho (3,97:1) */

    /* ---- tipografia: escala 1,25 sobre 16 ---- */
    --fonte-titulo: 'Fraunces Variable', Georgia, serif;   /* títulos, números grandes, fala do Lumi */
    --fonte-texto: 'Figtree Variable', system-ui, sans-serif; /* todo o resto */
    --tipo-12: 0.75rem;   /* legenda mínima: rótulos de aba, datas */
    --tipo-14: 0.875rem;  /* texto de apoio, chips */
    --tipo-16: 1rem;      /* corpo, campos */
    --tipo-20: 1.25rem;   /* título de cartão */
    --tipo-25: 1.5625rem; /* título de seção */
    --tipo-31: 1.9375rem; /* título de tela */
    --tipo-39: 2.4375rem; /* número-herói (nota juntos, data do ingresso) */
    --tipo-49: 3.0625rem; /* letreiro, retrospectiva */
    --altura-linha-titulo: 1.1;
    --altura-linha-texto: 1.45;
    --peso-texto: 450; --peso-forte: 650; --peso-titulo: 700;

    /* ---- espaço: base 4, ritmo de 8 ---- */
    --esp-1: 4px; --esp-2: 8px; --esp-3: 12px; --esp-4: 16px;
    --esp-5: 20px; --esp-6: 24px; --esp-8: 32px; --esp-10: 40px; --esp-12: 48px; --esp-16: 64px;
    --margem-tela: var(--esp-5);   /* 20 px no celular */
    --entre-secoes: var(--esp-10); /* 40 px, igual em todas as telas */
    --toque-min: 44px;

    /* ---- raios: só 4 ---- */
    --raio-s: 8px;     /* selos, badges de nota, miniaturas */
    --raio-m: 14px;    /* pôsteres, campos, linhas */
    --raio-l: 20px;    /* cartões, gavetas */
    --raio-pilula: 999px; /* botões, chips */

    /* ---- sombras: só 3 (luz vem de cima, sala escura) ---- */
    --sombra-1: 0 1px 0 rgb(255 236 220 / 0.05) inset, 0 2px 6px rgb(0 0 0 / 0.35);
    --sombra-2: 0 1px 0 rgb(255 236 220 / 0.06) inset, 0 10px 24px -8px rgb(0 0 0 / 0.55);
    --sombra-3: 0 24px 48px -12px rgb(0 0 0 / 0.7);
    --brilho-acao: 0 10px 24px -10px rgb(210 58 63 / 0.55);
    --brilho-luz:  0 10px 24px -10px rgb(255 181 74 / 0.55);

    /* ---- movimento ---- */
    --dur-toque: 120ms;    /* afundar do botão, troca de estrela */
    --dur-curta: 200ms;    /* cor, opacidade, chips */
    --dur-media: 320ms;    /* gaveta, aviso, troca de aba */
    --dur-longa: 520ms;    /* celebração, cortina, corações que se juntam */
    --curva-padrao: cubic-bezier(0.2, 0, 0, 1);
    --curva-saida:  cubic-bezier(0.22, 1, 0.36, 1);
    --curva-mola:   cubic-bezier(0.34, 1.56, 0.64, 1); /* só em coisas pequenas: estrela, coração, selo */

    /* ---- camadas ---- */
    --z-conteudo: 1; --z-barra: 40; --z-gaveta: 60; --z-aviso: 80; --z-celebracao: 100;
  }

  @media (prefers-reduced-motion: reduce) {
    :root { --dur-toque: 0ms; --dur-curta: 0ms; --dur-media: 0ms; --dur-longa: 0ms; }
  }
  @media (prefers-contrast: more) {
    :root { --cor-borda: rgb(255 236 220 / 0.28); --cor-texto-3: var(--cor-texto-2); }
  }
}
```

**Por que tema escuro só:** o app é de uso noturno, no sofá, com a luz apagada; a identidade é a sala escura. Não recomendo modo claro agora (seria outro produto e dobraria o trabalho). O "claro" do Sessão é o papel creme do ingresso, usado com intenção.

### 4.3 Componentes que passam a ser a única fonte

| Componente | Regra |
|---|---|
| **Botão** | `primario` (cachecol, 52 px, pílula, `--brilho-acao`), `secundario` (contorno `--cor-borda-forte`), `discreto` (texto), `perigo`. Sem variantes âmbar ou creme. Pressionar: `scale(.97)` em `--dur-toque`. |
| **Nota do casal** | `<Estrelas>` em 3 tamanhos: `leitura-s` 14 px, `leitura-m` 20 px, `avaliar` 40 px (alvo 44×44 por estrela). Cheia, meia e vazia com `--cor-estrela-vazia`. |
| **Nota externa** | `<NotaExterna fonte="TMDB" valor={8.3}/>` → texto "TMDB 8,3" em `--cor-nota-externa`, `--tipo-12`, sem estrela. |
| **Média do casal** | uma casa decimal ("4,8"); quando os dois deram a mesma nota, mostra só as estrelas. |
| **Chip** | 44 px de altura, `--raio-pilula`, ativo = `--cor-luz-fundo` + borda `--cor-luz`. |
| **Cartão** | `--cor-superficie-1`, `--raio-l`, `--sombra-1`; elevado: `--cor-superficie-2` + `--sombra-2`. |
| **Ingresso (papel)** | `--cor-papel`, texto `--cor-texto-sobre-papel`, picotes; só para cinema, casal e celebrações. |
| **Gaveta** | `--cor-superficie-2`, `--raio-l` em cima, puxador 36×5, fechar 44×44. |
| **Linha de ajuste** | a linha inteira é o botão do interruptor; interruptor visual 51×31 (padrão iOS). |
| **Esqueleto** | um único `.esqueleto` com brilho de projetor (gradiente âmbar a 6 %), `--dur-longa` × 3. |

### 4.4 Movimento e microinterações
- **Estrela:** ao tocar, a estrela cresce 1,25× e volta com `--curva-mola` (`--dur-curta`); vibração leve (`Haptics.impact light`) a cada meia estrela; arrastar o dedo sobre as estrelas muda a nota ao vivo.
- **Corações da nota do casal:** quando a segunda nota chega, os corações deslizam até a posição em `--dur-longa`; se a nota for igual, fundem num coração só com um pulso.
- **Salvar crítica:** botão vira "Enviando…" com três pontinhos → "Chegou para o Léo ✓" (verde, 1,2 s) → a gaveta fecha. Se demorar mais de 4 s: "Guardada neste aparelho. Envio quando a conexão voltar."
- **Troca de aba:** conteúdo entra com 8 px de subida + opacidade em `--dur-media`; o indicador da aba desliza.
- **Lumi:** respira só em estados vazios, carregando e celebração; em telas de trabalho fica parado.
- Tudo zera com "Reduzir movimento".

---

## 5. O que muda em cada tela

| Tela | Mudança |
|---|---|
| Entrada | Fundo cacau com halo âmbar do letreiro (sai o roxo). No celular, a bilheteria sobe e o "Entrar" fica no ingresso. Chips viram uma lista de 3 benefícios com ícone. |
| Início | Médias com 1 casa. Cartões e canhotos com os tokens de raio e sombra. Em ≥ 1024 px: ingresso + Lumi à esquerda, canhotos à direita. |
| Registrar | Selo "TMDB 8,3" neutro no cabeçalho. Estrelas de 40 px com arrastar e vibração. Textos todos em "você" no que é individual ("Sua nota", "O que você achou?"). Passos acompanham a rolagem (ou viram rótulos de seção, sem bolinhas). |
| Crítica do casal | Veredito em cima e grande; "juntos 4,8 ★" menor ao lado. Régua sem "0 / 2,5 / 5 ★" ou com 5 marcas. Estrela vazia visível. Linha "Chegou ✓ · 3 de jun" em cada crítica do casal; "Enviando…" na sua até o servidor confirmar. |
| Acervo | Chip "★ 4,5+". "Adicionar à Lista". Gêneros com maiúscula. Em ≥ 1024 px: grade de 5 a 6 pôsteres. |
| Lista a dois | Selo "TMDB 7,5" neutro. Filtros em duas linhas: pessoa (segmentado) e tipo/gênero (chips). |
| Casal / Perfil | Números com 1 casa. Gráfico do ano só até o mês atual. Selo bloqueado com cadeado e texto em `--cor-texto-3`. |
| Retrospectiva | "Abrir as cortinas" vira o botão primário (cachecol); creme fica só nos cartões. |
| Escolher, Roleta, Adivinha | Botões principais em cachecol. Âmbar fica para a seleção (sala ativa, fatia sorteada). "Tanto faz" vira botão discreto de 44 px. Abas da roleta com 44 px. |
| Match | Esqueleto do baralho (3 cartas empilhadas com brilho) + Lumi; depois de 8 s sem cartas, estado de erro com "Tentar de novo". |
| Sessão de hoje | Selo "TMDB 8,5" neutro. Mantém o vermelho no "Assistir". |
| Botão + | "Já vimos" como cartão principal (maior, primeiro); "Vamos ao cinema" e "Queremos ver" como secundários. |
| Configurações | Linhas inteiras tocáveis; interruptor 51×31; ritmo de 40 px entre seções. |
| Avisos e barra de envio | Barra "Enviando sua crítica…" com ponto âmbar pulsando e Lumi com claquete (não o Lumi offline); some com um "Enviado ✓" de 1,5 s. Offline continua com o Lumi offline. |
| Erro | "Tentar de novo" como botão primário. |

### Desktop (≥ 1024 px) — esboço

```
┌──────────────┬──────────────────────────────────────────────┐
│  Lumi Sessão │  A cinemateca de vocês        [busca]  [⊞ ≡] │
│              │  chips…                                      │
│  ◉ Início    │  ┌────┐┌────┐┌────┐┌────┐┌────┐┌────┐        │
│  ○ Acervo    │  │    ││    ││    ││    ││    ││    │        │
│  ○ Lista     │  └────┘└────┘└────┘└────┘└────┘└────┘        │
│  ○ Casal     │                                              │
│              │  (gaveta da crítica abre como painel à       │
│ [+ Registrar]│   direita, 440 px, sem cobrir a grade)       │
└──────────────┴──────────────────────────────────────────────┘
```
Barra lateral de 240 px substitui a barra de abas; conteúdo com no máximo 1120 px.

---

## 6. Tarefas para o Motor

Ordem sugerida: T1 → T5 (P0) primeiro, numa entrega só; depois T6 (tokens) antes das demais P1, porque elas ficam mais baratas com os tokens prontos.

| ID | Prioridade · Esforço | Tela(s) | Mudança | Critério de aceite |
|---|---|---|---|---|
| **T1** | P0 · P | Registrar, Lista, Sessão de hoje, detalhe (`App.jsx:1366`, `App.jsx:2189`, cards da Lista e de `Programacao.jsx`) | Criar `<NotaExterna fonte valor/>`: texto "TMDB 8,3" em `--cor-texto-2`, 12 px, sem ícone de estrela, vírgula decimal | Nenhuma nota do TMDB aparece com "★" em nenhuma tela; busca por `★ {` ligado a `tmdbRating` retorna 0; números com vírgula |
| **T2** | P0 · P | Acervo (`App.jsx:3682`) | Rótulo do chip "Nota 9+" → "★ 4,5+" (o filtro já usa ≥ 4,5) | Chip mostra "★ 4,5+" e lista só notas ≥ 4,5 |
| **T3** | P0 · M | Registrar, editar crítica (`Stars` em `App.jsx:740`) | Tamanho `avaliar`: cada estrela 40 px com alvo de 44×44 (metade = 22 px). Arrastar (pointer move) muda a nota ao vivo. `Haptics.impact({style:'light'})` a cada mudança. Animação de 1,25× com `--curva-mola` | Medido a 390 px: cada estrela ≥ 44×44; dá para escolher 3,5 com o polegar em 10 de 10 tentativas; arrastar de 1 a 5 passa por todas as meias; teclado (setas) continua funcionando; vibração no iPhone nativo |
| **T4** | P0 · P | Todas as estrelas (`App.css:188`, `App.css:397`, `v3.css:1875`, `telas.css:1785`) | Estrela vazia com `--cor-estrela-vazia` (#806a6e) e contorno; juntar as 4 definições de `.stars__icon` numa só | Contraste da estrela vazia ≥ 3:1 sobre o cartão; meia estrela legível em `x-critica2`; `.stars__icon` definido em 1 arquivo |
| **T5** | P0 · M | Registrar, crítica do casal, barra global (`App.jsx:6922-6928`, `v3.css:651`) | Botão salvar com 3 estados: "Enviando…" → "Chegou para {parceiro} ✓" → fecha; se passar de 4 s, aviso "Guardada neste aparelho. Envio quando a conexão voltar.". Barra "Enviando sua crítica…" com visual próprio (ponto âmbar pulsando, Lumi com claquete, sem aspas, singular) e "Enviado ✓" por 1,5 s ao terminar. Em cada crítica do casal, linha "Enviando…" até o servidor confirmar | Com a rede travada no DevTools, a barra de envio é diferente da offline; ao liberar a rede aparece "Enviado ✓"; a crítica pendente mostra "Enviando…"; textos no singular |
| **T6** | P1 · G | Base (`main.jsx`, todos os CSS) | Criar `src/design/tokens.css` (seção 4.2) com `@layer`; importar primeiro; mapear tokens antigos (`--accent`, `--gold`, `--teal`…) para os novos como apelidos; remover a redefinição de `--teal` em `identity.css:263` | Build passa; capturas antes/depois iguais nas 20 telas do demo; `--teal` deixa de existir ou aponta só para um valor |
| **T7** | P1 · P | Escolher, Roleta, Adivinha, Retrospectiva (`.pill--gold`, botão creme) | Botão principal sempre `pill--primary` (cachecol). Âmbar só em seleção | Nenhum botão principal âmbar ou creme; 1 botão principal por tela |
| **T8** | P1 · M | Todas | Trocar `font-size` fixos pela escala `--tipo-*` (rem). Mínimo 12 px (abas, ingresso) | ≤ 8 tamanhos distintos no CSS; nenhum texto < 12 px medido a 390 px |
| **T9** | P1 · M | Todas | Raios → 4 tokens; sombras → 3 + 2 brilhos; transparências repetidas → tokens | ≤ 6 valores de `border-radius` e ≤ 8 `box-shadow` distintos no CSS |
| **T10** | P1 · P | Gavetas, chips, Configurações, Roleta | Fechar 44×44; chips 44 px; linha inteira liga o interruptor (51×31); abas da roleta 44 px | Script de medição a 390 px não acha nada tocável < 44 px |
| **T11** | P1 · P | Início, Acervo, Casal, crítica | Média com 1 casa (`notaEstrelas` ganha opção `casas:1`) | "4,75" vira "4,8"; "4,31" vira "4,3"; notas inteiras e meias sem mudança |
| **T12** | P1 · P | Acervo, Registrar, crítica | Textos: "Adicionar à Lista" (`App.jsx:3763`); "Sua nota / O que você achou?" no individual; datas sem zero ("3 de jun"); gêneros com inicial maiúscula | Nenhuma ocorrência de "watchlist" visível ao usuário; datas sem zero à esquerda |
| **T13** | P1 · M | Match, Sessão de hoje, Adivinha | Esqueleto único (cartas/pôsteres com brilho) + Lumi; erro após 8 s com "Tentar de novo" | Com a rede lenta, aparece o esqueleto em < 100 ms; com a rede cortada, erro em ≤ 8 s |
| **T14** | P1 · P | Entrada | Fundo cacau com halo âmbar; tirar o roxo | Entrada e Início com o mesmo fundo-base |
| **T15** | P1 · G | Shell, Acervo, Início, gaveta | Layout ≥ 1024 px: barra lateral de 240 px, conteúdo até 1120 px, grade de 5-6 pôsteres, gaveta como painel lateral de 440 px | Em 1440×900 não sobra coluna vazia > 25 % de cada lado; 390 px sem mudança |
| **T16** | P2 · M | Todas | Migrar `style={{}}` de `App.jsx` para classes com tokens (começar pelas telas desta revisão) | `style={{` em `App.jsx` cai de 146 para < 40 (ficam só valores dinâmicos, como largura de barra) |
| **T17** | P2 · P | Base | Um bloco global de "reduzir movimento" via tokens (seção 4.2); remover os 19 blocos espalhados | Com "Reduzir movimento" ligado, nenhuma animação acima de 0 ms |
| **T18** | P2 · P | Casal | Gráfico do ano só até o mês atual; selo bloqueado legível | Em dezembro não há barra vazia de mês futuro; selo bloqueado ≥ 4,5:1 |
| **T19** | P2 · P | Botão + | "Já vimos" como opção principal, maior e primeiro | Ordem e tamanho: Já vimos > Queremos ver ≈ Vamos ao cinema |
| **T20** | P2 · P | Erro | "Tentar de novo" como botão primário | Estado de erro com botão cachecol |

---

## 7. O que não mexer
- O mundo da cabine: Lumi, cachecol, lente, letreiro, ingressos, cortinas, bobina, poltronas A e L.
- Fraunces macia + Figtree.
- A régua de corações da nota do casal, a pilha de avisos com "Desfazer", as três salas da Sessão de hoje.

## 8. Limites desta revisão
- Visto no Chrome simulando o iPhone (390×844, toque). **Não** foi visto num iPhone real: safe area com a ilha, teclado sobre a gaveta e vibração precisam de teste no aparelho.
- O modo demo não tem servidor: o estado "Ainda enviando…" e o carregamento real do Match foram avaliados pelo código, não ao vivo.
- Telas não abertas nesta passada: Baralho, Streamings, plano de cinema e excluir conta. A direção acima vale para elas.
