// Grava as cenas do Claqui (src/ui/claqui/filmes.js) com o traje padrão, em public/assets/kit/claqui/vivo.
// Precisa do Chrome e do app rodando: `npm run dev -- --port 5391` e, em outro terminal, `npm run claqui:filmes`.
// Para refazer só algumas: npm run claqui:filmes -- feliz,curiosa    (os nomes são os dos arquivos)
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { RECEITAS, nomeDoFilme } from "../src/ui/claqui/poses.js";

const LADO = 240, FPS = 15, FATIA = 8, SAIDA = "public/assets/kit/claqui/vivo";
const APP = process.env.APP || "http://localhost:5391", PORTA = Number(process.env.PORTA || 9777);
const CHROME = process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const pedidos = process.argv[2]?.split(",");
const poses = Object.fromEntries(Object.keys(RECEITAS).map(p => [nomeDoFilme(p), p]).filter(([n]) => n && (!pedidos || pedidos.includes(n))));

mkdirSync(SAIDA, { recursive: true });
const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${PORTA}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), "claqui-"))}`, "about:blank"]);
try {
  let aba; for (let i = 0; i < 60 && !aba; i++) { await new Promise(r => setTimeout(r, 250)); aba = await fetch(`http://127.0.0.1:${PORTA}/json`).then(r => r.json()).then(l => l.find(x => x.type === "page"), () => null); }
  const ws = new WebSocket(aba.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; });
  let n = 0; const espera = new Map();
  ws.onmessage = m => { const d = JSON.parse(m.data); espera.get(d.id)?.(d); espera.delete(d.id); };
  const manda = (method, params) => new Promise(r => { espera.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
  const roda = async expression => {
    const { result: r } = await manda("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  await manda("Page.navigate", { url: `${APP}/favicon-64.png` }); await new Promise(r => setTimeout(r, 800));
  await roda(`(async () => {
    const m = await import("/src/ui/claqui/claqui.mjs"), casa = await import("/src/ui/claqui/pecasDaCasa.js");
    window.poses = await import("/src/ui/claqui/poses.js"); window.filmes = await import("/src/ui/claqui/filmes.js");
    window.claqui = casa.somarPecasDaCasa(m).criarClaqui({ nitidez: 1 });
    const c = document.createElement("div"); c.style.cssText = "position:fixed;left:0;top:0;width:64px;height:64px"; document.body.append(c); claqui.em(c); claqui.em(null);
  })()`);
  let total = 0;
  for (const [nome, pose] of Object.entries(poses)) {
    const { quantos, topo } = await roda(`(async () => {
      window.rolo = [];
      const { topo } = await filmes.filmar(claqui, poses.RECEITAS[${JSON.stringify(pose)}], { lado: ${LADO}, fps: ${FPS}, guardar: c => { rolo.push(c.toDataURL("image/png").split(",")[1]); } });
      return { quantos: rolo.length, topo };
    })()`);
    const quadros = [];
    for (let i = 0; i < quantos; i += FATIA) quadros.push(...await roda(`rolo.slice(${i}, ${i + FATIA})`));
    const filme = await sharp(quadros.map(q => Buffer.from(q, "base64")), { join: { animated: true } })
      .webp({ quality: 58, alphaQuality: 60, effort: 5, loop: 0, delay: quadros.map(() => Math.round(1000 / FPS)), mixed: false }).toBuffer();
    writeFileSync(`${SAIDA}/${nome}.webp`, filme); total += filme.length;
    console.log(`${nome}: ${quantos} quadros, ${Math.round(filme.length / 1024)} KB, topo ${Math.round(topo)}`);
  }
  console.log(`total ${(total / 1048576).toFixed(1)} MB`);
} finally { chrome.kill(); }
process.exit(0);
