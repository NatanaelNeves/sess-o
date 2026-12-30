// Os sons da bombonière, feitos na hora pelo aparelho: nenhum arquivo, nenhuma licença.
// Só tocam em resposta a um toque, e o alto-falante no topo da loja cala tudo (fica guardado neste aparelho).
const CHAVE = "sessao-bomboniere-mudo";
const sorte = (a, b) => a + Math.random() * (b - a);
let ctx = null, mesa = null, mudo = null;

function montar(c) {
  const saida = c.createGain(), junta = c.createDynamicsCompressor();
  saida.gain.value = 0.6; junta.threshold.value = -14; junta.ratio.value = 5; saida.connect(junta); junta.connect(c.destination);
  const ruido = c.createBuffer(1, c.sampleRate, c.sampleRate), d = ruido.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const curva = (t, dur, v, a) => { const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0006, t + dur); g.connect(saida); return g; };
  const nota = (em, f0, f1, dur, v, tipo = "sine", a = 0.004) => { const t = c.currentTime + em, o = c.createOscillator(); o.type = tipo; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); o.connect(curva(t, dur, v, a)); o.start(t); o.stop(t + dur + 0.02); };
  const chiado = (em, f0, f1, dur, v, q = 1, a = 0.003) => { const t = c.currentTime + em, s = c.createBufferSource(), f = c.createBiquadFilter(); s.buffer = ruido; s.loop = true; f.type = "bandpass"; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); s.connect(f); f.connect(curva(t, dur, v, a)); s.start(t, sorte(0, 0.5)); s.stop(t + dur + 0.02); };
  // um caroço: o "toc" oco do estouro e a casquinha
  const caroco = (em, v = 1) => { const f = sorte(420, 980); nota(em, f, f * 0.42, 0.055, 0.34 * v, "sine", 0.0015); chiado(em, sorte(1500, 3200), 900, 0.022, 0.5 * v, 1.4, 0.001); };
  const tecla = (em, f, v, dur) => { nota(em, f, f, dur, v); nota(em, f * 4, f * 4, 0.09, v * 0.3); };
  return {
    pipoca() { for (let i = 0; i < 13; i++) caroco(i * 0.05 + sorte(0, 0.04), sorte(0.55, 1)); },
    troca() {
      for (let i = 0; i < 7; i++) nota(i * 0.04, 620 + i * 70, 760 + i * 80, 0.05, 0.13, "triangle");
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tecla(0.3 + i * 0.075, f, 0.26, i === 3 ? 1.1 : 0.55));
      for (let i = 0; i < 8; i++) caroco(0.22 + i * 0.045, sorte(0.25, 0.5));
    },
  };
}

export const estaMudo = () => { if (mudo === null) try { mudo = localStorage.getItem(CHAVE) === "1"; } catch { mudo = false; } return mudo; };
export function calar(sim) { mudo = sim; try { localStorage.setItem(CHAVE, sim ? "1" : "0"); } catch { /* vale só até fechar */ } if (sim) ctx?.suspend().catch(() => {}); }
/** Liga o áudio dentro do toque. O iPhone não deixa ligar depois, então quem vai tocar só quando o servidor responder chama isto antes. */
export function acordarSom() {
  if (estaMudo()) return false;
  try {
    if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); mesa = montar(ctx); }
    if (ctx.state !== "running") ctx.resume().catch(() => {});
    return true;
  } catch { return false; /* sem áudio no aparelho: a loja segue igual */ }
}
export const dormirSom = () => { ctx?.suspend().catch(() => {}); };
/** Toca "pipoca" ou "troca". */
export function som(nome) { if (acordarSom()) mesa[nome](); }
