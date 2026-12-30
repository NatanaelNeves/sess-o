// Peças feitas aqui, somadas às que vêm no claqui.mjs. Aquele arquivo é gerado e não se edita; como ele
// lê as roupas dos próprios catálogos exportados, basta acrescentar as nossas antes de criar o Claqui.
// Tudo é repintura de peças que já existem: nenhum modelo novo, nenhum arquivo a mais.

const CREME = "#fff1d6", OURO = "#eda92b", OURO_ESCURO = "#a86a12", VERMELHO = "#c91f33";
const tingir = (grupo, de, para) => grupo.traverse(o => { if (o.material?.color?.getHexString() === de) o.material.color.set(para); });

// o casaco creme com a faixa de inauguração atravessada (o meio do peito fica em x = 512 de 1024)
const casaco = g => {
  g.fillStyle = CREME; g.fillRect(0, 0, 1024, 512);
  g.strokeStyle = "rgba(120,70,20,.28)"; g.lineWidth = 6;
  g.beginPath(); g.moveTo(512, 0); g.lineTo(512, 512); g.stroke();
  for (const [largura, cor] of [[150, OURO], [112, VERMELHO]]) {
    g.strokeStyle = cor; g.lineWidth = largura;
    g.beginPath(); g.moveTo(300, -60); g.lineTo(760, 560); g.stroke();
  }
  g.fillStyle = OURO; g.fillRect(0, 474, 1024, 38);
};
const ombreiras = g => { g.fillStyle = CREME; g.fillRect(0, 0, 256, 256); g.fillStyle = OURO; g.fillRect(0, 0, 256, 34); g.fillRect(0, 214, 256, 42); };

/** Soma as nossas peças ao módulo (uma vez só) e devolve o próprio módulo. */
export function somarPecasDaCasa(m) {
  if (m.ROUPAS.estreia) return m;
  m.ROUPAS.estreia = {
    nome: "Faixa da estreia",
    f(c) {
      m.ROUPAS.gala.f(c);                       // a gravata-borboleta e o broche vêm do smoking
      tingir(c.ex.corpo, "e01e37", OURO);
      c.pinta({ torso: casaco, manga: ombreiras, calca: "#7a1622", luva: "#fffaf0", sapato: OURO_ESCURO });
    },
  };
  m.HASTES.estreia = ["Primeira fila", OURO, "#fffaf0"];
  m.CHAPEUS.estreia = ["Cartola dourada", grupo => { m.CHAPEUS.cartola[1](grupo); tingir(grupo, "231a2e", OURO); }];
  m.CONJUNTOS.estreia = ["Primeira fila", "estreia", "estreia", "quente", "estreia", "nada", "nada"];
  return m;
}
