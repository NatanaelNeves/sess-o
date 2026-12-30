// Cada figura do kit em uma receita do Claqui: [humor, gesto, segundos do gesto, só a cabeça].
// Os nomes são os mesmos do kit antigo (public/assets/kit), por isso nenhuma tela precisa mudar.
export const RECEITAS = {
  abracando_coracao: ["apaixonada", "ama", 0.8], acenando: ["feliz", "acena", 0.75], animado: ["animada"], apaixonado: ["apaixonada"],
  aplaudindo: ["feliz", "festeja", 0.72], apontando: ["apontando"], bravo_fofo: ["brava"], camera: ["curiosa"], celular: ["curiosa"],
  chorando_emocao: ["triste"], claquete: ["feliz", "corta", 0.55], confuso: ["confusa"], correndo: ["feliz", "pula", 0.62], curioso: ["curiosa"],
  deitado: ["dormindo"], dormindo: ["dormindo"], em_pe: ["feliz"], entrando_canto: ["segredo"], escondido_cortina: ["timida", "encolhe", 1.6],
  espiando: ["curiosa"], estado_bem_vindo: ["feliz", "acena", 0.75], estado_erro: ["confusa"], estado_offline: ["sonolenta"], estado_tela_vazia: ["esperando"],
  feliz: ["feliz"], interacao_botao: ["feliz", "joia", 0.7], interacao_bottom_sheet: ["esperando"], interacao_card: ["apontando"], interacao_medalha: ["orgulhosa"],
  interacao_modal: ["feliz"], interacao_notificacao: ["feliz", "acena", 0.75], interacao_roleta: ["animada"], interacao_tooltip: ["apontando"],
  momento_100_filmes: ["animada", "festeja", 0.72], momento_365_dias: ["apaixonada"], momento_conquista: ["orgulhosa"], momento_retrospectiva: ["pipoca"],
  muito_feliz: ["rindo"], notebook: ["pensativa"], orgulhoso: ["orgulhosa"], pensativo: ["pensativa"], piscando: ["feliz", "pisca", 0.6],
  plaquinha_cinema: ["feliz", "joia", 0.7], projetando_luz: ["feliz", "corta", 0.55], pulando: ["feliz", "pula", 0.62],
  reacao_batendo_palmas: ["feliz", "festeja", 0.72], reacao_bocejando: ["feliz", "boceja", 1.2], reacao_brilho: ["animada"], reacao_comemorando: ["animada", "festeja", 0.72],
  reacao_confete: ["animada", "festeja", 0.72], reacao_coracao: ["apaixonada", "ama", 0.8], reacao_dancando: ["animada"], reacao_esperando: ["esperando"],
  reacao_estrelas: ["surpresa"], reacao_fogos: ["animada", "festeja", 0.72], reacao_pipoca_voando: ["pipoca"], reacao_polegar_baixo: ["triste"],
  reacao_polegar_cima: ["feliz", "joia", 0.7], rindo: ["rindo"], saindo_tela: ["feliz", "acena", 0.75], segurando_estrela: ["orgulhosa"],
  segurando_pipoca: ["pipoca"], sentado: ["esperando"], surpreso: ["surpresa"], triste: ["triste"], vergonha: ["timida", "encolhe", 1.6],
  ui_avatar: ["feliz", null, 0, true], ui_cabeca_feliz: ["feliz", null, 0, true], ui_cabeca_neutra: ["esperando", null, 0, true],
  ui_cabeca_sorrindo: ["rindo", null, 0, true], ui_cabeca_triste: ["triste", null, 0, true], ui_icone_redondo: ["feliz", null, 0, true],
  ui_silhueta: ["feliz"], ui_simplificado: ["feliz", null, 0, true],
};

// A foto sai em 640 px. O recorte normal vai de (64, 100) a (576, 612): o Claqui ao vivo usa o mesmo enquadramento.
export const FOTO = 640, QUADRO = { x: 64, y: 100, lado: 512 }, CHAO = 612;

// onde o desenho começa e termina, numa cópia pequena da foto (rápido até em celular simples)
export const limites = (img, ate) => {
  const n = 128, k = FOTO / n, c = document.createElement("canvas"); c.width = c.height = n;
  const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0, n, n);
  const d = g.getImageData(0, 0, n, n).data; let x0 = n, x1 = 0, y0 = n;
  for (let y = 0; y < ate / k; y++) for (let x = 0; x < n; x++) if (d[(y * n + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); }
  return { x0: x0 * k, x1: (x1 + 1) * k, y0: y0 * k };
};

/** O filme da figura (filmes.js): receitas iguais dividem o mesmo arquivo. As que são só a cabeça ficam paradas, são ícones. */
export const nomeDoFilme = pose => { const r = RECEITAS[pose]; return r && !r[3] ? [r[0], r[1]].filter(Boolean).join("-") : null; };

/** Coloca o Claqui na pose e devolve um canvas quadrado com fundo transparente. */
export async function retratar(claqui, nome, lado = 512) {
  const [humor, gesto, tempo = 0, cabeca] = RECEITAS[nome] || RECEITAS.feliz, ator = claqui._ator;
  ator.para(); claqui.humor(humor); ator.assenta(humor === "pipoca" ? 0.9 : 1);
  if (gesto) { ator.faz(gesto); for (let i = 0; i < tempo * 60; i++) ator.passo(1 / 60); }
  const img = new Image(); img.src = claqui.foto(FOTO); await img.decode(); ator.para();
  let { x, y, lado: s } = QUADRO;
  if (cabeca) { const b = limites(img, 440); s = Math.max(b.x1 - b.x0, 452 - b.y0) + 16; x = (b.x0 + b.x1) / 2 - s / 2; y = b.y0 - 8; }
  else { const topo = limites(img, FOTO).y0 - 6; if (topo < y) { s = CHAO - topo; x = 320 - s / 2; y = topo; } }   // pulo ou chapéu alto: abre o quadro
  const c = document.createElement("canvas"); c.width = c.height = lado;
  const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(img, x, y, s, s, 0, 0, lado, lado);
  return c;
}
