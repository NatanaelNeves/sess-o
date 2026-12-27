// O recado que o app deixa para o Lumi da Home: "aconteceu isto". Check-in, nota e filme salvo
// quase sempre acontecem com uma janela aberta por cima ou em outra aba; então a novidade
// espera aqui até o Lumi estar de fato à vista, e só aí ele reage (uma vez).
import { reacaoAoEvento } from "./lumiMood.js";

const MINUTO = 60 * 1000;
// Um recado por assunto, só o mais recente: o Lumi conta as novidades, não lê uma lista.
// A ordem é a da conversa: primeiro o que a pessoa acabou de fazer, depois o que chegou.
const ASSUNTOS = {
  meu: { validade: 5 * MINUTO },         // passou disso, o assunto esfriou
  conquista: { validade: 60 * MINUTO },
  par: { validade: 60 * MINUTO },
};
const ASSUNTO_DE = { conquista: "conquista", notaDoPar: "par" };
export const VALIDADE_MS = ASSUNTOS.meu.validade;
const INTERVALO_MS = 250;

export function criarRecados({ agora = Date.now, agendar = setTimeout, cancelar = clearTimeout } = {}) {
  const recados = {};                       // assunto -> { tipo, reacao, ate }
  const plateia = new Set();

  const proximo = () => {
    for (const a in recados) if (agora() > recados[a].ate) delete recados[a];
    // o filme que rendeu a conquista não precisa de duas festas seguidas
    if (recados.conquista && recados.meu?.tipo === "filme") delete recados.meu;
    return Object.keys(ASSUNTOS).find(a => recados[a]);
  };

  return {
    avisar(tipo, dados) {
      const reacao = reacaoAoEvento(tipo, dados);
      if (!reacao) return;
      const assunto = ASSUNTO_DE[tipo] || "meu";
      recados[assunto] = { tipo, reacao, ate: agora() + ASSUNTOS[assunto].validade };
      plateia.forEach(acordar => acordar());
    },

    /** Desfeito antes de ele contar (desmarcou a sessão, tirou a nota): não há mais o que dizer. */
    esquecer(tipo) {
      for (const a in recados) if (recados[a].tipo === tipo) delete recados[a];
    },

    /** Entrega cada recado quando `aVista()` disser sim duas vezes seguidas (entre uma janela e outra há um piscar de Home). */
    assistir(aVista, reagir) {
      let relogio = null, seguidas = 0;
      const conferir = () => {
        relogio = null;
        if (!proximo()) { seguidas = 0; return; }
        seguidas = aVista() ? seguidas + 1 : 0;
        if (seguidas >= 2) {
          const assunto = proximo(), { reacao } = recados[assunto];
          delete recados[assunto]; seguidas = 0;
          reagir(reacao);
          if (!proximo()) return;           // havendo outro, ele espera esta reação acabar (aVista diz não)
        }
        relogio = agendar(conferir, INTERVALO_MS);
      };
      const acordar = () => { if (relogio === null) conferir(); };
      plateia.add(acordar);
      acordar();
      return () => { plateia.delete(acordar); if (relogio !== null) cancelar(relogio); };
    },
  };
}

const recados = criarRecados();
export const avisarLumi = recados.avisar;
export const esquecerDoLumi = recados.esquecer;
export const assistirRecados = recados.assistir;
