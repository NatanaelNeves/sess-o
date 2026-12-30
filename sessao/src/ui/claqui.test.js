import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { Buffer } from "node:buffer";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CONJUNTOS, ITENS, PADRAO, PECAS, SECOES, daSecao, item } from "./claqui/catalogo.js";
import { chaveDoTraje, comItem, soOQueTem, tem, trajeValido, usando } from "./claqui/guardaRoupa.js";
import { temExpressao } from "./claqui/humores.js";
import { somarPecasDaCasa } from "./claqui/pecasDaCasa.js";
import { GESTOS, quemFica } from "./claqui/palco.js";
import { RECEITAS, nomeDoFilme } from "./claqui/poses.js";
import { animar, atuar } from "./claqui/filmes.js";
import { MOOD_POSE } from "./lumiMood.js";

const aqui = path.dirname(fileURLToPath(import.meta.url)), publico = path.resolve(aqui, "../../public");

test("toda figura que o app pede existe na versão do Claqui", () => {
  const nomes = [...readFileSync(path.join(aqui, "../lumi.jsx"), "utf8").matchAll(/^ {2}\w+:\s+"(\w+)"/gm)].map(m => m[1]);
  assert.ok(nomes.length > 40);
  for (const n of new Set([...nomes, ...Object.values(MOOD_POSE), ...Object.keys(RECEITAS)])) {
    assert.ok(n in RECEITAS, `${n} sem receita`);
    assert.ok(existsSync(path.join(publico, `assets/kit/claqui/${n}.webp`)), `falta ${n}.webp`);
  }
  for (const humor of Object.keys(MOOD_POSE)) assert.ok(temExpressao(humor), humor);
});

test("todo gesto que uma tela pede existe no modelo", async () => {
  const { ACOES, EMOCOES } = await import("./claqui/claqui.mjs"), src = path.resolve(aqui, "..");
  const fontes = readdirSync(src, { recursive: true }).filter(f => /\.jsx?$/.test(f) && !/\.test\.js$/.test(f) && !f.includes("lumivivo"));
  const pedidos = new Set(fontes.flatMap(f => [...readFileSync(path.join(src, f), "utf8").matchAll(/(?:gesto: ?|fazer\(|nome: ?)"([a-z]+)"(?=[,)} ]|\s)/g)].map(m => m[1])).filter(n => n in GESTOS || /(ar|er|ir)$/.test(n)));
  assert.ok(pedidos.size >= 8, [...pedidos].join());
  for (const g of pedidos) assert.ok(g in GESTOS, `${g} não está em GESTOS`);
  for (const [pedido, nome] of Object.entries(GESTOS)) assert.ok(ACOES.includes(nome) || EMOCOES.includes(nome), `${pedido} -> ${nome}`);
});

test("o catálogo bate com o que o módulo sabe vestir, e todo item tem miniatura", async () => {
  const m = somarPecasDaCasa({ ...await import("./claqui/claqui.mjs") });
  const doModulo = { roupa: m.ROUPAS, haste: m.HASTES, tela: m.TELAS, chapeu: m.CHAPEUS, rosto: m.ROSTOS, mao: m.MAOS };
  for (const [campo, lista] of Object.entries(doModulo)) assert.deepEqual(PECAS.filter(p => p.campo === campo).map(p => p.valor).sort(), Object.keys(lista).sort(), campo);
  for (const c of CONJUNTOS) assert.deepEqual(Object.values(c.traje), m.CONJUNTOS[c.valor].slice(1), c.id);
  assert.equal(CONJUNTOS.length, Object.keys(m.CONJUNTOS).length);
  assert.equal(new Set(ITENS.map(i => i.id)).size, ITENS.length);
  for (const i of ITENS) assert.ok(existsSync(path.join(publico, i.mini)), i.mini);
  for (const s of SECOES) assert.ok(daSecao(s.id).some(i => i.gratis), `${s.id} precisa de uma opção grátis`);
});

test("só é da pessoa o que é grátis ou foi comprado", () => {
  assert.ok(tem([], item("roupa_lanterninha")));
  assert.equal(tem([], item("roupa_gala")), false);
  assert.ok(tem(["conjunto_gala"], item("chapeu_cartola")), "o conjunto libera as peças");
  assert.equal(tem(["conjunto_gala"], item("chapeu_touca")), false);
  assert.ok(tem(["roupa_vampiro", "haste_terror", "tela_verde", "chapeu_morcego"], item("conjunto_vampiro")), "todas as peças liberam o conjunto");
  assert.deepEqual(soOQueTem(["chapeu_cartola"], item("conjunto_gala").traje), { ...PADRAO, chapeu: "cartola" });
});

test("traje estranho no aparelho vira o padrão, e vestir troca só o que deve", () => {
  assert.deepEqual(trajeValido(null), PADRAO);
  assert.deepEqual(trajeValido({ chapeu: "coroa", haste: "neon", x: 1 }), { ...PADRAO, haste: "neon" });
  const t = comItem(PADRAO, item("chapeu_touca"));
  assert.deepEqual(t, { ...PADRAO, chapeu: "touca" });
  assert.ok(usando(t, item("chapeu_touca")) && !usando(t, item("conjunto_lanterninha")));
  assert.equal(chaveDoTraje(t), "lanterninha-classica-quente-touca-nada-nada");
});

test("durante a abertura o 3D não vai para a tela que está atrás", () => {
  const abertura = { frente: true, visivel: false }, inicio = { visivel: true }, janela = { visivel: true }, fora = { visivel: false };
  assert.equal(quemFica([abertura, inicio]), abertura, "nem quando o Início entra depois");
  assert.equal(quemFica([inicio]), inicio, "a abertura saiu: vai para o Início");
  assert.equal(quemFica([inicio, janela, fora]), janela, "a janela aberta por cima ganha da tela de trás");
  assert.equal(quemFica([fora]), null);
});

test("toda figura de corpo inteiro tem o filme pronto", () => {
  for (const pose in RECEITAS) {
    const filme = nomeDoFilme(pose);
    if (filme) assert.ok(existsSync(new URL(`../../public/assets/kit/claqui/vivo/${filme}.webp`, import.meta.url)), `${pose}: falta vivo/${filme}.webp (npm run claqui:filmes)`);
  }
});

test("a atuação ao vivo começa e termina na pose, sem valor quebrado", () => {
  for (const [humor] of Object.values(RECEITAS)) {
    const atua = atuar({ humor, ato: null }), pose = () => new Proxy({ ox: 0, oy: 0 }, { get: (o, k) => o[k] ?? 0 });
    for (let i = 0; i < 200; i++) { const p = atua(pose(), 1 / 30); for (const k in p) assert.ok(Number.isFinite(p[k]) && Math.abs(p[k]) < 2, `${humor}.${k} = ${p[k]}`); }
  }
});

test("PNG animado: um quadro por PNG, em ordem e com a assinatura certa", async () => {
  const png = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"));
  const b = Buffer.from(await animar([png, png, png], 12).arrayBuffer()), texto = b.toString("latin1");
  const conta = s => texto.split(s).length - 1;
  assert.deepEqual([conta("IHDR"), conta("acTL"), conta("fcTL"), conta("IDAT"), conta("fdAT"), conta("IEND")], [1, 1, 3, 1, 2, 1]);
  assert.equal(b.readUInt32BE(texto.indexOf("acTL") + 4), 3);
});
