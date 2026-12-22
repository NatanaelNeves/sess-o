<div align="center">

# Sessão 🎞️❤️

**O diário cinematográfico do casal.**

Um app para vocês dois registrarem o que assistem juntos, avaliarem cada sessão, montarem a watchlist a dois e relembrarem o ano em uma retrospectiva.

🔗 **[sess-80b2c.web.app](https://sess-80b2c.web.app/)**

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-Auth%20%2B%20Firestore-FFCA28?logo=firebase&logoColor=black)
![PWA](https://img.shields.io/badge/PWA-instalável-5A0FC8?logo=pwa&logoColor=white)

</div>

---

## ✨ O que dá pra fazer

- 🎬 **Registrar sessões** — filmes e séries que vocês assistiram, com busca integrada ao TMDB (pôster, ano, gêneros, duração).
- ⭐ **Avaliar juntos** — cada um dá sua nota e crítica; o app calcula a **média do casal** e mostra um veredito fofo (de "Em perfeita sintonia" a "Polos opostos").
- ✏️ **Editar a qualquer momento** — mudou de ideia sobre a nota? É só editar.
- 🍿 **Watchlist a dois** — salvem o que querem ver, com prioridade e o motivo da indicação.
- 🎲 **Roleta** — não sabem o que ver? Deixem a sorte decidir.
- 📺 **Acompanhar séries** — status (assistindo / concluída / abandonada) e até qual temporada chegaram.
- 📅 **"Nesse dia"** — relembra o que vocês assistiram na mesma data em anos anteriores.
- ✦ **Retrospectiva** — um resumo do ano do casal (horas juntos, melhor avaliado, maior discordância e mais).
- 📤 **Compartilhar** — gera uma imagem bonita da sessão pros stories.
- 📱 **PWA instalável** — funciona offline (cache local) e instala como app no celular.

## 🎨 Identidade

"A cabine do Lumi": tema escuro de sala de cinema — cacau no fundo, vermelho cachecol nas ações, âmbar da lente do projetor nas notas — com a serifa *Fraunces* nos títulos e *Figtree* no texto. Pensado **mobile-first**, com bottom sheets, áreas de toque confortáveis e microinterações discretas.

## 🛠️ Stack

| Camada | Tecnologia |
|---|---|
| Front-end | React 19 + Vite |
| Autenticação | Firebase Auth (Google, Apple no iPhone, e-mail e senha) |
| Banco de dados | Cloud Firestore (tempo real + cache offline) |
| Fotos e cópias de segurança | Azure Blob Storage privado, atrás de uma Azure Function (`sessao/services/api`) |
| Dados de filmes | API do TMDB |
| Hospedagem | Firebase Hosting |
| Apps | Capacitor (Android em `capacitor-android/`, iOS em `ios/`) |
| CI/CD | GitHub Actions (deploy automático a cada push na `main`) |
| Imagens de share | html-to-image |

## 🚀 Rodando localmente

> O app fica em `sessao/`.

```bash
cd sessao
npm install
```

Crie um arquivo `sessao/.env` com as chaves do TMDB (a config web do Firebase já vem embutida como fallback):

```bash
VITE_TMDB_READ_TOKEN=seu_token_de_leitura_do_tmdb
VITE_TMDB_API_KEY=sua_api_key_do_tmdb
```

> As variáveis `VITE_FIREBASE_*` são opcionais localmente — se ausentes, o app usa a configuração pública embutida em `src/firebase.js`. Se quiser apontar pra outro projeto Firebase, defina-as no `.env`.

Rode o servidor de desenvolvimento:

```bash
npm run dev
```

Acesse `http://localhost:5173`.

## 📦 Build de produção

```bash
cd sessao
npm run build      # gera sessao/dist
npm run preview    # serve o build localmente
```

## ☁️ Deploy

A API das fotos e a infraestrutura do Azure são publicadas à parte, à mão: veja [`sessao/services/api/README.md`](sessao/services/api/README.md).

O deploy é **automático**: todo push na branch `main` dispara o workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml), que roda lint e testes, publica as regras do Firestore e só então o site no Firebase Hosting.

Secrets necessários no GitHub (Settings → Secrets and variables → Actions):

- `VITE_TMDB_READ_TOKEN`, `VITE_TMDB_API_KEY`
- `FIREBASE_SERVICE_ACCOUNT` — JSON da conta de serviço do Firebase
- (opcional) `VITE_FIREBASE_*`

Deploy manual, se precisar:

```bash
cd sessao
npm run build
npx firebase deploy --only hosting
```

Antes de mexer em `firestore.rules`, rode os testes das regras no emulador (`npm run test:rules`). Para publicá-las à mão:

```bash
cd sessao
npx firebase deploy --only firestore:rules
```

## 🤖 App Android (Capacitor)

O APK empacota o próprio build web dentro do app (`sessao/capacitor-android/`). O login do Google usa o seletor de contas nativo do Android, via `@capacitor-firebase/authentication`, porque o Google bloqueia o login por popup dentro de WebViews.

Requisitos: Android SDK e um JDK 21 ou mais novo (o `jbr` do Android Studio serve).

```bash
cd sessao
npm run android:sync        # build web + copia para o projeto Android
cd capacitor-android
gradlew assembleDebug       # gera app/build/outputs/apk/debug/app-debug.apk
```

- O APK de depuração é assinado com `~/.android/debug.keystore`, cujo SHA-1 está cadastrado no app Android `com.natanaelneves.sessao` do Firebase. Em outra máquina, ou para a Play Store com uma chave de release, cadastre o SHA-1 novo no Firebase e baixe o `google-services.json` de novo.
- Se o celular já tiver uma versão do Sessão assinada com outra chave (os APKs beta 0.x), desinstale essa versão antes de instalar o APK.
- Ícone e tela de abertura: `node scripts/android-assets.mjs`.

## 📂 Estrutura

```
.
├─ .github/workflows/deploy.yml   # CI/CD → Firebase Hosting
└─ sessao/
   ├─ src/
   │  ├─ App.jsx        # telas principais e a lógica do diário
   │  ├─ ui/            # telas e componentes da cabine (entrada, escolher, match…)
   │  ├─ recs/          # motor de sugestões (gosto, candidatos, ranking)
   │  ├─ native*.js     # pontes com o app (login, compartilhar, lembretes)
   │  ├─ firebase.js    # init do Firebase (config embutida como fallback)
   │  └─ theme.css      # tokens (cores, espaçamento, raios, easing)
   ├─ capacitor-android/ e ios/   # projetos nativos (Capacitor)
   ├─ firestore.rules   # regras de segurança do Firestore
   ├─ firestore-tests/  # testes das regras (emulador)
   ├─ services/api/     # Azure Function das fotos e cópias de segurança
   ├─ infra/            # infraestrutura do Azure (Bicep)
   └─ firebase.json     # config de hosting
```

## 🔒 Privacidade

Cada casal só enxerga os próprios dados — garantido pelas [regras do Firestore](sessao/firestore.rules), que limitam leitura e escrita aos dois membros do casal.

---

<div align="center">
<sub>Feito com ❤️ para assistir junto.</sub>
</div>
