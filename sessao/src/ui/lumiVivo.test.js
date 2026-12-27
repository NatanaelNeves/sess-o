import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CENAS, duracao, escolherCena, pausaEntreCenas } from "./lumivivo/cenas.js";
import { ESTADOS, INICIAL, transitar } from "./lumivivo/maquina.js";
import { DESCANSO, anguloBraco, EXPRESSOES, NEUTRO, expressao, formaBoca, formaPalpebra, temExpressao } from "./lumivivo/expressoes.js";
import { MOOD_POSE, PERDAO, TAP_REACTIONS, reacaoAosToques } from "./lumiMood.js";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const kit = path.resolve(aqui, "../../public/assets/kit");
const rig = JSON.parse(readFileSync(path.join(aqui, "lumivivo/camadas.json"), "utf8"));

test("every rig layer exists and the whole set stays light", () => {
  const nomes = Object.keys(rig.pecas);
  for (const parte of ["corpo", "cabeca", "olhoE", "olhoD", "lenteE", "lenteD", "bracoE", "maoE", "bracoD", "maoD", "cachecol", "cauda0", "cauda3"]) {
    assert.ok(nomes.includes(parte), `falta a camada ${parte}`);
  }
  const peso = nomes.reduce((s, n) => {
    const arq = path.join(kit, "vivo", `${n}.webp`);
    assert.ok(existsSync(arq), `${n}.webp não existe — rode npm run lumi:camadas`);
    return s + statSync(arq).size;
  }, 0);
  assert.ok(peso < 160 * 1024, `camadas somam ${(peso / 1024).toFixed(0)}KB`);
});

test("the state machine tracks the finger, reacts to touch and always comes back", () => {
  assert.equal(transitar(INICIAL, "PONTEIRO"), "atento");
  assert.equal(transitar("atento", "QUIETO"), "ocioso");
  assert.equal(transitar("atento", "TOQUE"), "reagindo");
  assert.equal(transitar("reagindo", "PONTEIRO"), "reagindo", "o olhar não rouba a cena da reação");
  assert.equal(transitar("reagindo", "TOQUE"), "reagindo", "toques seguidos reiniciam o gesto");
  assert.equal(transitar("reagindo", "FIM"), "ocioso");
  assert.equal(transitar("ocioso", "CENA"), "encenando");
  assert.equal(transitar("encenando", "PONTEIRO"), "atento", "a pessoa vale mais que a cena");
  assert.equal(transitar("encenando", "TOQUE"), "reagindo");
  for (const e of ["atento", "reagindo", "emburrado", "dormindo", "ausente"]) assert.equal(transitar(e, "CENA"), e, `nada de cena espontânea em ${e}`);
  assert.equal(transitar("emburrado", "PONTEIRO"), "emburrado", "de cara virada ele ignora o dedo");
  assert.equal(transitar("emburrado", "FIM"), "ocioso", "e sempre perdoa");
  for (const e of ["PONTEIRO", "TOQUE", "EMBURRA"]) assert.equal(transitar("dormindo", e), "dormindo", `${e} não acorda ninguém pela metade`);
  assert.equal(transitar("dormindo", "ACORDA"), "reagindo");
  for (const e of ESTADOS) {
    assert.ok(ESTADOS.includes(transitar(transitar(e, "SAIU"), "VOLTOU")));
    assert.equal(transitar(e, "EVENTO_DESCONHECIDO"), e);
  }
});

test("moods without a rig expression still have a kit pose to fall back to", () => {
  for (const humor of Object.keys(MOOD_POSE)) if (!temExpressao(humor)) assert.ok(existsSync(path.join(kit, `${MOOD_POSE[humor]}.webp`)));
  for (const r of TAP_REACTIONS) assert.ok(temExpressao(r.mood), `o toque ${r.mood} deveria ser articulado`);
  for (const humor of ["loving", "shy"]) assert.equal(temExpressao(humor), false, `${humor} continua sendo pose especial`);
});

test("expressions only use known channels", () => {
  for (const [nome, e] of Object.entries(EXPRESSOES)) for (const k of Object.keys(e)) assert.ok(k in NEUTRO, `${nome}.${k}`);
  assert.deepEqual(expressao("não existe"), NEUTRO);
});

test("mouth and eyelid shapes never produce broken paths", () => {
  for (const nome of Object.keys(EXPRESSOES)) {
    const e = expressao(nome);
    assert.doesNotMatch(Object.values(formaBoca(e)).join(), /NaN|undefined|Infinity/);
    for (const f of [-0.2, 0, 0.5, 1, 1.3]) assert.doesNotMatch(Object.values(formaPalpebra(18, 25, f, e.arco, 9 * e.franze)).join(), /NaN|undefined|Infinity/);
  }
  assert.equal(formaPalpebra(18, 25, 0, 0).traco, 0, "olho aberto não tem cílio desenhado");
});

test("insisting on touch escalates in order, and the grumpiness always ends in forgiveness", () => {
  const escada = Array.from({ length: 12 }, (_, i) => reacaoAosToques(i + 1, { rapidos: i >= 2 }));
  assert.deepEqual(escada.map(r => r.gesto), [
    "alegrar", "alegrar", "alegrar", "assustar", "assustar", "irritar", "irritar", ...Array(5).fill("emburrar"),
  ]);
  assert.equal(escada[2].amor, true, "três toques rápidos continuam valendo o coração");
  assert.ok(!reacaoAosToques(3, { rapidos: false }).amor, "três toques espaçados são só carinho");
  for (const r of [...escada, PERDAO]) {
    assert.ok(r.line && r.ms > 0 && temExpressao(r.mood), `${r.mood} precisa de fala, tempo e expressão`);
    assert.equal(Boolean(r.perdoa), r.gesto === "emburrar");
  }
  assert.equal(PERDAO.gesto, "alegrar");
});

test("every spontaneous scene is well formed and lands back at rest", () => {
  const motor = readFileSync(path.join(aqui, "lumivivo/motor.js"), "utf8");
  const repouso = Function(`return ${motor.match(/REPOUSO = (\{[^}]*\})/)[1]}`)();
  for (const [nome, c] of Object.entries(CENAS)) {
    const total = duracao(c);
    assert.ok(total <= 6, `${nome} é longa demais`);
    for (const [canal, [quadros, tempos, , curva]] of Object.entries(c.canais)) {
      const onde = `${nome}.${canal}`;
      assert.ok(canal in repouso && canal !== "pisca", `${onde} não existe no motor`);
      assert.equal(quadros.length, tempos.length, onde);
      assert.ok(tempos[0] === 0 && tempos.at(-1) <= 1 && tempos.every((t, i) => !i || t > tempos[i - 1]), `${onde}: tempos fora de ordem`);
      if (Array.isArray(curva)) assert.equal(curva.length, quadros.length - 1, onde);
      if (!["vapor", "nota"].includes(canal) && !canal.startsWith("olho")) assert.equal(quadros.at(-1), repouso[canal], `${onde} não volta ao repouso`);
    }
    assert.equal(c.rostos[0][0], 0, nome);
    for (const [quando, rosto] of c.rostos) assert.ok(quando < total && temExpressao(rosto), `${nome}: ${rosto}`);
  }
});

test("scenes vary, keep small gestures in between and respect the hour", () => {
  const rodar = (hora, humor, n = 60) => {
    const feitas = [];
    for (let i = 0; i < n; i++) feitas.push(escolherCena({ humor, hora, historico: feitas.slice(-10), acaso: (i * 0.618) % 1 }));
    return feitas;
  };
  const tarde = rodar(15, "happy"), grandes = tarde.filter(n => !CENAS[n].miuda);
  assert.ok(!CENAS[tarde[0]].miuda, "a primeira já mostra a que veio");
  assert.equal(grandes.length, 20, "uma cena a cada dois gestos miúdos");
  grandes.forEach((n, i) => assert.ok(!grandes.slice(Math.max(0, i - 3), i).includes(n), `${n} repetiu cedo`));
  assert.ok(!tarde.includes("cochilo") && !tarde.includes("bocejo"), "de tarde ninguém cabeceia");
  assert.ok(new Set(grandes).size >= 5);
  const noitada = rodar(2, "happy");
  assert.ok(noitada.includes("cochilo") && noitada.includes("bocejo"));
  assert.ok(!noitada.includes("danca"), "de madrugada ele não dança");
  for (let hora = 0; hora < 24; hora++) for (const acaso of [0, 0.5, 0.999999]) assert.ok(rodar(hora, "thinking", 12).every(Boolean) && escolherCena({ humor: "happy", hora, acaso }));
  assert.ok(pausaEntreCenas(0, 0) >= 6);
  assert.ok(pausaEntreCenas(12, 0.5) > pausaEntreCenas(0, 0.5) * 2 && pausaEntreCenas(500, 1) < 30);
});

test("arms hang at his sides and open only when a gesture asks for it", () => {
  assert.equal(anguloBraco(0), DESCANSO);
  assert.ok(DESCANSO <= -40, "solto é solto");
  for (let v = -40; v < 70; v++) assert.ok(anguloBraco(v + 1) > anguloBraco(v), `sobe sem voltar atrás em ${v}`);
  assert.equal(anguloBraco(54), 54, "no alto o descanso não puxa mais");
  assert.ok(anguloBraco(-40) >= -56, "nem emburrado o braço entra no corpo");
  assert.equal(anguloBraco(12, 1), 12, "a mão que tampa o bocejo fica onde está");
  // humores que duram na tela não podem deixá-lo de braços abertos
  for (const humor of ["happy", "popcorn", "thinking", "curious", "proud", "excited", "veryHappy", "winking", "sleepy", "drowsy", "sulking", "sympathetic"].filter(temExpressao)) {
    assert.ok(anguloBraco(expressao(humor).bracos) < -20, `${humor} fica de braços abertos`);
  }
});
