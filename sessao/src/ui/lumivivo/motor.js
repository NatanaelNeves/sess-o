import { animateValue, cancelFrame, frame } from "motion";
import { INICIAL, transitar } from "./maquina.js";
import { NEUTRO, anguloBraco, expressao, formaBoca, formaPalpebra } from "./expressoes.js";
import { CENAS, duracao, escolherCena, pausaEntreCenas } from "./cenas.js";
import rig from "./camadas.json";

// articulações, em unidades do rig (512 = o quadro do kit)
const PE = [249, 462], PESCOCO = [248, 296];
const OMBRO = { E: [181, 318], D: [313, 318] }, COTOVELO = { E: [143, 336], D: [351, 336] };
const CAUDA = [[338, 296], [338, 326], [349, 352], [360, 376]];
const BOCA = [247, 212], BOCHECHA = { E: [166.3, 232.3], D: [326.3, 230] };
const FUMO = { E: [104, 186, -1], D: [400, 182, 1] };

const limitar = (v, a, b) => Math.min(b, Math.max(a, v));
const sorteio = (a, b) => a + Math.random() * (b - a);
const f2 = v => Math.round(v * 100) / 100;
const gira = (g, [x, y]) => `rotate(${f2(g)} ${x} ${y})`;

// mola amortecida: rigidez alta = rápida; amortecimento baixo = passa do ponto e volta
const mola = (rigidez, amortecimento, x = 0) => ({ x, v: 0, alvo: x, rigidez, amortecimento });
const andar = (m, dt) => {
  m.v += ((m.alvo - m.x) * m.rigidez - m.v * m.amortecimento) * dt;
  m.x += m.v * dt;
  return m.x;
};

/**
 * O motor: junta estado, humor, gestos e física, e escreve as transformações nas peças do SVG.
 * Não passa pelo React a cada quadro. `pecas` são os elementos por nome (veja LumiVivo.jsx).
 */
export function criarMotor(svg, pecas, { calmo = false } = {}) {
  let estado = INICIAL, relogio = 0, rodando = false, pulou = 0, sobra = 0;
  let proxPiscada = 1.4, proxOlhada = 2, ultimoPonteiro = -9, humor = "happy", alvoRosto = expressao(humor);
  let semMovimento = calmo, caixa = null, caixaEm = -9, cenas = 0, yAntes = 0, fase = 0, emburrouEm = 0;
  let espontanea = null, proxCena = 5, sozinho = 0, historico = [];   // cena em curso; quantas já fez sem ninguém interagir

  const olharX = mola(260, 25), olharY = mola(260, 25);
  const viraX = mola(70, 10.5), viraY = mola(70, 11), tomba = mola(85, 9.5);
  const rosto = Object.fromEntries(Object.keys(NEUTRO).map(k => [k, mola(k.startsWith("fecha") ? 420 : 210, k.startsWith("fecha") ? 38 : 19, alvoRosto[k])]));
  const bracoE = mola(300, 17), bracoD = mola(270, 15.5), maoE = mola(130, 8), maoD = mola(115, 7.4);
  const cauda = [mola(95, 8), mola(80, 6.5), mola(70, 5.6), mola(62, 5)];

  // o que os gestos animam (Motion): altura do pulo, achatamento, braços, aceno, inclinação do corpo,
  // tremor, "não" e "sim" com a cabeça, tchau (sobe um braço só) e a mão dele, fumacinha das lentes, luz, para onde olha numa cena, o grão
  // de poeira que ele persegue, as notas do assobio, e piscada
  const REPOUSO = { y: 0, esmaga: 1, bracos: 0, aceno: 0, recua: 0, treme: 0, nega: 0, sim: 0, tchau: 0, mao: 0, vapor: 0, luz: 0, olhoX: 0, olhoY: 0, grao: 0, nota: 0, pisca: 0 };
  const g = { ...REPOUSO };
  const tocando = {};
  const gesto = (chave, keyframes, opcoes) => {
    tocando[chave]?.stop();
    keyframes[0] ??= g[chave];
    return new Promise(fim => {
      tocando[chave] = animateValue({
        keyframes, ...opcoes, duration: opcoes.duration * 1000,
        onUpdate: v => { g[chave] = v; },
        onComplete: () => { tocando[chave] = null; fim(); },
      });
    });
  };

  const evento = nome => { estado = transitar(estado, nome); };

  // uma cena é um punhado de gestos simultâneos: { canal: [quadros, tempos 0..1, segundos, curva] }.
  // O que sobrou da cena anterior e não entra nesta se acomoda em vez de ficar pendurado.
  const cena = canais => {
    const vez = ++cenas;
    for (const k in REPOUSO) if (k !== "pisca" && !canais[k] && Math.abs(g[k] - REPOUSO[k]) > 0.001) gesto(k, [null, REPOUSO[k]], { duration: 0.2, ease: "easeOut" });
    Promise.all(Object.entries(canais).map(([k, [quadros, times, duration, ease = "easeInOut"]]) => gesto(k, quadros, { times, duration, ease })))
      .then(() => { if (vez === cenas && (estado === "reagindo" || estado === "encenando")) { espontanea = null; evento("FIM"); proxOlhada = relogio + 0.6; } });
  };

  const encenar = nome => {
    const c = CENAS[nome];
    if (!c || !rodando) return;
    evento("CENA");
    if (estado !== "encenando") return;
    espontanea = { ...c, nome, desde: relogio };
    historico = [...historico.slice(-9), nome];
    proxCena = relogio + duracao(c) + pausaEntreCenas(++sozinho);
    // cópia: gesto() preenche o primeiro quadro, e o roteiro é de todos
    cena(Object.fromEntries(Object.entries(c.canais).map(([k, [quadros, ...resto]]) => [k, [[...quadros], ...resto]])));
  };
  // alguém chegou: larga a cena no meio (o corpo se acomoda em 0,2 s) e recomeça a contar
  const largarCena = () => {
    sozinho = 0; proxCena = relogio + pausaEntreCenas(0);
    if (!espontanea) return;
    espontanea = null;
    cena({});
  };
  const rostoDeAgora = () => {
    if (!espontanea) return alvoRosto;
    const t = relogio - espontanea.desde;
    return expressao(espontanea.rostos.findLast(([quando]) => t >= quando)[1]);
  };

  const piscar = (dupla = Math.random() < 0.18) => {
    if (tocando.pisca) return;
    const uma = [0, 1, 1, 0];
    gesto("pisca", dupla ? [...uma, 0, 1, 1, 0] : uma, dupla
      ? { times: [0, 0.16, 0.24, 0.44, 0.52, 0.68, 0.76, 1], duration: 0.44, ease: "easeInOut" }
      : { times: [0, 0.34, 0.5, 1], duration: 0.21, ease: "easeInOut" });
  };

  /* ---------- a cada quadro ---------- */
  const pensar = () => {
    if (relogio > proxPiscada && estado !== "dormindo" && rosto.espanto.alvo < 0.5) { piscar(); proxPiscada = relogio + sorteio(2.1, 5.4); }
    if (estado === "atento" && relogio - ultimoPonteiro > 2.2) { evento("QUIETO"); proxOlhada = relogio + 0.4; }
    if (estado === "ocioso" && relogio > proxOlhada) {
      // volta e meia encara quem está do outro lado; nas outras, espia a tela ou o canto
      const [x, y] = Math.random() < 0.42 ? [0, 0] : [sorteio(-0.75, 0.85), sorteio(-0.8, 0.3)];
      olharX.alvo = x; olharY.alvo = y;
      if (Math.abs(x - olharX.x) > 0.6) piscar(false);
      proxOlhada = relogio + sorteio(1.5, 4.2);
    }
    if (estado === "ocioso" && relogio > proxCena) {
      encenar(escolherCena({ humor, hora: new Date().getHours(), historico }));
    }
    if (estado === "encenando") { olharX.alvo = g.olhoX; olharY.alvo = g.olhoY; }
    if (estado === "reagindo") { olharX.alvo = 0; olharY.alvo = -0.1; }
    if (estado === "dormindo") { olharX.alvo = 0; olharY.alvo = 0; }
    if (estado === "emburrado") {
      // vira a cara, mas não resiste: de tempos em tempos espia se ainda tem alguém ali
      const espia = (relogio - emburrouEm) % 1.7 > 1.15;
      olharX.alvo = espia ? 0.25 : -1; olharY.alvo = espia ? -0.05 : -0.4;
    }
  };

  const desenhar = () => {
    const t = relogio, vivo = semMovimento ? 0 : 1;
    const r = {}; for (const k in rosto) r[k] = rosto[k].x;
    const ox = limitar(olharX.x + r.olhaX * (estado === "atento" ? 0.25 : 1), -1.15, 1.15);
    const oy = limitar(olharY.x + r.olhaY * (estado === "atento" ? 0.25 : 1), -1.15, 1.15);
    const vx = viraX.x + g.nega * 0.75, vy = viraY.x + g.sim, sono = limitar(r.sono, 0, 1);

    // respiração: inspira mais rápido do que solta
    const ciclo = Math.sin(fase + 0.45 * Math.sin(fase));
    const ar = vivo * ciclo * (0.017 + sono * 0.013), sy = (1 + ar) * g.esmaga, sx = (1 - ar * 0.45) * (1 + (1 - g.esmaga) * 0.75);
    const sobe = (PE[1] - PESCOCO[1]) * (1 - sy);            // o peito sobe e leva cabeça e braços junto
    const balanco = vivo * Math.sin(t * 0.62) * 1.1;

    pecas.raiz.setAttribute("transform", `translate(${f2(g.treme * Math.sin(t * 58) * 3)} ${f2(g.y)}) ${gira(balanco + g.recua, PE)}`);
    pecas.corpo.setAttribute("transform", `translate(${PE[0]} ${PE[1]}) scale(${sx.toFixed(4)} ${sy.toFixed(4)}) translate(${-PE[0]} ${-PE[1]})`);

    // cabeça: vira (paralaxe), inclina e chega um pouco atrasada na respiração
    const cy = sobe + vivo * Math.sin(fase - 0.55) * (1.5 + sono * 2.6) + vy * 5 + r.queda;
    const giro = tomba.x + r.tomba + vx * 3.2 + vivo * Math.sin(t * 0.81 + 1) * 0.9 - balanco * 0.6;
    const estica = 1 + (g.esmaga - 1) * 0.42;
    pecas.cabeca.setAttribute("transform", `translate(${f2(vx * 7)} ${f2(cy)}) ${gira(giro, PESCOCO)} translate(${PESCOCO[0]} ${PESCOCO[1]}) scale(${f2(1 + (1 - estica) * 0.8)} ${f2(estica)}) translate(${-PESCOCO[0]} ${-PESCOCO[1]})`);
    pecas.furos.setAttribute("transform", `translate(${f2(vx * 6)} ${f2(vy * 5)})`);
    pecas.coracao.setAttribute("transform", `translate(${f2(vx * 9)} ${f2(vy * 5)})`);
    pecas.lenteE.setAttribute("transform", `translate(${f2(vx * 3.2)} 0)`);
    pecas.lenteD.setAttribute("transform", `translate(${f2(vx * 3.2)} 0)`);
    const luz = f2(limitar((0.34 + vivo * 0.13 * Math.sin(t * 1.3)) * (1 - sono * 0.85) + g.luz, 0, 1));
    pecas.luzE.setAttribute("opacity", luz); pecas.luzD.setAttribute("opacity", luz);

    // rosto: olhos andam mais que as bochechas, e é isso que faz a cabeça parecer redonda
    const fx = (ox + g.nega * 0.4) * 7.5 + vx * 8, fy = oy * 6 + vy * 5.5, espanto = limitar(r.espanto, 0, 1.2);
    for (const l of ["E", "D"]) {
      const [x, y, rx, ry] = rig.olho[l], lado = l === "E" ? -1 : 1;
      const aperta = 1 - Math.max(0, lado * vx) * 0.13;       // o olho do lado de lá estreita
      pecas[`olho${l}`].setAttribute("transform", `translate(${f2(x + fx)} ${f2(y + fy)}) scale(${f2(aperta * (1 + espanto * 0.05))} ${f2(1 + espanto * 0.07)})`);
      pecas[`aro${l}`].setAttribute("opacity", f2(limitar(espanto * 1.6, 0, 1)));
      pecas[`brilho${l}`].setAttribute("transform", `translate(${f2(ox * 2.2)} ${f2(oy * 2)})`);
      const fecha = Math.max(r[`fecha${l}`], g.pisca), p = formaPalpebra(rx, ry, fecha, r.arco, lado * -9 * r.franze);
      pecas[`globo${l}`].setAttribute("visibility", fecha > 0.94 ? "hidden" : "visible"); // fechado: só pele, sem halo
      pecas[`cima${l}`].setAttribute("d", p.cima); pecas[`baixo${l}`].setAttribute("d", p.baixo);
      pecas[`cilio${l}`].setAttribute("d", p.cilio); pecas[`cilio${l}`].setAttribute("stroke-width", p.traco);
      const sorri = r.arco > 0 ? Math.max(r.fechaE, r.fechaD) * r.arco : 0;
      pecas[`bochecha${l}`].setAttribute("transform", `translate(${f2(fx * 0.66)} ${f2(fy * 0.6 - sorri * 3.5)}) translate(${BOCHECHA[l]}) scale(${f2(r.bochecha)}) translate(${BOCHECHA[l].map(v => -v)})`);
      pecas[`sobr${l}`].setAttribute("transform", `translate(${f2(x + fx)} ${f2(y - ry - 9 + r.sobrY * 1.6 + fy * 0.8)}) rotate(${f2(lado * -r.sobrA * 1.6)})`);
      pecas[`sobr${l}`].setAttribute("opacity", f2(limitar(r.sobr, 0, 1)));
    }
    const b = formaBoca({ ...r, abre: r.abre * (1 + vivo * ciclo * (0.03 + sono * 0.22)) });
    pecas.boca.setAttribute("transform", `translate(${f2(BOCA[0] + fx * 0.95)} ${f2(BOCA[1] + fy * 0.8 + b.desce)})`);
    pecas.cantos.setAttribute("d", b.cantos); pecas.cantos.setAttribute("opacity", f2(limitar(r.bico, 0, 1)));
    pecas.labio.setAttribute("d", b.d); pecas.recorte.setAttribute("d", b.d); pecas.contorno.setAttribute("d", b.d);
    pecas.lingua.setAttribute("transform", `translate(0 ${f2(b.fundo)}) scale(${f2(b.w / 17.6)} ${f2(limitar(b.fundo / 33, 0, 1.3))})`);

    // braços: levantam com o gesto, balançam com atraso, e a mão atrasa em relação ao braço
    const leva = `translate(0 ${f2(sobe)})`;
    pecas.bracoE.setAttribute("transform", `${leva} ${gira(bracoE.x + g.aceno + r.leva * 74, OMBRO.E)}`);
    pecas.maoE.setAttribute("transform", gira(maoE.x + g.aceno * 0.7 + r.leva * 34, COTOVELO.E));
    pecas.bracoD.setAttribute("transform", `${leva} ${gira(-bracoD.x + g.aceno, OMBRO.D)}`);
    pecas.maoD.setAttribute("transform", gira(-maoD.x + g.aceno * 0.7 + g.mao, COTOVELO.D));

    // cachecol: a volta acompanha metade da cabeça; a ponta é uma corrente de quatro gomos
    pecas.cachecol.setAttribute("transform", `translate(${f2(vx * 2)} ${f2(sobe + (cy - sobe) * 0.35)}) ${gira(giro * 0.3, PESCOCO)}`);
    for (let i = 0; i < 4; i++) {
      const onda = vivo * Math.sin(t * 1.55 - i * 0.85) * (1.1 + i * 1.5);
      pecas[`cauda${i}`].setAttribute("transform", `${i ? "" : `${leva} `}${gira(cauda[i].x + onda, CAUDA[i])}`);
    }

    // sono: a bolha enche quando ele solta o ar, e os Zs sobem devagar
    const dorme = sono > 0.02;
    pecas.sonho.setAttribute("visibility", dorme ? "visible" : "hidden");
    if (dorme) {
      pecas.bolha.setAttribute("transform", `translate(${f2(BOCA[0] - 17 + fx)} ${f2(BOCA[1] + 11 + fy + cy)}) scale(${f2(sono * (0.72 - ciclo * 0.38 * vivo))})`);
      for (let i = 0; i < 3; i++) {
        const p = (t * 0.24 + 0.2 + i / 3) % 1;
        pecas[`z${i}`].setAttribute("transform", `translate(${f2(128 - 62 * p + Math.sin(p * 7 + i) * 7)} ${f2(112 - 104 * p)}) rotate(${f2(-12 + Math.sin(p * 6) * 9)}) scale(${f2(0.75 + p * 1.25)})`);
        pecas[`z${i}`].setAttribute("opacity", f2(sono * Math.sin(Math.PI * p) ** 0.7));
      }
    }

    // o grão fica onde ele quer olhar (os olhos chegam depois, como quem persegue)
    pecas.grao.setAttribute("visibility", g.grao > 0.01 ? "visible" : "hidden");
    if (g.grao > 0.01) {
      pecas.grao.setAttribute("transform", `translate(${f2(249 + g.olhoX * 175 + Math.sin(t * 5) * 5)} ${f2(172 + g.olhoY * 165 + Math.cos(t * 4) * 5)}) scale(${f2(1.4 + Math.sin(t * 9) * 0.25)})`);
      pecas.grao.setAttribute("opacity", f2(limitar(g.grao, 0, 1)));
    }

    // assobio: três notas saem da boca, uma de cada vez, para o lado onde ele olha
    const som = g.nota > 0.01 && g.nota < 0.99;
    pecas.notas.setAttribute("visibility", som ? "visible" : "hidden");
    if (som) for (let i = 0; i < 3; i++) {
      const p = limitar(g.nota * 2.5 - i * 0.75, 0, 1), lado = i === 0 ? -1 : 1;
      pecas[`nota${i}`].setAttribute("transform", `translate(${f2(BOCA[0] + lado * (105 + 90 * p) + Math.sin(p * 9) * 6)} ${f2(BOCA[1] - 10 - 150 * p)}) rotate(${f2(Math.sin(p * 8) * 12)}) scale(${f2(0.6 + p * 0.75)})`);
      pecas[`nota${i}`].setAttribute("opacity", f2(Math.sin(Math.PI * p) ** 0.6));
    }

    // irritação: sai fumacinha das lentes
    const v = g.vapor;
    pecas.fumaca.setAttribute("visibility", v > 0.01 && v < 0.99 ? "visible" : "hidden");
    if (v > 0.01 && v < 0.99) for (const l of ["E", "D"]) for (let i = 0; i < 3; i++) {
      const p = limitar(v * 1.5 - i * 0.22, 0, 1), [x, y, lado] = FUMO[l];
      pecas[`fumo${l}${i}`].setAttribute("transform", `translate(${f2(x + vx * 7 + lado * (6 + 34 * p + i * 3))} ${f2(y - 62 * p + g.y * 0.2)}) scale(${f2(0.35 + p * 1.15)})`);
      pecas[`fumo${l}${i}`].setAttribute("opacity", f2(Math.sin(Math.PI * p) * 0.85));
    }
  };

  const simular = dt => {
    relogio += dt;
    fase += dt * (1.75 - 0.75 * limitar(rosto.sono.x, 0, 1));
    pensar();
    andar(olharX, dt); andar(olharY, dt);
    viraX.alvo = olharX.alvo * 0.9; viraY.alvo = olharY.alvo * 0.8; tomba.alvo = -olharX.alvo * olharY.alvo * 3;
    andar(viraX, dt); andar(viraY, dt); andar(tomba, dt);
    const cara = rostoDeAgora();
    for (const k in rosto) { rosto[k].alvo = cara[k]; andar(rosto[k], dt); }
    // inércia: ao subir, braços e cachecol ficam para trás; ao cair, sobem
    const arrasto = limitar((g.y - yAntes) / dt, -900, 900); yAntes = g.y;
    const ocioso = Math.sin(fase - 0.8) * 2.4;
    bracoE.alvo = anguloBraco(rosto.bracos.x + g.bracos, limitar(rosto.leva.x, 0, 1)) + ocioso + viraX.x * 4 + arrasto * 0.014;
    bracoD.alvo = anguloBraco(rosto.bracos.x + g.bracos + g.tchau) + ocioso * 0.9 - viraX.x * 4 + arrasto * 0.014;
    andar(bracoE, dt); andar(bracoD, dt);
    maoE.alvo = bracoE.x * 0.16 + arrasto * 0.02; maoD.alvo = bracoD.x * 0.16 + arrasto * 0.02;
    andar(maoE, dt); andar(maoD, dt);
    cauda[0].alvo = -viraX.x * 3 - arrasto * 0.012;
    andar(cauda[0], dt);
    for (let i = 1; i < 4; i++) { cauda[i].alvo = cauda[i - 1].x * 0.9 - viraX.v * 0.8 - arrasto * 0.014; andar(cauda[i], dt); }
  };

  const quadro = ({ delta }) => {
    // parado e tranquilo, 30 quadros por segundo bastam e poupam bateria
    sobra += Math.min(delta, 50);
    const calma = (estado === "ocioso" || estado === "dormindo") && !Object.values(tocando).some(Boolean) && Math.abs(olharX.v) + Math.abs(viraX.v) < 0.25;
    if (calma && (pulou ^= 1)) return;
    const dt = sobra / 1000; sobra = 0;
    // passos curtos mantêm as molas estáveis quando o aparelho engasga
    const passos = Math.max(1, Math.ceil(dt / 0.0125));
    for (let i = 0; i < passos; i++) simular(dt / passos);
    desenhar();
  };

  const parado = () => {
    for (const k in rosto) { rosto[k].x = alvoRosto[k]; rosto[k].v = 0; }
    olharX.x = olharY.x = viraX.x = viraY.x = tomba.x = 0;
    bracoE.x = anguloBraco(alvoRosto.bracos, alvoRosto.leva); bracoD.x = anguloBraco(alvoRosto.bracos);
    maoE.x = bracoE.x * 0.16; maoD.x = bracoD.x * 0.16;
    cauda.forEach(m => { m.x = 0; });
    Object.assign(g, REPOUSO);
    desenhar();
  };

  const ligar = () => { if (rodando || semMovimento) return; rodando = true; sobra = 0; desenhar(); frame.update(quadro, true); };
  const desligar = () => {
    rodando = false; cancelFrame(quadro);
    espontanea = null; cenas++;
    for (const k in tocando) { tocando[k]?.stop(); tocando[k] = null; }
    Object.assign(g, REPOUSO);
  };

  // acorda: estica tudo, solta, e sacode a cabeça para espantar o sono
  const espreguicar = () => {
    if (!rodando) return;
    cena({
      esmaga: [[null, 0.95, 1.1, 1.1, 0.95, 1.01, 1], [0, 0.12, 0.38, 0.6, 0.75, 0.88, 1], 1.9],
      y: [[null, 0, -7, -7, 0], [0, 0.12, 0.38, 0.6, 0.75], 1.9],
      bracos: [[null, -10, 34, 38, 0], [0, 0.12, 0.4, 0.6, 0.82], 1.9],
      nega: [[null, 0, 0.8, -0.8, 0.5, 0], [0, 0.72, 0.79, 0.87, 0.94, 1], 2],
      luz: [[null, 0, 0.55, 0.1, 0.5, 0], [0, 0.4, 0.5, 0.56, 0.64, 1], 1.9],
    });
  };

  return {
    ver: () => ({ estado, humor, cena: espontanea?.nome ?? null, proxCena, relogio, olhar: [olharX.x, olharY.x], pisca: g.pisca, y: g.y }),

    expressar(novo) {
      const antes = estado;
      if (novo !== humor) largarCena();
      if (estado === "encenando") evento("FIM");
      humor = novo; alvoRosto = expressao(novo);
      if (semMovimento) { parado(); return; }
      if (novo === "sleepy") evento("DORME");
      else if (antes === "dormindo") { evento("ACORDA"); espreguicar(); }
      else if (antes === "emburrado" && novo !== "sulking") evento("FIM");
    },

    // coordenadas da janela. O olhar satura: longe ou muito longe dá quase no mesmo
    olharPara(x, y) {
      if (!rodando) return;
      if (relogio - caixaEm > 0.25) { caixa = svg.getBoundingClientRect(); caixaEm = relogio; }
      const dx = x - (caixa.left + caixa.width * 0.485), dy = y - (caixa.top + caixa.height * 0.4);
      const d = Math.hypot(dx, dy) || 1, forca = d / (d + caixa.width * 0.55);
      ultimoPonteiro = relogio;
      largarCena();
      evento("PONTEIRO");
      if (estado === "atento") { olharX.alvo = dx / d * forca * 1.25; olharY.alvo = dy / d * forca * 1.25; }
    },

    encenar,

    // alegria: agacha (antecipação), salta esticando, cai amassando e se acomoda
    alegrar() {
      if (!rodando) return;
      largarCena(); evento("TOQUE");
      cena({
        esmaga: [[null, 0.84, 1.13, 1.04, 0.87, 1.05, 0.985, 1], [0, 0.15, 0.3, 0.5, 0.64, 0.78, 0.9, 1], 0.86],
        y: [[null, 5, -62, 0, -7, 0], [0, 0.16, 0.4, 0.62, 0.76, 0.9], 0.86, ["easeOut", "easeOut", "easeIn", "easeOut", "easeIn"]],
        bracos: [[null, -20, 50, 34, 40, 0], [0, 0.07, 0.19, 0.38, 0.72, 1], 1.5],
        aceno: [[null, 0, 9, -9, 8, -6, 0], [0, 0.36, 0.48, 0.6, 0.72, 0.84, 1], 1.5],
        luz: [[null, 0.6, 0.25, 0], [0, 0.2, 0.6, 1], 1.3, "easeOut"],
      });
    },

    // festa: dois saltos com os braços no alto, o segundo menor, e as lentes piscando
    festejar() {
      if (!rodando) return;
      largarCena(); evento("TOQUE");
      cena({
        esmaga: [[null, 0.83, 1.14, 1.03, 0.86, 1.1, 1.02, 0.9, 1.03, 1], [0, 0.08, 0.17, 0.28, 0.37, 0.47, 0.57, 0.67, 0.8, 1], 1.7],
        y: [[null, 5, -64, 0, 4, -42, 0, 0], [0, 0.09, 0.23, 0.36, 0.4, 0.52, 0.65, 1], 1.7, ["easeOut", "easeOut", "easeIn", "easeOut", "easeOut", "easeIn", "linear"]],
        bracos: [[null, -20, 54, 40, 56, 44, 0], [0, 0.05, 0.17, 0.36, 0.5, 0.78, 1], 2.1],
        aceno: [[null, 0, 10, -10, 10, -10, 7, 0], [0, 0.18, 0.3, 0.42, 0.54, 0.66, 0.8, 1], 2.1],
        luz: [[null, 0.66, 0.1, 0.66, 0.1, 0.5, 0], [0, 0.12, 0.28, 0.42, 0.56, 0.7, 1], 2.1],
      });
    },

    // tchau: ergue um braço só e balança a mão, com um pulinho de incentivo no começo
    acenar() {
      if (!rodando) return;
      largarCena(); evento("TOQUE");
      cena({
        tchau: [[null, -14, 54, 48, 54, 0], [0, 0.08, 0.24, 0.5, 0.8, 1], 2.5],
        mao: [[null, 0, 34, -14, 34, -14, 30, 0], [0, 0.18, 0.3, 0.42, 0.54, 0.66, 0.78, 0.92], 2.5],
        esmaga: [[null, 0.93, 1.05, 0.98, 1], [0, 0.18, 0.45, 0.75, 1], 0.7],
        y: [[null, 2, -16, 0], [0, 0.2, 0.55, 1], 0.6, ["easeOut", "easeOut", "easeIn"]],
        recua: [[null, -2.5, 2.5, -2.5, 2, 0], [0, 0.2, 0.4, 0.6, 0.8, 1], 2.5],
        luz: [[null, 0.45, 0.1, 0.45, 0], [0, 0.2, 0.45, 0.7, 1], 2],
      });
    },

    // piscadela para quem está vendo (a expressão "winking" fecha o olho; aqui é o corpo que acompanha)
    piscadela() {
      if (!rodando) return;
      largarCena(); evento("TOQUE");
      cena({
        esmaga: [[null, 0.95, 1.05, 1], [0, 0.22, 0.55, 1], 0.6],
        sim: [[null, 0.6, -0.2, 0], [0, 0.3, 0.65, 1], 0.6],
        luz: [[null, 0.6, 0.15, 0], [0, 0.3, 0.7, 1], 0.7, "easeOut"],
      });
    },

    // sim: duas balançadas de cabeça, a segunda mais curta
    concordar() {
      if (!rodando) return;
      largarCena(); evento("TOQUE");
      cena({
        sim: [[null, -0.35, 1.15, -0.15, 0.8, 0], [0, 0.15, 0.36, 0.56, 0.76, 1], 1.1],
        esmaga: [[null, 1.03, 0.95, 1.02, 0.97, 1], [0, 0.15, 0.38, 0.56, 0.78, 1], 1.1],
        luz: [[null, 0.4, 0], [0, 0.35, 1], 1.1, "easeOut"],
      });
    },

    // que pena: murcha com um suspiro e balança a cabeça devagar
    lamentar() {
      if (!rodando) return;
      largarCena(); evento("TOQUE");
      cena({
        esmaga: [[null, 1.05, 0.93, 0.95, 1], [0, 0.18, 0.42, 0.75, 1], 2.2],
        nega: [[null, 0, 0.5, -0.5, 0.35, 0], [0, 0.3, 0.46, 0.64, 0.82, 1], 2.2],
        luz: [[null, 0.1, -0.28, -0.2, 0], [0, 0.15, 0.45, 0.75, 1], 2.2],
      });
    },

    // susto: sem antecipação, que é o que faz parecer susto. Estica num estalo, recua e congela um instante
    assustar() {
      if (!rodando) return;
      largarCena(); evento("TOQUE");
      cena({
        esmaga: [[null, 1.2, 1.12, 0.9, 1.04, 1], [0, 0.1, 0.34, 0.56, 0.78, 1], 0.8, "easeOut"],
        y: [[null, -44, -36, 0], [0, 0.13, 0.32, 0.54], 0.8, ["easeOut", "linear", "easeIn"]],
        recua: [[null, 6, 5, -1.5, 0], [0, 0.1, 0.55, 0.8, 1], 1.1, "easeOut"],
        treme: [[null, 0, 0.55, 0], [0, 0.4, 0.5, 1], 1],
        luz: [[null, 0.66, 0.2, 0], [0, 0.08, 0.5, 1], 1, "easeOut"],
      });
    },

    // bronca de brincadeira: enche as bochechas, bate o pé duas vezes, balança a cabeça e solta fumaça
    irritar() {
      if (!rodando) return;
      largarCena(); evento("TOQUE");
      cena({
        treme: [[null, 1, 0.8, 0.9, 0], [0, 0.12, 0.45, 0.7, 1], 1.5],
        y: [[null, -13, 0, 0, -13, 0], [0, 0.1, 0.18, 0.28, 0.38, 0.46], 1.3, "easeIn"],
        esmaga: [[null, 1.06, 0.92, 1.05, 0.91, 1.03, 1], [0, 0.1, 0.2, 0.36, 0.48, 0.66, 1], 1.3],
        nega: [[null, 0, 0.8, -0.8, 0.7, -0.5, 0], [0, 0.42, 0.52, 0.64, 0.76, 0.88, 1], 1.6],
        vapor: [[0, 0, 1], [0, 0.14, 1], 1.6, "linear"],
        luz: [[null, 0.66, 0.3, 0.66, 0], [0, 0.15, 0.4, 0.6, 1], 1.6],
      });
    },

    // emburrou: vira a cara. Fica assim até o humor mudar; cada cutucada rende um tremelique
    emburrar() {
      if (!rodando) return;
      const ja = estado === "emburrado";
      evento("EMBURRA");
      emburrouEm = relogio;
      cena(ja ? { treme: [[null, 0.8, 0], [0, 0.3, 1], 0.5], esmaga: [[null, 1.05, 1], [0, 0.3, 1], 0.5] } : {
        esmaga: [[null, 1.07, 0.94, 1], [0, 0.3, 0.65, 1], 0.7],
        recua: [[null, -3.5, -2.5], [0, 0.5, 1], 0.7],
        vapor: [[0, 1], [0, 1], 1.4, "linear"],
      });
    },

    presente(sim) {
      if (sim) {
        evento("VOLTOU");
        if (humor === "sleepy") evento("DORME");
        if (humor === "sulking") { evento("EMBURRA"); emburrouEm = relogio; }
        if (semMovimento) parado(); else ligar();
      } else { evento("SAIU"); desligar(); }
    },

    acalmar(sim) {
      semMovimento = sim;
      if (sim) { desligar(); evento("FIM"); parado(); } else if (estado !== "ausente") ligar();
    },

    destruir: desligar,
  };
}
