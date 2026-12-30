/* eslint-disable react-refresh/only-export-components */
// Lumi — the Sessão mascot kit (V3 identity).
// Assets live in /public/assets/kit as flat <name>.png files.
// Reference by semantic name via the <Lumi> component or LUMI map.

import { useRetrato } from "./ui/claqui/retratos.js";
import LumiEmCena from "./ui/cena/LumiEmCena.jsx";

export const KIT = "/assets/kit/claqui";   // o kit do Lumi continua em /assets/kit: voltar é trocar esta linha

// Semantic name -> file basename. Names mirror the V3 design canvas.
export const LUMI = {
  // estados & momentos
  welcome:        "estado_bem_vindo",
  empty:          "estado_tela_vazia",
  offline:        "estado_offline",
  error:          "estado_erro",
  milestone100:   "momento_100_filmes",
  milestone365:   "momento_365_dias",
  achievement:    "momento_conquista",
  retrospective:  "momento_retrospectiva",

  // poses
  waving:         "acenando",
  hugHeart:       "abracando_coracao",
  pointing:       "apontando",
  clapper:        "claquete",
  projector:      "projetando_luz",
  peeking:        "espiando",
  sitting:        "sentado",
  holdingPopcorn: "segurando_pipoca",
  holdingStar:    "segurando_estrela",
  cinemaSign:     "plaquinha_cinema",
  laptop:         "notebook",
  hiddenCurtain:  "escondido_cortina",

  // reações
  popcornFlying:  "reacao_pipoca_voando",
  confetti:       "reacao_confete",
  fireworks:      "reacao_fogos",
  celebrating:    "reacao_comemorando",
  clappingHands:  "reacao_batendo_palmas",
  hearts:         "reacao_coracao",
  sparkle:        "reacao_brilho",
  stars:          "reacao_estrelas",
  waiting:        "reacao_esperando",
  thumbsUp:       "reacao_polegar_cima",

  // expressões
  happy:          "feliz",
  veryHappy:      "muito_feliz",
  inLove:         "apaixonado",
  proud:          "orgulhoso",
  sad:            "triste",
  thinking:       "pensativo",
  winking:        "piscando",
  surprised:      "surpreso",

  // microinterações
  notification:   "interacao_notificacao",
  medal:          "interacao_medalha",
  roulette:       "interacao_roleta",
  tooltip:        "interacao_tooltip",
  bottomSheet:    "interacao_bottom_sheet",

  // ui heads / avatar
  avatar:         "ui_avatar",
  headHappy:      "ui_cabeca_feliz",
  headSmiling:    "ui_cabeca_sorrindo",
  headNeutral:    "ui_cabeca_neutra",
  headSad:        "ui_cabeca_triste",
};

// .webp é gerado a partir dos .png por `npm run lumi:webp` (~6x mais leve)
export const lumiSrc = name => `${KIT}/${LUMI[name] || name}.webp`;

/**
 * <Lumi name="welcome" size={200} breathe />
 * - name: semantic key from LUMI (or a raw basename)
 * - size: width in px (height auto)
 * - breathe / float: idle micro-animations
 * - parado: a figura grande (GRANDE px ou mais) aparece em 3D, ao vivo; com isto fica o filme da pose
 * - glow: soft golden aura behind Lumi
 */
const GRANDE = 120;
export const Lumi = ({
  name,
  size = 160,
  breathe = false,
  float = false,
  glow = false,
  alt = "Claqui",
  className = "",
  style = {},
  parado = false,
  ...rest
}) => {
  const cls = [
    "lumi",
    breathe && "lumi--breathe",
    float && "lumi--float",
    glow && "lumi--glow",
    className,
  ].filter(Boolean).join(" ");
  const aoVivo = !parado && size >= GRANDE;
  const src = useRetrato(name, { parado: aoVivo });
  if (aoVivo) return <span className={cls.replace("lumi--breathe", "")} role="img" aria-label={alt} style={{ width: size, height: size, filter: "none", ...style }}><LumiEmCena pose={name}/></span>;
  return (
    <img
      src={src}
      alt={alt}
      className={cls}
      style={{ width: size, height: "auto", ...style }}
      draggable={false}
      {...rest}
    />
  );
};

export default Lumi;
