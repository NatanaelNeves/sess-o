// O Firestore aplica a escrita no aparelho na hora e só a envia ao servidor
// quando a conexão deixa. No iPhone, com o app saindo e voltando do segundo
// plano, essa conexão pode ficar parada: a nota aparece para quem escreveu, mas o
// parceiro não vê nada até a escrita sair. Por isso o app não pode dizer "salvo"
// só porque o aparelho guardou: espera o servidor por um tempo e, se ele não
// responder, avisa que ainda está guardado só neste aparelho.
//
// Resolve "confirmada" (o servidor aceitou) ou "pendente" (passou o prazo; a escrita
// continua na fila). Se o servidor recusar dentro do prazo, rejeita; se recusar
// depois dele, chama `aoFalhar`.
export function esperarServidor(escrita, prazoMs = 4000, aoFalhar) {
  return new Promise((resolve, reject) => {
    let passou = false;
    const timer = setTimeout(() => { passou = true; resolve("pendente"); }, prazoMs);
    escrita.then(
      () => { clearTimeout(timer); if (!passou) resolve("confirmada"); },
      erro => {
        clearTimeout(timer);
        if (passou) aoFalhar?.(erro);
        else reject(erro);
      },
    );
  });
}

// ---- estados do botão "salvar crítica" ----
// "enviando" → "chegou" (o servidor confirmou: a outra pessoa já pode ver)
//            → "guardada" (passou o prazo: só neste aparelho, sai quando a conexão voltar)
//            → "falhou" (o servidor recusou)
// `aoMudar` recebe cada estado; resolve com o estado final.
// `escrita` pode ser uma função: assim o erro que o Firestore lança na hora (campo
// inválido) também vira "falhou", em vez de escapar.
export async function acompanharEnvio(escrita, { prazoMs = 4000, aoMudar = () => {}, aoFalhar } = {}) {
  aoMudar("enviando");
  try {
    const situacao = await esperarServidor(typeof escrita === "function" ? escrita() : escrita, prazoMs, aoFalhar);
    const fim = situacao === "confirmada" ? "chegou" : "guardada";
    aoMudar(fim);
    return fim;
  } catch (erro) {
    aoFalhar?.(erro);
    aoMudar("falhou");
    return "falhou";
  }
}

export const textoDaGuardada = "Guardada neste aparelho. Envio quando a conexão voltar.";
// o mesmo aviso para o que não é crítica nem memória (filme na lista, saga, episódio)
export const guardadoNoAparelho = "Guardado neste aparelho, sobe quando a conexão voltar";

// o que o botão diz em cada estado; fora deles, volta ao texto normal
export function rotuloDoEnvio(estado, parceiro, padrao = "") {
  if (estado === "enviando") return "Enviando…";
  if (estado === "chegou") return parceiro ? `Chegou para ${parceiro} ✓` : "Salva ✓";
  if (estado === "guardada") return "Guardada neste aparelho";
  return padrao;
}

// A barra "Enviando sua crítica…" só aparece se o envio demora (a maioria sai num
// instante) e, quando termina, mostra "Enviado ✓" por um tempo antes de sumir.
// Eventos: "demorou" (há escrita esperando há tempo), "limpo" (nada esperando), "fim" (acabou o "Enviado").
export function faseDaBarra(fase, evento) {
  if (evento === "demorou") return "enviando";
  if (evento === "limpo") return fase === "enviando" ? "enviado" : fase;
  if (evento === "fim") return fase === "enviado" ? null : fase;
  return fase;
}
