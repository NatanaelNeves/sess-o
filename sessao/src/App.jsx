import { useState, useEffect, useRef, useMemo, useContext, Component, Fragment } from "react";
import { createPortal } from "react-dom";
import { useCallback } from "react";
import { auth, db } from "./firebase";
import { TMDB_IMG, TMDB_BG, tmdbRequest, tmdbCached } from "./tmdb.js";
import { isNativeApp, canSignInWithApple, nativeGoogleSignIn, nativeAppleSignIn, nativeReauth, nativeSignOut } from "./nativeAuth.js";
import { version as appVersion } from "../package.json";
import { authErrorMessage, hasPassword, reauthWithPassword, sendReset, signInWithEmail, signUpWithEmail, validateEmailForm, MIN_PASSWORD } from "./emailAuth.js";
import { askReminderPermission, hapticMedium, hapticSelect, hapticSuccess, hapticTap, listenForActions, reminderPermission, remindersAvailable, syncReminders } from "./nativeDevice.js";
import { relationshipLine, sessaoDaysLine, daysOnSessao, monthYear, proximoMesversario, mesversarioLine } from "./coupleDates.js";
import { SUPPORT_EMAIL, canShareText, openSitePage, publicOrigin, saveImage, saveTextFile, shareImage, shareText } from "./nativeShare.js";
import {
  onAuthStateChanged, signInWithPopup, signInWithRedirect, getRedirectResult,
  signOut, deleteUser, reauthenticateWithPopup, GoogleAuthProvider,
} from "firebase/auth";
import {
  collection, doc, addDoc, setDoc, updateDoc, deleteDoc, deleteField,
  onSnapshot, query, where, getDocs, getDoc, writeBatch, FieldPath, enableNetwork, disableNetwork,
} from "firebase/firestore";
import { toPng } from "html-to-image";
import "./App.css";
import { Lumi, lumiSrc } from "./lumi.jsx";
import { Cabine, Tela, Canhotos, Parede } from "./ui/Cabine.jsx";
import { homeLumi } from "./ui/lumiMood.js";
import LumiCompanion from "./ui/LumiCompanion.jsx";
import Programacao from "./ui/Programacao.jsx";
import Match from "./ui/Match.jsx";
import Adivinha from "./ui/Adivinha.jsx";
import Escolher, { FaixaEscolher } from "./ui/Escolher.jsx";
import Roleta from "./ui/Roleta.jsx";
import Entrada from "./ui/Entrada.jsx";
import { itemDaLista, querendoJuntos } from "./recs/paraLista.js";
import Streamings from "./ui/Streamings.jsx";
import NotaDoCasal from "./ui/NotaDoCasal.jsx";
import useBackClose from "./ui/useBackClose.js";
import { useTravaRolagem, useTecladoVisivel } from "./ui/useJanela.js";
import useRevelar from "./ui/useRevelar.js";
import useVoltarDeslizando from "./ui/useVoltarDeslizando.js";
import useAbas from "./ui/useAbas.js";
import Gaveta from "./ui/Gaveta.jsx";
import useDesktop from "./ui/useDesktop.js";
import { ehDesktop, ordenarAbas } from "./ui/desktop.js";
import Avisos from "./ui/Avisos.jsx";
import useAvisos from "./ui/useAvisos.js";
import "./ui/telas.css";
import "./ui/estrelas.css";
import NotaExterna from "./ui/NotaExterna.jsx";
import "./ui/identity.css";
import "./ui/nativo.css";
import "./ui/desktop.css"; // por último: as regras de ≥ 1024 px vencem as do celular
import { buildReviewPayload, canWriteReview } from "./reviewPermissions.js";
import { getPhotoUploadErrorMessage, resolvePhotoUploadCoupleId } from "./photoUpload";
import { generateInviteCode, normalizeInviteCode, isInviteCodeValid, INVITE_CODE_LENGTH } from "./inviteCode.js";
import { chunkItems } from "./accountDeletion.js";
import { MEDIA_CASAL, notaEstrelas, estrelasDaNota, estrelasEmTexto, passoDaNota, textoDaNota, valorDaPosicao, notaExterna, textoNotaExterna } from "./estrelas.js";
import { acompanharEnvio, esperarServidor, rotuloDoEnvio, textoDaGuardada } from "./gravacao.js";
import { PendentesCtx, useFaseDaBarra } from "./ui/envio.js";
import BarraEnvio from "./ui/BarraEnvio.jsx";
import { anosDaRetrospectiva, deveOferecerSurpresa, temporadaDoWrapped } from "./retrospectiva.js";
import { membrosDoCasal, notasParaTela, notasParaBanco, camposDaMinhaNota, notasParaMigrar, semMinhasNotas, tenhoNota } from "./notas.js";
import { quemQuerParaTela, camposDeQuemQuer, listaParaMigrar } from "./quemQuer.js";
import { leaveKind, leaveUpdate, stayingName, loadErrorMessage } from "./coupleLeave.js";
import { dataCurta, capitalizarGenero, generosEmTexto } from "./formatos.js";
import { albumKinds, compressPhotoToDataUrl, loadAlbum, newAlbumId, removePhoto, savePhoto } from "./photoAlbum";

const coupleLabel = couple => [couple?.name1, couple?.name2].filter(Boolean).join(" & ");

// marcas por diário guardadas no aparelho:
//   solo     — a pessoa já escolheu "começar enquanto espero" (a tela de convite não volta)
//   pareado  — este aparelho já viu o diário com as duas pessoas (se uma sair, avisamos
//              em vez de mostrar "Diário criado!")
const flagKey = (name, coupleId) => `sessao-${name}-${coupleId}`;
const readFlag = (name, coupleId) => {
  try { return !!coupleId && localStorage.getItem(flagKey(name, coupleId)) === "1"; } catch { return false; }
};
const writeFlag = (name, coupleId, on) => {
  try {
    if (on) localStorage.setItem(flagKey(name, coupleId), "1");
    else localStorage.removeItem(flagKey(name, coupleId));
  } catch { /* sem storage: a marca só não persiste */ }
};
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;",
})[char]);

// image.tmdb.org não envia cabeçalhos CORS, então imagens carregadas
// diretamente dele "sujam" o canvas e impedem exportar o PNG do card.
// Passamos pelo wsrv.nl, que re-serve a imagem com Access-Control-Allow-Origin: *.
const withCorsProxy = url => `https://wsrv.nl/?url=${encodeURIComponent(url)}`;

// quebra texto em até `maxLines`, truncando a última linha com reticências se sobrar conteúdo
const wrapLines = (ctx, text, maxWidth, maxLines = 2) => {
  const words = (text || "").split(" ");
  const lines = [];
  let cur = "";
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(t).width > maxWidth && cur) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    let last = lines[maxLines - 1];
    while (ctx.measureText(`${last}…`).width > maxWidth && last.length > 1) last = last.slice(0, -1);
    lines[maxLines - 1] = `${last}…`;
  }
  return lines;
};

// cor média do pôster, usada para tingir o glow de fundo com as cores do próprio filme
const sampleAverageColor = img => {
  try {
    const sw = 24, sh = 24;
    const c = document.createElement("canvas");
    c.width = sw; c.height = sh;
    const cctx = c.getContext("2d");
    cctx.drawImage(img, 0, 0, sw, sh);
    const { data } = cctx.getImageData(0, 0, sw, sh);
    let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 32) continue;
      r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
    }
    if (!n) return null;
    r = Math.round(r / n); g = Math.round(g / n); b = Math.round(b / n);
    const max = Math.max(r, g, b) || 1;
    const boost = v => Math.min(255, Math.round(v + (max - v) * 0.35));
    return `${boost(r)},${boost(g)},${boost(b)}`;
  } catch {
    return null;
  }
};

// textura de granulação cinematográfica (opacidade por pixel varia — grão de filme, não ruído digital uniforme)
const buildGrainPattern = ctx => {
  const size = 128;
  const c = document.createElement("canvas");
  c.width = size; c.height = size;
  const cctx = c.getContext("2d");
  const imgData = cctx.createImageData(size, size);
  for (let i = 0; i < imgData.data.length; i += 4) {
    const v = Math.random() * 255;
    imgData.data[i] = v; imgData.data[i + 1] = v; imgData.data[i + 2] = v;
    imgData.data[i + 3] = 4 + Math.random() * 16;
  }
  cctx.putImageData(imgData, 0, 0);
  return ctx.createPattern(c, "repeat");
};

// pequena partícula em brilho (micro-detalhe discreto no fundo)
const drawSparkle = (ctx, x, y, size, alpha, color = "232,184,75") => {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alpha;
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, size);
  grad.addColorStop(0, `rgba(${color},0.9)`);
  grad.addColorStop(1, `rgba(${color},0)`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, -size); ctx.lineTo(size * 0.22, -size * 0.22);
  ctx.lineTo(size, 0); ctx.lineTo(size * 0.22, size * 0.22);
  ctx.lineTo(0, size); ctx.lineTo(-size * 0.22, size * 0.22);
  ctx.lineTo(-size, 0); ctx.lineTo(-size * 0.22, -size * 0.22);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
};

// Compartilhar como arte — card colecionável do canvas v4
// hierarquia: pôster → nota → título → info especial → casal → data → marca Sessão
async function generateSharePng(entry, users, format, specialInfo = null) {
  await document.fonts.ready;
  const isStory = format === "story";
  const W = 1080, H = isStory ? 1920 : 1080;
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d");

  const tryLoad = async url => {
    if (!url) return null;

    const loadImage = src => new Promise(resolve => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });

    try {
      const response = await fetch(url, { mode: "cors" });
      if (!response.ok) return null;
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const image = await loadImage(objectUrl);
      URL.revokeObjectURL(objectUrl);
      if (image) return image;
    } catch {
      // fallback abaixo
    }

    return await loadImage(url);
  };

  const ratings = users.map(u => entry.reviews?.[u]?.rating || 0).filter(Boolean);
  const hasRating = ratings.length > 0;
  const avg = hasRating ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0;
  const starsFilled = Math.round(avg * 2) / 2; // de meia em meia estrela
  // Lumi ganha personalidade conforme o contexto: comemora um 10, se assusta no terror,
  // abraça um coração no romance, segura pipoca no cinema ou aponta pra nota por padrão
  const genresLower = (entry.genres || []).map(g => g.toLowerCase());
  const isHorror = genresLower.some(g => g.includes("terror") || g.includes("horror"));
  const isRomance = genresLower.some(g => g.includes("romance"));
  const lumiPose = starsFilled >= 5 ? "reacao_comemorando"
    : entry.where === "cinema" ? "segurando_pipoca"
    : isHorror ? "surpreso"
    : isRomance ? "abracando_coracao"
    : "apontando";

  const posterUrl = entry.poster ? withCorsProxy(`${TMDB_IMG}${entry.poster}`) : null;
  const backdropUrl = entry.backdrop ? withCorsProxy(`${TMDB_BG}${entry.backdrop}`) : null;
  const [poster, backdropImage, lumiImg] = await Promise.all([
    tryLoad(posterUrl),
    tryLoad(backdropUrl),
    tryLoad(`/assets/kit/${lumiPose}.png`),
  ]);
  const coverImage = poster || backdropImage;
  const glow = (coverImage && sampleAverageColor(coverImage)) || "201,153,58";

  const rr = (x, y, w, h, r) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r); ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h); ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r); ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  };

  // ---------- dimensões por formato (pôster ~20% maior que o design anterior) ----------
  const cw = isStory ? 780 : 760;
  const padX = isStory ? 74 : 60;
  const ph = Math.round((isStory ? 520 : 380) * 1.2);
  const pw = Math.round(ph * 2 / 3);
  const posterRadius = isStory ? 46 : 36;

  const titleFs = isStory ? 82 : 58;
  const ratingFs = isStory ? 130 : 98;
  const badgeFs = isStory ? 25 : 19;
  const coupleLabelFs = isStory ? 22 : 16;
  const coupleFs = isStory ? 34 : 22;
  const dateFs = isStory ? 25 : 17;

  const padTop          = isStory ? 104 : 34;
  const gapPosterRating = isStory ? 60 : 20;
  const ratingBlockH    = hasRating ? (isStory ? 224 : 168) : 0;
  const gapRatingTitle  = hasRating ? (isStory ? 28 : 10) : (isStory ? 24 : 10);
  const titleLineH      = Math.round(titleFs * (isStory ? 1.1 : 1.08));
  const gapTitleBadge   = isStory ? 34 : 14;
  const gapTitleCouple  = isStory ? 38 : 16;
  const badgeH          = isStory ? 40 : 28;
  const gapBadgeCouple  = isStory ? 38 : 16;
  const coupleLineH     = isStory ? 80 : 52;
  const gapCoupleDate   = isStory ? 14 : 8;
  const dateLineH       = isStory ? 30 : 20;
  const gapDateBrand    = isStory ? 44 : 18;
  const brandH          = isStory ? 98 : 30;
  const padBottom       = isStory ? 60 : 24;

  // ---------- fase 1: mede o título e monta a lista de blocos (dimensiona o card ao conteúdo real) ----------
  ctx.font = `600 ${titleFs}px 'Cormorant Garamond', Georgia, serif`;
  const titleLines = wrapLines(ctx, entry.title, cw - padX * 2, 2);

  const dateLabel = entry.date
    ? dataCurta(entry.date, { ano: true })
    : "";

  const steps = [["padTop", padTop], ["poster", ph], ["gap", gapPosterRating]];
  if (hasRating) steps.push(["rating", ratingBlockH]);
  steps.push(["gap", gapRatingTitle]);
  steps.push(["title", titleLines.length * titleLineH]);
  if (specialInfo) steps.push(["gap", gapTitleBadge], ["badge", badgeH], ["gap", gapBadgeCouple]);
  else steps.push(["gap", gapTitleCouple]);
  steps.push(["couple", coupleLineH]);
  if (dateLabel) steps.push(["gap", gapCoupleDate], ["date", dateLineH]);
  steps.push(["gap", gapDateBrand], ["brand", brandH], ["padBottom", padBottom]);

  const ch = steps.reduce((s, [, h]) => s + h, 0);
  const cx0 = (W - cw) / 2, cy0 = (H - ch) / 2;
  const radius = isStory ? 84 : 70;
  const posterTop = cy0 + padTop;
  const posterCenterY = posterTop + ph / 2;

  // ---------- fundo: gradiente profundo + glow com as cores do pôster + vinheta + granulação ----------
  ctx.fillStyle = "#0a0714";
  ctx.fillRect(0, 0, W, H);

  // halo ambiente, cobrindo o card inteiro
  const bgGlow = ctx.createRadialGradient(W / 2, posterCenterY, 40, W / 2, posterCenterY, Math.max(W, H) * 0.62);
  bgGlow.addColorStop(0, `rgba(${glow},0.34)`);
  bgGlow.addColorStop(0.5, `rgba(${glow},0.13)`);
  bgGlow.addColorStop(1, "rgba(10,7,20,0)");
  ctx.fillStyle = bgGlow;
  ctx.fillRect(0, 0, W, H);

  // halo concentrado exatamente atrás do pôster — faz a arte "flutuar"
  const posterHalo = ctx.createRadialGradient(W / 2, posterCenterY, ph * 0.2, W / 2, posterCenterY, Math.max(pw, ph) * 0.85);
  posterHalo.addColorStop(0, `rgba(${glow},0.4)`);
  posterHalo.addColorStop(1, `rgba(${glow},0)`);
  ctx.fillStyle = posterHalo;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = buildGrainPattern(ctx);
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  const vignette = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.34, W / 2, H / 2, Math.max(W, H) * 0.74);
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, "rgba(0,0,0,0.42)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);

  // partículas discretas ao redor do card
  [[cx0 - 54, cy0 + ch * 0.16, 9], [cx0 + cw + 46, cy0 + ch * 0.3, 7],
    [cx0 - 36, cy0 + ch * 0.74, 6], [cx0 + cw + 58, cy0 + ch * 0.86, 8],
    [W / 2 - cw * 0.32, cy0 - 34, 6], [W / 2 + cw * 0.28, cy0 + ch + 30, 7]]
    .forEach(([sx, sy, size], i) => {
      if (sx < 10 || sx > W - 10 || sy < 10 || sy > H - 10) return;
      drawSparkle(ctx, sx, sy, isStory ? size : size * 0.75, 0.55 - (i % 3) * 0.12, glow);
    });

  // ---------- moldura: cantos generosos, glow suave e borda em gradiente dourado ----------
  // sombra do card — silhueta sólida só para projetar a sombra (o preenchimento real vem a seguir)
  ctx.save();
  rr(cx0, cy0, cw, ch, radius);
  ctx.fillStyle = "#0c0810";
  ctx.shadowColor = "rgba(0,0,0,0.65)"; ctx.shadowBlur = 100; ctx.shadowOffsetY = 46;
  ctx.fill();
  ctx.restore();

  // preenchimento real do card: a própria arte do pôster, borrada e escurecida — como uma peça de divulgação
  ctx.save();
  rr(cx0, cy0, cw, ch, radius);
  ctx.clip();
  if (coverImage) {
    ctx.filter = "blur(46px) saturate(1.5) brightness(1.05)";
    const cs = Math.max(cw / coverImage.naturalWidth, ch / coverImage.naturalHeight) * 1.3;
    ctx.drawImage(coverImage,
      cx0 + (cw - coverImage.naturalWidth * cs) / 2, cy0 + (ch - coverImage.naturalHeight * cs) / 2,
      coverImage.naturalWidth * cs, coverImage.naturalHeight * cs);
    ctx.filter = "none";
  } else {
    ctx.fillStyle = "#160f1e";
    ctx.fillRect(cx0, cy0, cw, ch);
  }
  const cardFill = ctx.createLinearGradient(cx0, cy0, cx0 + cw * 0.5, cy0 + ch);
  cardFill.addColorStop(0, "rgba(26,19,34,0.6)");
  cardFill.addColorStop(0.55, "rgba(16,11,23,0.78)");
  cardFill.addColorStop(1, "rgba(7,5,12,0.92)");
  ctx.fillStyle = cardFill;
  ctx.fillRect(cx0, cy0, cw, ch);
  ctx.restore();

  // brilho dourado extremamente sutil ao longo da moldura, antes da borda nítida
  ctx.save();
  rr(cx0, cy0, cw, ch, radius);
  ctx.shadowColor = `rgba(245,214,140,0.5)`;
  ctx.shadowBlur = isStory ? 26 : 20;
  ctx.strokeStyle = "rgba(245,214,140,0.3)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  rr(cx0, cy0, cw, ch, radius);
  const borderGrad = ctx.createLinearGradient(cx0, cy0, cx0 + cw, cy0 + ch);
  borderGrad.addColorStop(0, "rgba(245,214,140,0.9)");
  borderGrad.addColorStop(0.5, "rgba(201,153,58,0.5)");
  borderGrad.addColorStop(1, "rgba(245,214,140,0.9)");
  ctx.strokeStyle = borderGrad;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // moldura interna fina — acabamento de "edição de colecionador"
  rr(cx0 + 14, cy0 + 14, cw - 28, ch - 28, Math.max(radius - 14, 8));
  ctx.strokeStyle = "rgba(245,214,140,0.16)";
  ctx.lineWidth = 1;
  ctx.stroke();

  // ---------- fase 2: desenha o conteúdo seguindo os mesmos blocos da medição ----------
  ctx.textAlign = "center";
  let cursor = 0;
  const advance = h => { const top = cy0 + cursor; cursor += h; return top; };

  for (const [label, h] of steps) {
    if (label === "gap" || label === "padTop" || label === "padBottom") { cursor += h; continue; }

    if (label === "poster") {
      const top = advance(h);
      const px = W / 2 - pw / 2;

      // leve tilt de 1.4° — profundidade quase imperceptível, sem parecer um recorte reto
      const tiltCx = px + pw / 2, tiltCy = top + ph / 2;
      ctx.save();
      ctx.translate(tiltCx, tiltCy);
      ctx.rotate((1.4 * Math.PI) / 180);
      ctx.translate(-tiltCx, -tiltCy);

      ctx.save();
      rr(px, top, pw, ph, posterRadius);
      ctx.shadowColor = "rgba(0,0,0,0.8)"; ctx.shadowBlur = 90; ctx.shadowOffsetY = 44;
      ctx.fillStyle = "#2a1810";
      ctx.fill();
      ctx.restore();

      if (coverImage) {
        ctx.save();
        rr(px, top, pw, ph, posterRadius);
        ctx.clip();
        const s = Math.max(pw / coverImage.naturalWidth, ph / coverImage.naturalHeight);
        ctx.drawImage(coverImage,
          px + (pw - coverImage.naturalWidth * s) / 2, top + (ph - coverImage.naturalHeight * s) / 2,
          coverImage.naturalWidth * s, coverImage.naturalHeight * s);
        ctx.restore();
        rr(px, top, pw, ph, posterRadius);
        ctx.strokeStyle = "rgba(255,255,255,0.14)"; ctx.lineWidth = 1.5;
        ctx.stroke();
      } else {
        ctx.save();
        rr(px, top, pw, ph, posterRadius);
        ctx.fillStyle = "rgba(255,255,255,0.06)";
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = "rgba(255,255,255,0.55)";
        ctx.font = `600 ${isStory ? 36 : 28}px 'Inter', Arial, sans-serif`;
        ctx.fillText("SEM IMAGEM", W / 2, top + ph / 2 + 12);
      }

      // highlight sutil no canto superior — dá sensação de profundidade/vidro ao pôster
      ctx.save();
      rr(px, top, pw, ph, posterRadius);
      ctx.clip();
      const sheen = ctx.createLinearGradient(px, top, px + pw * 0.65, top + ph * 0.45);
      sheen.addColorStop(0, "rgba(255,255,255,0.16)");
      sheen.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = sheen;
      ctx.fillRect(px, top, pw, ph);
      ctx.restore();

      ctx.restore(); // desfaz o tilt
      continue;
    }

    if (label === "rating") {
      const top = advance(h);
      const starSize = isStory ? 30 : 20;
      const starGap = isStory ? 6 : 4;
      ctx.font = `${starSize}px Arial, sans-serif`;
      const glyphW = ctx.measureText("★").width;
      const rowW = glyphW * 5 + starGap * 4;
      ctx.textAlign = "left";
      let sx = W / 2 - rowW / 2;
      const starY = top + starSize;
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = i < starsFilled - 0.5 ? "#e8b84b" : "rgba(255,255,255,0.16)";
        ctx.fillText("★", sx, starY);
        if (starsFilled === i + 0.5) {
          // meia estrela: só a metade esquerda em dourado
          ctx.save();
          ctx.beginPath();
          ctx.rect(sx, starY - starSize, glyphW / 2, starSize * 1.3);
          ctx.clip();
          ctx.fillStyle = "#e8b84b";
          ctx.fillText("★", sx, starY);
          ctx.restore();
        }
        sx += glyphW + starGap;
      }
      ctx.textAlign = "center";

      ctx.font = `700 ${ratingFs}px 'Inter', Arial, sans-serif`;
      const numText = notaEstrelas(avg, MEDIA_CASAL);
      const numW = ctx.measureText(numText).width;
      const numY = starY + (isStory ? 26 : 18) + ratingFs * 0.82;
      const numGrad = ctx.createLinearGradient(0, numY - ratingFs, 0, numY + 8);
      numGrad.addColorStop(0, "#f5d68c");
      numGrad.addColorStop(1, "#c9993a");
      ctx.fillStyle = numGrad;
      ctx.fillText(numText, W / 2, numY);

      ctx.font = `700 ${isStory ? 18 : 13}px 'Inter', Arial, sans-serif`;
      ctx.letterSpacing = isStory ? "4px" : "3px";
      ctx.fillStyle = "rgba(232,184,75,0.65)";
      ctx.fillText("NOTA DO CASAL", W / 2, numY + (isStory ? 34 : 24));
      ctx.letterSpacing = "0px";

      // Lumi como detalhe ao lado da nota — comenta o resultado sem cobrir o pôster
      if (lumiImg) {
        const ms = isStory ? 88 : 66;
        const lx = W / 2 + numW / 2 + ms * 0.56;
        const ly = numY - ratingFs * 0.42;
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate((-8 * Math.PI) / 180);
        ctx.shadowColor = "rgba(0,0,0,0.4)"; ctx.shadowBlur = 14; ctx.shadowOffsetY = 6;
        ctx.drawImage(lumiImg, -ms / 2, -ms / 2, ms, ms);
        ctx.restore();
      }
      continue;
    }

    if (label === "title") {
      const top = advance(h);
      ctx.font = `600 ${titleFs}px 'Cormorant Garamond', Georgia, serif`;
      ctx.fillStyle = "#f5f1ea";
      titleLines.forEach((l, i) => ctx.fillText(l, W / 2, top + titleFs * 0.86 + i * titleLineH));
      continue;
    }

    if (label === "badge") {
      const top = advance(h);
      ctx.font = `700 ${badgeFs}px 'Inter', Arial, sans-serif`;
      ctx.letterSpacing = isStory ? "2px" : "1.5px";
      const text = `${specialInfo.emoji}  ${specialInfo.text.toUpperCase()}`;
      ctx.shadowColor = "rgba(232,184,75,0.4)"; ctx.shadowBlur = 16;
      ctx.fillStyle = "rgba(240,219,168,0.88)";
      ctx.fillText(text, W / 2, top + h * 0.7);
      ctx.shadowBlur = 0;
      ctx.letterSpacing = "0px";
      continue;
    }

    if (label === "couple") {
      const top = advance(h);
      const firstNames = users.map(u => (u || "").trim().split(/\s+/)[0]).filter(Boolean).join(" & ");

      ctx.font = `600 ${coupleLabelFs}px 'Inter', Arial, sans-serif`;
      ctx.letterSpacing = isStory ? "2.5px" : "2px";
      ctx.fillStyle = "rgba(255,255,255,0.38)";
      ctx.fillText("ASSISTIDO POR", W / 2, top + coupleLabelFs * 0.85);
      ctx.letterSpacing = "0px";

      ctx.font = `700 ${coupleFs}px 'Inter', Arial, sans-serif`;
      ctx.fillStyle = "#e9e5ee";
      const namesY = top + coupleLabelFs + (isStory ? 16 : 8) + coupleFs * 0.8;
      ctx.fillText(firstNames, W / 2, namesY);
      continue;
    }

    if (label === "date") {
      const top = advance(h);
      ctx.font = `500 ${dateFs}px 'Inter', Arial, sans-serif`;
      ctx.fillStyle = "rgba(255,255,255,0.4)";
      ctx.fillText(dateLabel, W / 2, top + dateFs * 0.8);
      continue;
    }

    if (label === "brand") {
      const top = advance(h);
      if (isStory) {
        // selo de marca: estrela · nome tracked · tagline — mais memorável, ainda discreto
        ctx.font = `600 22px 'Cormorant Garamond', Georgia, serif`;
        ctx.fillStyle = "rgba(232,184,75,0.6)";
        ctx.fillText("✦", W / 2, top + 22);

        ctx.font = `600 30px 'Cormorant Garamond', Georgia, serif`;
        ctx.letterSpacing = "6px";
        ctx.fillStyle = "rgba(240,219,168,0.9)";
        const nameY = top + 22 + 6 + 30 * 0.85;
        ctx.fillText("SESSÃO", W / 2, nameY);
        ctx.letterSpacing = "0px";

        ctx.font = `500 16px 'Inter', Arial, sans-serif`;
        ctx.fillStyle = "rgba(255,255,255,0.34)";
        ctx.fillText("o diário cinematográfico do casal", W / 2, nameY + 8 + 16 * 0.8);
      } else {
        ctx.font = `600 22px 'Cormorant Garamond', Georgia, serif`;
        ctx.letterSpacing = "3px";
        ctx.fillStyle = "rgba(232,184,75,0.7)";
        ctx.fillText("✦  SESSÃO  ✦", W / 2, top + h * 0.72);
        ctx.letterSpacing = "0px";
      }
      continue;
    }
  }

  try { return canvas.toDataURL("image/png"); }
  catch { return null; }
}

async function tmdbSearch(q) {
  const d = await tmdbRequest("/search/multi", { query: q, language: "pt-BR" });
  return (d.results||[]).filter(x=>x.media_type==="movie"||x.media_type==="tv").slice(0,8);
}

async function tmdbFetch(id, type) {
  const ep = type==="tv" ? "tv" : "movie";
  const d = await tmdbRequest(`/${ep}/${id}`, {
    language: "pt-BR",
    append_to_response: "credits,external_ids",
  });

  return {
    genres: (d.genres||[]).map(g=>g.name),
    runtime: type==="movie" ? (d.runtime||null) : (d.episode_run_time?.[0]||null),
    numberOfSeasons: type==="tv" ? (d.number_of_seasons||null) : null,
    // temporadas reais (sem "especiais" season 0) com contagem de episódios
    seasons: type==="tv"
      ? (d.seasons||[]).filter(s=>s.season_number>0).map(s=>({ season:s.season_number, episodeCount:s.episode_count, name:s.name }))
      : null,
    cast: (d.credits?.cast||[]).slice(0,5).map(c=>c.name),
    director: type!=="tv" ? ((d.credits?.crew||[]).find(c=>c.job==="Director")?.name||null) : null,
    imdbId: d.imdb_id||d.external_ids?.imdb_id||null,
    tmdbRating: d.vote_average ? d.vote_average.toFixed(1) : null,
    overview: d.overview||null,
    poster: d.poster_path||null,
    backdrop: d.backdrop_path||null,
    title: d.title||d.name,
    year: (d.release_date||d.first_air_date||"").slice(0,4),
    // saga/franquia (TMDB collection) — base do tracker de maratonas
    collection: (type==="movie" && d.belongs_to_collection)
      ? { id: d.belongs_to_collection.id, name: d.belongs_to_collection.name, poster: d.belongs_to_collection.poster_path||null }
      : null,
  };
}

// Coleção/saga da TMDB — só os filmes já lançados formam o "total" (denominador honesto)
async function tmdbCollection(id) {
  const d = await tmdbRequest(`/collection/${id}`, { language: "pt-BR" });
  const today = new Date().toISOString().slice(0, 10);
  const parts = (d.parts || [])
    .filter(p => p.release_date && p.release_date <= today)
    .sort((a, b) => (a.release_date || "").localeCompare(b.release_date || ""))
    .map(p => ({ id: p.id, title: p.title, poster: p.poster_path || null, year: (p.release_date || "").slice(0, 4) }));
  return { id, name: d.name, poster: d.poster_path || null, backdrop: d.backdrop_path || null, parts };
}

// Lista de temporadas (com contagem) — usada quando o registro antigo não tem `seasons`
async function tmdbSeasonsList(id) {
  const d = await tmdbRequest(`/tv/${id}`, { language: "pt-BR" });
  return (d.seasons||[])
    .filter(s=>s.season_number>0)
    .map(s=>({ season:s.season_number, episodeCount:s.episode_count, name:s.name }));
}

// Episódios reais de uma temporada
async function tmdbSeason(id, seasonNumber) {
  const d = await tmdbRequest(`/tv/${id}/season/${seasonNumber}`, { language: "pt-BR" });
  return (d.episodes||[]).map(e=>({
    season: e.season_number,
    episode: e.episode_number,
    name: e.name || `Episódio ${e.episode_number}`,
    airDate: e.air_date || null,
    still: e.still_path || null,
    overview: e.overview || null,
    runtime: e.runtime || null,
  }));
}

// Um episódio (s,e) foi assistido se está em qualquer ponto ATÉ o marcador —
// temporadas anteriores completas + a temporada atual até o episódio marcado.
function episodeWatched(s, e, marker) {
  if (!marker) return false;
  return s < marker.season || (s === marker.season && e <= marker.episode);
}

// Total de episódios assistidos ATÉ o marcador (temporadas anteriores completas + atual)
function episodesWatchedCount(marker, seasons) {
  if (!marker || !seasons?.length) return marker ? marker.episode : 0;
  let n = 0;
  for (const s of seasons) {
    if (s.season < marker.season) n += s.episodeCount || 0;
    else if (s.season === marker.season) n += Math.min(marker.episode, s.episodeCount || marker.episode);
  }
  return n;
}
function episodesTotal(seasons) {
  return (seasons || []).reduce((a, s) => a + (s.episodeCount || 0), 0);
}

// Próximo episódio disponível a partir do marcador atual (usa temporadas reais)
function nextEpisodeOf(last, seasons) {
  if (!seasons?.length) {
    if (!last) return { season: 1, episode: 1 };
    return { season: last.season, episode: (last.episode || 0) + 1 };
  }
  if (!last) return { season: seasons[0].season, episode: 1 };
  const s = seasons.find(x => x.season === last.season);
  if (s && last.episode < s.episodeCount) return { season: last.season, episode: last.episode + 1 };
  const idx = seasons.findIndex(x => x.season === last.season);
  const nextS = seasons[idx + 1];
  if (nextS) return { season: nextS.season, episode: 1 };
  return null; // maratonaram tudo
}

// icons
const Ic = ({ n, s=20, style={} }) => {
  const d = {
    home:     "M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z M9 22V12h6v10",
    book:     "M4 19.5A2.5 2.5 0 0 1 6.5 17H20 M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z",
    bookmark: "M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z",
    heart:    "M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z",
    plus:     "M12 5v14 M5 12h14",
    search:   "M21 21l-4.35-4.35 M17 11A6 6 0 1 1 5 11a6 6 0 0 1 12 0z",
    trash:    "M3 6h18 M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2",
    x:        "M18 6L6 18 M6 6l12 12",
    check:    "M20 6L9 17l-5-5",
    film:     "M2 2h20v20H2z M7 2v20 M17 2v20 M2 12h20 M2 7h5 M17 7h5 M17 17h5 M2 17h5",
    tv:       "M2 3h20v14H2z M8 21h8 M12 17v4",
    ticket:   "M5 5h14a2 2 0 0 1 2 2v3a2 2 0 0 0 0 4v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2 2 0 0 0 0-4V7a2 2 0 0 1 2-2z M15 5v2 M15 11v2 M15 17v2",
    download: "M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2 M7 11l5 5l5-5 M12 4v12",
    lock:     "M5 13a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z M11 16a1 1 0 1 0 2 0a1 1 0 0 0-2 0 M8 11V7a4 4 0 1 1 8 0v4",
    info:     "M3 12a9 9 0 1 0 18 0a9 9 0 0 0-18 0 M12 9h.01 M11 12h1v4h1",
    mail:     "M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z M3 7l9 6l9-6",
    logout:   "M14 8V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h7a2 2 0 0 0 2-2v-2 M9 12h12 M18 15l3-3l-3-3",
    share:    "M8 9H7a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1 M12 14V3 M9 6l3-3l3 3",
    copy:     "M10 8h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2",
    camera:   "M5 7h1a2 2 0 0 0 2-2a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1a2 2 0 0 0 2 2h1a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2 M9 13a3 3 0 1 0 6 0a3 3 0 0 0-6 0",
    bellOff:  "M9.35 5.35c.21-.13.43-.25.65-.35a2 2 0 1 1 4 0a7 7 0 0 1 4 6v3 M17 17H4a4 4 0 0 0 2-3v-3a7 7 0 0 1 1.27-3.7 M9 17v1a3 3 0 0 0 6 0v-1 M3 3l18 18",
    sofa:     "M4 11a2 2 0 0 1 2 2v1h12v-1a2 2 0 1 1 4 0v5a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-5a2 2 0 0 1 2-2z M4 11V8a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v3",
    laptop:   "M3 19h18 M5 7a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1z",
    phone:    "M6 5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z M11 4h2 M12 17v.01",
    plane:    "M16 10h4a2 2 0 0 1 0 4h-4l-4 7h-3l2-7H7l-2 2H3l2-4l-2-4h2l2 2h4L9 3h3z",
    popcorn:  "M5 9l1.6 12h10.8L19 9 M5 9a2 2 0 0 1 1.2-3.6a2.6 2.6 0 0 1 4.3-1.6a2.6 2.6 0 0 1 3 0a2.6 2.6 0 0 1 4.3 1.6A2 2 0 0 1 19 9z M10 9l.6 12 M14 9l-.6 12",
    star:     "M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z",
    arrow:    "M19 12H5 M12 19l-7-7 7-7",
    user:     "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z",
    edit:     "M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7 M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z",
    eye:      "M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
    link:     "M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71 M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71",
    filter:   "M22 3H2l8 9.46V19l4 2v-8.54L22 3z",
    clock:    "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z M12 6v6l4 2",
    zap:      "M13 2L3 14h9l-1 8 10-12h-9l1-8z",
    chev:     "M6 9l6 6 6-6",
    play:     "M5 3l14 9-14 9V3z",
    grid4:    "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
    list:     "M9 6h11 M9 12h11 M9 18h11 M4 6h.01 M4 12h.01 M4 18h.01",
    settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z",
  };
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={style}>
      {(d[n]||"").split(" M").map((seg,i) => <path key={i} d={i===0?seg:"M"+seg}/>)}
    </svg>
  );
};

// Estrelas de 0 a 5, de meia em meia. Sem `onChange` é só leitura (mostra a nota dada, com a
// meia estrela desenhada). Com `onChange` é o tamanho "avaliar": estrelas de 40 px, cada uma
// com alvo de toque de 44×44 (a meia estrela tem 22 px de largura). Dá para tocar, arrastar
// o dedo (a nota muda ao vivo) ou usar as setas do teclado; cada mudança vibra de leve.
const Stars = ({ val=0, onChange, size=20, label }) => {
  const formas = estrelasDaNota(val);
  const trilho = useRef(null);
  const gesto = useRef(null);
  const [pulso, setPulso] = useState({ i: -1, n: 0 });
  const mudar = v => {
    onChange(v);
    hapticSelect();
    setPulso(p => ({ i: Math.ceil(v) - 1, n: p.n + 1 }));
  };
  const valorDoPonto = e => {
    const r = trilho.current.getBoundingClientRect();
    return valorDaPosicao(e.clientX - r.left, r.width);
  };
  // No mouse a nota muda assim que aperta. No dedo só quando ele solta ou desliza para o
  // lado: se começou a rolar a página para cima ou para baixo, o toque é cancelado e a nota fica.
  const aoApertar = e => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const v = valorDoPonto(e);
    gesto.current = { inicio: val, ultimo: v, mudou: false };
    if (e.pointerType !== "touch" && v !== val) { gesto.current.mudou = true; mudar(v); }
  };
  const aoArrastar = e => {
    const g = gesto.current;
    if (!g) return;
    const v = valorDoPonto(e);
    if (v !== g.ultimo || (!g.mudou && v !== g.inicio)) {
      g.ultimo = v;
      g.mudou = true;
      mudar(v);
    }
  };
  const aoSoltar = e => {
    const g = gesto.current;
    gesto.current = null;
    if (!g || e.type === "pointercancel") return;
    if (!g.mudou) {
      const v = valorDoPonto(e);
      mudar(v === g.inicio ? 0 : v); // tocar de novo na nota que já está dada tira a nota
    }
  };
  const teclado = e => {
    const dir = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    const v = passoDaNota(val, dir);
    if (v !== val) mudar(v);
  };
  const tamanho = onChange ? 40 : size;
  const icone = onChange ? 40 : Math.max(10, size - 4);
  const eixo = onChange
    ? { role: "slider", tabIndex: 0, "aria-label": label || "Sua nota em estrelas", "aria-valuemin": 0, "aria-valuemax": 5, "aria-valuenow": val || 0, "aria-valuetext": textoDaNota(val), onKeyDown: teclado }
    : { role: "img", "aria-label": textoDaNota(val) };
  const gestos = onChange ? { onPointerDown: aoApertar, onPointerMove: aoArrastar, onPointerUp: aoSoltar, onPointerCancel: aoSoltar } : {};
  return (
    <div className={`stars ${onChange ? "stars--avaliar" : ""}`} style={{ ['--star-size']: `${tamanho}px` }} {...eixo}>
      <div ref={trilho} className="stars__trilho" {...gestos}>
        {formas.map((forma, k) => (
          <span key={k}
            className={`stars__icon ${forma === "cheia" ? "stars__icon--active" : ""} ${pulso.n > 0 && pulso.i === k ? (pulso.n % 2 ? "stars__icon--pulso-a" : "stars__icon--pulso-b") : ""}`}>
            <span className="stars__forma">
              <Ic n="star" s={icone} />
              {forma === "meia" && <span className="stars__metade" aria-hidden="true"><Ic n="star" s={icone} /></span>}
            </span>
          </span>
        ))}
      </div>
      {onChange && val > 0 && <span className="stars__valor" aria-hidden="true">{notaEstrelas(val)}</span>}
    </div>
  );
};

// confirm modal
const ConfirmModal = ({ message, onConfirm, onCancel }) => (
  <div onClick={e=>e.target===e.currentTarget&&onCancel()}
    className="modal-backdrop modal-backdrop--confirm">
    <div className="modal-panel modal-panel--confirm">
      <div className="modal-panel__emoji">⚠️</div>
      <p className="modal-panel__copy">{message}</p>
      <div className="modal-panel__actions">
        <button onClick={onCancel} className="button button--ghost">
          Cancelar
        </button>
        <button onClick={onConfirm} className="button button--danger">
          Deletar
        </button>
      </div>
    </div>
  </div>
);

// overlay / modal helpers
// toda janela fecha também com o "voltar" do celular
const Overlay = ({ children, onClose }) => {
  useBackClose(onClose);
  useTravaRolagem();
  const fundoRef = useRef(null);
  useTecladoVisivel(fundoRef);
  return createPortal(
    <div ref={fundoRef} onClick={e=>{ if(e.target===e.currentTarget) onClose(); }} className="modal-backdrop">
      {children}
    </div>,
    document.body
  );
};

const Modal = ({ title, onClose, children, maxW=480, banner, closeDisabled=false, className="" }) => (
  <div className={`modal-panel ${className}`} style={{ maxWidth:maxW, position:"relative" }} role="dialog" aria-modal="true" aria-label={title || "Janela do Sessão"}>
    {banner}
    {!title && (
      <button type="button" onClick={onClose} className="modal-close-float" aria-label="Fechar" disabled={closeDisabled}>
        <Ic n="x" s={18}/>
      </button>
    )}
    <div className="modal-panel__body">
      {title && (
        <div className="modal-panel__header">
          <h3 className="modal-panel__title">{title}</h3>
          <button type="button" onClick={onClose} className="icon-button icon-button--subtle" aria-label="Fechar" disabled={closeDisabled}>
            <Ic n="x" s={20}/>
          </button>
        </div>
      )}
      {children}
    </div>
  </div>
);

const Label = ({ children }) => (
  <div className="field-label">{children}</div>
);

const SegBtn = ({ options, value, onChange, colorMap={} }) => (
  <div className="segmented-group">
    {options.map(([v,l]) => (
      <button key={v} onClick={() => onChange(v)}
        className={`segmented-group__button ${value===v ? "segmented-group__button--active" : ""}`}
        style={{ "--segmented-accent": colorMap[v]||"var(--accent)" }}>
        {l}
      </button>
    ))}
  </div>
);

const Input = ({ style={}, ...p }) => (
  <input {...p} className="text-input" style={style}/>
);
// busca premium — "Nova sessão · o que vocês assistiram hoje?" (v3)
// o que está nos cinemas do Brasil agora — a vitrine de "Marcar ida ao cinema"
async function tmdbEmCartaz() {
  const d = await tmdbCached("/movie/now_playing", { language: "pt-BR", region: "BR" });
  return (d.results || []).filter(r => r.poster_path).slice(0, 12).map(r => ({ ...r, media_type: "movie" }));
}

// O + é a bilheteria do casal: três objetos de cinema, um para cada tempo.
// O canhoto usado é o que já viram, o ingresso com a data de hoje é a ida ao
// cinema, o cartaz de "em breve" é o que querem ver um dia.
// Vai num portal para ficar acima da barra de navegação de qualquer tela.
const AddSheet = ({ onEscolha, onClose }) => {
  const [hoje] = useState(() => new Date());
  const mes = hoje.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "");
  const escolher = acao => { hapticSelect(); onEscolha(acao); };
  return (
    <Gaveta onClose={onClose} label="Adicionar">
      <div className="bilheteria-gaveta">
        <p className="add-sheet__titulo">O que vocês querem guardar?</p>

        <div className="bilheteria">
          <button type="button" className="bilheteria__obj" onClick={() => escolher("watched")}>
            <span className="obj-canhoto" aria-hidden="true">
              <span className="obj-canhoto__nota">★</span>
              <i/><i/>
            </span>
            <span className="bilheteria__quando">Já vimos</span>
            <span className="bilheteria__o-que">Registrar e dar a nota</span>
          </button>
          <button type="button" className="bilheteria__obj bilheteria__obj--agora" onClick={() => escolher("cinema")}>
            <span className="obj-ingresso" aria-hidden="true">
              <b>{hoje.getDate()}</b>
              <small>{mes}</small>
            </span>
            <span className="bilheteria__quando">Vamos ao cinema</span>
            <span className="bilheteria__o-que">Guardar o ingresso</span>
          </button>
          <button type="button" className="bilheteria__obj" onClick={() => escolher("watchlist")}>
            <span className="obj-cartaz" aria-hidden="true"><i/></span>
            <span className="bilheteria__quando">Queremos ver</span>
            <span className="bilheteria__o-que">Guardar na lista a dois</span>
          </button>
        </div>

        <button className="add-sheet__escolher" onClick={() => escolher("escolher")}>
          <img src={lumiSrc("roulette")} alt="" aria-hidden="true"/>
          <span>Não sabem o que ver? <b>Escolher o que ver hoje</b></span>
        </button>
      </div>
    </Gaveta>
  );
};

const VITRINE_CINEMA = { titulo: "Em cartaz nos cinemas", carregar: tmdbEmCartaz };
// o que está em alta, para a lista a dois não abrir vazia
async function tmdbEmAlta() {
  const d = await tmdbCached("/trending/all/week", { language: "pt-BR" });
  return (d.results || []).filter(r => r.poster_path && (r.media_type === "movie" || r.media_type === "tv")).slice(0, 12)
    .map(r => ({ ...r, title: r.title || r.name }));
}
const VITRINE_ALTA = { titulo: "Em alta nesta semana", carregar: tmdbEmAlta };

const SearchModal = ({ onSelect, onClose, headTitle = "Nova sessão", headSub = "o que vocês assistiram hoje?", headLumi = "tooltip", vitrine = null }) => {
  const [q, setQ] = useState("");
  const [vitrineRes, setVitrineRes] = useState([]);
  const [res, setRes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [picked, setPicked] = useState(null);
  const [error, setError] = useState("");
  const inputRef = useRef();

  // o foco espera a janela terminar de subir: focar um campo que ainda está
  // fora da tela faz o navegador rolar a página para achá-lo
  useEffect(() => {
    const input = inputRef.current;
    const painel = input?.closest(".modal-panel");
    let feito = false;
    const focar = () => { if (!feito) { feito = true; input?.focus({ preventScroll: true }); } };
    const aoTerminar = e => { if (e.target === painel) focar(); };
    painel?.addEventListener("animationend", aoTerminar);
    const t = setTimeout(focar, 700); // sem animação (movimento reduzido), foca mesmo assim
    return () => { clearTimeout(t); painel?.removeEventListener("animationend", aoTerminar); };
  }, []);
  useEffect(() => {
    if (!vitrine) return;
    let vivo = true;
    vitrine.carregar().then(r => { if (vivo) setVitrineRes(r); }).catch(() => {});
    return () => { vivo = false; };
  }, [vitrine]);
  useEffect(() => {
    const t = setTimeout(async () => {
      if (q.length < 2) { setRes([]); setError(""); return; }
      setLoading(true);
      setError("");
      try {
        setRes(await tmdbSearch(q));
      } catch (error) {
        setRes([]);
        setError(
          error.message === "TMDB_AUTH_MISSING"
            ? "Defina VITE_TMDB_READ_TOKEN ou VITE_TMDB_API_KEY no arquivo .env."
            : error.status === 401
              ? "TMDB recusou a credencial. Verifique o token no .env."
              : "Não foi possível buscar agora."
        );
      } finally {
        setLoading(false);
      }
    }, 400);
    return () => clearTimeout(t);
  }, [q]);

  const pick = async r => {
    setPicked(r.id);
    setFetching(true);
    setError("");
    try {
      const full = await tmdbFetch(r.id, r.media_type);
      onSelect({
        tmdbId: r.id, type: r.media_type,
        title: full.title || r.title || r.name,
        poster: full.poster || r.poster_path || null,
        backdrop: full.backdrop || r.backdrop_path || null,
        overview: full.overview || r.overview || null,
        year: full.year || (r.release_date || r.first_air_date || "").slice(0, 4),
        tmdbRating: full.tmdbRating || (r.vote_average?.toFixed(1)) || null,
        genres: full.genres || [],
        runtime: full.runtime || null,
        numberOfSeasons: full.numberOfSeasons || null,
        seasons: full.seasons || null,
        collection: full.collection || null,
        cast: full.cast || [],
        director: full.director || null,
        imdbId: full.imdbId || null,
      });
    } catch (error) {
      setError(
        error.message === "TMDB_AUTH_MISSING"
          ? "Defina VITE_TMDB_READ_TOKEN ou VITE_TMDB_API_KEY no arquivo .env."
          : "Não foi possível carregar os detalhes do título."
      );
      setPicked(null);
    } finally {
      setFetching(false);
    }
  };

  return (
    <Overlay onClose={onClose}>
      <Modal title="" onClose={onClose} maxW={520} className="modal-panel--busca">
        {/* o título e o campo ficam presos no topo: a janela tem altura fixa e
            só os resultados mudam, então o campo nunca pula para trás do teclado */}
        <div className="ns-topo">
          <div className="ns-head">
            <img src={lumiSrc(headLumi)} alt=""/>
            <div>
              <div className="ns-head__t">{headTitle}</div>
              <div className="ns-head__s">{headSub}</div>
            </div>
          </div>

          <div className="search-pill" style={{ marginTop: 14 }}>
            <span className="search-pill__icon"><Ic n="search" s={16}/></span>
            <input ref={inputRef} value={q} onChange={e => setQ(e.target.value)}
              placeholder="nome do filme ou série..." disabled={fetching}
              enterKeyHint="search" autoComplete="off" autoCorrect="off" spellCheck={false}/>
            {loading && <span className="quick-add-card__spin"/>}
            {q && !loading && (
              <button className="search-pill__clear" onClick={() => { setQ(""); setRes([]); inputRef.current?.focus({ preventScroll: true }); }} aria-label="Limpar">
                <Ic n="x" s={14}/>
              </button>
            )}
          </div>
        </div>

        {error && <div className="search-error">{error}</div>}

        {res.length > 0 && (
          <div className="ns-grid">
            {res.slice(0, 6).map(r => (
              <button key={r.id} onClick={() => !fetching && pick(r)}
                className={`ns-result ${picked === r.id ? "ns-result--sel" : ""}`}>
                {r.poster_path
                  ? <img src={`${TMDB_IMG}${r.poster_path}`} alt="" className="ns-result__img"/>
                  : <div className="ns-result__img"/>}
                <span className="ns-result__label">
                  {(r.title || r.name)}{(r.release_date || r.first_air_date) ? ` (${(r.release_date || r.first_air_date).slice(0, 4)})` : ""}
                </span>
              </button>
            ))}
          </div>
        )}

        {/* sem nada digitado, a vitrine mostra por onde começar (ex.: o que está em cartaz) */}
        {vitrine && q.length < 2 && vitrineRes.length > 0 && (
          <>
            <div className="search-vitrine">{vitrine.titulo}</div>
            <div className="ns-grid">
              {vitrineRes.map(r => (
                <button key={r.id} onClick={() => !fetching && pick(r)}
                  className={`ns-result ${picked === r.id ? "ns-result--sel" : ""}`}>
                  <img src={`${TMDB_IMG}${r.poster_path}`} alt="" className="ns-result__img"/>
                  <span className="ns-result__label">{r.title}</span>
                </button>
              ))}
            </div>
          </>
        )}

        {fetching && <div className="search-loading">O Lumi está buscando os detalhes...</div>}
        {!fetching && q.length >= 2 && !loading && res.length === 0 && !error && (
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 18 }}>
            <img src={lumiSrc("confuso")} alt="" style={{ width: 54, height: 54, objectFit: "contain" }}/>
            <div className="lumi-note__text">"Hmm, não achei esse. Confere o nome?"</div>
          </div>
        )}
      </Modal>
    </Overlay>
  );
};

// season pills — compactas: mostra as primeiras e expande sob demanda (estilo Netflix)
const SeasonPills = ({ count, selected, onChange }) => {
  const [expanded, setExpanded] = useState(false);
  const toggle = s => onChange(selected.includes(s) ? selected.filter(x => x !== s) : [...selected, s].sort((a, b) => a - b));
  // sempre mostra as selecionadas, mesmo recolhido
  const visibleCount = expanded || count <= 6 ? count : Math.max(5, ...selected);
  return (
    <div className="season-group">
      {Array.from({ length: visibleCount }, (_, i) => i + 1).map(s => (
        <button key={s} onClick={() => toggle(s)}
          className={`season-pill ${selected.includes(s) ? "season-pill--active" : ""}`}>
          T{s}
        </button>
      ))}
      {visibleCount < count && (
        <button className="season-more" onClick={() => setExpanded(true)}>
          +{count - visibleCount} temporadas
        </button>
      )}
    </div>
  );
};

// Emoções da sessão — "Como foi essa sessão?" (multi-seleção, alimenta estatísticas)
const SESSION_EMOTIONS = [
  { id: "romantica",     emoji: "❤️", label: "Romântica" },
  { id: "engracada",     emoji: "😂", label: "Engraçada" },
  { id: "choramos",      emoji: "😭", label: "Choramos" },
  { id: "tensa",         emoji: "😱", label: "Tensa" },
  { id: "favorita",      emoji: "🔥", label: "Favorita" },
  { id: "surpreendente", emoji: "🤯", label: "Surpreendente" },
  { id: "aconchego",     emoji: "🥰", label: "Aconchego" },
  { id: "dormimos",      emoji: "😴", label: "Dormimos" },
];
const emotionById = id => SESSION_EMOTIONS.find(e => e.id === id);

// ---------- Cinema: o plano vive na jornada do filme ----------
// O plano de ida ao cinema fica NO item da watchlist (campo `plan`), então o
// filme carrega seu próprio estado pela jornada inteira — sem "Modo Cinema" à parte.
const daysUntil = d => {
  if (!d) return null;
  const t = new Date(); t.setHours(0, 0, 0, 0);
  const target = new Date(d + "T12:00:00"); target.setHours(0, 0, 0, 0);
  return Math.round((target - t) / 86400000);
};
// estado do item na watchlist ao longo da jornada
const wlState = e => {
  if (!e?.plan?.date) return "quero";   // ❤️ Quero assistir
  const dd = daysUntil(e.plan.date);
  if (dd > 0) return "marcada";          // 🎟️ Sessão marcada
  if (dd === 0) return "hoje";           // 🍿 Hoje é o dia
  return "passou";                       // ⏰ passou — aguardando avaliação
};
const WL_STATE_META = {
  quero:   { emoji: "❤️", label: "Quero assistir" },
  marcada: { emoji: "🎟️", label: "Sessão marcada" },
  hoje:    { emoji: "🍿", label: "Hoje é o dia" },
  passou:  { emoji: "⏰", label: "Aguardando avaliação" },
};
const countdownCopy = d => {
  const dd = daysUntil(d);
  if (dd === null) return "";
  if (dd > 1) return `Faltam ${dd} dias ❤️`;
  if (dd === 1) return "Amanhã é o dia ❤️";
  if (dd === 0) return "Hoje é o dia 🍿";
  if (dd === -1) return "Foi ontem — já assistiram?";
  return `Passou há ${Math.abs(dd)} dias`;
};
const fmtSessionDate = d => d
  ? dataCurta(d, { semana: true })
  : "";
const fmtShortDate = d => dataCurta(d);

// watched form — bottom sheet premium "A nota do casal" (v3, shared Add + Edit)
const PHOTO_KINDS = [
  { key: "couple",  emoji: "❤️", icone: "heart",   label: "O casal" },
  { key: "tickets", emoji: "🎟️", icone: "ticket",  label: "Ingressos" },
  { key: "popcorn", emoji: "🍿", icone: "popcorn", label: "A pipoca" },
];

// onde a noite aconteceu — com personalidade; "streaming" segue sendo o valor
// de "Em casa" para manter compatibilidade com as estatísticas existentes
const WHERE_OPTIONS = [
  { value: "cinema",    icone: "ticket",  label: "Cinema" },
  { value: "streaming", icone: "sofa",    label: "Em casa" },
  { value: "notebook",  icone: "laptop",  label: "Notebook" },
  { value: "celular",   icone: "phone",   label: "Celular" },
  { value: "viagem",    icone: "plane",   label: "Viagem" },
];

const WatchedForm = ({ users, currentUser, initial, onSave, onClose, title, coupleId, addToast, prefs }) => {
  const [step, setStep] = useState(initial?.movie ? 1 : 0);
  const [movie, setMovie] = useState(initial?.movie || null);
  const [where, setWhere] = useState(initial?.where || "streaming");
  const [date, setDate] = useState(initial?.date || new Date().toISOString().slice(0, 10));
  // detalhes + álbum da ida ao cinema (herdados do plano quando vem da watchlist)
  const [venue, setVenue] = useState(initial?.venue || "");
  const [cinemaTime, setCinemaTime] = useState(initial?.cinemaTime || initial?.time || "");
  const [seats, setSeats] = useState(initial?.seats || "");
  const [imax, setImax] = useState(initial?.imax || false);
  // álbum: as fotos ficam em memória enquanto o casal preenche e só vão pro
  // Firestore ao guardar — assim cancelar o formulário não deixa lixo
  const [albumId] = useState(() => initial?.albumId || newAlbumId());
  const [photos, setPhotos] = useState({});
  const [uploading, setUploading] = useState(null);
  const [saving, setSaving] = useState(false);
  const [clap, setClap] = useState(false);
  const savedPhotos = useRef({});
  // só depois que o álbum guardado chega é que podemos concluir que uma foto
  // ausente foi REMOVIDA pelo casal — antes disso ela só ainda não carregou
  const [albumReady, setAlbumReady] = useState(false);
  const [reviews, setReviews] = useState(() => ({
    [currentUser]: {
      rating: initial?.reviews?.[currentUser]?.rating || 0,
      text: initial?.reviews?.[currentUser]?.text || "",
    },
  }));
  const [seasonsWatched, setSeasonsWatched] = useState(initial?.seasonsWatched || []);
  const [seriesStatus, setSeriesStatus] = useState(initial?.status || "completed");
  const [together, setTogether] = useState(initial?.watchedTogether !== false);
  const [emotions, setEmotions] = useState(initial?.emotions || []);

  const setReview = (user, field, val) => setReviews(r => ({ ...r, [user]: { ...r[user], [field]: val } }));
  const toggleEmotion = id => setEmotions(e => e.includes(id) ? e.filter(x => x !== id) : [...e, id]);

  // edição: traz o álbum que já está guardado pra ele aparecer no formulário
  const initialAlbumId = initial?.albumId;
  const initialKinds = useMemo(() => albumKinds(initial), [initial]);
  useEffect(() => {
    if (!coupleId || !initialAlbumId || !initialKinds.length) return;
    let alive = true;
    loadAlbum(coupleId, initialAlbumId, initialKinds)
      .then(loaded => {
        if (!alive) return;
        savedPhotos.current = loaded;
        setPhotos(p => ({ ...loaded, ...p }));
        setAlbumReady(true);
      })
      .catch(err => console.error(err));
    return () => { alive = false; };
  }, [coupleId, initialAlbumId, initialKinds]);

  const handlePhoto = async (kind, file) => {
    if (!file) return;
    const validationError = getPhotoUploadErrorMessage(file);
    if (validationError) {
      addToast?.(validationError, "warning");
      return;
    }

    const resolvedCoupleId = resolvePhotoUploadCoupleId(coupleId, initial?.coupleId);
    if (!resolvedCoupleId) { addToast?.("Conecte a conta do casal para anexar fotos", "warning"); return; }
    setUploading(kind);
    try {
      const dataUrl = await compressPhotoToDataUrl(file);
      setPhotos(p => ({ ...p, [kind]: dataUrl }));
    } catch (err) {
      console.error(err);
      addToast?.(getPhotoUploadErrorMessage(file, err) || "Não foi possível guardar a foto", "error");
    } finally {
      setUploading(null);
    }
  };
  const dropPhoto = kind => setPhotos(p => { const n = { ...p }; delete n[kind]; return n; });

  // grava só o que mudou: fotos novas entram, fotos tiradas do álbum saem
  const persistAlbum = async () => {
    const resolvedCoupleId = resolvePhotoUploadCoupleId(coupleId, initial?.coupleId);
    if (!resolvedCoupleId) return;
    // se o álbum guardado ainda não chegou, nunca apagamos nada: uma foto
    // ausente aqui significaria "ainda carregando", não "o casal tirou"
    const podeApagar = albumReady || !initialKinds.length;
    const writes = PHOTO_KINDS.map(({ key }) => {
      const next = photos[key];
      const prev = savedPhotos.current[key];
      if (next && next !== prev) return savePhoto(resolvedCoupleId, albumId, key, next);
      if (!next && podeApagar && initialKinds.includes(key)) return removePhoto(resolvedCoupleId, albumId, key);
      return null;
    }).filter(Boolean);
    if (writes.length) await Promise.all(writes);
  };

  // quais fotos a entrada passa a ter. Enquanto o álbum não carregou, as que
  // já existiam continuam valendo — senão salvar rápido perderia a referência
  // delas e o acervo mostraria um álbum vazio com as imagens órfãs no banco
  const albumFlags = () => {
    const kinds = PHOTO_KINDS.filter(k => photos[k.key]).map(k => k.key);
    const todas = albumReady || !initialKinds.length
      ? kinds
      : [...new Set([...kinds, ...initialKinds])];
    return Object.fromEntries(todas.map(k => [k, true]));
  };

  // nota do casal ao vivo — inclui a nota do parceiro quando ela já existe (edição)
  const partner = users.find(u => u !== currentUser) || null;
  const partnerRating = partner ? initial?.reviews?.[partner]?.rating || 0 : 0;
  const myRating = reviews[currentUser]?.rating || 0;
  const myText = reviews[currentUser]?.text || "";

  // o Lumi acompanha o preenchimento — pequeno companheiro, não decoração
  const companion = myRating > 0 && myText.trim()
    ? { mood: "loving", text: "Mais uma lembrança quase guardada ❤" }
    : myRating > 0
      ? { mood: "excited", text: "Agora me conta o que você achou ✍️" }
      : emotions.length > 0
        ? { mood: "veryHappy", text: "Essa virou uma noite especial ✦" }
        : { mood: "winking", text: "Boa escolha 👀" };

  // progresso da história: filme → emoções → avaliação → guardar
  const flowSteps = [
    { label: "Filme", done: true },
    { label: "Emoções", done: emotions.length > 0 },
    { label: "Avaliação", done: myRating > 0 },
    { label: "Guardar", done: false },
  ];

  const handleSave = async () => {
    if (!movie || saving) return;
    const ownerName = currentUser;
    const reviewPayload = {
      [ownerName]: {
        rating: reviews[ownerName]?.rating || 0,
        text: reviews[ownerName]?.text || "",
      },
    };
    const allowed = canWriteReview({ currentUserName: ownerName, reviewData: reviewPayload, previousReviews: initial?.reviews || {} });
    if (!allowed) return;
    // detalhes da ida ao cinema — só quando a sessão foi fora de casa (sem undefined pro Firestore)
    const cinemaFields = where === "cinema" ? {
      venue: venue || "",
      time: cinemaTime || "",
      seats: seats || "",
      imax: !!imax,
    } : {};

    // o álbum vai antes: se as fotos não couberem, o casal decide se guarda
    // a memória sem elas em vez de perder tudo que já preencheu
    setSaving(true);
    // a claquete bate antes de a cena virar memória
    setClap(true);
    if (!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      navigator.vibrate?.(12);
      await new Promise(r => setTimeout(r, 320));
    }
    try {
      await persistAlbum();
    } catch (err) {
      console.error(err);
      setSaving(false);
      setClap(false);
      addToast?.("Não foi possível guardar as fotos. A memória continua aqui — tente de novo.", "error");
      return;
    }

    onSave({
      id: initial?.id || Date.now().toString(),
      ...movie,
      where, date, reviews: buildReviewPayload({ currentUserName: ownerName, previousReviews: initial?.reviews || {}, nextReview: reviewPayload[ownerName] }),
      seasonsWatched,
      status: movie.type === "tv" ? seriesStatus : "completed",
      watchedTogether: together,
      emotions,
      ...cinemaFields,
      // o álbum vale pra qualquer lugar — cinema, sofá, viagem. A entrada só
      // registra QUAIS fotos existem; as imagens moram na coleção `photos`.
      albumId,
      photos: albumFlags(),
      // séries em andamento: o marcador de episódio é definido no navegador real
      // (TMDB) pelo botão "Escolher onde pararam" — sem contador manual aqui.
      addedBy: initial?.addedBy || currentUser,
      createdAt: initial?.createdAt || new Date().toISOString(),
    });
  };

  if (step === 0) return <SearchModal onSelect={m => { setMovie(m); setStep(1); }} onClose={onClose}/>;

  const runtimeLabel = movie.runtime ? `${Math.floor(movie.runtime / 60)}h${movie.runtime % 60 ? String(movie.runtime % 60).padStart(2, "0") : ""}` : null;

  return (
    <Overlay onClose={onClose}>
      <Modal title="" onClose={onClose} maxW={520}
        banner={(
          <div className={`ns-hero ${clap ? "ns-hero--bateu" : ""}`}>
            {/* a claquete: bate quando a memória é guardada */}
            <div className="claquete" aria-hidden="true"><span className="claquete__braco"/><span className="claquete__base"/></div>
            {movie.backdrop && <img src={`${TMDB_BG}${movie.backdrop}`} alt="" className="ns-hero__bg"/>}
            <div className="ns-hero__fade"/>
            {!initial && <button onClick={() => setStep(0)} className="ns-hero__switch">↺ trocar</button>}
            <div className="ns-hero__row">
              {movie.poster
                ? <img src={`${TMDB_IMG}${movie.poster}`} alt="" className="ns-hero__poster"/>
                : <div className="ns-hero__poster ns-hero__poster--fallback"><Ic n="film" s={24}/></div>}
              <div className="ns-hero__body">
                <div className="ns-hero__eyebrow">{title || "Cena da noite"}</div>
                <div className="ns-hero__title">{movie.title}</div>
                <div className="ns-hero__meta">
                  {[movie.year, generosEmTexto(movie.genres, 2), runtimeLabel].filter(Boolean).join(" · ")}
                  {notaExterna(movie.tmdbRating) && <> · <NotaExterna valor={movie.tmdbRating}/></>}
                </div>
              </div>
            </div>
          </div>
        )}
      >
        {/* a tela é longa — progresso da história */}
        <div className="ns-progress">
          {flowSteps.map((s, i) => (
            <Fragment key={s.label}>
              {i > 0 && <span className={`ns-progress__line ${flowSteps[i - 1].done && s.done ? "ns-progress__line--done" : ""}`}/>}
              <span className={`ns-progress__step ${s.done ? "ns-progress__step--done" : ""}`}>
                <span className="ns-progress__dot"/>
                <span className="ns-progress__label">{s.label}</span>
              </span>
            </Fragment>
          ))}
        </div>

        {/* o Lumi acompanha o preenchimento */}
        <div className="ns-companion">
          <LumiCompanion mood={companion.mood} line={companion.text} size={60} className="lumi-co--inline" talk={prefs?.lumiComments !== false}/>
        </div>

        {movie.type === "tv" && (
          <>
            <div className="ns-q">Como está a série?</div>
            <SegBtn options={[["watching", "Assistindo"], ["completed", "Concluída"], ["dropped", "Abandonada"]]}
              value={seriesStatus} onChange={setSeriesStatus}
              colorMap={{ watching: "#8fd0c0", completed: "#22c55e", dropped: "#c9394a" }}/>
            {movie.numberOfSeasons > 0 && (
              <>
                <div className="ns-q__hint" style={{ margin: "12px 0 8px" }}>
                  {seriesStatus === "watching" ? "Até qual temporada vocês chegaram?" : seriesStatus === "dropped" ? "Até onde foram?" : "Temporadas assistidas"}
                </div>
                <SeasonPills count={movie.numberOfSeasons} selected={seasonsWatched} onChange={setSeasonsWatched}/>
              </>
            )}
            {seriesStatus === "watching" && (
              <div className="ep-add-note" style={{ marginTop: 12 }}>
                <img src={lumiSrc("tooltip")} alt=""/>
                <span>Depois de salvar, marquem <strong>onde vocês pararam</strong> pelos episódios reais da série, na tela dela.</span>
              </div>
            )}
          </>
        )}

        {/* ❤️ assistimos juntos? — card premium, entra nas estatísticas do casal */}
        <div className="ns-q">Assistimos juntos?</div>
        <button type="button" onClick={() => setTogether(t => !t)}
          className={`together-toggle ${together ? "together-toggle--on" : ""}`}>
          <span className="together-toggle__check">{together ? "❤" : "○"}</span>
          <span className="together-toggle__body">
            <span className="together-toggle__title">Assistimos juntos</span>
            <span className="together-toggle__sub">Só entra nas estatísticas do casal</span>
          </span>
        </button>

        {/* 📍 onde assistimos? */}
        <div className="ns-q">Onde assistimos?</div>
        <div className="ns-where">
          {WHERE_OPTIONS.map(o => (
            <button key={o.value} type="button"
              className={`ns-where-chip ${where === o.value ? "ns-where-chip--on" : ""}`}
              onClick={() => setWhere(o.value)}>
              <Ic n={o.icone} s={16}/>{o.label}
            </button>
          ))}
        </div>

        {/* detalhes da ida ao cinema + álbum de fotos da memória */}
        {where === "cinema" && (
          <div className="ns-rate__reveal">
            <div className="field-block field-block--wide" style={{ marginTop: 14 }}>
              <div className="ep-input-row">
                <label className="ep-input" style={{ flex: 2 }}><span>📍 Cinema</span>
                  <input className="text-input" placeholder="ex.: Kinoplex" value={venue}
                    onChange={e => setVenue(e.target.value)} style={{ textAlign: "left" }}/>
                </label>
                <label className="ep-input"><span>🕒 Horário</span>
                  <input className="text-input" type="time" value={cinemaTime}
                    onChange={e => setCinemaTime(e.target.value)}/>
                </label>
              </div>
              <label className="ep-input" style={{ marginTop: 10 }}><span>🎟️ Lugares</span>
                <input className="text-input" placeholder="ex.: H7 · H8" value={seats}
                  onChange={e => setSeats(e.target.value)} style={{ textAlign: "left" }}/>
              </label>
              <button type="button" onClick={() => setImax(v => !v)}
                className={`together-toggle ${imax ? "together-toggle--on" : ""}`} style={{ marginTop: 10 }}>
                <span className="together-toggle__check">{imax ? "✦" : "○"}</span>
                <span className="together-toggle__body">
                  <span className="together-toggle__title">Sessão especial (IMAX · 3D · estreia)</span>
                </span>
              </button>
            </div>
          </div>
        )}

        <div className="field-block field-block--wide">
          <Label>Fotos da memória</Label>
          <div className="field-sub">O casal, os ingressos, a pipoca: tudo vira parte do álbum dessa memória.</div>
          <div className="cine-photos">
            {PHOTO_KINDS.map(k => (
              <label key={k.key} className={`cine-photo ${photos[k.key] ? "cine-photo--filled" : ""}`}>
                {photos[k.key]
                  ? <img src={photos[k.key]} alt={k.label}/>
                  : uploading === k.key
                    ? <span className="cine-photo__ph"><span className="cine-photo__spin"/>preparando…</span>
                    : !albumReady && initialKinds.includes(k.key)
                      ? <span className="cine-photo__ph"><span className="cine-photo__spin"/>abrindo…</span>
                      : <span className="cine-photo__ph"><span className="cine-photo__icone"><Ic n={k.icone} s={20}/></span>{k.label}</span>}
                <input type="file" accept="image/*" hidden disabled={!!uploading}
                  onChange={e => {
                    const file = e.target.files?.[0];
                    if (file) handlePhoto(k.key, file);
                    e.target.value = "";
                  }}/>
                {photos[k.key] && (
                  <button type="button" className="cine-photo__x"
                    onClick={e => { e.preventDefault(); dropPhoto(k.key); }} aria-label="Remover foto">✕</button>
                )}
              </label>
            ))}
          </div>
        </div>

        {/* 📅 quando aconteceu? */}
        <div className="ns-q">Quando aconteceu?</div>
        <Input type="date" value={date} onChange={e => setDate(e.target.value)} aria-label="Data da sessão"/>

        {/* 😊 como foi essa sessão? */}
        <div className="ns-q">Como foi essa sessão?</div>
        <div className="ns-q__hint">as emoções da noite viram estatística de vocês</div>
        <div className="emotion-grid" style={{ marginTop: 0 }}>
          {SESSION_EMOTIONS.map(em => (
            <button key={em.id} type="button"
              className={`emotion-chip ${emotions.includes(em.id) ? "emotion-chip--on" : ""}`}
              onClick={() => toggleEmotion(em.id)}>
              <span className="emotion-chip__emoji">{em.emoji}</span>
              <span className="emotion-chip__label">{em.label}</span>
            </button>
          ))}
        </div>

        {/* bottom sheet: primeiro as estrelas, a frase vem depois */}
        <div className="ns-sheet">
          <img src={lumiSrc("peeking")} alt="" className="ns-sheet__lumi" aria-hidden="true"/>
          <div className="ns-sheet__handle"/>

          <div className="ns-q" style={{ margin: "10px 0 0" }}>Sua nota</div>
          <div className="ns-rate__row">
            <AvaGrad name={currentUser} users={users}/>
            <Stars val={myRating} onChange={v => setReview(currentUser, "rating", v)}/>
          </div>

          {myRating > 0 && (
            <div className="ns-rate__reveal" key="reveal">
              <div className="ns-q" style={{ margin: "14px 0 4px", fontSize: "var(--tipo-16)" }}>
                O que você achou?
              </div>
              <div className="ns-q__hint" style={{ marginBottom: 8 }}>
                o que você escrever aparece no acervo de vocês
              </div>
              <textarea value={myText} onChange={e => setReview(currentUser, "text", e.target.value)}
                placeholder={movie.type === "tv" ? "o que você achou da série..." : "o que você achou do filme..."} rows={2}
                className="review-card__textarea"/>
            </div>
          )}

          <NotaDoCasal
            me={{ name: currentUser, rating: myRating }}
            partner={partner ? { name: partner, rating: partnerRating } : null}
            verdict={myRating && partnerRating ? coupleVerdict(Math.abs(myRating - partnerRating)).label : null}/>

          <button onClick={handleSave} disabled={saving} className="pill pill--primary pill--block" style={{ marginTop: 16 }}>
            {saving ? "Enviando…" : "Guardar essa memória"}
          </button>
          <div className="ns-cta-sub">Ela fará parte da história de vocês.</div>
        </div>
      </Modal>
    </Overlay>
  );
};

// watchlist form — "Lista a dois" (v3)
const sagaCleanName = n => (n || "")
  .replace(/\s*(—\s*)?(Cole[çc][ãa]o|Collection)\s*$/i, "")
  .replace(/\s*[:\-–—]\s*$/, "")
  .replace(/^A\s+Saga\s+/i, "")
  .trim();

const VONTADES = [["baixa", "Um dia", 1], ["normal", "Em breve", 2], ["alta", "Muita", 3]];

const AddWatchlistModal = ({ currentUser, onSave, onSaveSaga, onClose }) => {
  const [step, setStep] = useState(0);
  const [movie, setMovie] = useState(null);
  const [priority, setPriority] = useState("normal");
  const [note, setNote] = useState("");
  const [mode, setMode] = useState("single"); // single | saga
  const [savingSaga, setSavingSaga] = useState(false);

  if (step === 0) return (
    <SearchModal onSelect={m => { setMovie(m); setMode(m.collection ? "single" : "single"); setStep(1); }} onClose={onClose}
      headTitle="Guardar na lista a dois" headSub="qual filme ou série vocês querem ver um dia?" headLumi="pointing"
      vitrine={VITRINE_ALTA}/>
  );

  const hasSaga = !!movie.collection?.id;
  const sagaName = hasSaga ? sagaCleanName(movie.collection.name) : "";

  const submit = async () => {
    if (mode === "saga" && hasSaga && onSaveSaga) {
      setSavingSaga(true);
      await onSaveSaga(movie.collection, { priority, suggestedBy: currentUser });
      setSavingSaga(false);
    } else {
      onSave({ id: Date.now().toString(), ...movie, priority, note, suggestedBy: currentUser, wantedBy: [currentUser], addedAt: new Date().toISOString() });
    }
  };

  return (
    <Overlay onClose={onClose}>
      <Modal title="" onClose={onClose} maxW={460}>
        <div className="ns-head">
          <img src={lumiSrc(hasSaga ? "clapper" : "pointing")} alt=""/>
          <div>
            <div className="ns-head__t">Guardar na lista a dois</div>
            <div className="ns-head__s">para uma próxima noite, sem data marcada</div>
          </div>
        </div>
        <div className="preview-row" style={{ marginTop: 14 }}>
          {movie.poster
            ? <img src={`${TMDB_IMG}${movie.poster}`} alt="" className="preview-poster"/>
            : <div className="preview-poster preview-poster--fallback"/>}
          <div>
            <div className="watchlist-title">{movie.title}</div>
            <div className="preview-meta__line">{movie.type === "tv" ? "Série" : "Filme"} · {movie.year}</div>
          </div>
        </div>

        {/* detecção automática de saga */}
        {hasSaga && (
          <div className="field-block">
            <p className="add-rotulo">Esse filme é de uma saga</p>
            <div className="saga-escolha" role="radiogroup" aria-label="O que guardar na lista">
              <button type="button" role="radio" aria-checked={mode === "single"}
                className={`saga-escolha__op ${mode === "single" ? "saga-escolha__op--on" : ""}`} onClick={() => setMode("single")}>
                <span className="saga-escolha__marca" aria-hidden="true"/>
                <span className="saga-escolha__txt"><b>Só este filme</b><small>{movie.title}</small></span>
              </button>
              <button type="button" role="radio" aria-checked={mode === "saga"}
                className={`saga-escolha__op ${mode === "saga" ? "saga-escolha__op--on" : ""}`} onClick={() => setMode("saga")}>
                <span className="saga-escolha__marca" aria-hidden="true"/>
                <span className="saga-escolha__txt"><b>A saga inteira</b><small>{sagaName}, em ordem, para maratonar</small></span>
              </button>
            </div>
          </div>
        )}

        {mode === "single" && (
          <>
            <div className="field-block">
              <p className="add-rotulo">Quanta vontade de ver?</p>
              {/* a vontade acende como um termômetro: um, dois ou três corações */}
              <div className="vontade" role="radiogroup" aria-label="Quanta vontade de ver">
                {VONTADES.map(([v, rotulo, nivel]) => (
                  <button key={v} type="button" role="radio" aria-checked={priority === v}
                    className={`vontade__opcao vontade__opcao--${v} ${priority === v ? "vontade__opcao--on" : ""}`}
                    onClick={() => setPriority(v)}>
                    <span className="vontade__coracoes" aria-hidden="true">
                      {[1, 2, 3].map(n => <i key={n} className={n <= nivel ? "cheio" : ""}/>)}
                    </span>
                    {rotulo}
                  </button>
                ))}
              </div>
            </div>
            <div className="field-block field-block--wide">
              <p className="add-rotulo">Por que vale a pena? <span>opcional</span></p>
              <textarea value={note} onChange={e => setNote(e.target.value)}
                placeholder="quem indicou, o trailer, a vontade do dia…" rows={2}
                className="note-textarea"/>
            </div>
          </>
        )}

        <button onClick={submit} disabled={savingSaga}
          className="pill pill--primary pill--block" style={{ marginTop: 8 }}>
          {savingSaga ? "Montando a maratona…" : mode === "saga" ? `Guardar a saga ${sagaName}` : "Guardar na lista"}
        </button>
      </Modal>
    </Overlay>
  );
};

// ---------- helpers do design v3 ----------
// Saudação contextual do header da Home ("Quarta à noite ✦")
const contextGreeting = () => {
  const d = new Date();
  const dias = ["Domingo","Segunda","Terça","Quarta","Quinta","Sexta","Sábado"];
  const h = d.getHours();
  const periodo = h < 6 ? "de madrugada" : h < 12 ? "de manhã" : h < 18 ? "à tarde" : "à noite";
  return `${dias[d.getDay()]} ${periodo}`;
};
// Compatibilidade do casal: 100% - diferença média de notas (em % de 5 estrelas)
const coupleCompat = (watched, users) => {
  if (users.length < 2) return null;
  const diffs = watched
    .map(w => users.map(u => w.reviews?.[u]?.rating || 0))
    .filter(r => r.every(x => x > 0))
    .map(([a, b]) => Math.abs(a - b));
  if (!diffs.length) return null;
  const avgDiff = diffs.reduce((a, b) => a + b, 0) / diffs.length;
  return Math.round(100 - (avgDiff / 5) * 100);
};
const mediaEntry = e => {
  const rs = Object.values(e.reviews || {}).map(r => r.rating).filter(Boolean);
  return rs.length ? rs.reduce((a, b) => a + b, 0) / rs.length : 0;
};
// Frase dinâmica do card de compartilhamento — varia conforme os dados reais da sessão
// (5 estrelas do ano > favorito do casal > recomendação forte > cinema > número da sessão)
const specialInfoFor = (entry, watched, users) => {
  const ratings = users.map(u => entry.reviews?.[u]?.rating || 0);
  const rated = ratings.filter(Boolean);
  if (!rated.length) return null;
  const bothRated = users.length === 2 && ratings.every(r => r > 0);
  const avg = rated.reduce((a, b) => a + b, 0) / rated.length;
  const notaMaxima = bothRated && ratings.every(r => r === 5);
  const entryYear = (entry.date || entry.createdAt || "").slice(0, 4);
  const entryMonth = (entry.date || entry.createdAt || "").slice(0, 7);
  const list = watched || [];

  if (notaMaxima) {
    const yearPerfects = list
      .filter(w => (w.date || w.createdAt || "").slice(0, 4) === entryYear
        && users.every(u => (w.reviews?.[u]?.rating) === 5))
      .sort((a, b) => new Date(a.date || a.createdAt) - new Date(b.date || b.createdAt));
    const isFirst = yearPerfects[0]?.id === entry.id;
    return { emoji: "🏆", text: isFirst ? "Nosso primeiro 5 estrelas do ano" : "Nota máxima do casal" };
  }
  if (entry.emotions?.includes("choramos")) return { emoji: "🥹", text: "Ainda estamos pensando nesse final" };
  if ((bothRated && ratings.every(r => r >= 4)) || entry.emotions?.includes("favorita")) {
    return { emoji: "❤️", text: "Entrou para nossos favoritos" };
  }
  if (entry.where !== "cinema" && entry.emotions?.includes("aconchego")) {
    return { emoji: "🍿", text: "Cinema em casa perfeito" };
  }

  const monthPeers = list.filter(w => (w.date || w.createdAt || "").slice(0, 7) === entryMonth);
  if (monthPeers.length > 1 && avg >= 4) {
    const monthBest = monthPeers.reduce((best, w) => mediaEntry(w) > mediaEntry(best) ? w : best, monthPeers[0]);
    if (monthBest.id === entry.id) return { emoji: "⭐", text: "Melhor nota do mês" };
  }
  if (avg >= 4.5) return { emoji: "✨", text: "Recomendamos muito" };
  if (entry.where === "cinema") return { emoji: "🎬", text: "Valeu cada minuto" };

  const sorted = [...list].sort((a, b) => new Date(a.date || a.createdAt) - new Date(b.date || b.createdAt));
  const idx = sorted.findIndex(w => w.id === entry.id);
  if (idx >= 0) {
    const label = entry.type === "tv" ? "Série" : "Filme";
    return { emoji: "🎞️", text: `${label} #${idx + 1} juntos` };
  }
  return null;
};
// avatar gradiente do design: 1º nome = vermelho, 2º = azul-petróleo
const AvaGrad = ({ name, users, size = 26 }) => (
  <div className={`critica-card__ava ${users?.[0] === name ? "critica-card__ava--a" : "critica-card__ava--b"}`}
    style={{ width: size, height: size, fontSize: Math.max(12, size * 0.46), fontFamily: size >= 40 ? "var(--font-display)" : undefined }}>
    {name?.[0]?.toUpperCase() || "?"}
  </div>
);

// Veredito fofo do casal conforme a diferença entre as duas notas (0 a 4+)
const COUPLE_VERDICTS = [
  { emoji:"💞", label:"Em perfeita sintonia" },
  { emoji:"💕", label:"Quase a mesma vibe" },
  { emoji:"🍿", label:"Gostos diferentes" },
  { emoji:"🎭", label:"Opiniões opostas" },
  { emoji:"🙃", label:"Polos opostos" },
];
const coupleVerdict = diff => COUPLE_VERDICTS[Math.min(Math.ceil(diff),4)];
// detail modal — "Detalhe do filme · crítica do casal" + série (v3)
const DetailModal = ({ entry, users, onClose, onMarkWatched, onEdit, onSaveReview, currentUser, fromWatchlist, onUpdateStatus, onContinueEpisode, onToggleTogether, onDelete, onAlsoWant, prefs, watched = [], coupleId }) => {
  const [inlineRating, setInlineRating] = useState(0);
  const [inlineText, setInlineText] = useState("");
  const [envio, setEnvio] = useState("parado"); // parado | enviando | chegou | guardada
  const fechaEnvio = useRef(null);
  useEffect(() => () => clearTimeout(fechaEnvio.current), []);
  const pendentes = useContext(PendentesCtx);
  const [editingMine, setEditingMine] = useState(false);
  const [statusDropdown, setStatusDropdown] = useState(false);
  const statusRef = useRef(null);
  const [shareFormat, setShareFormat] = useState("story");
  const [shareLoading, setShareLoading] = useState(false);
  const [capturedDataUrl, setCapturedDataUrl] = useState(null);
  const [providers, setProviders] = useState(null);
  const [showShare, setShowShare] = useState(false);
  const [fullOverview, setFullOverview] = useState(false);
  const [album, setAlbum] = useState(null); // null = ainda carregando

  useEffect(() => {
    if (!statusDropdown) return;
    const close = e => { if (statusRef.current && !statusRef.current.contains(e.target)) setStatusDropdown(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [statusDropdown]);

  useEffect(() => {
    if (!entry.tmdbId) {
      // Reset is intentional when the detail receives a local title.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setProviders({ flatrate:[], link:null });
      return;
    }
    const ep = entry.type === "tv" ? "tv" : "movie";
    tmdbRequest(`/${ep}/${entry.tmdbId}/watch/providers`)
      .then(data => {
        const br = data.results?.BR;
        setProviders({ flatrate: br?.flatrate||[], link: br?.link||null });
      })
      .catch(() => setProviders({ flatrate:[], link:null }));
  }, [entry.tmdbId, entry.type]);

  // o álbum é carregado só ao abrir a memória — as fotos não viajam junto com
  // a lista do acervo, que seria pesada demais
  const entryAlbumId = entry.albumId;
  const entryKinds = useMemo(() => albumKinds(entry), [entry]);
  useEffect(() => {
    if (fromWatchlist || !coupleId || !entryAlbumId || !entryKinds.length) return;
    let alive = true;
    loadAlbum(coupleId, entryAlbumId, entryKinds)
      .then(a => { if (alive) setAlbum(a); })
      .catch(err => { console.error(err); if (alive) setAlbum({}); });
    return () => { alive = false; };
  }, [fromWatchlist, coupleId, entryAlbumId, entryKinds]);

  const poster   = entry.poster   ? `${TMDB_IMG}${entry.poster}` : null;
  const backdrop = entry.backdrop ? `${TMDB_BG}${entry.backdrop}` : null;
  const myReview = entry.reviews?.[currentUser];
  const hasMyReview = myReview?.rating || myReview?.text;
  // com o editor da crítica aberto o "Salvar" é o botão cheio da gaveta; "Compartilhar" vira contorno
  const editorAberto = !fromWatchlist && !!onSaveReview && (!hasMyReview || editingMine);

  // nota do casal (escala 10 do design)
  const coupleRatings = users.map(u => entry.reviews?.[u]?.rating || 0);
  const bothRated = !fromWatchlist && users.length === 2 && coupleRatings.every(r => r > 0);
  const anyRated = !fromWatchlist && coupleRatings.some(r => r > 0);
  const coupleAvg = anyRated ? coupleRatings.filter(Boolean).reduce((a, b) => a + b, 0) / coupleRatings.filter(Boolean).length : null;
  const ratingDiff = bothRated ? Math.abs(coupleRatings[0] - coupleRatings[1]) : 0;
  const verdict = bothRated ? coupleVerdict(ratingDiff) : null;

  const startEditMine = () => {
    setInlineRating(myReview?.rating || 0);
    setInlineText(myReview?.text || "");
    setEditingMine(true);
  };

  // Botão: Enviando… → Chegou para {parceiro} ✓ → o formulário fecha. Se o servidor não
  // responde em 4 s, diz que ficou guardada neste aparelho. Se recusa, volta ao normal e o
  // texto continua ali para tentar de novo.
  const parceiro = users.find(u => u !== currentUser) || "";
  const handleInlineSave = async () => {
    if (envio !== "parado") return;
    // a nota entra no cache do aparelho na hora; o formulário fica até o botão contar o fim
    setEditingMine(true);
    const fim = await onSaveReview(entry.id, currentUser, { rating: inlineRating, text: inlineText }, setEnvio);
    if (fim === "chegou" || fim === "guardada") {
      fechaEnvio.current = setTimeout(() => { setEnvio("parado"); setEditingMine(false); }, 1200);
    } else {
      setEnvio("parado");
    }
  };

  const handleFormatChange = v => {
    setShareFormat(v);
    if (capturedDataUrl) setCapturedDataUrl(null);
  };
  const handleShare = async () => {
    setShareLoading(true);
    setCapturedDataUrl(null);
    const specialInfo = specialInfoFor(entry, watched, users);
    const url = await generateSharePng(entry, users, shareFormat, specialInfo);
    setCapturedDataUrl(url);
    setShareLoading(false);
  };
  const shareFileName = `sessao-${entry.title.replace(/[^a-z0-9]/gi, "-").toLowerCase()}.png`;
  const handleDownload = () => {
    if (!capturedDataUrl) return;
    saveImage(capturedDataUrl, shareFileName, entry.title).catch(e => console.error(e));
  };
  const handleWebShare = async () => {
    if (!capturedDataUrl) return;
    try { await shareImage(capturedDataUrl, shareFileName, entry.title); }
    catch (e) { console.error(e); }
  };

  const fmtDur = m => m ? `${Math.floor(m / 60)}h${m % 60 > 0 ? String(m % 60).padStart(2, "0") : ""}` : null;
  const fmtRevDate = () => dataCurta(entry.date);

  // insight contextual do Lumi: maior nota do casal no gênero?
  const lumiInsight = (() => {
    if (prefs?.lumiComments === false || fromWatchlist || !coupleAvg) return null;
    const g = entry.genres?.[0];
    return { lumi: coupleAvg >= 4.5 ? "chorando_emocao" : coupleAvg >= 3.5 ? "feliz" : "pensativo",
      text: coupleAvg >= 4.5 && g ? `“Uma das maiores notas de vocês em ${g.toLowerCase()}.”`
        : verdict ? `“${verdict.label}${verdict.emoji === "💞" ? ". Que sintonia." : "."}”` : null };
  })();

  // frase do Lumi no rodapé da série (ritmo)
  const serieQuote = (() => {
    if (prefs?.lumiComments === false || entry.type !== "tv" || fromWatchlist) return null;
    const hist = entry.episodeHistory || [];
    if (hist.length < 2) return null;
    const days = [...new Set(hist.slice(-5).map(h => h.date))];
    if (days.length >= 3) return `“${days.length} noites seguidas. Que maratona!”`;
    return `“Vocês têm um ritmo bom. Continuem.”`;
  })();

  // idade na watchlist (badge do design)
  const wlMonths = fromWatchlist && entry.addedAt ? Math.floor((new Date() - new Date(entry.addedAt)) / 2592000000) : 0;

  // no celular é uma gaveta que se arrasta; no desktop, um painel no centro
  return (
    <Gaveta onClose={onClose} label={entry.title}
        banner={(
          <div className="mdetail-banner">
            {backdrop && <img src={backdrop} alt="" className="mdetail-banner__bg"/>}
            <div className="mdetail-banner__fade"/>
            <div className="mdetail-banner__row">
              {poster
                ? <img src={poster} alt="" className="mdetail-banner__poster"/>
                : <div className="mdetail-banner__poster"/>}
              <div style={{ paddingBottom: 4, minWidth: 0 }}>
                {entry.type === "tv" && !fromWatchlist && (
                  <div className="mdetail-banner__eyebrow">Série{entry.status === "watching" ? " · assistindo juntos" : ""}</div>
                )}
                {fromWatchlist && wlMonths >= 1 && (
                  <span className="wl-age-badge">na lista há {wlMonths === 1 ? "1 mês" : `${wlMonths} meses`}</span>
                )}
                <div className="mdetail-banner__title">{entry.title}</div>
                <div className="mdetail-banner__meta">
                  {[entry.year, capitalizarGenero(entry.genres?.[0]), fmtDur(entry.runtime)].filter(Boolean).join(" · ")}
                  {!fromWatchlist && entry.where === "cinema" && <> · <span style={{ color: "var(--lente)" }}>no cinema</span></>}
                </div>
              </div>
            </div>
          </div>
        )}
      >
        {/* a nota do casal: os dois corações na mesma régua */}
        {anyRated && (() => {
          const partnerName = users.find(u => u !== currentUser) || null;
          return (
            <NotaDoCasal
              me={{ name: currentUser, rating: entry.reviews?.[currentUser]?.rating || 0 }}
              partner={partnerName ? { name: partnerName, rating: entry.reviews?.[partnerName]?.rating || 0 } : null}
              verdict={verdict?.label}/>
          );
        })()}

        {/* ida ao cinema — onde foi essa memória */}
        {!fromWatchlist && entry.where === "cinema" && (entry.venue || entry.seats || entry.imax) && (
          <div className="field-block field-block--wide">
            <div className="cine-memory-strip">
              <span className="cine-memory-strip__icon"><Ic n="film" s={18}/></span>
              <div>
                <div className="cine-memory-strip__title">{entry.venue || "No cinema"}{entry.imax ? " · sessão especial ✦" : ""}</div>
                <div className="cine-memory-strip__meta">
                  {[fmtSessionDate(entry.date), entry.time, entry.seats && `lugares ${entry.seats}`].filter(Boolean).join(" · ")}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* álbum da noite — sempre presente no acervo, mesmo vazio, pra dar
            um caminho até as fotos em vez de só nota + crítica */}
        {!fromWatchlist && (() => {
          const loading = album === null && entryKinds.length > 0;
          const shots = PHOTO_KINDS.filter(k => album?.[k.key]);
          if (!loading && !shots.length && !onEdit) return null;
          return (
            <div className="field-block field-block--wide">
              <Label>O álbum dessa noite</Label>
              {loading ? (
                <div className="cine-album">
                  {entryKinds.map(k => <div key={k} className="cine-album__item cine-album__item--loading"/>)}
                </div>
              ) : shots.length ? (
                <div className="cine-album">
                  {shots.map(k => (
                    <a key={k.key} href={album[k.key]} target="_blank" rel="noreferrer" className="cine-album__item"
                      onClick={e => {
                        if (!isNativeApp()) return;
                        e.preventDefault();
                        shareImage(album[k.key], `sessao-${k.key}.jpg`, k.label).catch(err => console.error(err));
                      }}>
                      <img src={album[k.key]} alt={k.label}/>
                      <span className="cine-album__cap">{k.label}</span>
                    </a>
                  ))}
                </div>
              ) : (
                <button type="button" className="cine-album__empty" onClick={onEdit}>
                  <span className="cine-album__empty-icone" aria-hidden="true"><Ic n="camera" s={20}/></span>
                  <span className="cine-album__empty-text">
                    <strong>Nenhuma foto guardada ainda</strong>
                    O casal, os ingressos, a pipoca: toque para guardar no álbum
                  </span>
                </button>
              )}
            </div>
          );
        })()}

        {/* emoções da sessão */}
        {!fromWatchlist && entry.emotions?.length > 0 && (
          <div className="field-block field-block--wide">
            <Label>A vibe dessa noite</Label>
            <div className="emotion-tags">
              {entry.emotions.map(id => {
                const em = emotionById(id);
                return em ? <span key={id} className="emotion-tag">{em.emoji} {em.label}</span> : null;
              })}
            </div>
          </div>
        )}

        {/* série: continuar assistindo */}
        {entry.type === "tv" && !fromWatchlist && onContinueEpisode && (() => {
          const last = entry.lastEpisode;
          const next = last ? nextEpisodeOf(last, entry.seasons) : null;
          const hist = [...(entry.episodeHistory || [])].slice(-3).reverse();
          const relDay = ds => {
            if (!ds) return "";
            const today = new Date(); today.setHours(0, 0, 0, 0);
            const d = new Date(ds + "T12:00:00"); d.setHours(0, 0, 0, 0);
            const diff = Math.round((today - d) / 86400000);
            if (diff <= 0) return "Hoje";
            if (diff === 1) return "Ontem";
            if (diff < 7) return `${diff} dias atrás`;
            return dataCurta(d);
          };
          const together = entry.watchedTogether !== false;
          return (
            <div className="field-block field-block--wide">
              <div className="ep-tracker">
                <div className="ep-tracker__eyebrow">{last ? "Vocês pararam em" : "Progresso da série"}</div>
                <div className="ep-tracker__stopped">{last ? `T${last.season} · Episódio ${last.episode}` : "Ainda sem marcador"}</div>
                {last?.name && <div className="ep-tracker__epname">{last.name}</div>}
                {last?.date && <div className="ep-tracker__date">Assistido {relDay(last.date)}</div>}
                {next && <div className="ep-tracker__next"><Ic n="play" s={12}/> A seguir: T{next.season} · Episódio {next.episode}</div>}
                <button className="ep-tracker__btn" onClick={() => onContinueEpisode(entry)}>
                  {last ? "Continuar assistindo" : "Escolher onde pararam"}
                </button>
                {onToggleTogether && (
                  <button className={`ep-toggle ${together ? "ep-toggle--on" : ""}`} onClick={() => onToggleTogether(entry)}>
                    <Ic n="heart" s={15}/> {together ? "Assistimos juntos" : "Marcar como assistido juntos"}
                  </button>
                )}
                <div className="ep-toggle__hint">Só conta o que vocês viram como casal</div>
              </div>

              {hist.length > 0 && (
                <>
                  <Label>O ritmo de vocês</Label>
                  <div className="ep-history">
                    {hist.map((h, i) => (
                      <div key={i} className="ep-history__row" style={{ animationDelay: `${i * 60}ms` }}>
                        <span className="ep-history__check"><Ic n="check" s={12}/></span>
                        <span className="ep-history__label">T{h.season}E{h.episode}</span>
                        <span className="ep-history__when">{relDay(h.date)}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
              {serieQuote && (
                <div className="detail-lumi">
                  <LumiCompanion mood="sentado" line={serieQuote} size={56} className="lumi-co--inline"/>
                </div>
              )}
            </div>
          );
        })()}

        {/* status da série */}
        {entry.type === "tv" && !fromWatchlist && onUpdateStatus && (
          <div className="status-update-wrap" ref={statusRef}>
            <button onClick={() => setStatusDropdown(d => !d)} className="status-update-link">
              <span className={`status-ponto status-ponto--${entry.status || "completed"}`} aria-hidden="true"/>
              {entry.status === "watching" ? "Assistindo" : entry.status === "dropped" ? "Abandonada" : "Concluída"}
              <span className="status-update-link__acao">atualizar</span>
            </button>
            {statusDropdown && (
              <div className="status-mini-dropdown">
                {[["watching", "Assistindo"], ["completed", "Concluída"], ["dropped", "Abandonada"]].map(([v, l]) => (
                  <button key={v}
                    className={`status-mini-item ${(entry.status || "completed") === v ? "status-mini-item--active" : ""}`}
                    onClick={async () => { await onUpdateStatus(entry.id, v); setStatusDropdown(false); }}>
                    {l}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* a crítica do casal — card único com linhas compactas (canvas v3) */}
        {!fromWatchlist && entry.reviews && Object.values(entry.reviews).some(r => r.rating || r.text) && (
          <div className="field-block field-block--wide">
            <Label>A crítica do casal</Label>
            <div className="criticas-card">
              {users.map(u => {
                const rev = entry.reviews?.[u];
                if (!rev || (!rev.rating && !rev.text) || (u === currentUser && editingMine)) return null;
                return (
                  <div key={u} className="critica-row">
                    <AvaGrad name={u} users={users}/>
                    <div className="critica-row__body">
                      <div className="critica-row__head">
                        <span className="critica-row__name">{u}</span>
                        {fmtRevDate() && <span className="critica-row__date">{fmtRevDate()}</span>}
                        {rev.rating > 0 && <span className="critica-row__nota"><Stars val={rev.rating} size={20}/></span>}
                      </div>
                      {rev.text && <p className="critica-row__text"><q>{rev.text}</q></p>}
                      {u === currentUser && pendentes.has(entry.id) && <div className="critica-row__envio" role="status">Enviando…</div>}
                      {u === currentUser && onSaveReview && (
                        <button className="critica-row__editar" onClick={startEditMine}><Ic n="edit" s={13}/> Editar minha crítica</button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            {lumiInsight?.text && (
              <div className="detail-lumi">
                <LumiCompanion mood={lumiInsight.lumi} line={lumiInsight.text} size={56} className="lumi-co--inline"/>
              </div>
            )}
          </div>
        )}

        {/* aguardando crítica */}
        {!fromWatchlist && users.map(u => {
          const r = entry.reviews?.[u];
          if (r?.rating || r?.text) return null;
          if (u === currentUser) return null;
          return (
            <div key={u} className="awaiting-card">
              <AvaGrad name={u} users={users} size={20}/>
              <span className="awaiting-card__text">Aguardando a crítica de {u}</span>
            </div>
          );
        })}

        {/* sua avaliação (inline) */}
        {editorAberto && (
          <div className="inline-review">
            <div className="inline-review__title">{editingMine ? "Editar sua crítica" : "Sua nota"}</div>
            <div className="inline-review__rating-row">
              <AvaGrad name={currentUser} users={users} size={24}/>
              <Stars val={inlineRating} onChange={setInlineRating}/>
            </div>
            <textarea value={inlineText} onChange={e => setInlineText(e.target.value)}
              placeholder="O que você achou?" rows={2}
              className="review-inline__textarea"/>
            <div className="inline-review__actions">
              {editingMine && hasMyReview && envio === "parado" && (
                <button onClick={() => setEditingMine(false)} className="review-inline__button review-inline__button--ghost">
                  Cancelar
                </button>
              )}
              <button onClick={handleInlineSave} disabled={!inlineRating && envio === "parado"}
                className={"review-inline__button" + (envio === "chegou" ? " review-inline__button--chegou" : "")} aria-live="polite">
                {rotuloDoEnvio(envio, parceiro, hasMyReview ? "Salvar alterações" : "Salvar crítica")}
              </button>
            </div>
          </div>
        )}

        {/* onde assistir — só quando há streaming disponível */}
        {entry.tmdbId && providers?.flatrate?.length > 0 && (
          <div className="field-block field-block--wide">
            <Label>Onde assistir</Label>
            <div className="providers-row">
              {providers.flatrate.slice(0, 6).map(p => (
                <div key={p.provider_id} className="provider-chip" title={p.provider_name}>
                  <img src={`https://image.tmdb.org/t/p/w92${p.logo_path}`} alt={p.provider_name} className="provider-logo"/>
                </div>
              ))}
            </div>
            {providers.link && (
              <a href={providers.link} target="_blank" rel="noopener noreferrer" className="justwatch-link">
                <Ic n="link" s={11}/> Ver no JustWatch
              </a>
            )}
          </div>
        )}

        {/* sinopse compacta com "mais" (canvas v3) */}
        {entry.overview && (
          <div className="field-block field-block--wide">
            <Label>Sinopse</Label>
            <p className={`detail-copy ${!fullOverview && entry.overview.length > 180 ? "detail-copy--clamped" : ""}`}>{entry.overview}</p>
            {entry.overview.length > 180 && (
              <button className="detail-more" onClick={() => setFullOverview(o => !o)}>
                {fullOverview ? "menos" : "mais"}
              </button>
            )}
          </div>
        )}

        {/* elenco em chips */}
        {entry.cast?.length > 0 && (
          <div className="field-block field-block--wide">
            <Label>Elenco{entry.director ? ` · direção de ${entry.director}` : ""}</Label>
            <div className="detail-tags">
              {entry.cast.map(c => <span key={c} className="detail-tag detail-tag--muted">{c}</span>)}
            </div>
          </div>
        )}

        {/* rodapé: streaming + links externos */}
        {entry.tmdbId && (
          <div className="mdetail-footrow">
            {providers !== null && providers.flatrate.length === 0 && (
              <span className="mdetail-footrow__empty">não disponível em streaming no Brasil</span>
            )}
            <a className="mdetail-footrow__links" target="_blank" rel="noopener noreferrer"
              href={entry.imdbId
                ? `https://www.imdb.com/title/${entry.imdbId}`
                : `https://www.themoviedb.org/${entry.type === "tv" ? "tv" : "movie"}/${entry.tmdbId}`}>
              {entry.imdbId ? "IMDB · " : ""}{textoNotaExterna("TMDB", entry.tmdbRating) || "TMDB"} ↗
            </a>
          </div>
        )}

        {/* compartilhar como arte */}
        {!fromWatchlist && showShare && (
          <div className="share-section">
            <Label>Compartilhar como arte</Label>
            <div className="share-format-row">
              {[["story", "Stories 9:16"], ["square", "Feed 1:1"]].map(([v, l]) => (
                <button key={v} onClick={() => handleFormatChange(v)}
                  className={`chip ${shareFormat === v ? "chip--active" : ""}`}>
                  {l}
                </button>
              ))}
            </div>
            {!capturedDataUrl && !shareLoading && (
              <button onClick={handleShare} className="pill pill--primary pill--block" style={{ marginTop: 12 }}>Gerar a arte ✦</button>
            )}
            {shareLoading && <div className="share-loading">O Lumi está caprichando na arte...</div>}
            {capturedDataUrl && !shareLoading && (
              <div className="share-done">
                <img src={capturedDataUrl} alt="" className="share-preview"/>
                <div className="share-actions">
                  <button onClick={handleWebShare} className="pill pill--primary" style={{ flex: 1 }}>Compartilhar nos stories ✦</button>
                  <button onClick={handleDownload} className="pill pill--outline pill--sm">Salvar</button>
                </div>
                <button onClick={handleShare} className="share-reset">↺ Gerar de novo</button>
              </div>
            )}
          </div>
        )}

        {/* watchlist: quem adicionou + virar memória */}
        {fromWatchlist && (
          <>
            {prefs?.lumiComments !== false && (
              <div className="lumi-insight" style={{ marginTop: 16 }}>
                <img src={lumiSrc("pointing")} alt="Lumi"/>
                <div className="lumi-insight__text">
                  {wlMonths >= 2 ? "“Esse está esperando faz tempo. Hoje é a noite?”" : "“Boa escolha pra próxima sessão de vocês.”"}
                </div>
              </div>
            )}
            {entry.note && (
              <div className="field-block field-block--wide">
                <Label>Por que assistir</Label>
                <p className="detail-copy detail-copy--italic">"{entry.note}"</p>
              </div>
            )}
            {(() => {
              const wanted = entry.wantedBy?.length ? entry.wantedBy : [entry.suggestedBy].filter(Boolean);
              const both = users.length === 2 && users.every(u => wanted.includes(u));
              const iWant = wanted.includes(currentUser);
              return (
                <div className="field-block field-block--wide">
                  <Label>{both ? "Os dois querem ver" : "Quem quer ver"}</Label>
                  <div className="wl-who">
                    {users.map(u => (
                      <div key={u} className={`wl-who__chip ${wanted.includes(u) ? "wl-who__chip--on" : ""}`}>
                        <AvaGrad name={u} users={users}/>
                        <span>{u}{wanted.includes(u) ? " quer" : <span style={{ color: "var(--text-tertiary)" }}> ainda não</span>}</span>
                      </div>
                    ))}
                  </div>
                  {!both && !iWant && onAlsoWant && (
                    <button className="pill pill--outline pill--block" style={{ marginTop: 10 }}
                      onClick={() => onAlsoWant(entry)}>
                      <Ic n="heart" s={15}/> Eu também quero ver
                    </button>
                  )}
                  {both && (
                    <div className="ep-toggle__hint" style={{ marginTop: 8 }}>vontade combinada — sessão marcada no coração ✦</div>
                  )}
                </div>
              );
            })()}
            {onMarkWatched && (
              <div className="wl-swipe" onClick={() => onMarkWatched(entry)} role="button" tabIndex={0}>
                <div className="wl-swipe__hint">toque para marcar como assistido</div>
                <div className="wl-swipe__track">
                  <div className="wl-swipe__knob">✔</div>
                  <span className="wl-swipe__label">Assistimos juntos →</span>
                </div>
              </div>
            )}
          </>
        )}

        {/* ações */}
        <div className="detail-actions">
          {fromWatchlist ? (
            <>
              {onMarkWatched && <button className="pill pill--primary" onClick={() => onMarkWatched(entry)}>Registrar sessão</button>}
              {onDelete && <button className="pill pill--outline pill--sm" onClick={onDelete}>Remover</button>}
            </>
          ) : (
            <>
              <button className={editorAberto ? "pill pill--outline" : "pill pill--primary"} onClick={() => setShowShare(s => !s)}>Compartilhar ✦</button>
              {onEdit && <button className="icon-round" onClick={onEdit} aria-label="Editar"><Ic n="edit" s={16}/></button>}
              {onDelete && <button className="icon-round icon-round--muted" onClick={onDelete} aria-label="Excluir"><Ic n="trash" s={16}/></button>}
            </>
          )}
        </div>
    </Gaveta>
  );
};


// ============================================================
// V3 — Lumi identity components
// ============================================================

// Splash — premium first-paint while auth resolves
const SplashScreen = ({ leaving }) => (
  <div className={`splash ${leaving ? "splash--out" : ""}`}>
    <div className="splash__glow" aria-hidden="true" />
    <Lumi name="projector" size={186} breathe glow className="splash__lumi" alt="Sessão" />
    <div className="splash__logo">Sessão</div>
    <div className="splash__tagline">o álbum de vocês</div>
    <div className="splash__dots" aria-hidden="true"><span/><span/><span/></div>
  </div>
);

// Content skeleton — shown while the couple's data streams in
const ContentSkeleton = () => (
  <div className="v3-loading">
    <div className="v3-loading__lumi">
      <Lumi name="popcornFlying" size={140} breathe />
      <div className="v3-loading__caption">"Preparando a sessão..."</div>
    </div>
    <div className="skel-stack">
      <div className="skel" style={{ height: 150 }} />
      <div className="skel-row">
        <div className="skel" style={{ flex: 1, height: 86 }} />
        <div className="skel" style={{ flex: 1, height: 86 }} />
      </div>
      {[0, 1, 2].map(i => (
        <div key={i} className="skel-row" style={{ alignItems: "center" }}>
          <div className="skel" style={{ width: 48, height: 68, borderRadius: "var(--raio-s)", flexShrink: 0 }} />
          <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8 }}>
            <div className="skel skel-line" style={{ width: "70%" }} />
            <div className="skel skel-line" style={{ width: "45%" }} />
          </div>
        </div>
      ))}
    </div>
  </div>
);

// Generic Lumi state — empty / offline / error
const LumiState = ({ lumi = "empty", title, text, quote, cta, onCta, breathe = true, ctaVariant = "primary" }) => (
  <div className="lumi-state">
    <Lumi name={lumi} size={196} breathe={breathe} />
    {title && <div className="lumi-state__title">{title}</div>}
    {text && <p className="lumi-state__text">{text}</p>}
    {quote && <div className="lumi-state__quote">{quote}</div>}
    {cta && (
      ctaVariant === "primary"
        ? <button className="lumi-state__cta" onClick={onCta}>{cta}</button>
        : <button className={`pill pill--${ctaVariant}`} style={{ marginTop: 24 }} onClick={onCta}>{cta}</button>
    )}
  </div>
);

// Confetti burst layer — peças geradas no module scope pra manter o render puro
const CONFETTI_COLORS = ["#c9394a", "#c9993a", "#8fd0c0", "#8b7ec8", "#dcb464"];
const CONFETTI_PIECES = Array.from({ length: 44 }, () => ({
  left: Math.random() * 100,
  delay: Math.random() * 0.6,
  dur: 2.6 + Math.random() * 1.8,
  color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
  rot: Math.random() * 360,
}));
const Confetti = ({ count = 44 }) => {
  const pieces = CONFETTI_PIECES.slice(0, count);
  return createPortal(
    <div className="confetti" aria-hidden="true">
      {pieces.map((p, i) => (
        <i key={i} style={{
          left: `${p.left}%`,
          background: p.color,
          transform: `rotate(${p.rot}deg)`,
          animationDelay: `${p.delay}s`,
          animationDuration: `${p.dur}s`,
        }} />
      ))}
    </div>,
    document.body
  );
};

// Celebration modal — episode completed & milestones
const CelebrateModal = ({ variant = "episode", lumi, eyebrow, title, quote, nextLabel, nextValue,
  primaryLabel = "Salvar", onPrimary, secondaryLabel, onSecondary, hint, onClose, confetti = false }) => (
  createPortal(
    <div className="celebrate-backdrop" onClick={e => e.target === e.currentTarget && onClose?.()}>
      {confetti && <Confetti />}
      <div className={`celebrate ${variant === "milestone" ? "celebrate--gold" : ""}`}>
        <div className="celebrate__glow" aria-hidden="true" />
        {lumi && <Lumi name={lumi} size={variant === "milestone" ? 210 : 130} breathe className="celebrate__lumi" />}
        {eyebrow && <div className="celebrate__eyebrow">{eyebrow}</div>}
        {variant === "episode" && <div className="celebrate__check">✔</div>}
        <div className="celebrate__title">{title}</div>
        {quote && <div className="celebrate__quote">{quote}</div>}
        {nextValue && (
          <div className="celebrate__next">
            <div className="celebrate__next-label">{nextLabel || "Próximo"}</div>
            <div className="celebrate__next-value">{nextValue}</div>
          </div>
        )}
        <div className="celebrate__actions">
          {secondaryLabel && (
            <button className="celebrate__btn celebrate__btn--ghost" onClick={onSecondary}>{secondaryLabel}</button>
          )}
          <button
            className="celebrate__btn celebrate__btn--primary"
            onClick={onPrimary}
          >{primaryLabel}</button>
        </div>
        {hint && <div className="celebrate__hint">{hint}</div>}
      </div>
    </div>,
    document.body
  )
);

// EpisodeSheet — navegador de episódios estilo streaming (dados reais da TMDB).
// Dois modos:
//  • "continue": abre direto no próximo episódio marcado. "Concluímos" salva no
//    histórico e sugere o próximo automaticamente (sem reabrir a seleção).
//  • "browse": lista real de temporadas/episódios; toque = definir o marcador.
//    Usado ao ajustar o marcador ou quando a série ainda não tem progresso.
const EpisodeSheet = ({ entry, coupleId, onClose, addToast }) => {
  const hasMarker = !!entry.lastEpisode;
  const [mode, setMode] = useState(hasMarker ? "continue" : "browse");
  const [seasons, setSeasons] = useState(entry.seasons || null);
  const [activeSeason, setActiveSeason] = useState(entry.lastEpisode?.season || entry.seasons?.[0]?.season || 1);
  const [episodesBySeason, setEpisodesBySeason] = useState({});
  const [nextInfo, setNextInfo] = useState(null); // {season, episode, name, still, overview, airDate}
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const together = entry.watchedTogether !== false;

  const marker = entry.lastEpisode || null;

  // 1) garante a lista de temporadas
  useEffect(() => {
    if (seasons?.length) return;
    if (!entry.tmdbId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSeasons([]);
      return;
    }
    let alive = true;
    tmdbSeasonsList(entry.tmdbId)
      .then(s => { if (alive) { setSeasons(s); if (s[0] && !s.find(x => x.season === activeSeason)) setActiveSeason(s[0].season); } })
      .catch(() => alive && setSeasons([]));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // helper: busca episódios de uma temporada (com cache local)
  const loadSeason = async sNum => {
    if (episodesBySeason[sNum]) return episodesBySeason[sNum];
    if (!entry.tmdbId) return [];
    const eps = await tmdbSeason(entry.tmdbId, sNum);
    setEpisodesBySeason(prev => ({ ...prev, [sNum]: eps }));
    return eps;
  };

  // 2) modo browse: carrega a temporada ativa
  useEffect(() => {
    if (mode !== "browse" || seasons === null) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    loadSeason(activeSeason).finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, activeSeason, seasons]);

  // 3) modo continue: resolve o próximo episódio (nome real via TMDB)
  useEffect(() => {
    if (mode !== "continue" || seasons === null) return;
    const nxt = nextEpisodeOf(marker, seasons);
    if (!nxt) {
      // Estado derivado de dados assíncronos já carregados; encerra a navegação.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setNextInfo("finished");
      return;
    }
    setLoading(true);
    loadSeason(nxt.season)
      .then(eps => {
        const found = eps.find(e => e.episode === nxt.episode);
        setNextInfo(found || { season: nxt.season, episode: nxt.episode, name: `Episódio ${nxt.episode}`, still: null, overview: null, airDate: null });
      })
      .catch(() => setNextInfo({ season: nxt.season, episode: nxt.episode, name: `Episódio ${nxt.episode}`, still: null }))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, seasons, entry.lastEpisode]);

  const persist = payload =>
    updateDoc(doc(db, "couples", coupleId, "watched", entry.id), payload)
      .catch(e => { console.error(e); addToast?.("Não foi possível salvar o episódio", "error"); });

  // "Concluímos este episódio": avança o marcador e registra no ritmo (log)
  const completeEpisode = async ep => {
    setSaving(true);
    const rec = { season: ep.season, episode: ep.episode, name: ep.name, date: new Date().toISOString().slice(0, 10), together };
    // ritmo = log recente das sessões, mantido consistente com o marcador (nada depois de ep)
    const history = (entry.episodeHistory || [])
      .filter(h => episodeWatched(h.season, h.episode, ep) && !(h.season === ep.season && h.episode === ep.episode));
    await persist({ lastEpisode: rec, episodeHistory: [...history, rec].slice(-60), status: "watching" });
    setSaving(false);
    addToast?.(`Até T${ep.season} E${ep.episode} guardado ✦`, "success");
    // o próximo é recalculado pelo efeito (entry.lastEpisode muda via snapshot)
  };

  // browse: define o marcador no episódio tocado.
  // Tudo ATÉ ele conta como assistido; episódios posteriores ficam desmarcados.
  const setMarkerTo = async ep => {
    const rec = { season: ep.season, episode: ep.episode, name: ep.name, date: new Date().toISOString().slice(0, 10), together };
    const history = (entry.episodeHistory || [])
      .filter(h => episodeWatched(h.season, h.episode, ep) && !(h.season === ep.season && h.episode === ep.episode));
    await persist({ lastEpisode: rec, episodeHistory: [...history, rec].slice(-60), status: "watching" });
    const wasBack = marker && !episodeWatched(marker.season, marker.episode, ep);
    addToast?.(wasBack ? `Marcador recuado para T${ep.season} E${ep.episode}` : `Assistido até T${ep.season} E${ep.episode} ✦`, "info");
    setMode("continue");
  };

  const stillUrl = p => p ? `https://image.tmdb.org/t/p/w300${p}` : null;
  const fmtAir = d => dataCurta(d, { ano: true });

  return (
    <Overlay onClose={onClose}>
      <Modal title="" onClose={onClose} maxW={480}>
        <div className="ns-head">
          <img src={lumiSrc("holdingPopcorn")} alt=""/>
          <div>
            <div className="ns-head__t">Continuar assistindo</div>
            <div className="ns-head__s">{entry.title}</div>
          </div>
        </div>

        {/* CONTINUE — hero do próximo episódio */}
        {mode === "continue" && (
          <>
            {marker && (
              <div className="ep-marker">
                <span className="ep-marker__check"><Ic n="check" s={12}/></span>
                Vocês pararam em <strong>T{marker.season} · E{marker.episode}</strong>
                {marker.name ? ` — ${marker.name}` : ""}
              </div>
            )}

            {loading && <div className="ep-hero ep-hero--loading"><div className="skel" style={{ height: 150 }}/></div>}

            {!loading && nextInfo === "finished" && (
              <div className="ep-finished">
                <Lumi name="celebrating" size={140} breathe/>
                <div className="ep-finished__title">Vocês maratonaram tudo ✦</div>
                <div className="ep-finished__sub">Acabou a série. Que jornada a dois.</div>
                <button className="pill pill--outline pill--block" style={{ marginTop: 18 }} onClick={() => setMode("browse")}>
                  Rever os episódios
                </button>
              </div>
            )}

            {!loading && nextInfo && nextInfo !== "finished" && (
              <>
                <div className="ep-hero">
                  <div className="ep-hero__still">
                    {stillUrl(nextInfo.still)
                      ? <img src={stillUrl(nextInfo.still)} alt=""/>
                      : <div className="ep-hero__still-fallback"><Ic n="play" s={30}/></div>}
                    <span className="ep-hero__badge">A seguir</span>
                  </div>
                  <div className="ep-hero__body">
                    <div className="ep-hero__eyebrow">T{nextInfo.season} · Episódio {nextInfo.episode}</div>
                    <div className="ep-hero__title">{nextInfo.name}</div>
                    {nextInfo.airDate && <div className="ep-hero__air">{fmtAir(nextInfo.airDate)}</div>}
                    {nextInfo.overview && <p className="ep-hero__overview">{nextInfo.overview}</p>}
                  </div>
                </div>

                <button className="pill pill--primary pill--block" style={{ marginTop: 16 }} disabled={saving}
                  onClick={() => completeEpisode(nextInfo)}>
                  {saving ? "Guardando…" : "Concluímos este episódio"}
                </button>
                <button className="pill pill--outline pill--block" style={{ marginTop: 10 }} onClick={() => setMode("browse")}>
                  Alterar marcador
                </button>
                <div className="ep-toggle__hint ep-toggle__hint--icone" style={{ marginTop: 10 }}>
                  {together ? <><Ic n="heart" s={13}/> Contando como assistido juntos</> : "Marcado como sessão individual"}
                </div>
              </>
            )}

            {/* ritmo recente */}
            {(entry.episodeHistory || []).length > 0 && (
              <>
                <Label>O ritmo de vocês</Label>
                <div className="ep-history">
                  {[...(entry.episodeHistory || [])].slice(-4).reverse().map((h, i) => (
                    <div key={i} className="ep-history__row">
                      <span className="ep-history__check"><Ic n="check" s={12}/></span>
                      <span className="ep-history__label">T{h.season}E{h.episode}{h.name ? ` · ${h.name}` : ""}</span>
                      <span className="ep-history__when">{h.date ? fmtAir(h.date) : ""}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </>
        )}

        {/* BROWSE — lista real de temporadas/episódios */}
        {mode === "browse" && (
          <>
            <div className="ep-browse-hint">
              {marker
                ? "Toque no último episódio que vocês assistiram — tudo antes dele conta como visto"
                : "Onde vocês estão na série? Toque no episódio — os anteriores contam como vistos."}
            </div>

            {seasons === null ? (
              <div className="search-loading">Buscando temporadas...</div>
            ) : seasons.length === 0 ? (
              <div className="ep-browse-hint">Não encontramos os episódios dessa série na TMDB.</div>
            ) : (
              <>
                <div className="chip-row ep-season-tabs">
                  {seasons.map(s => (
                    <button key={s.season} className={`chip ${activeSeason === s.season ? "chip--active" : ""}`}
                      onClick={() => setActiveSeason(s.season)}>
                      {s.name?.toLowerCase().startsWith("temporada") ? s.name : `T${s.season}`}
                    </button>
                  ))}
                </div>

                {loading ? (
                  <div className="ep-list">
                    {[0, 1, 2, 3].map(i => <div key={i} className="skel" style={{ height: 64, borderRadius: "var(--raio-m)" }}/>)}
                  </div>
                ) : (
                  <div className="ep-list">
                    {(episodesBySeason[activeSeason] || []).map(ep => {
                      const isMarker = marker && marker.season === ep.season && marker.episode === ep.episode;
                      const done = episodeWatched(ep.season, ep.episode, marker);
                      return (
                        <button key={ep.episode} className={`ep-row ${isMarker ? "ep-row--marker" : ""} ${done && !isMarker ? "ep-row--done" : ""}`}
                          onClick={() => setMarkerTo(ep)}>
                          <div className="ep-row__num">{isMarker ? <span className="ep-row__marcador" aria-hidden="true"/> : done ? <Ic n="check" s={14}/> : ep.episode}</div>
                          {stillUrl(ep.still)
                            ? <img src={stillUrl(ep.still)} alt="" className="ep-row__still" loading="lazy"/>
                            : <div className="ep-row__still ep-row__still--fallback"><Ic n="tv" s={16}/></div>}
                          <div className="ep-row__body">
                            <div className="ep-row__name">{ep.name}</div>
                            <div className="ep-row__meta">
                              {isMarker ? "Vocês pararam aqui" : done ? "Assistido · toque para voltar até aqui" : ep.airDate ? fmtAir(ep.airDate) : `Episódio ${ep.episode}`}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {marker && (
                  <button className="pill pill--outline pill--block" style={{ marginTop: 14 }} onClick={() => setMode("continue")}>
                    <Ic n="arrow" s={16}/> Voltar para o próximo episódio
                  </button>
                )}
              </>
            )}
          </>
        )}
      </Modal>
    </Overlay>
  );
};


// a barra de abas: quatro abas e o + no meio; a luz da ativa desliza (useAbas)
const ABAS = [
  { id: "home", icone: "home", rotulo: "Início", aria: "Início" },
  { id: "diary", icone: "book", rotulo: "Acervo", aria: "Acervo" },
  null,
  { id: "watchlist", icone: "bookmark", rotulo: "Lista", aria: "Lista a dois" },
  { id: "profile", icone: null, rotulo: "Casal", aria: "Casal" },
];
// na barra lateral (≥ 1024 px) o "+" vira o botão "Registrar" no pé da coluna
const MarcaLateral = () => (
  <div className="v3-nav__marca" aria-hidden="true">
    <img src={lumiSrc("headHappy")} alt="" className="v3-nav__marca-lumi"/>
    <span className="v3-nav__marca-nome">Sessão</span>
  </div>
);
const BarraAbas = ({ page, irPara, navRef, onMais }) => {
  const desktop = useDesktop();
  return (
  <nav className="v3-nav" ref={navRef} aria-label="Principal">
    <span className="v3-nav__luz" aria-hidden="true"/>
    <MarcaLateral/>
    {ordenarAbas(ABAS, desktop).map((aba) => aba ? (
      <button key={aba.id} onClick={() => irPara(aba.id)} aria-label={aba.aria} aria-current={page === aba.id ? "page" : undefined}
        className={`v3-nav__item ${aba.id === "profile" ? "v3-nav__item--gold" : ""} ${page === aba.id ? "v3-nav__item--active" : ""}`}>
        {aba.icone
          ? <Ic n={aba.icone} s={21}/>
          : <img src={lumiSrc(page === "profile" ? "headHappy" : "headNeutral")} alt="" className="v3-nav__lumi"/>}
        <span className="v3-nav__label" aria-hidden="true">{aba.rotulo}</span>
      </button>
    ) : (
      <button key="mais" className="v3-nav__fab" onClick={onMais} aria-label="Registrar ou adicionar">
        <Ic n="plus" s={22}/><span className="v3-nav__fab-rotulo">Registrar</span>
      </button>
    ))}
  </nav>
  );
};

// Dev-only gallery (?v3demo) — valida os componentes V3 sem precisar de login.
// ?v3demo&p=home|acervo|watchlist|perfil renderiza as páginas reais com dados mock.
// Removido do bundle de produção pelo tree-shaking do import.meta.env.DEV.
const DEMO_COUPLE = { uid1: "demo-ana", uid2: "demo-leo", name1: "Ana", name2: "Léo", since: "2025-03-10", createdAt: "2025-03-10T12:00:00.000Z", inviteCode: "PIPOCA-42" };
const DEMO_USERS = ["Ana", "Léo"];
const demoEntry = (i, over = {}) => ({
  id: `d${i}`, type: "movie", title: `Filme ${i}`, year: "2024", poster: null, backdrop: null,
  where: i % 3 === 0 ? "cinema" : "streaming",
  date: `2026-0${(i % 6) + 1}-1${i % 3}`, createdAt: `2026-0${(i % 6) + 1}-1${i % 3}T21:0${i}:00.000Z`,
  genres: ["Drama", "Romance"], runtime: 120 + i * 9,
  reviews: { Ana: { rating: 4 + (i % 2), text: i % 2 ? "Chorei no final e você sabe." : "" }, Léo: { rating: 3 + (i % 3), text: "" } },
  watchedTogether: true, addedBy: "Ana", ...over,
});
const DEMO_WATCHED = [
  // Duna (collection 726871) e O Senhor dos Anéis (119) — sagas parciais
  demoEntry(1, { title: "Duna: Parte II", tmdbId: 693134, poster: "/VMy4UGsI2u3f4fALGeCqCdsQBb.jpg", backdrop: "/eZ239CUp1d6OryZEBPnO2n87gMG.jpg", genres: ["Ficção científica"], emotions: ["favorita", "tensa"], collection: { id: 726871, name: "Duna — Coleção", poster: null } }),
  demoEntry(2, { title: "La La Land", poster: "/AvMietG6xuobpSSdmVnKuTjv4bL.jpg", backdrop: "/nlPCdZlHtRNcF6C9hzUH4ebmV1w.jpg", genres: ["Romance", "Musical"], emotions: ["romantica", "choramos"] }),
  demoEntry(3, { title: "Interestelar", poster: "/tR1XVa5bxgdh2bRw2u0DzrgkO2l.jpg", backdrop: "/8sNiAPPYU14PUepFNeSNGUTiHW.jpg", genres: ["Ficção científica"], emotions: ["choramos", "surpreendente"] }),
  demoEntry(4, { title: "Oppenheimer", poster: "/dUPQszWoRSE9FucJTbVp2bwEi9G.jpg", backdrop: "/neeNHeXjMF5fXoCJRsOmkNGC7q.jpg", emotions: ["tensa", "surpreendente"] }),
  demoEntry(5, { title: "Retrato de uma Jovem em Chamas", poster: "/c3OkDxs7PQuLB12qiwZUDg7ZMO6.jpg", backdrop: "/ivJ5UzT6IzucLVfbZwCCwiJJoBz.jpg", emotions: ["romantica", "choramos", "favorita"] }),
  // O Senhor dos Anéis (collection 119) — só 1 de 3 assistido = maratona em andamento
  demoEntry(7, { title: "O Senhor dos Anéis: A Sociedade do Anel", tmdbId: 120, poster: "/tlvsNCwWEIgwAM23aNzTmMIcPEZ.jpg", backdrop: "/oiwc338EoBgS4sEI2ixAny4KQKg.jpg", genres: ["Fantasia"], emotions: ["favorita"], collection: { id: 119, name: "O Senhor dos Anéis — Coleção", poster: null } }),
  // mais algumas noites, para o acervo ter meses com vários cartazes
  demoEntry(8, { title: "Vidas Passadas", poster: "/toSI71gFF11VnLfz2uiNx6jjNUF.jpg", backdrop: "/7HR38hMBl23lf38MAN63y4pKsHz.jpg", date: "2026-06-03", createdAt: "2026-06-03T22:10:00.000Z", reviews: { Ana: { rating: 5, text: "A cena do bar. Só isso." }, Léo: { rating: 4.5, text: "" } } }),
  demoEntry(9, { title: "Aftersun", poster: "/kXk5veq5oOh6SefMyXq6xtUBevw.jpg", backdrop: "/4jdduww9j5RyzO4ITRcuBFhqNN1.jpg", date: "2026-05-20", createdAt: "2026-05-20T23:00:00.000Z", reviews: { Ana: { rating: 4.5, text: "" }, Léo: { rating: 3.5, text: "Lento, mas o final pegou." } } }),
  demoEntry(10, { title: "Tudo em Todo o Lugar ao Mesmo Tempo", where: "cinema", poster: "/2dSZQGwijlXvMSyuGe0FSgrXnv0.jpg", backdrop: "/fIwiFha3WPu5nHkBeMQ4GzEk0Hv.jpg", date: "2026-05-02", createdAt: "2026-05-02T21:30:00.000Z", reviews: { Ana: { rating: 4, text: "" }, Léo: { rating: 5, text: "Os dedos de salsicha 😂" } } }),
  demoEntry(11, { title: "Antes do Amanhecer", poster: "/gUD2xpkiWaCUabnwMgopECylsKc.jpg", backdrop: "/qA2TyqPldTtoTVY3LKrNIG5g6bH.jpg", date: "2026-03-28", createdAt: "2026-03-28T21:00:00.000Z", reviews: { Ana: { rating: 5, text: "" }, Léo: { rating: 5, text: "" } } }),
  demoEntry(12, { title: "Fleabag", type: "tv", status: "completed", poster: "/vFn0nLPcIggPH5LTWWaJ2hcsGlc.jpg", backdrop: "/hXdQ4MWsEOX6qg6VydKrLb3YJ4g.jpg", date: "2026-04-22", createdAt: "2026-04-22T22:00:00.000Z", genres: ["Comédia", "Drama"], runtime: 25 }),
  demoEntry(6, {
    title: "The Last of Us", type: "tv", status: "watching", tmdbId: 100088, poster: "/qWo5TP7mBijoZrfxBJkUMctkBt0.jpg", backdrop: "/lY2DhbA7Hy44fAKddr06UrXWWaQ.jpg", numberOfSeasons: 2, seasonsWatched: [1],
    seasons: [{ season: 1, episodeCount: 9, name: "Temporada 1" }, { season: 2, episodeCount: 7, name: "Temporada 2" }],
    lastEpisode: { season: 2, episode: 4, name: "Day One", date: new Date().toISOString().slice(0, 10) },
    episodeHistory: [
      { season: 2, episode: 2, name: "Through the Valley", date: "2026-07-13", together: true },
      { season: 2, episode: 3, name: "The Path", date: "2026-07-15", together: true },
      { season: 2, episode: 4, name: "Day One", date: new Date().toISOString().slice(0, 10), together: true },
    ],
  }),
];
const DEMO_WATCHLIST = [
  { id: "w1", title: "Interestelar", type: "movie", year: "2014", poster: "/tR1XVa5bxgdh2bRw2u0DzrgkO2l.jpg", tmdbId: 157336, runtime: 169, tmdbRating: "8.4", genres: ["Ficção científica", "Drama"], overview: "Um grupo de exploradores atravessa um buraco de minhoca em busca de um novo lar para a humanidade.", priority: "alta", suggestedBy: "Ana", wantedBy: ["Ana", "Léo"], addedAt: "2026-02-02T12:00:00.000Z", note: "os dois querem faz tempo" },
  { id: "w2", title: "Mad Max: Estrada da Fúria", type: "movie", year: "2015", poster: "/tH64gzAHDFg7EFcgfkkZyHdGM5P.jpg", tmdbId: 76341, runtime: 120, tmdbRating: "7.6", genres: ["Ação", "Ficção científica"], overview: "Numa terra devastada, Max une forças com Furiosa para fugir de um tirano.", priority: "normal", suggestedBy: "Léo", wantedBy: ["Léo"], addedAt: "2026-06-20T12:00:00.000Z", plan: { date: "2027-01-15", time: "20:30", venue: "Kinoplex · Sala 4", seats: "H7 · H8", imax: true } },
  { id: "w3", title: "Fleabag", type: "tv", year: "2016", poster: "/vFn0nLPcIggPH5LTWWaJ2hcsGlc.jpg", tmdbId: 67070, tmdbRating: "8.7", genres: ["Comédia", "Drama"], overview: "Uma mulher irreverente navega a vida e o amor em Londres enquanto quebra a quarta parede.", priority: "baixa", suggestedBy: "Ana", wantedBy: ["Ana"], addedAt: "2026-07-01T12:00:00.000Z" },
  // mais três, para a lista mostrar os estados da jornada (os dois querem, só um quer, sessão hoje)
  { id: "w4", tmdbId: 915935, title: "Anatomia de uma Queda", type: "movie", year: "2023", poster: "/woXYl0DJTx6TsfYWPkSfNHTsoOx.jpg", runtime: 151, tmdbRating: "7.5", genres: ["Thriller", "Mistério"], overview: "Uma escritora é acusada da morte do marido, e o julgamento vira uma autópsia do casamento.", priority: "normal", suggestedBy: "Ana", wantedBy: ["Ana", "Léo"], addedAt: "2026-09-12T12:00:00.000Z" },
  { id: "w5", tmdbId: 792307, title: "Pobres Criaturas", type: "movie", year: "2023", poster: "/iOdcXYSVzBgmBJzNIlIMOZ6fz0F.jpg", runtime: 141, tmdbRating: "7.6", genres: ["Ficção científica", "Romance"], overview: "Trazida de volta à vida por um cientista, Bella foge para descobrir o mundo.", priority: "normal", suggestedBy: "Léo", wantedBy: ["Léo"], addedAt: "2026-11-20T12:00:00.000Z" },
  { id: "w6", tmdbId: 976893, title: "Dias Perfeitos", type: "movie", year: "2023", poster: "/p4oCDJgtYPg8lWqmeNIsqPwzZ7X.jpg", runtime: 124, tmdbRating: "7.8", genres: ["Drama"], priority: "normal", suggestedBy: "Ana", wantedBy: ["Ana", "Léo"], addedAt: "2026-10-02T12:00:00.000Z", plan: { date: new Date().toISOString().slice(0, 10), time: "21:10", venue: "Cine Belas Artes · Sala 2", seats: "F4 · F5" } },
  // saga LOTR — 1 já assistido (no DEMO_WATCHED) + 2 na lista = card agrupado 1/3
  { id: "s1", tmdbId: 121, title: "O Senhor dos Anéis: As Duas Torres", type: "movie", year: "2002", poster: "/mCs8vxvScCqVM3YFMQIdbrdFEhu.jpg", collection: { id: 119, name: "O Senhor dos Anéis — Coleção", poster: "/9x5456lykdCQTbwN6cVoU3gQsZp.jpg", total: 3 }, sagaOrder: 1, priority: "normal", suggestedBy: "Léo", wantedBy: ["Léo"], addedAt: "2026-07-10T12:00:00.000Z" },
  { id: "s2", tmdbId: 122, title: "O Senhor dos Anéis: O Retorno do Rei", type: "movie", year: "2003", poster: "/rU4oIKv5I4C59DpcXKmT7kNwGI0.jpg", collection: { id: 119, name: "O Senhor dos Anéis — Coleção", poster: "/9x5456lykdCQTbwN6cVoU3gQsZp.jpg", total: 3 }, sagaOrder: 2, priority: "normal", suggestedBy: "Léo", wantedBy: ["Léo"], addedAt: "2026-07-10T12:00:01.000Z" },
];
const noop = () => {};

// &rede=lenta|travada|cortada nos jogos (match, adivinha, sugestoes): o catálogo demora 2,5 s,
// nunca responde (rede travada) ou falha na hora. Serve para ver o esqueleto e o erro dos 8 s.
const redeDoDemo = () => {
  const modo = new URLSearchParams(window.location.search).get("rede");
  if (modo === "travada") return () => new Promise(() => {});
  if (modo === "cortada") return () => Promise.reject(new Error("offline"));
  if (modo === "lenta") return (...a) => new Promise(ok => setTimeout(ok, 1000)).then(() => tmdbCached(...a));
  return undefined; // sem o parâmetro, vale o padrão do componente
};

// ?v3demo&p=avisos dispara avisos de verdade na pilha; com &auto os três saem ao abrir
const DemoAvisos = ({ avisar }) => {
  const tres = useCallback(() => {
    avisar("Sessão registrada no acervo ✦", "success");
    setTimeout(() => avisar("Não foi possível guardar as fotos. A memória continua aqui — tente de novo.", "error"), 350);
    setTimeout(() => avisar("Removido da lista", "info", { desfazer: () => avisar("Voltou para a lista ✦", "success") }), 700);
  }, [avisar]);
  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has("auto")) return undefined;
    const t = setTimeout(tres, 300);
    return () => clearTimeout(t);
  }, [tres]);
  return (
    <div className="v3-page" style={{ padding: "32px 20px", display: "grid", gap: 12, maxWidth: 420, margin: "0 auto" }}>
      <h2 style={{ fontFamily: "var(--font-display)", margin: 0, fontSize: "var(--tipo-25)" }}>Avisos</h2>
      <p style={{ color: "var(--text-secondary)", margin: 0 }}>Toque na pilha para abrir; arraste um aviso para o lado para dispensar.</p>
      <button className="pill pill--primary" onClick={tres}>Disparar 3 avisos</button>
      <button className="pill pill--outline" onClick={() => avisar("Avaliação salva!", "success")}>Sucesso</button>
      <button className="pill pill--outline" onClick={() => avisar("Não foi possível salvar a avaliação", "error")}>Erro</button>
      <button className="pill pill--outline" onClick={() => avisar("Você está offline — salvando localmente", "warning")}>Offline</button>
      <button className="pill pill--outline"
        onClick={() => avisar("Removido do acervo", "info", { desfazer: () => avisar("Voltou para o acervo ✦", "success") })}>
        Remover com desfazer
      </button>
    </div>
  );
};

// ?v3demo&p=app: o app inteiro com dados de exemplo, para testar abas, o +,
// a memória de rolagem e o voltar deslizando sem precisar entrar
// &envio=lento: o "servidor" demora 7 s para responder (como com a rede travada no iPhone);
// sem isso, responde em 0,7 s. Serve para ver o botão, a linha "Enviando…" e a barra de envio.
const DemoApp = () => {
  const { page, irPara, navRef } = useAbas();
  const lento = new URLSearchParams(window.location.search).get("envio") === "lento";
  const [pendentes, setPendentes] = useState(() => new Set());
  const faseDoEnvio = useFaseDaBarra(pendentes.size > 0);
  const salvarDemo = async (id, user, review, aoMudar) => {
    setPendentes(p => new Set(p).add(id));
    const escrita = new Promise(ok => setTimeout(ok, lento ? 7000 : 700));
    escrita.then(() => setPendentes(p => { const n = new Set(p); n.delete(id); return n; }));
    return acompanharEnvio(escrita, { aoMudar });
  };
  const [mais, setMais] = useState(false);
  const [ajustes, setAjustes] = useState(false);
  const demoPrefs = { lumiComments: true, fridayReminders: false, onThisDay: true };
  return (
    <PendentesCtx.Provider value={pendentes}>
    <div className="v3-shell">
      <div className="app-shell__content">
        <div key={page} className="v3-page">
          {page === "home" && <HomePage watched={DEMO_WATCHED} watchlist={DEMO_WATCHLIST} couple={DEMO_COUPLE} currentUser="Ana" users={DEMO_USERS}
            onEscolher={noop} onAdd={noop} onSaveReview={salvarDemo} onUpdateStatus={noop} onContinueEpisode={noop} onToggleTogether={noop}
            onOpenSettings={() => setAjustes(true)} onOpenTicket={noop} onOpenCheckin={noop} onGoWatchlist={() => irPara("watchlist")}
            onGoDiary={() => irPara("diary")} onGoProfile={() => irPara("profile")} onEdit={noop} prefs={demoPrefs}/>}
          {page === "diary" && <DiaryPage watched={DEMO_WATCHED} users={DEMO_USERS} currentUser="Ana" onDelete={noop} onEdit={noop}
            onSaveReview={salvarDemo} onUpdateStatus={noop} onContinueEpisode={noop} onToggleTogether={noop} onAddToWatchlist={noop} prefs={demoPrefs}/>}
          {page === "watchlist" && <WatchlistPage watchlist={DEMO_WATCHLIST} watched={DEMO_WATCHED} users={DEMO_USERS} currentUser="Ana" onDelete={noop}
            onMarkWatched={noop} onEscolher={noop} onAlsoWant={noop} onPlan={noop} onOpenTicket={noop} onCheckin={noop} prefs={demoPrefs}/>}
          {page === "profile" && <ProfilePage watched={DEMO_WATCHED} watchlist={DEMO_WATCHLIST} couple={DEMO_COUPLE} users={DEMO_USERS}
            prefs={demoPrefs} onOpenSettings={() => setAjustes(true)}/>}
        </div>
      </div>
      {mais && <AddSheet onClose={() => setMais(false)} onEscolha={() => setMais(false)}/>}
      {ajustes && <SettingsPage couple={DEMO_COUPLE} users={DEMO_USERS} watched={DEMO_WATCHED} prefs={demoPrefs} onPref={noop}
        onSaveStreamings={async () => {}} onClose={() => setAjustes(false)} onSignOut={noop} onDeleteAccount={noop} onLeaveCouple={noop}/>}
      <BarraAbas page={page} irPara={aba => { setAjustes(false); irPara(aba); }} navRef={navRef} onMais={() => { hapticTap(); setMais(o => !o); }}/>
      <BarraEnvio fase={faseDoEnvio}/>
    </div>
    </PendentesCtx.Provider>
  );
};

const V3Demo = () => {
  const [celeb, setCeleb] = useState(null);
  const { avisos, avisar, remover } = useAvisos();
  const pageParam = new URLSearchParams(window.location.search).get("p");
  const demoPrefs = { lumiComments: true, fridayReminders: true, onThisDay: true };
  // &hora=2 simula a madrugada (Lumi dormindo) sem mexer no relógio
  const demoHourParam = new URLSearchParams(window.location.search).get("hora");
  const demoHour = demoHourParam !== null ? Number(demoHourParam) : null;

  if (pageParam === "app") return <DemoApp/>;

  // a entrada é uma página inteira, sem a barra do app
  if (pageParam === "entrada" || pageParam === "entrada-convite") return (
    <Entrada onGoogle={noop} onApple={null} onEmail={noop} convite={pageParam === "entrada-convite" ? "PIPOCA42" : ""}
      onInstall={noop} onPagina={noop} contato="contato@exemplo.com"/>
  );

  if (pageParam) {
    const pages = {
      home: <HomePage watched={DEMO_WATCHED} watchlist={DEMO_WATCHLIST} couple={DEMO_COUPLE} currentUser="Ana" users={DEMO_USERS}
        onEscolher={noop} onAdd={noop} onSaveReview={noop} onUpdateStatus={noop} onContinueEpisode={noop} onToggleTogether={noop}
        onOpenSettings={noop} onOpenTicket={noop} onOpenCheckin={noop} onGoWatchlist={noop} onGoDiary={noop} onGoProfile={noop} onEdit={noop} prefs={demoPrefs}
        now={demoHour !== null ? new Date(new Date().setHours(demoHour, 0)) : undefined}/>,
      acervo: <DiaryPage watched={DEMO_WATCHED} users={DEMO_USERS} currentUser="Ana" onDelete={noop} onEdit={noop}
        onSaveReview={noop} onUpdateStatus={noop} onContinueEpisode={noop} onToggleTogether={noop} onAddToWatchlist={noop} prefs={demoPrefs}/>,
      watchlist: <WatchlistPage watchlist={DEMO_WATCHLIST} watched={DEMO_WATCHED} users={DEMO_USERS} currentUser="Ana" onDelete={noop}
        onMarkWatched={noop} onEscolher={noop} onAlsoWant={noop} onPlan={noop} onOpenTicket={noop} onCheckin={noop} prefs={demoPrefs}/>,
      perfil: <ProfilePage watched={DEMO_WATCHED} watchlist={DEMO_WATCHLIST} couple={DEMO_COUPLE} users={DEMO_USERS}
        prefs={demoPrefs} onOpenSettings={noop}/>,
      episodio: <EpisodeSheet entry={DEMO_WATCHED.find(w => w.id === "d6")} coupleId={null} onClose={noop} addToast={noop}/>,
      registrar: <WatchedForm users={DEMO_USERS} currentUser="Ana" coupleId={null} addToast={noop}
        initial={{ movie: { ...DEMO_WATCHED[0], tmdbRating: "8.3" }, reviews: { Léo: { rating: 4, text: "" } } }} onSave={noop} onClose={noop}/>,
      addwl: <AddWatchlistModal users={DEMO_USERS} currentUser="Ana" onSave={noop} onSaveSaga={async()=>{}} onClose={noop}/>,
      cinema: <TicketModal couple={DEMO_COUPLE}
        item={{ title: "Superman", poster: null, plan: { date: "2030-07-20", time: "21:40",
          venue: "Cinemark Iguatemi · Sala 6", seats: "H7 · H8", imax: true } }}
        onEdit={noop} onClear={noop} onCheckin={noop} onRegister={noop} onClose={noop}/>,
      roleta: <Roleta watchlist={Array.from({ length: 14 }, (_, i) => ({
        id: `r${i}`, title: ["Dark", "Homem-Aranha", "Arcane", "Gente Grande", "Coringa", "Socorro!", "Rogue One", "As Crônicas de Nárnia", "Batman", "O Cavaleiro das Trevas", "Supergirl", "Interestelar", "Duna", "La La Land"][i],
        type: i % 4 === 0 ? "tv" : "movie", runtime: 90 + i * 6, year: `20${10 + i}`,
      }))} onClose={noop} onRegistrar={noop}/>,
      settings: <SettingsPage couple={DEMO_COUPLE} users={DEMO_USERS} watched={DEMO_WATCHED}
        prefs={demoPrefs} onPref={noop} onSaveStreamings={async () => {}} onClose={noop} onSignOut={noop} onDeleteAccount={noop} onLeaveCouple={noop}/>,
      // &semstreamings mostra a escolha dos streamings antes das sugestões
      mais: <AddSheet onEscolha={noop} onClose={noop}/>,
      marcarcinema: <SearchModal headTitle="Marcar ida ao cinema" headSub="qual filme vocês vão ver?" headLumi="cinemaSign"
        vitrine={VITRINE_CINEMA} onSelect={noop} onClose={noop}/>,
      // a retrospectiva só abre anos encerrados: os dados de exemplo vão para 2025
      retro: <RetroStory couple={DEMO_COUPLE} users={DEMO_USERS} onClose={noop}
        watched={DEMO_WATCHED.map(w => ({ ...w, date: (w.date || "").replace(/^2026/, "2025"), createdAt: (w.createdAt || "").replace(/^2026/, "2025") }))}/>,
      checkin: <CheckinModal item={{ title: "Dias Perfeitos", plan: { time: "21:10", venue: "Cine Belas Artes · Sala 2", seats: "F4 · F5", imax: true } }}
        onRegister={noop} onTicket={noop} onClose={noop}/>,
      planocinema: <CinemaPlanSheet item={DEMO_WATCHLIST[0]} initial={null} novo onSave={noop} onClose={noop}/>,
      escolher: <Escolher users={DEMO_USERS} watchlist={DEMO_WATCHLIST} streamings={[]} prefs={demoPrefs}
        onSessao={noop} onAdivinha={noop} onMatch={noop} onRoleta={noop} onClose={noop}/>,
      adivinha: <Adivinha users={DEMO_USERS} currentUser="Ana" watched={DEMO_WATCHED} watchlist={DEMO_WATCHLIST} streamings={[8, 119]} prefs={demoPrefs} request={redeDoDemo()}
        onSaveStreamings={async () => {}} onSalvarNaLista={async () => {}} onVeredito={async () => {}} loadVereditos={async () => new Set()} onClose={noop}/>,
      match: <Match users={DEMO_USERS} watched={DEMO_WATCHED} watchlist={DEMO_WATCHLIST} streamings={[8, 119]} prefs={demoPrefs} request={redeDoDemo()}
        onSaveStreamings={async () => {}} onSalvarNaLista={async () => {}} loadVereditos={async () => new Set()} onClose={noop}/>,
      sugestoes: <Programacao users={DEMO_USERS} currentUser="Ana" watched={DEMO_WATCHED} watchlist={DEMO_WATCHLIST}
        streamings={new URLSearchParams(window.location.search).has("semstreamings") ? [] : [8, 119]} prefs={demoPrefs} request={redeDoDemo()}
        onSaveStreamings={async () => {}} onAddWatchlist={noop} onAlsoWant={noop}
        onVeredito={async () => {}} loadVereditos={async () => new Set()} onClose={noop}/>,
      delete: <DeleteAccountModal kind="handover" staying="Léo" onExport={noop} deleting={false} error="" onCancel={noop} onConfirm={noop}/>,
      sair: <LeaveCoupleModal kind="partner" staying="Ana" onExport={noop} leaving={false} error="" onCancel={noop} onConfirm={noop}/>,
      erro: <LumiState lumi="error" title="O diário não carregou" text={loadErrorMessage({ code: "resource-exhausted" })}
        cta="Tentar de novo" ctaVariant="outline" onCta={noop}/>,
      avisos: <DemoAvisos avisar={avisar}/>,
      // as duas barras lado a lado: "Sem internet" e "Enviando" não podem parecer a mesma coisa
      envio: (
        <div className="v3-page" style={{ padding: "32px 20px", display: "grid", gap: 16, maxWidth: 420, margin: "0 auto" }}>
          <div className="v3-eyebrow">Sem internet</div>
          <div className="offline-bar" style={{ position: "static", transform: "none" }}>
            <img src={lumiSrc("offline")} alt="" className="offline-bar__lumi"/>
            <span className="offline-bar__text">"Sem internet. Guardo tudo até vocês voltarem."</span>
          </div>
          <div className="v3-eyebrow">Enviando</div>
          <BarraEnvio fase="enviando" estatica/>
          <div className="v3-eyebrow">Enviado</div>
          <BarraEnvio fase="enviado" estatica/>
        </div>
      ),
    };
    return (
      <div className="v3-shell">
        <Avisos avisos={avisos} onRemover={remover}/>
        <div className="app-shell__content">{pages[pageParam] || <div style={{ padding: 40 }}>página desconhecida</div>}</div>
        <nav className="v3-nav">
          <MarcaLateral/>
          {ordenarAbas([["home", "home", "Início"], ["acervo", "book", "Acervo"], null, ["watchlist", "bookmark", "Lista"], ["perfil", null, "Casal"]], ehDesktop()).map((t, i) => t
            ? <span key={t[0]} className={`v3-nav__item ${pageParam === t[0] ? "v3-nav__item--active" : ""}`}>
                {t[1] ? <Ic n={t[1]} s={21}/> : <img src={lumiSrc(pageParam === "perfil" ? "headHappy" : "headNeutral")} alt="" className="v3-nav__lumi"/>}
                <span className="v3-nav__label">{t[2]}</span>
              </span>
            : <span key={i} className="v3-nav__fab"><Ic n="plus" s={22}/><span className="v3-nav__fab-rotulo">Registrar</span></span>)}
        </nav>
      </div>
    );
  }
  return (
    <div style={{ maxWidth: 420, margin: "0 auto", padding: "24px 16px 80px" }}>
      <h2 style={{ fontFamily: "var(--font-display)" }}>V3 demo</h2>

      <div className="v3-eyebrow">Continue hero</div>
      <button className="continue-hero">
        <div className="continue-hero__eyebrow">Continue de onde pararam</div>
        <div className="continue-hero__title">The Last of Us</div>
        <div className="continue-hero__meta">T2 · Episódio 4 assistido · próximo: E5</div>
        <div className="continue-hero__bar"><span style={{ width: "38%" }}/></div>
        <span className="continue-hero__btn">▶ Continuar</span>
        <img src={lumiSrc("peeking")} alt="" className="continue-hero__peek"/>
      </button>

      <div className="v3-eyebrow">Episode tracker</div>
      <div className="ep-tracker">
        <div className="ep-tracker__eyebrow">Vocês pararam em</div>
        <div className="ep-tracker__stopped">T2 · Episódio 4</div>
        <div className="ep-tracker__date">Assistido Ontem</div>
        <div className="ep-tracker__next">▶ Próximo: T2 · Episódio 5</div>
        <button className="ep-tracker__btn">Continuar assistindo</button>
        <button className="ep-toggle ep-toggle--on">❤ Assistimos juntos</button>
        <div className="ep-toggle__hint">Só conta o que vocês viram como casal</div>
      </div>
      <div className="ep-history">
        {[["T2E4","Hoje"],["T2E3","Ontem"],["T2E2","Domingo"]].map(([l,w])=>(
          <div key={l} className="ep-history__row">
            <span className="ep-history__check">✔</span>
            <span className="ep-history__label">{l}</span>
            <span className="ep-history__when">{w}</span>
          </div>
        ))}
      </div>

      <div className="v3-eyebrow">Lumi note</div>
      <div className="lumi-note">
        <img src={lumiSrc("pointing")} alt="Lumi"/>
        <div className="lumi-note__text">"Interestelar está aí há 3 meses. Hoje é a noite dele?"</div>
      </div>

      <div className="v3-eyebrow">Celebrations</div>
      <div style={{ display: "flex", gap: 10, marginBottom: 20 }}>
        <button className="lumi-state__cta" onClick={()=>setCeleb("episode")}>Episódio</button>
        <button className="lumi-state__cta" onClick={()=>setCeleb("milestone")}>Marco</button>
      </div>
      {celeb === "episode" && (
        <CelebrateModal variant="episode" lumi="holdingPopcorn" title="Episódio concluído"
          quote={`"Mais um episódio para a coleção de vocês."`} nextLabel="Próximo" nextValue="T2 · E5"
          primaryLabel="Salvar" hint="um toque, e a memória está guardada"
          onPrimary={()=>setCeleb(null)} onClose={()=>setCeleb(null)}/>
      )}
      {celeb === "milestone" && (
        <CelebrateModal variant="milestone" lumi="milestone100" eyebrow="Conquista desbloqueada"
          title="100 filmes" quote={`"Cem histórias vividas juntos. Que coleção linda."`}
          primaryLabel="Continuar" secondaryLabel="Compartilhar ✦" confetti
          onPrimary={()=>setCeleb(null)} onSecondary={()=>setCeleb(null)} onClose={()=>setCeleb(null)}/>
      )}

      <div className="v3-eyebrow">Empty state</div>
      <LumiState lumi="empty" title="Nenhuma sessão ainda"
        text={<>Toda grande história começa<br/>com um primeiro filme.</>}
        cta="Guardar a primeira memória"/>

      <div className="v3-eyebrow">Skeleton</div>
      <ContentSkeleton/>

      <div className="v3-eyebrow">Offline bar</div>
      <div className="offline-bar" style={{ position: "static", transform: "none", margin: "10px 0" }}>
        <img src={lumiSrc("offline")} alt="" className="offline-bar__lumi"/>
        <span className="offline-bar__text">"Sem internet. Guardo tudo até vocês voltarem."</span>
      </div>

      <div className="v3-eyebrow">Home pair + pills</div>
      <div className="home-pair">
        <div className="home-pair__card">
          <div className="home-pair__label">Compatibilidade</div>
          <div className="home-pair__big">94%</div>
        </div>
        <div className="home-pair__card">
          <div className="home-pair__label">Próximo marco</div>
          <div className="home-pair__mid">100 filmes</div>
          <img src={lumiSrc("headSmiling")} alt="" className="home-pair__head"/>
        </div>
      </div>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 18 }}>
        <button className="pill pill--primary">Continuar assistindo</button>
        <button className="pill pill--outline">Compartilhar ✦</button>
        <button className="pill pill--outline">Editar</button>
        <button className="pill pill--outline">＋ Adicionar à Lista</button>
      </div>
      <div className="chip-row" style={{ marginBottom: 18 }}>
        <span className="chip chip--active">Tudo</span><span className="chip">Filmes</span>
        <span className="chip">Séries</span><span className="chip chip--gold">no cinema 🎟</span>
      </div>

      <div className="v3-eyebrow">Acervo grid</div>
      <div className="acervo-grid" style={{ marginBottom: 18 }}>
        {[["Duna: Parte II", "8,8"], ["The Last of Us", "9,1"], ["La La Land", "9,4"]].map(([t, n]) => (
          <div key={t} className="acervo-item">
            <div className="acervo-item__poster"><span className="acervo-item__nota">{n}</span></div>
            <span className="acervo-item__title">{t}</span>
          </div>
        ))}
      </div>

      <div className="v3-eyebrow">Nota do casal + chips</div>
      <div className="nota-pair" style={{ marginBottom: 12 }}>
        <div className="nota-casal">
          <div className="nota-casal__label">NOTA DO CASAL</div>
          <div className="nota-casal__value">8,8</div>
        </div>
        <div className="nota-users">
          <div className="nota-users__row"><span>Ana</span><span>9,0</span></div>
          <div className="nota-users__row"><span>Léo</span><span>8,5</span></div>
        </div>
      </div>
      <div className="ns-chips" style={{ marginBottom: 18 }}>
        <div className="ns-chip"><div className="ns-chip__who">Ana</div><div className="ns-chip__val">9,0</div></div>
        <div className="ns-chip"><div className="ns-chip__who">Léo</div><div className="ns-chip__val">8,5</div></div>
        <div className="ns-chip ns-chip--juntos"><div className="ns-chip__who">Juntos</div><div className="ns-chip__val">8,8</div></div>
      </div>

      <div className="v3-eyebrow">Virar memória (swipe)</div>
      <div className="wl-swipe" style={{ marginBottom: 18 }}>
        <div className="wl-swipe__hint">toque para marcar como assistido</div>
        <div className="wl-swipe__track">
          <div className="wl-swipe__knob">✔</div>
          <span className="wl-swipe__label">Assistimos juntos →</span>
        </div>
      </div>

      <div className="v3-eyebrow">Ingresso (modo cinema)</div>
      <div className="ticket" style={{ marginBottom: 24 }}>
        <div className="ticket__top">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span className="ticket__brand">Sessão · admit two</span>
            <span style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: "var(--tipo-20)", color: "var(--accent)" }}>❤</span>
          </div>
          <div className="ticket__title">Superman</div>
          <div className="ticket__venue">Cinemark Iguatemi · Sala 6</div>
          <div className="ticket__fields">
            <div><div className="ticket__f-label">data</div><div className="ticket__f-value">sáb 19 jul</div></div>
            <div><div className="ticket__f-label">horário</div><div className="ticket__f-value">21h40</div></div>
            <div><div className="ticket__f-label">lugares</div><div className="ticket__f-value">H7 · H8</div></div>
          </div>
        </div>
        <div className="ticket__perf"><i/><i/></div>
        <div className="ticket__bottom">
          <div style={{ flex: 1 }}>
            <div className="ticket__f-label">casal</div>
            <div className="ticket__couple">Ana & Léo</div>
          </div>
          <div className="ticket__barcode"/>
        </div>
        <img src={lumiSrc("peeking")} alt="" className="ticket__lumi"/>
      </div>

      <div className="v3-eyebrow">Estatísticas</div>
      <div className="stats-chart" style={{ marginBottom: 18 }}>
        <div className="stats-chart__head">
          <span className="stats-chart__title">Sessões por mês</span>
          <span className="stats-chart__year">2026</span>
        </div>
        <div className="stats-bars">
          {[34, 50, 42, 58, 46, 64, 80].map((h, i) => (
            <div key={i} className={`stats-bar ${i === 6 ? "stats-bar--hot" : ""}`}>
              <i style={{ height: h }}/>
              <span>{"JFMAMJJ"[i]}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="v3-eyebrow">Nav v3 (estática)</div>
      <div className="v3-nav" style={{ position: "static", borderRadius: "var(--raio-l)", border: "1px solid var(--border-subtle)", height: 74, padding: 0 }}>
        <span className="v3-nav__item v3-nav__item--active"><Ic n="home" s={21}/></span>
        <span className="v3-nav__item"><Ic n="book" s={21}/></span>
        <span className="v3-nav__fab">+</span>
        <span className="v3-nav__item"><Ic n="bookmark" s={21}/></span>
        <span className="v3-nav__item v3-nav__item--gold"><img src={lumiSrc("headNeutral")} alt="" className="v3-nav__lumi"/></span>
      </div>
    </div>
  );
};

// login + onboarding — "Oi! Eu sou o Lumi" → "Como funciona" → login (v3)
// conta própria: entrar, criar conta e recuperar senha com e-mail
const EmailAuthSheet = ({ onClose }) => {
  const [mode, setMode] = useState("login"); // login | signup | reset
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const go = next => { setMode(next); setError(""); setNotice(""); };
  const resetSent = "Se houver uma conta com esse e-mail, o link para criar uma senha nova chega em instantes. Confira também o spam.";

  const submit = async e => {
    e.preventDefault();
    const invalid = validateEmailForm({ mode, name, email, password });
    if (invalid) { setError(invalid); return; }
    setBusy(true); setError(""); setNotice("");
    try {
      if (mode === "signup") await signUpWithEmail(auth, { name, email, password });
      else if (mode === "login") await signInWithEmail(auth, { email, password });
      else { await sendReset(auth, email); setNotice(resetSent); }
    } catch (err) {
      // o reset nunca confirma se o e-mail tem conta
      if (mode === "reset" && err?.code === "auth/user-not-found") setNotice(resetSent);
      else { console.error(err); setError(authErrorMessage(err)); }
    } finally {
      setBusy(false);
    }
  };

  const title = { login: "Entrar com e-mail", signup: "Criar conta", reset: "Recuperar senha" }[mode];
  return (
    <Overlay onClose={() => { if (!busy) onClose(); }}>
      <Modal title={title} onClose={onClose} closeDisabled={busy} maxW={420}>
        <form className="email-auth" onSubmit={submit} noValidate>
          {mode === "signup" && (
            <label className="email-auth__field">
              <span>Como quer ser chamado</span>
              <input className="text-input" value={name} onChange={e => setName(e.target.value)}
                autoComplete="given-name" maxLength={40} enterKeyHint="next" disabled={busy}/>
            </label>
          )}
          <label className="email-auth__field">
            <span>E-mail</span>
            <input className="text-input" type="email" inputMode="email" value={email} onChange={e => setEmail(e.target.value)}
              autoComplete={mode === "signup" ? "email" : "username"} autoCapitalize="none" spellCheck={false}
              enterKeyHint={mode === "reset" ? "send" : "next"} disabled={busy}/>
          </label>
          {mode !== "reset" && (
            <label className="email-auth__field">
              <span>Senha{mode === "signup" ? ` (mínimo ${MIN_PASSWORD} caracteres)` : ""}</span>
              <span className="email-auth__pw">
                <input className="text-input" type={showPassword ? "text" : "password"} value={password}
                  onChange={e => setPassword(e.target.value)}
                  autoComplete={mode === "signup" ? "new-password" : "current-password"} enterKeyHint="go" disabled={busy}/>
                <button type="button" className="email-auth__eye" onClick={() => setShowPassword(v => !v)}
                  aria-label={showPassword ? "Esconder senha" : "Mostrar senha"} aria-pressed={showPassword}>
                  {showPassword ? "ocultar" : "mostrar"}
                </button>
              </span>
            </label>
          )}
          {error && <p className="email-auth__error" role="alert">{error}</p>}
          {notice && <p className="email-auth__notice" role="status">{notice}</p>}
          <button type="submit" className="pill pill--primary pill--block" disabled={busy}>
            {busy ? "Um instante…" : { login: "Entrar", signup: "Criar minha conta", reset: "Enviar link" }[mode]}
          </button>
          <div className="email-auth__links">
            {mode === "login" && <>
              <button type="button" onClick={() => go("reset")}>Esqueci minha senha</button>
              <button type="button" onClick={() => go("signup")}>Criar conta</button>
            </>}
            {mode !== "login" && <button type="button" onClick={() => go("login")}>Já tenho conta</button>}
          </div>
        </form>
      </Modal>
    </Overlay>
  );
};

// A entrada: a fachada do cinema (ui/Entrada.jsx) explica o Sessão antes do login.
// Quem chega pelo link de convite vê o letreiro falando com ela.
const LoginScreen = ({ onLogin, onAppleLogin, loading, onInstall }) => {
  const [emailOpen, setEmailOpen] = useState(false);
  return (
    <>
      <Entrada onGoogle={onLogin} onApple={canSignInWithApple() ? onAppleLogin : null}
        onEmail={() => setEmailOpen(true)} loading={loading} convite={pendingInvite()}
        onInstall={onInstall} mostrarInstalar={!isNativeApp()}
        onPagina={openSitePage} contato={SUPPORT_EMAIL}/>
      {emailOpen && <EmailAuthSheet onClose={() => setEmailOpen(false)}/>}
    </>
  );
};

// convite aberto por link (?convite=CODIGO): guardado até a pessoa entrar
const PENDING_INVITE = "sessao-convite";
const pendingInvite = () => { try { return sessionStorage.getItem(PENDING_INVITE) || ""; } catch { return ""; } };
const clearPendingInvite = () => { try { sessionStorage.removeItem(PENDING_INVITE); } catch { /* sem storage */ } };

// couple setup (create or join)
const CoupleSetup = ({ authUser, onCreate, onJoin, onSignOut }) => {
  const [tab, setTab] = useState(() => pendingInvite() ? "join" : "create");
  const [myName, setMyName] = useState(authUser?.displayName || "");
  const [since, setSince] = useState("");
  const [code, setCode] = useState(pendingInvite);
  const [joinName, setJoinName] = useState(authUser?.displayName || "");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  const handleCreate = async () => {
    if (!myName.trim()) return;
    setLoading(true);
    setErr("");
    try {
      await onCreate(myName.trim(), since);
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = async () => {
    if (!code.trim() || !joinName.trim()) return;
    setLoading(true);
    setErr("");
    try {
      await onJoin(normalizeInviteCode(code), joinName.trim());
      clearPendingInvite();
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  };

  const inp = {
    background: "rgba(255,255,255,0.07)",
    border: "1px solid var(--border-default)",
    borderRadius: "var(--raio-m)",
    padding: "13px 18px",
    color: "var(--text-primary)",
    fontSize: "var(--tipo-16)",
    outline: "none",
    textAlign: "center",
    width: "100%",
    boxSizing: "border-box",
  };

  return (
    <div className="auth-screen">
      <div className="auth-card">
        <Lumi name="waving" size={120} breathe style={{ margin: "0 auto 6px" }} alt="Lumi acenando" />
        <h1 className="auth-title auth-title--large">
          Sessão <span className="days-highlight">❤️</span>
        </h1>
        <p className="auth-subtitle">{authUser?.displayName ? `Olá, ${authUser.displayName.split(" ")[0]}!` : "Olá!"} Configure seu diário.</p>
        {onSignOut && (
          <button type="button" onClick={onSignOut} className="auth-signout">
            Sair / trocar de conta
          </button>
        )}

        <div className="auth-tabs">
          {[["create", "Criar casal"], ["join", "Tenho um convite"]].map(([value, label]) => (
            <button
              key={value}
              onClick={() => {
                setTab(value);
                setErr("");
              }}
              className="auth-tab"
              data-active={tab === value}
              type="button"
            >
              {label}
            </button>
          ))}
        </div>

        {tab === "create" && (
          <div className="auth-stack">
            <input aria-label="Seu nome" className="auth-input" value={myName} onChange={e => setMyName(e.target.value)} placeholder="Seu nome" style={inp} maxLength={40} autoComplete="name" />
            <p className="auth-note">Você receberá um código para convidar sua pessoa</p>
            <p className="auth-note auth-note--compact">Quando começou o relacionamento de vocês? (opcional)</p>
            <input aria-label="Data em que o relacionamento começou" type="date" className="auth-input" value={since} onChange={e => setSince(e.target.value)} style={inp} />
            {err && <p className="error-text" role="alert">{err}</p>}
            <button
              onClick={handleCreate}
              disabled={loading || !myName.trim()}
              className="auth-btn auth-btn--accent"
              type="button"
            >
              {loading ? "Criando..." : "Criar nosso diário"}
            </button>
          </div>
        )}

        {tab === "join" && (
          <div className="auth-stack">
            <input aria-label="Seu nome" className="auth-input" value={joinName} onChange={e => setJoinName(e.target.value)} placeholder="Seu nome" style={inp} maxLength={40} autoComplete="name" />
            <input
              aria-label="Código de convite"
              className="auth-input"
              value={code}
              onChange={e => setCode(normalizeInviteCode(e.target.value))}
              placeholder="Código de convite"
              style={{ ...inp, letterSpacing: 3, fontWeight: 700, fontSize: "var(--tipo-20)" }}
              maxLength={INVITE_CODE_LENGTH}
              inputMode="text"
              autoCapitalize="characters"
              autoCorrect="off"
            />
            {err && <p className="error-text" role="alert">{err}</p>}
            <button
              onClick={handleJoin}
              disabled={loading || !isInviteCodeValid(code) || !joinName.trim()}
              className="auth-btn auth-btn--violet"
              type="button"
            >
              {loading ? "Entrando..." : "Entrar no diário"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

// invite code display (after creating couple)
const InviteScreen = ({ inviteCode, couple, onContinue, onSignOut }) => {
  const [copied, setCopied] = useState(false);
  const inviteText = `Entra no nosso diário Sessão com o código ${inviteCode}: ${publicOrigin()}/?convite=${inviteCode}`;
  const copyInvite = async () => {
    await navigator.clipboard?.writeText(inviteCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };
  const shareInvite = () => shareText({ title: "Nosso diário Sessão", text: inviteText });

  return <div className="auth-screen">
    <div className="auth-card">
      <Lumi name="celebrating" size={120} breathe style={{ margin: "0 auto 6px" }} alt="Lumi comemorando" />
      <h2 className="auth-title" style={{ fontSize: "var(--tipo-31)", marginBottom: 8 }}>Diário criado!</h2>
      <p className="auth-subtitle auth-callout">
        Compartilhe o código abaixo com {couple.name1 === "?" ? "sua pessoa" : couple.name2 || "sua pessoa"} para ela entrar no diário.
      </p>
      <div className="invite-dash">
        <div>
          <div className="invite-dash__label">seu código de casal</div>
          <div className="invite-dash__code">{inviteCode}</div>
        </div>
        <button type="button" className="invite-dash__copy" onClick={() => copyInvite().catch(() => {})}>
          {copied ? "Copiado ✔" : "Copiar"}
        </button>
      </div>
      <p className="auth-note">Quando sua pessoa usar o código, o diário será atualizado automaticamente.</p>
      {canShareText() && (
        <button type="button" onClick={() => shareInvite().catch(() => {})} className="auth-btn auth-btn--share">
          Enviar convite
        </button>
      )}
      <button type="button" onClick={onContinue} className="auth-btn auth-btn--violet invite-continue">
        Começar enquanto espero
      </button>
      {onSignOut && (
        <button type="button" onClick={onSignOut} className="auth-signout">
          Sair / trocar de conta
        </button>
      )}
    </div>
  </div>;
};

// home page — v3: a Home responde uma única pergunta, "o que faz sentido agora?" —
// um único card principal muda por prioridade (avaliação pendente > sessão marcada >
// continue assistindo > sugestão do Lumi), o resto é identidade do casal + memórias.
const HomePage = ({ watched, watchlist, couple, currentUser, users, coupleId, addToast, onAdd,
  onSaveReview, onUpdateStatus, onContinueEpisode, onToggleTogether, onOpenSettings,
  onOpenTicket, onOpenCheckin, onGoWatchlist, onGoDiary, onGoProfile,
  onEdit, onDelete, onEscolher, prefs, now }) => {
  const [sel, setSel] = useState(null);
  const [editing, setEditing] = useState(null);

  // Sessão Wrapped: em dezembro o ano atual abre aqui, na Início, sem esconder em Casal
  const anoDoWrapped = String(new Date().getFullYear());
  const wrappedAberto = temporadaDoWrapped() && anosDaRetrospectiva(watched).includes(anoDoWrapped);
  const [retroAno, setRetroAno] = useState(null);
  const [mostrarIntro, setMostrarIntro] = useState(false);
  const [surpresa, setSurpresa] = useState(() => {
    // a surpresa só existe no app de verdade (com casal), uma vez por ano
    if (!coupleId || typeof window === "undefined") return false;
    let jaVista = false;
    try { jaVista = window.localStorage.getItem(`sessao-wrapped-${new Date().getFullYear()}-seen`) === "1"; } catch { /* sem armazenamento: oferece de novo */ }
    return deveOferecerSurpresa({ anos: anosDaRetrospectiva(watched), jaVista });
  });
  const fecharSurpresa = () => {
    setSurpresa(false);
    try { window.localStorage.setItem(`sessao-wrapped-${new Date().getFullYear()}-seen`, "1"); } catch { /* ok */ }
  };

  const total = watched.length;
  const watching = watched.filter(w => w.type === "tv" && w.status === "watching");
  const compat = coupleCompat(watched, users);

  // "1 ano e 8 meses de relacionamento" — o tempo do casal, não o tempo no app
  const togetherLabel = relationshipLine(couple.since);

  // próxima ida ao cinema — nasce automaticamente de um item planejado na watchlist.
  // prioriza a sessão que ainda vem (hoje/marcada); se só houver uma que já passou,
  // ela aparece como lembrete pendente.
  const plannedSessions = watchlist.filter(w => w.plan?.date)
    .sort((a, b) => new Date(a.plan.date) - new Date(b.plan.date));
  const nextSession = plannedSessions.find(w => wlState(w) !== "passou") || plannedSessions[0] || null;

  // Continuar assistindo — série em andamento mais recente (só o que foi visto juntos)
  const continueEntry = watching
    .filter(w => w.watchedTogether !== false)
    .sort((a, b) => new Date(b.lastEpisode?.date || b.date || b.createdAt) - new Date(a.lastEpisode?.date || a.date || a.createdAt))[0] || null;
  const contLast = continueEntry?.lastEpisode || null;
  const contNext = contLast ? nextEpisodeOf(contLast, continueEntry.seasons) : null;
  const contProgress = continueEntry ? (() => {
    // progresso real: episódios até o marcador / total (usa temporadas da TMDB)
    const total = episodesTotal(continueEntry.seasons);
    if (total > 0 && contLast) return Math.max(4, Math.min(100, Math.round(episodesWatchedCount(contLast, continueEntry.seasons) / total * 100)));
    // fallback quando não há dados de temporada
    const seasons = continueEntry.numberOfSeasons || Math.max(contLast?.season || 1, 1);
    const done = contLast ? (contLast.season - 1) + Math.min((contLast.episode || 0) / 10, 0.95) : 0;
    return Math.max(6, Math.min(96, Math.round(done / seasons * 100)));
  })() : 0;

  // última sessão / memória
  const last = [...watched].sort((a, b) => new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt))[0] || null;
  const lastQuote = last ? (() => {
    for (const u of users) { const t = last.reviews?.[u]?.text?.trim(); if (t) return t; }
    return null;
  })() : null;

  // avaliação pendente — a memória recente que {currentUser} ainda não avaliou
  const pendingReview = (() => {
    const candidate = [...watched]
      .filter(w => !w.reviews?.[currentUser]?.rating)
      .sort((a, b) => new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt))[0];
    if (!candidate) return null;
    const d = candidate.date || (candidate.createdAt || "").slice(0, 10);
    const days = d ? Math.floor((new Date() - new Date(d + "T12:00:00")) / 86400000) : 999;
    return days <= 14 ? candidate : null;
  })();

  // "última memória" evita repetir o mesmo título do card de avaliação pendente logo acima
  const lastMemory = (pendingReview && last?.id === pendingReview.id)
    ? [...watched].filter(w => w.id !== last.id).sort((a, b) => new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt))[0] || null
    : last;
  const lastMemoryQuote = lastMemory === last ? lastQuote : (lastMemory ? (() => {
    for (const u of users) { const t = lastMemory.reviews?.[u]?.text?.trim(); if (t) return t; }
    return null;
  })() : null);

  // o card principal — a Home nunca mostra mais de um ao mesmo tempo
  const mainCard = pendingReview ? "review" : nextSession ? "session" : continueEntry ? "continue" : "suggestion";

  // o Lumi segue a mesma prioridade do card principal (veja ui/lumiMood.js)
  const partner = users.find(u => u !== currentUser) || null;
  const partnerRated = !!(pendingReview && partner && pendingReview.reviews?.[partner]?.rating);
  const lumi = homeLumi({
    total,
    mainCard,
    sessionState: nextSession ? wlState(nextSession) : null,
    title: (mainCard === "review" ? pendingReview?.title : continueEntry?.title) || "",
    partner,
    partnerRated,
    now,
  });

  // nesse dia
  const today = new Date();
  const todayMMDD = `${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const thisYear = today.getFullYear();
  const onThisDay = prefs?.onThisDay === false ? [] : watched
    .filter(w => {
      const d = w.date || (w.createdAt || "").slice(0, 10);
      return d && d.slice(5, 10) === todayMMDD && parseInt(d.slice(0, 4)) < thisYear;
    })
    .sort((a, b) => new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt));

  // canhotos — as memórias mais recentes, numeradas na ordem em que aconteceram.
  // a que já está na tela (avaliação pendente) não se repete aqui.
  const chrono = [...watched].sort((a, b) => new Date(a.date || a.createdAt) - new Date(b.date || b.createdAt));
  const memoryNumber = new Map(chrono.map((w, i) => [w.id, i + 1]));
  const stubDate = ds => ds
    ? new Date(ds + "T12:00:00").toLocaleDateString("pt-BR", { day: "numeric", month: "short" }).replace(" de ", " ").replace(".", "")
    : "";
  const stubs = chrono
    .filter(w => w.id !== pendingReview?.id)
    .slice(-10).reverse()
    .map(w => {
      const avg = mediaEntry(w);
      return {
        id: w.id, entry: w, title: w.title,
        poster: w.poster ? `${TMDB_IMG}${w.poster}` : null,
        number: memoryNumber.get(w.id),
        date: stubDate(w.date || (w.createdAt || "").slice(0, 10)),
        nota: avg > 0 ? notaEstrelas(avg, MEDIA_CASAL) : null,
        cinema: w.where === "cinema",
      };
    });
  const quoteAuthor = lastMemory ? users.find(u => lastMemory.reviews?.[u]?.text?.trim()) : null;
  const quote = lastMemoryQuote && quoteAuthor ? { text: lastMemoryQuote, author: quoteAuthor, title: lastMemory.title } : null;

  // a parede: as conquistas mais recentes penduradas e a próxima esperando
  const achievements = coupleAchievements(watched, users, couple);
  const doneAch = achievements.filter(a => a.done);
  const nextAch = achievements.find(a => !a.done && a.target > 1 && a.progress > 0) || achievements.find(a => !a.done) || null;

  const evening = today.getHours() >= 18;
  const tela = (() => {
    if (total === 0) {
      return (
        <Tela kicker="A tela está pronta" title="O primeiro filme de vocês"
          meta="Guardem aqui o que assistiram juntos e a sala começa a ganhar vida."
          actions={<button type="button" className="tela-btn" onClick={onAdd}>Guardar a primeira memória</button>}/>
      );
    }
    if (mainCard === "review") {
      return (
        <Tela poster={pendingReview.poster ? `${TMDB_IMG}${pendingReview.poster}` : null}
          kicker="Falta a sua nota" title={pendingReview.title}
          meta={partnerRated ? `${partner} já avaliou. Agora é a sua vez.` : "Contem o que acharam da sessão."}
          actions={<button type="button" className="tela-btn" onClick={() => setSel(pendingReview)}>Dar minha nota</button>}/>
      );
    }
    if (mainCard === "session") {
      const st = wlState(nextSession);
      const p = nextSession.plan;
      const when = [fmtSessionDate(p.date), p.time].filter(Boolean).join(", ");
      return (
        <Tela poster={nextSession.poster ? `${TMDB_IMG}${nextSession.poster}` : null}
          kicker={st === "hoje" ? "Hoje é dia de cinema" : st === "passou" ? "Sessão pendente" : "Sessão marcada"}
          title={nextSession.title}
          meta={<>{p.venue && <>{p.venue}<br/></>}{when}</>}
          extra={<p className="tela__conta">{countdownCopy(p.date).replace(/\s*(❤️|🍿)$/u, "")}</p>}
          actions={st === "hoje"
            ? <button type="button" className="tela-btn" onClick={() => onOpenCheckin(nextSession)}>Fazer check-in</button>
            : <button type="button" className="tela-btn" onClick={() => onOpenTicket(nextSession)}>{st === "passou" ? "Contar como foi" : "Ver ingresso"}</button>}/>
      );
    }
    if (mainCard === "continue") {
      return (
        <Tela poster={continueEntry.poster ? `${TMDB_IMG}${continueEntry.poster}` : null}
          kicker="Continuem de onde pararam" title={continueEntry.title}
          meta={contLast
            ? `Pararam no T${contLast.season}, episódio ${contLast.episode}.${contNext ? ` Próximo: E${contNext.episode}.` : ""}`
            : "Marquem o primeiro episódio de vocês."}
          extra={<div className="tela__barra" role="progressbar" aria-valuenow={contProgress} aria-valuemin={0} aria-valuemax={100} aria-label="Progresso da série"><span style={{ width: `${contProgress}%` }}/></div>}
          actions={<>
            <button type="button" className="tela-btn" onClick={() => onContinueEpisode?.(continueEntry)}>▶ Próximo episódio</button>
            <button type="button" className="tela-btn tela-btn--soft" onClick={() => setSel(continueEntry)}>Detalhes</button>
          </>}/>
      );
    }
    const n = watchlist.length;
    return (
      <Tela kicker={evening ? "Hoje à noite" : "Para hoje"} title="O que vamos ver hoje?"
        meta={onEscolher
          ? "O Lumi ajuda: sugere três, adivinha com perguntas, faz o match de vocês ou gira a roleta da lista."
          : n ? `A lista de vocês tem ${n} ${n === 1 ? "título" : "títulos"} esperando.` : "Escolham um filme e guardem na lista a dois."}
        actions={<>
          {onEscolher && <button type="button" className="tela-btn" onClick={onEscolher}>Escolher o que ver</button>}
          <button type="button" className={onEscolher ? "tela-btn tela-btn--soft" : "tela-btn"} onClick={onGoWatchlist}>Ver a lista</button>
        </>}/>
    );
  })();

  return (
    <div className="home">
      {retroAno && <RetroStory watched={watched} users={users} couple={couple} anoInicial={retroAno} onClose={() => setRetroAno(null)}/>}
      {surpresa && <AnnualWrappedPrompt couple={couple} onOpen={() => { setRetroAno(anoDoWrapped); setMostrarIntro(true); }} onClose={fecharSurpresa}/>}
      {mostrarIntro && <WrappedIntroOverlay year={anoDoWrapped} couple={couple} onClose={() => setMostrarIntro(false)}/>}
      {sel && (() => {
        const liveEntry = watched.find(w => w.id === sel.id) || sel;
        return (
          <DetailModal entry={liveEntry} users={users} currentUser={currentUser}
            onClose={() => setSel(null)}
            onEdit={() => { setEditing(liveEntry); setSel(null); }}
            onSaveReview={onSaveReview}
            onUpdateStatus={onUpdateStatus}
            onContinueEpisode={onContinueEpisode}
            onToggleTogether={onToggleTogether}
            onDelete={onDelete ? () => { setSel(null); onDelete(liveEntry); } : undefined}
            coupleId={coupleId}
            prefs={prefs} watched={watched}/>
        );
      })()}
      {editing && (
        <WatchedForm users={users} currentUser={currentUser} coupleId={coupleId} addToast={addToast} prefs={prefs}
          initial={{ ...editing, movie: editing }}
          title="Editar registro"
          onSave={e => { onEdit(e); setEditing(null); }}
          onClose={() => setEditing(null)}/>
      )}

      {/* ≥ 1024 px: ingresso e Lumi na coluna da esquerda, canhotos na da direita (desktop.css) */}
      <div className="home__esq">
      <header className="cabine-head">
        <div>
          <p className="cabine-head__ctx">{contextGreeting().toLowerCase()}</p>
          <h1 className="cabine-head__names">
            {couple.name2 ? <>{couple.name1} <span className="cabine-head__amp">&amp;</span> {couple.name2}</> : couple.name1}
          </h1>
          {togetherLabel && <p className="cabine-head__since">{togetherLabel}</p>}
        </div>
        <button type="button" className="cabine-head__gear" onClick={onOpenSettings} aria-label="Configurações">
          <Ic n="settings" s={20}/>
        </button>
      </header>

      {/* a sala: a tela mostra só o que faz sentido agora, o Lumi projeta */}
      <Cabine lumi={lumi} talk={prefs?.lumiComments !== false}
        seats={users.length === 2 ? {
          initials: users.map(u => u.charAt(0).toUpperCase()),
          badge: compat !== null ? `♥ ${compat}%` : null,
          label: `Lugares de ${users[0]} e ${users[1]}${compat !== null ? `, ${compat}% em sintonia` : ""}. Ver o perfil do casal`,
          onClick: onGoProfile,
        } : null}>
        {tela}
      </Cabine>

      {onEscolher && mainCard !== "suggestion" && <FaixaEscolher onAbrir={onEscolher}/>}

      {wrappedAberto && (
        <button type="button" className="story-wrapped" onClick={() => setRetroAno(anoDoWrapped)}>
          <img src={lumiSrc("retrospective")} alt=""/>
          <span className="story-wrapped__txt">
            <span className="story-wrapped__title">Sessão Wrapped {anoDoWrapped}</span>
            <span className="story-wrapped__text">O ano de vocês em filmes, numa sessão especial</span>
          </span>
          <Ic n="chev" s={18} style={{ transform: "rotate(-90deg)" }}/>
        </button>
      )}
      </div>

      <div className="home__dir">
      {stubs.length > 0 && (
        <Canhotos items={stubs} total={total} quote={quote} onSelect={setSel} onSeeAll={onGoDiary}/>
      )}

      {onThisDay.map(e => {
        const d = e.date || (e.createdAt || "").slice(0, 10);
        const yearsAgo = thisYear - parseInt(d.slice(0, 4));
        return (
          <button key={e.id} type="button" className="lembranca" onClick={() => setSel(e)}>
            {e.poster ? <img src={`${TMDB_IMG}${e.poster}`} alt="" className="lembranca__foto"/> : <span className="lembranca__foto"/>}
            <span>
              <span className="lembranca__quando">{yearsAgo === 1 ? "Há 1 ano" : `Há ${yearsAgo} anos`}, nesse mesmo dia</span>
              <span className="lembranca__titulo" style={{ display: "block" }}>{e.title}</span>
            </span>
          </button>
        );
      })}

      {total > 0 && (
        <Parede frames={doneAch.slice(-3).reverse()} next={nextAch} unlocked={doneAch.length} onOpen={onGoProfile}/>
      )}
      </div>
    </div>
  );
};

// timeline view
// o dia em que a sessão aconteceu (registros antigos só têm createdAt)
const diaDaSessao = e => e.date || (e.createdAt || "").slice(0, 10);
// a nota de cada um, na ordem do casal, só de quem já deu nota
const notasDoCasal = (e, users) => users.map(u => ({ name: u, r: e.reviews?.[u]?.rating })).filter(x => x.r);
// busca sem acento e sem caixa: "aneis" acha "Anéis"
const semAcento = t => (t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
// algum desses textos contém o termo? (sem acento e sem caixa)
const buscaCombina = (textos, termo) => {
  const q = semAcento(termo.trim());
  return !q || textos.some(t => semAcento(t).includes(q));
};
// a busca do acervo olha o título, os gêneros e o que o casal escreveu
const acervoCombina = (e, termo) =>
  buscaCombina([e.title, e.originalTitle, ...(e.genres || []), ...Object.values(e.reviews || {}).map(r => r?.text)], termo);

const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

// diary page — "A cinemateca de vocês"
const DiaryPage = ({ watched, users, currentUser, coupleId, addToast, onDelete, onEdit, onSaveReview, onUpdateStatus, onContinueEpisode, onToggleTogether, onAddToWatchlist, prefs }) => {
  const [sel, setSel] = useState(null);
  const [editing, setEditing] = useState(null);
  const [search, setSearch] = useState("");
  const [chip, setChip] = useState("all"); // all | movie | tv | top | cinema | <ano>
  const [view, setView] = useState("grid");

  // todos os anos com sessão: os filtros rolam de lado, então cabem todos
  const years = [...new Set(watched.map(w => diaDaSessao(w).slice(0, 4)).filter(Boolean))]
    .sort((a, b) => b.localeCompare(a));

  let items = [...watched];
  if (search.trim()) items = items.filter(w => acervoCombina(w, search));
  if (chip === "movie") items = items.filter(w => w.type === "movie");
  else if (chip === "tv") items = items.filter(w => w.type === "tv");
  else if (chip === "top") items = items.filter(w => mediaEntry(w) >= 4.5);
  else if (chip === "cinema") items = items.filter(w => w.where === "cinema");
  else if (/^\d{4}$/.test(chip)) items = items.filter(w => diaDaSessao(w).startsWith(chip));
  items.sort((a, b) => new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt));

  // horas no sofá — aparece no header como no canvas v3
  const sofaHours = Math.round(watched.reduce((s, w) => s + (w.runtime || 0), 0) / 60);

  // destaque: a memória mais recente vira um fotograma (só nos cartazes, sem filtros).
  // Ela continua no rolo do mês dela: o acervo mostra tudo e a contagem do mês não mente.
  const featured = chip === "all" && !search && view === "grid" && items.length > 0 ? items[0] : null;
  const featuredQuote = featured ? (() => {
    for (const u of users) { const t = featured.reviews?.[u]?.text?.trim(); if (t) return { text: t, who: u }; }
    return null;
  })() : null;

  // as sessões agrupadas por mês — cada mês é um rolo, nas duas vistas
  const anoAtual = String(new Date().getFullYear());
  const reels = [];
  for (const e of items) {
    const key = diaDaSessao(e).slice(0, 7) || "sem-data";
    let r = reels[reels.length - 1];
    if (!r || r.key !== key) {
      const [y, m] = key.split("-");
      const dated = /^\d{4}-\d{2}$/.test(key);
      // o ano só aparece quando não é o ano corrente
      r = { key, month: dated ? MESES[parseInt(m, 10) - 1] : "Sem data", year: dated && y !== anoAtual ? y : "", items: [] };
      reels.push(r);
    }
    r.items.push(e);
  }

  const filtros = [
    ["all", "Tudo"], ["movie", "Filmes"], ["tv", "Séries"], ["cinema", "No cinema"], ["top", "★ 4,5+"],
    ...years.map(y => [y, y]),
  ];

  return (
    <div>
      {sel && (() => {
        const liveEntry = watched.find(w => w.id === sel.id) || sel;
        return (
          <DetailModal entry={liveEntry} users={users} currentUser={currentUser}
            onClose={() => setSel(null)}
            onEdit={() => { setEditing(liveEntry); setSel(null); }}
            onSaveReview={onSaveReview}
            onUpdateStatus={onUpdateStatus}
            onContinueEpisode={onContinueEpisode}
            onToggleTogether={onToggleTogether}
            onDelete={() => { setSel(null); onDelete(liveEntry); }}
            coupleId={coupleId}
            prefs={prefs} watched={watched}/>
        );
      })()}
      {editing && (
        <WatchedForm users={users} currentUser={currentUser} coupleId={coupleId} addToast={addToast} prefs={prefs}
          initial={{ ...editing, movie: editing }}
          title="Editar registro"
          onSave={e => { onEdit(e); setEditing(null); }}
          onClose={() => setEditing(null)}/>
      )}

      {/* a cinemateca de vocês */}
      <header className="tela-head">
        <h1 className="tela-head__title">A cinemateca de vocês</h1>
        <p className="tela-head__sub">
          {watched.length} {watched.length === 1 ? "memória" : "memórias"}
          {sofaHours > 0 && `, ${sofaHours} ${sofaHours === 1 ? "hora" : "horas"} no sofá`}
        </p>
      </header>

      {/* busca + a escolha da vista (cartazes ou lista), lado a lado */}
      <div className="acervo-busca">
        <div className="search-pill">
          <span className="search-pill__icon"><Ic n="search" s={16}/></span>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar nas memórias" aria-label="Buscar no acervo por título, gênero ou crítica"/>
          {search && (
            <button className="search-pill__clear" onClick={() => setSearch("")} aria-label="Limpar busca">
              <Ic n="x" s={14}/>
            </button>
          )}
        </div>
        <div className="acervo-vista" role="group" aria-label="Como ver o acervo">
          <button className="acervo-vista__op" aria-pressed={view === "grid"} aria-label="Cartazes" onClick={() => { hapticSelect(); setView("grid"); }}>
            <Ic n="grid4" s={17}/>
          </button>
          <button className="acervo-vista__op" aria-pressed={view === "timeline"} aria-label="Lista por data" onClick={() => { hapticSelect(); setView("timeline"); }}>
            <Ic n="list" s={17}/>
          </button>
        </div>
      </div>

      {/* filtros numa linha só, que rola de lado */}
      <div className="filtros-linha" role="group" aria-label="Filtrar o acervo">
        {filtros.map(([v, l]) => (
          <button key={v} className={`chip ${chip === v ? "chip--active" : ""}`} aria-pressed={chip === v}
            aria-label={v === "top" ? "Nota de 4,5 estrelas ou mais" : undefined}
            onClick={ev => { hapticSelect(); setChip(chip === v ? "all" : v); ev.currentTarget.scrollIntoView({ behavior: "smooth", inline: "nearest", block: "nearest" }); }}>
            {l}
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        watched.length === 0 ? (
          <LumiState
            lumi="empty"
            title="Nenhuma sessão ainda"
            text={<>Toda grande história começa<br/>com um primeiro filme.</>}
          />
        ) : search ? (
          <LumiState
            lumi="confuso"
            title={<>Hmm, ainda não<br/>assistiram esse</>}
            text={<>Nenhuma memória com "{search}".<br/>Que tal marcar pra sexta?</>}
            cta="＋ Adicionar à Lista"
            ctaVariant="outline"
            onCta={onAddToWatchlist}
          />
        ) : (
          <LumiState
            lumi="thinking"
            title="Nada por aqui"
            text="Nenhum título com esse filtro."
            cta="Limpar filtros"
            ctaVariant="outline"
            onCta={() => { setChip("all"); setSearch(""); }}
          />
        )
      ) : (
        <>
          {/* destaque: a sessão mais recente, num fotograma */}
          {featured && (() => {
            const avg = mediaEntry(featured);
            const notas = notasDoCasal(featured, users);
            return (
              <button className="acervo-featured fotograma" onClick={() => setSel(featured)}>
                {featured.backdrop && <img src={`${TMDB_BG}${featured.backdrop}`} alt="" className="acervo-featured__bg"/>}
                <span className="acervo-featured__fade"/>
                {avg > 0 && <span className="acervo-featured__nota">★ {notaEstrelas(avg, MEDIA_CASAL)}</span>}
                <span className="acervo-featured__title">{featured.title}</span>
                {featuredQuote && (
                  <span className="acervo-featured__quote">
                    <q>{featuredQuote.text}</q>
                    {users.length > 1 && <span className="acervo-featured__autor">{featuredQuote.who}</span>}
                  </span>
                )}
                <span className="acervo-featured__rodape">
                  <span className="acervo-featured__quando">
                    Última sessão, {fmtShortDate(diaDaSessao(featured))}{featured.where === "cinema" ? ", no cinema" : ""}
                  </span>
                  {notas.length > 0 && (
                    <span className="acervo-featured__notas">
                      {notas.map(x => <span key={x.name} className="nota-pessoa"><span className="nota-pessoa__nome">{x.name}</span> ★ {notaEstrelas(x.r)}</span>)}
                    </span>
                  )}
                </span>
              </button>
            );
          })()}

          {/* cada mês é um rolo: o cabeçalho fica preso no topo enquanto se passa por ele */}
          {reels.map(r => (
            <section key={r.key} className="faixa" aria-labelledby={`rolo-${r.key}`}>
              <h2 className="faixa__head" id={`rolo-${r.key}`}>
                <span className="rolo__lata" aria-hidden="true"/>
                <span className="faixa__titulo">{r.month}{r.year && <span className="faixa__ano"> {r.year}</span>}</span>
                <span className="faixa__conta">{r.items.length} {r.items.length === 1 ? "sessão" : "sessões"}</span>
              </h2>
              {view === "grid" ? (
                <div className="acervo-grid">
                  {r.items.map(e => {
                    const avg = mediaEntry(e);
                    return (
                      <button key={e.id} className="acervo-item" onClick={() => setSel(e)}>
                        <span className="acervo-item__poster">
                          {e.poster
                            ? <img src={`${TMDB_IMG}${e.poster}`} alt="" loading="lazy"/>
                            : <span className="acervo-item__semposter"><Ic n={e.type === "tv" ? "tv" : "film"} s={22}/></span>}
                          {avg > 0 && <span className="acervo-item__nota">★ {notaEstrelas(avg, MEDIA_CASAL)}</span>}
                          {e.type === "tv" && e.status === "watching" && <span className="acervo-item__selo">assistindo</span>}
                          {e.where === "cinema" && (
                            <span className="acervo-item__cine" title="Visto no cinema">
                              <Ic n="ticket" s={14}/><span className="sr-only">, visto no cinema</span>
                            </span>
                          )}
                        </span>
                        <span className="acervo-item__title">{e.title}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <ol className="programa">
                  {r.items.map(e => {
                    const avg = mediaEntry(e);
                    const dia = diaDaSessao(e);
                    const notas = notasDoCasal(e, users);
                    const semana = dia ? new Date(dia + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "") : "";
                    const sobre = e.type === "tv"
                      ? (e.status === "watching" ? "Série, assistindo" : "Série")
                      : generosEmTexto(e.genres, 2, ", ");
                    return (
                      <li key={e.id}>
                        <button className="programa__item" onClick={() => setSel(e)}>
                          <span className="programa__dia">
                            <span className="programa__num">{dia ? parseInt(dia.slice(8, 10), 10) : "–"}</span>
                            <span className="programa__semana">{semana}</span>
                          </span>
                          <span className="programa__poster">
                            {e.poster
                              ? <img src={`${TMDB_IMG}${e.poster}`} alt="" loading="lazy"/>
                              : <Ic n={e.type === "tv" ? "tv" : "film"} s={16}/>}
                          </span>
                          <span className="programa__corpo">
                            <span className="programa__titulo">{e.title}</span>
                            <span className="programa__meta">
                              {e.where === "cinema" && <Ic n="ticket" s={13}/>}
                              {[e.where === "cinema" ? "No cinema" : "Em casa", sobre].filter(Boolean).join(" · ")}
                            </span>
                            {notas.length > 1 && (
                              <span className="programa__notas">
                                {notas.map(x => <span key={x.name} className="nota-pessoa"><span className="nota-pessoa__nome">{x.name}</span> ★ {notaEstrelas(x.r)}</span>)}
                              </span>
                            )}
                          </span>
                          {avg > 0 && <span className="programa__nota">★ {notaEstrelas(avg, MEDIA_CASAL)}</span>}
                        </button>
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>
          ))}
          {view === "grid" && (
            <div className="acervo-curador">
              <LumiCompanion mood="curious" size={64} className="lumi-co--inline" talk={prefs?.lumiComments !== false}
                line="Toque num pôster para rever a crítica de vocês."/>
            </div>
          )}
        </>
      )}
    </div>
  );
};

// watchlist page — "Lista a dois · Queremos ver" (v3)
// quem quer um título: usa wantedBy[], com fallback pro suggestedBy (registros antigos)
// watchlist page — o planejador das próximas noites de cinema (v3)
// quem quer um título: usa wantedBy[], com fallback pro suggestedBy (registros antigos)
const wantedByOf = e => (e.wantedBy?.length ? e.wantedBy : [e.suggestedBy].filter(Boolean));
const fmtDur = m => m ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}` : null;
const waitingDays = e => e.addedAt ? Math.floor((new Date() - new Date(e.addedAt)) / 86400000) : 0;
const waitingCopy = d => {
  if (d <= 0) return "adicionado hoje";
  if (d === 1) return "esperando há 1 dia";
  if (d < 30) return `esperando há ${d} dias`;
  if (d < 90) return `esperando há ${Math.round(d / 30)} meses`;
  if (d < 200) return `esperando há ${Math.round(d / 30)} meses 😅`;
  return `esperando há ${Math.round(d / 30)} meses — já passou da hora 😂`;
};

// ---------- Planejar ida ao cinema (bottom sheet na jornada do filme) ----------
// data local (o toISOString puro vira o dia seguinte à noite no Brasil)
const isoLocal = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

const CinemaPlanSheet = ({ item, initial, novo = false, onSave, onClose }) => {
  // hoje e amanhã ficam fixos enquanto a folha está aberta
  const [[hojeIso, amanhaIso]] = useState(() => {
    const hoje = new Date();
    const amanha = new Date(hoje);
    amanha.setDate(hoje.getDate() + 1);
    return [isoLocal(hoje), isoLocal(amanha)];
  });
  const [form, setForm] = useState({
    date: initial?.date || "",
    time: initial?.time || "",
    venue: initial?.venue || "",
    seats: initial?.seats || "",
    imax: initial?.imax || false,
  });
  const canSave = !!form.date;
  const campo = k => e => setForm(f => ({ ...f, [k]: e.target.value }));
  return (
    <Overlay onClose={onClose}>
      <Modal title="" onClose={onClose} maxW={480}>
        <div className="ns-head">
          <img src={lumiSrc("cinemaSign")} alt=""/>
          <div>
            <div className="ns-head__t">{initial ? "Editar o ingresso" : novo ? "Marcar ida ao cinema" : "Marcar a sessão"}</div>
            <div className="ns-head__s">
              {novo ? "o filme entra na lista a dois já com a data" : "o filme continua na lista, agora com data marcada"}
            </div>
          </div>
        </div>

        {/* o ingresso costuma ser para hoje ou amanhã: um toque resolve */}
        <div className="cine-atalhos" role="group" aria-label="Quando é a sessão">
          {[[hojeIso, "Hoje"], [amanhaIso, "Amanhã"]].map(([d, rotulo]) => (
            <button key={d} type="button" aria-pressed={form.date === d}
              className={`cine-atalho ${form.date === d ? "cine-atalho--on" : ""}`}
              onClick={() => setForm(f => ({ ...f, date: d }))}>{rotulo}</button>
          ))}
        </div>

        {/* o formulário é o próprio ingresso: vocês preenchem o papel */}
        <div className={`ingresso-form ${form.imax ? "ingresso-form--especial" : ""}`}>
          <div className="ingresso-form__topo">
            {item.poster
              ? <img src={`${TMDB_IMG}${item.poster}`} alt="" className="ingresso-form__poster"/>
              : <span className="ingresso-form__poster ingresso-form__poster--vazio"/>}
            <div className="ingresso-form__filme">
              <span className="ingresso-form__marca">Sessão para dois</span>
              <span className="ingresso-form__titulo">{item.title}</span>
            </div>
          </div>

          <div className="ingresso-form__campos">
            <label className="ingresso-campo"><span>Data</span>
              <input type="date" value={form.date} onChange={campo("date")} required/>
            </label>
            <label className="ingresso-campo"><span>Horário</span>
              <input type="time" value={form.time} onChange={campo("time")}/>
            </label>
            <label className="ingresso-campo ingresso-campo--largo"><span>Cinema e sala</span>
              <input placeholder="Kinoplex, sala 6" value={form.venue} onChange={campo("venue")}/>
            </label>
            <label className="ingresso-campo ingresso-campo--largo"><span>Lugares</span>
              <input placeholder="H7 e H8" value={form.seats} onChange={campo("seats")}/>
            </label>
          </div>

          <div className="ingresso-form__picote" aria-hidden="true"/>

          {/* sessão especial vira um carimbo no ingresso */}
          <button type="button" className="ingresso-form__carimbo" aria-pressed={form.imax}
            onClick={() => setForm(f => ({ ...f, imax: !f.imax }))}>
            <span className="ingresso-form__selo">{form.imax ? "Sessão especial" : "Carimbar"}</span>
            <span className="ingresso-form__explica">
              {form.imax ? "IMAX, 3D ou estreia. Conta para as conquistas." : "É IMAX, 3D ou estreia? Toquem para carimbar."}
            </span>
          </button>
        </div>

        <button className="pill pill--primary pill--block ingresso-form__salvar" disabled={!canSave}
          onClick={() => onSave({ date: form.date, time: form.time || "", venue: form.venue || "", seats: form.seats || "", imax: !!form.imax })}>
          {canSave ? "Guardar o ingresso" : "Escolham a data da sessão"}
        </button>
      </Modal>
    </Overlay>
  );
};

// ---------- Ingresso do casal (a partir do item planejado) ----------
const TicketModal = ({ item, couple, onEdit, onClear, onCheckin, onRegister, onClose }) => {
  const plan = item.plan || {};
  const state = wlState(item);
  return (
    <Overlay onClose={onClose}>
      <Modal title="" onClose={onClose} maxW={420}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          <div style={{ fontSize: "var(--tipo-14)", color: "var(--text-secondary)", textAlign: "center" }}>o ingresso de vocês</div>
          <div className="ticket">
            <div className="ticket__top">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span className="ticket__brand">Sessão · admit two</span>
                <span style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: "var(--tipo-20)", color: "var(--accent)" }}>❤</span>
              </div>
              <div className="ticket__title">{item.title}{plan.imax ? " ✦" : ""}</div>
              {plan.venue && <div className="ticket__venue">{plan.venue}</div>}
              <div className="ticket__fields">
                <div><div className="ticket__f-label">data</div><div className="ticket__f-value">{fmtSessionDate(plan.date)}</div></div>
                {plan.time && <div><div className="ticket__f-label">horário</div><div className="ticket__f-value">{plan.time}</div></div>}
                {plan.seats && <div><div className="ticket__f-label">lugares</div><div className="ticket__f-value">{plan.seats}</div></div>}
              </div>
            </div>
            <div className="ticket__perf"><i/><i/></div>
            <div className="ticket__bottom">
              <div style={{ flex: 1 }}>
                <div className="ticket__f-label">casal</div>
                <div className="ticket__couple">{coupleLabel(couple)}</div>
              </div>
              <div className="ticket__barcode"/>
            </div>
            <img src={lumiSrc("peeking")} alt="" className="ticket__lumi"/>
          </div>
          <p style={{ fontSize: "var(--tipo-14)", color: state === "passou" ? "var(--gold-soft)" : "var(--text-secondary)", textAlign: "center", margin: "18px 0 0", fontWeight: 600 }}>
            {countdownCopy(plan.date)}
          </p>
          <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 10, marginTop: 22 }}>
            {state === "hoje"
              ? <button className="pill pill--primary pill--block" onClick={onCheckin}>Fazer check-in 🍿</button>
              : <button className="pill pill--primary pill--block" onClick={onRegister}>Já assistimos ✦</button>}
            <button className="pill pill--outline pill--block" onClick={() => downloadIcs({ ...plan, title: item.title })}>Adicionar ao calendário</button>
            <div style={{ display: "flex", gap: 10 }}>
              <button className="pill pill--outline pill--sm" style={{ flex: 1 }} onClick={onEdit}>Editar</button>
              <button className="pill pill--outline pill--sm" style={{ flex: 1 }} onClick={onClear}>Desmarcar</button>
            </div>
          </div>
        </div>
      </Modal>
    </Overlay>
  );
};

// ---------- Check-in (dia da sessão) ----------
const CheckinModal = ({ item, onRegister, onTicket, onClose }) => {
  const plan = item.plan || {};
  const dados = [
    ["Horário", plan.time],
    ["Cinema", plan.venue],
    ["Lugares", plan.seats],
  ].filter(([, v]) => v);
  return (
    <Overlay onClose={onClose}>
      <Modal title="" onClose={onClose} maxW={420}>
        <div className="checkin">
          <Lumi name="holdingPopcorn" size={150} breathe/>
          <h2 className="checkin__titulo">Aproveitem a sessão</h2>
          <p className="checkin__filme">{item.title}</p>
          {dados.length > 0 && (
            <dl className="checkin__canhoto">
              {dados.map(([rotulo, valor]) => (
                <div key={rotulo} className={rotulo === "Cinema" ? "checkin__largo" : undefined}><dt>{rotulo}</dt><dd>{valor}</dd></div>
              ))}
            </dl>
          )}
          <ul className="checkin__dicas">
            <li><Ic n="bellOff" s={16}/> Celular no silencioso</li>
            {plan.imax && <li><Ic n="star" s={16}/> Sessão especial</li>}
            <li><Ic n="heart" s={16}/> Depois, cada um dá a sua nota</li>
          </ul>
          <button className="pill pill--primary pill--block" onClick={onRegister}>Avaliar quando acabar</button>
          <button className="pill pill--outline pill--block" style={{ marginTop: 10 }} onClick={onTicket}>Ver ingresso</button>
        </div>
      </Modal>
    </Overlay>
  );
};

// cartão rico + expansão in-place (sinopse, onde assistir, quem quer, quick actions)
const WatchlistCard = ({ e, users, currentUser, both, onAlsoWant, onMarkWatched, onDelete, onPlan, onOpenTicket, onCheckin }) => {
  const [open, setOpen] = useState(false);
  const [providers, setProviders] = useState(null);
  const wanted = wantedByOf(e);
  const iWant = wanted.includes(currentUser);
  const days = waitingDays(e);
  const genre = capitalizarGenero(e.genres?.[0]);
  const state = wlState(e);         // quero | marcada | hoje | passou
  const planned = state !== "quero";
  const plan = e.plan || {};
  const stateMeta = WL_STATE_META[state];

  useEffect(() => {
    if (!open || providers !== null || !e.tmdbId) return;
    const ep = e.type === "tv" ? "tv" : "movie";
    tmdbRequest(`/${ep}/${e.tmdbId}/watch/providers`)
      .then(d => setProviders({ flatrate: d.results?.BR?.flatrate || [], link: d.results?.BR?.link || null }))
      .catch(() => setProviders({ flatrate: [], link: null }));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={`wl-card ${planned ? `wl-card--planned wl-card--${state}` : ""} ${open ? "wl-card--open" : ""}`}>
      <button className="wl-card__main" onClick={() => setOpen(o => !o)}>
        <div className="wl-card__poster-wrap">
          {e.poster
            ? <img src={`${TMDB_IMG}${e.poster}`} alt="" className="wl-card__poster"/>
            : <div className="wl-card__poster wl-card__poster--fallback"><Ic n={e.type === "tv" ? "tv" : "film"} s={22}/></div>}
        </div>

        <div className="wl-card__body">
          {/* selo do estado: só quando diz algo que a seção e o canhoto não dizem */}
          {(state === "hoje" || state === "passou") && <div className={`wl-state wl-state--${state}`}>{stateMeta.label}</div>}

          <div className="wl-card__title">{e.title}</div>

          {planned ? (
            <div className="wl-plan-meta">
              {plan.venue && <div className="wl-plan-meta__line">{plan.venue}</div>}
              {state !== "hoje" && <div className={`wl-plan-meta__count ${state === "passou" ? "wl-plan-meta__count--late" : ""}`}>{countdownCopy(plan.date).replace(/\s*(❤️|🍿)$/u, "")}</div>}
            </div>
          ) : (
            <>
              <div className="wl-card__meta">
                {e.priority === "alta" && <span className="wl-card__prio">Prioridade</span>}
                <NotaExterna className="wl-card__tmdb" valor={e.tmdbRating}/>
                <span>{[e.runtime ? fmtDur(e.runtime) : e.type === "tv" ? "série" : null, genre, e.year].filter(Boolean).join(" · ")}</span>
              </div>

              {/* quem quer ver: as poltronas do casal acendem */}
              <div className="wl-poltronas">
                {users.map(u => (
                  <span key={u} className={`wl-poltrona ${wanted.includes(u) ? "wl-poltrona--acesa" : ""}`}
                    title={`${u} ${wanted.includes(u) ? "quer ver" : "ainda não marcou"}`}>
                    {u.charAt(0).toUpperCase()}
                  </span>
                ))}
                <span className="wl-poltronas__txt">
                  {both ? waitingCopy(days) : `${wanted.map(u => u.split(" ")[0]).join(" e ")} quer ver, ${waitingCopy(days)}`}
                </span>
              </div>
            </>
          )}
        </div>

        {planned ? (
          <span className="wl-canhoto" aria-hidden="true">
            <b>{plan.date ? new Date(plan.date + "T12:00:00").getDate() : "?"}</b>
            <span>{plan.date ? new Date(plan.date + "T12:00:00").toLocaleDateString("pt-BR", { month: "short" }).replace(".", "") : ""}</span>
            {plan.time && <span>{plan.time}</span>}
          </span>
        ) : (
          <span className={`wl-card__chevron ${open ? "wl-card__chevron--open" : ""}`}><Ic n="chev" s={16}/></span>
        )}
      </button>

      {/* expansão in-place */}
      {open && (
        <div className="wl-card__expand">
          {e.overview && <p className="wl-card__overview">{e.overview}</p>}

          {/* quem quer */}
          <div className="wl-card__wanted">
            {users.map(u => (
              <span key={u} className={`wl-who__chip ${wanted.includes(u) ? "wl-who__chip--on" : ""}`}>
                <AvaGrad name={u} users={users} size={20}/>
                <span>{u.split(" ")[0]}{wanted.includes(u) ? " quer" : " ainda não"}</span>
              </span>
            ))}
          </div>

          {/* onde assistir */}
          {e.tmdbId && (
            <div className="wl-card__providers">
              <span className="wl-card__providers-label">Onde assistir</span>
              {providers === null ? (
                <span className="wl-card__providers-loading">verificando…</span>
              ) : providers.flatrate.length ? (
                <div className="wl-card__providers-row">
                  {providers.flatrate.slice(0, 5).map(p => (
                    <img key={p.provider_id} src={`https://image.tmdb.org/t/p/w92${p.logo_path}`} alt={p.provider_name} title={p.provider_name} className="wl-card__provider"/>
                  ))}
                </div>
              ) : (
                <span className="wl-card__providers-loading">não está em streaming no Brasil</span>
              )}
            </div>
          )}

          {/* lembrete do Lumi quando o dia já passou */}
          {state === "passou" && (
            <div className="lumi-note lumi-note--gold" role="note">
              <img src={lumiSrc("tooltip")} alt="Lumi"/>
              <div className="lumi-note__text">"Vocês já assistiram? Quero saber como foi essa noite 🍿"</div>
            </div>
          )}

          {/* quick actions — mudam com o estado da jornada */}
          <div className="wl-card__actions">
            {state === "quero" && (
              <>
                {onPlan && (
                  <button className="pill pill--outline" onClick={e2 => { e2.stopPropagation(); onPlan(e); }}>
                    Marcar ida ao cinema
                  </button>
                )}
                {onMarkWatched && (
                  <button className="pill pill--primary" onClick={e2 => { e2.stopPropagation(); onMarkWatched(e); }}>
                    Registrar sessão
                  </button>
                )}
                {!both && !iWant && onAlsoWant && (
                  <button className="pill pill--outline" onClick={e2 => {
                    e2.stopPropagation();
                    e2.currentTarget.classList.add("heart-pop");
                    onAlsoWant(e);
                  }}><Ic n="heart" s={15}/> Também quero</button>
                )}
              </>
            )}
            {state === "marcada" && (
              <>
                {onOpenTicket && <button className="pill pill--outline" onClick={e2 => { e2.stopPropagation(); onOpenTicket(e); }}>Ver ingresso</button>}
                {onMarkWatched && <button className="pill pill--primary" onClick={e2 => { e2.stopPropagation(); onMarkWatched(e); }}>Já assistimos</button>}
              </>
            )}
            {state === "hoje" && (
              <>
                {onCheckin && <button className="pill pill--primary" onClick={e2 => { e2.stopPropagation(); onCheckin(e); }}>Fazer check-in</button>}
                {onOpenTicket && <button className="pill pill--outline" onClick={e2 => { e2.stopPropagation(); onOpenTicket(e); }}>Ver ingresso</button>}
              </>
            )}
            {state === "passou" && (
              <>
                {onMarkWatched && <button className="pill pill--primary" onClick={e2 => { e2.stopPropagation(); onMarkWatched(e); }}>Contar como foi</button>}
                {onOpenTicket && <button className="pill pill--outline" onClick={e2 => { e2.stopPropagation(); onOpenTicket(e); }}>Ingresso</button>}
              </>
            )}
            {onDelete && (
              <button className="pill pill--outline pill--sm" onClick={e2 => { e2.stopPropagation(); onDelete(e); }} aria-label="Remover">
                <Ic n="trash" s={15}/>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

// card de saga na watchlist — a franquia inteira num card só, expansível
const SagaWatchlistCard = ({ collection: col, group, watched, onMarkWatched, onDelete }) => {
  const [open, setOpen] = useState(false);
  const [parts, setParts] = useState(null);

  const name = sagaCleanName(col.name);
  const watchedInCol = watched.filter(w => w.type === "movie" && w.collection?.id === col.id && w.tmdbId);
  const total = col.total || (watchedInCol.length + group.length);
  const doneCount = watchedInCol.length;
  const pct = total ? Math.round(doneCount / total * 100) : 0;
  const complete = total > 0 && doneCount >= total;
  const ordered = [...group].sort((a, b) => (a.sagaOrder ?? 0) - (b.sagaOrder ?? 0));
  const next = ordered[0] || null;

  useEffect(() => {
    if (!open || parts !== null) return;
    tmdbCollection(col.id).then(d => setParts(d.parts)).catch(() => setParts([]));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const listByTmdb = {}; group.forEach(g => { if (g.tmdbId) listByTmdb[g.tmdbId] = g; });
  const watchedByTmdb = {}; watchedInCol.forEach(w => { watchedByTmdb[w.tmdbId] = w; });
  const fmtDate = d => dataCurta(d);

  return (
    <div className={`wl-card wl-card--saga ${complete ? "wl-card--perfect" : ""} ${open ? "wl-card--open" : ""}`}>
      <button className="wl-card__main" onClick={() => setOpen(o => !o)}>
        <div className="wl-card__poster-wrap">
          {col.poster
            ? <img src={`${TMDB_IMG}${col.poster}`} alt="" className="wl-card__poster"/>
            : <div className="wl-card__poster wl-card__poster--fallback"><Ic n="film" s={22}/></div>}
        </div>
        <div className="wl-card__body">
          <div className="wl-card__title">{name}</div>
          <div className="wl-compat" style={{ gridTemplateColumns: "1fr auto" }}>
            <div className="saga-bar" style={{ marginTop: 0 }}><span style={{ width: `${pct}%` }}/></div>
            <span className="wl-compat__pct">{doneCount}/{total}</span>
          </div>
          <div className="wl-card__wait">
            {complete ? "maratona completa ✦" : doneCount === 0 ? `${total} filmes · nenhum assistido` : `${total - doneCount} para terminar`}
          </div>
        </div>
        <span className={`wl-card__chevron ${open ? "wl-card__chevron--open" : ""}`}><Ic n="chev" s={16}/></span>
      </button>

      {open && (
        <div className="wl-card__expand">
          {parts === null ? (
            <div className="skel" style={{ height: 60, borderRadius: "var(--raio-m)" }}/>
          ) : (
            <div className="saga-films">
              {parts.map((p, i) => {
                const w = watchedByTmdb[p.id];
                const inList = listByTmdb[p.id];
                const isNext = !w && inList && inList.id === next?.id;
                return (
                  <div key={p.id} className={`saga-film ${w ? "saga-film--done" : ""} ${isNext ? "saga-film--next" : ""}`}>
                    <div className="saga-film__check">{w ? "✅" : isNext ? "▶" : "⬜"}</div>
                    <div className="saga-film__body">
                      <div className="saga-film__title">{i + 1}. {p.title}</div>
                      {w
                        ? <div className="saga-film__meta">assistido{w.date ? ` · ${fmtDate(w.date)}` : ""}{mediaEntry(w) > 0 ? ` · ★ ${notaEstrelas(mediaEntry(w), MEDIA_CASAL)}` : ""}</div>
                        : inList
                          ? <button className="saga-film__watch" onClick={() => onMarkWatched(inList)}>{isNext ? "🍿 Registrar sessão" : "Registrar"}</button>
                          : <div className="saga-film__meta" style={{ color: "var(--text-tertiary)" }}>fora da lista</div>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <div className="wl-card__actions" style={{ marginTop: 12 }}>
            {next && <button className="pill pill--primary" onClick={() => onMarkWatched(next)}>Registrar o próximo</button>}
            <button className="pill pill--outline pill--sm" onClick={() => group.forEach(g => onDelete(g))} aria-label="Remover saga">
              <Ic n="trash" s={15}/>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

const WatchlistPage = ({ watchlist, watched = [], users, currentUser, onDelete, onMarkWatched, onEscolher, onAlsoWant, onPlan, onOpenTicket, onCheckin, prefs }) => {
  // um filtro só: quem quer, tipo, prioridade, nota do TMDB ou gênero
  const [filtro, setFiltro] = useState("all");
  const [search, setSearch] = useState("");
  const casal = users.length === 2;

  const bothWant = e => casal && users.every(u => wantedByOf(e).includes(u));

  // gêneros presentes na lista (para filtros inteligentes)
  const genrePool = [...new Set(watchlist.flatMap(w => (w.genres || []).slice(0, 1)))].slice(0, 3);

  let items = watchlist;
  if (search.trim()) items = items.filter(w => buscaCombina([w.title, w.originalTitle, w.overview, w.note, ...(w.genres || [])], search));
  if (filtro === "both") items = items.filter(bothWant);
  else if (users.includes(filtro)) items = items.filter(w => wantedByOf(w).includes(filtro));
  else if (filtro === "movie") items = items.filter(w => w.type === "movie");
  else if (filtro === "tv") items = items.filter(w => w.type === "tv");
  else if (filtro === "high") items = items.filter(w => w.priority === "alta");
  else if (filtro === "top") items = items.filter(w => parseFloat(w.tmdbRating) >= 8);
  else if (genrePool.includes(filtro)) items = items.filter(w => (w.genres || []).includes(filtro));

  // a lista se arruma pela jornada: o que tem data vem primeiro, depois o desejo do casal
  const priOrder = { alta: 0, normal: 1, baixa: 2 };
  const porDesejo = (a, b) =>
    ((priOrder[a.priority] ?? 1) - (priOrder[b.priority] ?? 1)) ||
    (new Date(a.addedAt || 0) - new Date(b.addedAt || 0)); // os mais antigos no topo
  const ordemEstado = { hoje: 0, passou: 1, marcada: 2 };
  const marcadas = items.filter(w => wlState(w) !== "quero")
    .sort((a, b) => (ordemEstado[wlState(a)] - ordemEstado[wlState(b)]) || a.plan.date.localeCompare(b.plan.date));
  const livres = items.filter(w => wlState(w) === "quero");
  const soltos = livres.filter(w => !w.collection?.id);
  const osDois = soltos.filter(bothWant).sort(porDesejo);
  const umQuer = soltos.filter(w => !bothWant(w)).sort(porDesejo);
  // os filmes de uma mesma saga viram um cartão só
  const sagas = [];
  for (const w of [...livres].sort(porDesejo)) {
    if (!w.collection?.id) continue;
    const s = sagas.find(x => x.collection.id === w.collection.id);
    if (s) s.group.push(w); else sagas.push({ collection: w.collection, group: [w] });
  }

  const bothCount = watchlist.filter(bothWant).length;
  const filtros = [
    { key: "all", label: "Todos", count: watchlist.length },
    ...(casal ? [{ key: "both", label: "Os dois", count: bothCount }] : []),
    ...(casal ? users.map(u => ({ key: u, avatar: u, label: u.split(" ")[0], count: watchlist.filter(w => wantedByOf(w).includes(u)).length })) : []),
    { key: "movie", label: "Filmes" },
    { key: "tv", label: "Séries" },
    { key: "high", label: "Prioridade" },
    { key: "top", label: "TMDB 8+" },
    ...genrePool.map(g => ({ key: g, label: capitalizarGenero(g) })),
  ];

  const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  const card = e => (
    <WatchlistCard key={e.id} e={e} users={users} currentUser={currentUser}
      both={bothWant(e)}
      onAlsoWant={onAlsoWant} onMarkWatched={onMarkWatched} onDelete={onDelete}
      onPlan={onPlan} onOpenTicket={onOpenTicket} onCheckin={onCheckin}/>
  );
  const secoes = [
    marcadas.length > 0 && {
      key: "marcadas", titulo: "Sessões marcadas", conta: plural(marcadas.length, "sessão", "sessões"),
      icone: <span className="faixa__icone" aria-hidden="true"><Ic n="ticket" s={15}/></span>,
      cards: marcadas.map(card),
    },
    osDois.length > 0 && {
      key: "osdois", titulo: "Os dois querem", conta: plural(osDois.length, "título", "títulos"),
      icone: <span className="faixa__icone faixa__icone--poltronas" aria-hidden="true"><i className="on"/><i className="on"/></span>,
      cards: osDois.map(card),
    },
    umQuer.length > 0 && {
      key: "umquer", titulo: casal ? "Um de vocês quer" : "Na fila", conta: plural(umQuer.length, "título", "títulos"),
      icone: <span className="faixa__icone faixa__icone--poltronas" aria-hidden="true"><i className="on"/><i/></span>,
      cards: umQuer.map(card),
    },
    sagas.length > 0 && {
      key: "sagas", titulo: "Maratonas", conta: plural(sagas.length, "saga", "sagas"),
      icone: <span className="rolo__lata" aria-hidden="true"/>,
      cards: sagas.map(s => (
        <SagaWatchlistCard key={`saga-${s.collection.id}`} collection={s.collection} group={s.group}
          watched={watched} onMarkWatched={onMarkWatched} onDelete={onDelete}/>
      )),
    },
  ].filter(Boolean);

  return (
    <div>
      {/* próximas atrações do casal */}
      <header className="tela-head">
        <h1 className="tela-head__title">Próximas atrações</h1>
        <p className="tela-head__sub">
          {watchlist.length === 0
            ? "Nada em cartaz por enquanto."
            : `${plural(watchlist.length, "título", "títulos")} na lista a dois${bothCount ? `, ${bothCount} que os dois querem` : ""}.`}
        </p>
      </header>

      {/* não conseguem decidir? os quatro jeitos de escolher ficam numa tela só */}
      {onEscolher && <FaixaEscolher onAbrir={onEscolher} titulo="Não conseguem decidir?" texto="Vejam os quatro jeitos de escolher com o Lumi."/>}

      {watchlist.length === 0 ? (
        <LumiState
          lumi="pointing"
          title="Lista a dois, ainda vazia"
          text="Guardem aqui as próximas memórias que vocês querem criar juntos."
        />
      ) : (
        <>
          <div className="search-pill lista-busca">
            <span className="search-pill__icon"><Ic n="search" s={16}/></span>
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar na lista" aria-label="Buscar na lista por título, gênero ou sinopse"/>
            {search && (
              <button className="search-pill__clear" onClick={() => setSearch("")} aria-label="Limpar busca">
                <Ic n="x" s={14}/>
              </button>
            )}
          </div>

          {/* filtros numa linha só, que rola de lado */}
          <div className="filtros-linha" role="group" aria-label="Filtrar a lista">
            {filtros.map(f => (
              <button key={f.key} className={`chip ${filtro === f.key ? "chip--active" : ""}`} aria-pressed={filtro === f.key}
                onClick={ev => { hapticSelect(); setFiltro(filtro === f.key ? "all" : f.key); ev.currentTarget.scrollIntoView({ behavior: "smooth", inline: "nearest", block: "nearest" }); }}>
                {f.avatar && <AvaGrad name={f.avatar} users={users} size={18}/>}
                {f.label}
                {f.count != null && <b className="chip__conta">{f.count}</b>}
              </button>
            ))}
          </div>

          {secoes.length === 0 ? (
            <LumiState lumi="confuso" title="Nada por aqui"
              text={search.trim() ? <>Nada na lista com "{search}".</> : "Nenhum título com esse filtro."}
              cta="Limpar filtros" ctaVariant="outline"
              onCta={() => { setFiltro("all"); setSearch(""); }}/>
          ) : secoes.map(s => (
            <section key={s.key} className="faixa" aria-labelledby={`lista-${s.key}`}>
              <h2 className="faixa__head" id={`lista-${s.key}`}>
                {s.icone}
                <span className="faixa__titulo">{s.titulo}</span>
                <span className="faixa__conta">{s.conta}</span>
              </h2>
              <div className="wl-cards">{s.cards}</div>
            </section>
          ))}

          {/* Lumi sugere o mais antigo */}
          {(() => {
            const oldest = [...watchlist].filter(w => w.addedAt).sort((a, b) => new Date(a.addedAt) - new Date(b.addedAt))[0];
            const d = oldest ? waitingDays(oldest) : 0;
            return prefs?.lumiComments !== false && oldest && d >= 30 ? (
              <div className="acervo-curador">
                <LumiCompanion mood="pointing" size={64} className="lumi-co--inline"
                  line={`${oldest.title} está na fila há ${d < 60 ? `${d} dias` : `${Math.round(d / 30)} meses`}. Que tal hoje?`}/>
              </div>
            ) : null;
          })()}
        </>
      )}
    </div>
  );
};


// ---------- conquistas do casal (12 medalhas do design) ----------
const coupleAchievements = (watched, users, couple) => {
  const total = watched.length;
  const movies = watched.filter(w => w.type === "movie").length;
  const cinema = watched.filter(w => w.where === "cinema").length;
  const totalRuntime = watched.reduce((s, w) => s + (w.runtime || 0), 0);
  const dates = watched.map(w => w.date || (w.createdAt || "").slice(0, 10)).filter(Boolean).sort();
  // tempo de app conta da criação do diário (since é a data do relacionamento)
  const dias365 = (daysOnSessao(couple?.createdAt) ?? 0) >= 365;
  const virada = dates.some(d => d.slice(5) === "12-31" || d.slice(5) === "01-01");
  const epDays = {};
  watched.forEach(w => (w.episodeHistory || []).forEach(h => { if (h.date) epDays[h.date] = (epDays[h.date] || 0) + 1; }));
  const maratona = Object.values(epDays).some(n => n >= 4);
  const choramos = watched.some(w =>
    (w.emotions || []).includes("choramos") ||
    (() => {
      const rs = users.map(u => w.reviews?.[u]?.rating || 0);
      return rs.length === 2 && rs.every(r => r === 5) && (w.genres || []).some(g => /romance|drama/i.test(g));
    })()
  );
  const semana3 = (() => {
    const ds = dates.map(d => new Date(d + "T12:00:00").getTime()).sort((a, b) => a - b);
    for (let i = 0; i + 2 < ds.length; i++) if (ds[i + 2] - ds[i] <= 7 * 86400000) return true;
    return false;
  })();
  const criticas = watched.reduce((n, w) => n + Object.values(w.reviews || {}).filter(r => r.text?.trim()).length, 0);
  const commonFavorite = watched.some(w => {
    const a = w.reviews?.[users[0]]?.rating || 0;
    const b = w.reviews?.[users[1]]?.rating || 0;
    return a >= 4 && b >= 4;
  });
  const rewatch = watched.some(w => watched.filter(x => x.title === w.title).length > 1);
  const equalRating = watched.some(w => {
    const a = w.reviews?.[users[0]]?.rating || 0;
    const b = w.reviews?.[users[1]]?.rating || 0;
    return a > 0 && b > 0 && a === b;
  });
  const saga = watched.some(w => w.type === "tv" && w.status === "completed");
  const cinemaEspecial = watched.some(w => w.where === "cinema" && w.imax);
  const cinemaDates = watched.filter(w => w.where === "cinema").map(w => w.date || (w.createdAt || "").slice(0, 10)).filter(Boolean).sort();
  const cinemaAno = cinemaDates.length >= 2 && (new Date(cinemaDates[cinemaDates.length - 1]) - new Date(cinemaDates[0])) >= 365 * 86400000;
  return [
    { id: "primeira", label: "Primeira sessão", lumi: "medal", done: total >= 1, progress: total, target: 1 },
    { id: "primeiro-filme", label: "Primeiro filme juntos", lumi: "holdingStar", done: movies >= 1, progress: movies, target: 1 },
    { id: "cinema1", label: "Primeira ida ao cinema", lumi: "camera", done: cinema >= 1, progress: cinema, target: 1 },
    { id: "cinema-especial", label: "Primeira sessão especial", lumi: "fireworks", done: cinemaEspecial, progress: cinemaEspecial ? 1 : 0, target: 1 },
    { id: "dezena", label: "10 filmes juntos", lumi: "aplaudindo", done: movies >= 10, progress: movies, target: 10 },
    { id: "cinema10", label: "10 sessões no cinema", lumi: "camera", done: cinema >= 10, progress: cinema, target: 10 },
    { id: "cinema-ano", label: "1 ano indo ao cinema", lumi: "milestone365", done: cinemaAno, progress: cinemaAno ? 1 : 0, target: 1 },
    { id: "meio", label: "50 filmes juntos", lumi: "achievement", done: movies >= 50, progress: movies, target: 50 },
    { id: "semana3", label: "3 dias seguidos", lumi: "correndo", done: semana3, progress: 3, target: 3 },
    { id: "maratona", label: "Primeira maratona", lumi: "popcornFlying", done: maratona, progress: 1, target: 1 },
    { id: "favorito", label: "Favorito em comum", lumi: "inLove", done: commonFavorite, progress: commonFavorite ? 1 : 0, target: 1 },
    { id: "rewatch", label: "Reassistir especial", lumi: "holdingStar", done: rewatch, progress: rewatch ? 1 : 0, target: 1 },
    { id: "horas100", label: "100 horas juntos", lumi: "milestone365", done: totalRuntime >= 6000, progress: Math.min(Math.round(totalRuntime / 60), 100), target: 100 },
    { id: "anos365", label: "1 ano usando o Sessão", lumi: "milestone365", done: dias365, progress: dias365 ? 1 : 0, target: 1 },
    { id: "igual", label: "Nota igual no mesmo filme", lumi: "stars", done: equalRating, progress: equalRating ? 1 : 0, target: 1 },
    { id: "saga", label: "Completar uma saga", lumi: "holdingPopcorn", done: saga, progress: saga ? 1 : 0, target: 1 },
    { id: "choramos", label: "Choramos juntos", lumi: "chorando_emocao", done: choramos, progress: choramos ? 1 : 0, target: 1 },
    { id: "critico", label: "Críticos do sofá", lumi: "laptop", done: criticas >= 20, progress: criticas, target: 20 },
    { id: "virada", label: "Virada a dois", lumi: "fireworks", done: virada, progress: virada ? 1 : 0, target: 1 },
    { id: "cem", label: "100 filmes", lumi: "milestone100", done: movies >= 100, progress: movies, target: 100 },
  ];
};

// conquistas — galeria completa (v3)
const AchievementsPage = ({ watched, users, couple, onClose, prefs }) => {
  useBackClose(onClose);
  const subRef = useRef(null);
  const voltar = useVoltarDeslizando(subRef, onClose);
  const list = coupleAchievements(watched, users, couple);
  const conquistados = list.filter(a => a.done);
  const faltando = list.filter(a => !a.done);
  const movies = watched.filter(w => w.type === "movie").length;
  const faltam100 = Math.max(0, 100 - movies);
  return createPortal(
    <div className="subpage" ref={subRef}>
      <div className="subpage__inner">
        <div className="cfg-head">
          <button className="cfg-back" onClick={voltar} aria-label="Voltar"><Ic n="arrow" s={20}/></button>
          <h1 className="cfg-title">Conquistas</h1>
        </div>
        <p className="historia-sub">{conquistados.length} de {list.length} selos já estão no álbum de vocês.</p>
        <div className="aw-progress" role="progressbar" aria-valuemin={0} aria-valuemax={list.length} aria-valuenow={conquistados.length}
          aria-label="Selos conquistados"><i style={{ width: `${Math.round(conquistados.length / list.length * 100)}%` }}/></div>

        {conquistados.length > 0 && (
          <section className="faixa faixa--solta" aria-labelledby="selos-ok">
            <h2 className="faixa__head" id="selos-ok">
              <span className="faixa__icone" aria-hidden="true"><Ic n="star" s={15}/></span>
              <span className="faixa__titulo">Conquistados</span>
              <span className="faixa__conta">{conquistados.length}</span>
            </h2>
            <ul className="album-selos">
              {conquistados.map(a => (
                <li key={a.id} className="selo-postal">
                  <img src={lumiSrc(a.lumi)} alt=""/>
                  <span>{a.label}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {faltando.length > 0 && (
          <section className="faixa faixa--solta" aria-labelledby="selos-falta">
            <h2 className="faixa__head" id="selos-falta">
              <span className="faixa__icone" aria-hidden="true"><Ic n="star" s={15}/></span>
              <span className="faixa__titulo">Por conquistar</span>
              <span className="faixa__conta">{faltando.length}</span>
            </h2>
            <ul className="album-selos">
              {faltando.map(a => (
                <li key={a.id} className="selo-vaga">
                  <img src={lumiSrc(a.lumi)} alt=""/>
                  <span className="selo-vaga__nome">{a.label}</span>
                  {a.target > 1 && (
                    <span className="selo-vaga__progresso">
                      <span className="selo-vaga__barra"><i style={{ width: `${Math.min(100, Math.round((a.progress || 0) / a.target * 100))}%` }}/></span>
                      <span className="selo-vaga__conta">{a.progress || 0}/{a.target}</span>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {prefs?.lumiComments !== false && faltam100 > 0 && faltam100 <= 20 && (
          <div className="acervo-curador">
            <LumiCompanion mood="proud" size={58} className="lumi-co--inline"
              line={`Faltam ${faltam100} ${faltam100 === 1 ? "filme" : "filmes"} para o selo dos 100 filmes. Tô torcendo!`}/>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};

// ---------- Retrospectiva story-mode (6 slides do design) ----------
const RetroStory = ({ watched, users, couple, anoInicial, onClose }) => {
  useBackClose(onClose);
  const [idx, setIdx] = useState(0);
  const availableYears = useMemo(() => anosDaRetrospectiva(watched), [watched]);
  const [yearIdx, setYearIdx] = useState(() => Math.max(0, availableYears.indexOf(String(anoInicial || ""))));
  const cardRef = useRef(null);
  const [sharing, setSharing] = useState(false);

  const currentYear = String(new Date().getFullYear());
  const year = availableYears[Math.min(yearIdx, Math.max(0, availableYears.length - 1))] || null;

  const items = year ? watched.filter(w => (w.date || (w.createdAt || "").slice(0, 10)).startsWith(year)) : [];
  const count = items.length;
  const totalMins = items.reduce((s, w) => s + (w.runtime || 0), 0);
  const allR = items.flatMap(w => Object.values(w.reviews || {}).map(r => r.rating).filter(Boolean));
  const media = allR.length ? allR.reduce((a, b) => a + b, 0) / allR.length : 0;

  const genreCount = {};
  items.forEach(w => (w.genres || []).forEach(g => { genreCount[g] = (genreCount[g] || 0) + 1; }));
  const topGenres = Object.entries(genreCount).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const genreItems = topGenres[0] ? items.filter(w => (w.genres || []).includes(topGenres[0][0])) : [];
  const genreAvgArr = genreItems.flatMap(w => Object.values(w.reviews || {}).map(r => r.rating).filter(Boolean));
  const genreAvg = genreAvgArr.length ? genreAvgArr.reduce((a, b) => a + b, 0) / genreAvgArr.length : 0;

  const best = [...items].filter(w => mediaEntry(w) > 0).sort((a, b) => mediaEntry(b) - mediaEntry(a))[0] || null;
  const bestQuote = best ? (() => {
    for (const u of users) { const t = best.reviews?.[u]?.text?.trim(); if (t) return { t, u }; }
    return null;
  })() : null;

  // recordes
  const epDays = {};
  items.forEach(w => (w.episodeHistory || []).forEach(h => { if (h.date?.startsWith(year)) epDays[h.date] = { n: (epDays[h.date]?.n || 0) + 1, title: w.title }; }));
  const marathon = Object.values(epDays).sort((a, b) => b.n - a.n)[0];
  const discord = items.filter(w => {
    const rs = users.map(u => w.reviews?.[u]?.rating || 0);
    return rs.length === 2 && rs.every(Boolean) && Math.abs(rs[0] - rs[1]) >= 2;
  }).sort((a, b) => {
    const d = w => Math.abs((w.reviews?.[users[0]]?.rating || 0) - (w.reviews?.[users[1]]?.rating || 0));
    return d(b) - d(a);
  })[0];
  const monthCount = {};
  items.forEach(w => { const m = (w.date || w.createdAt || "").slice(0, 7); if (m) monthCount[m] = (monthCount[m] || 0) + 1; });
  const topMonth = Object.entries(monthCount).sort((a, b) => b[1] - a[1])[0];
  const fmtMonth = m => m ? MESES[+m.slice(5, 7) - 1] : "";
  const records = [
    marathon && marathon.n >= 2 && { lumi: "popcornFlying", t: "Maior maratona", s: `${marathon.n} episódios numa noite · ${marathon.title}` },
    discord && { lumi: "bravo_fofo", t: "Maior discordância", s: `${users[0]} ${notaEstrelas(discord.reviews[users[0]].rating)} × ${users[1]} ${notaEstrelas(discord.reviews[users[1]].rating)} · ${discord.title}` },
    topMonth && { lumi: "stars", t: "Mês mais cinéfilo", s: `${fmtMonth(topMonth[0])} · ${topMonth[1]} sessõ${topMonth[1] === 1 ? "e" : "es"} juntos` },
    best && { lumi: "holdingStar", t: "Nota máxima", s: `${best.title} · ★ ${notaEstrelas(mediaEntry(best), MEDIA_CASAL)}` },
  ].filter(Boolean).slice(0, 4);

  const slides = [
    "open",
    count > 0 && "count",
    topGenres.length > 0 && "genre",
    best && "movie",
    records.length > 0 && "records",
    "poster",
  ].filter(Boolean);
  const cur = slides[idx];
  const next = () => setIdx(i => Math.min(i + 1, slides.length - 1));
  const prev = () => setIdx(i => Math.max(i - 1, 0));

  const shareCard = async () => {
    if (!cardRef.current) return;
    setSharing(true);
    try {
      const url = await toPng(cardRef.current, { pixelRatio: 3 });
      await shareImage(url, `retrospectiva-${year}.png`, `Retrospectiva ${year}`);
    } catch (e) { console.error(e); }
    setSharing(false);
  };

  const bg = { open: "s0", count: "s1", genre: "s2", movie: "s3", records: "s4", poster: "s5" }[cur];

  if (!year) return createPortal(
    <div className="retro-story retro-story--s5">
      <button className="retro-story__close" onClick={onClose} aria-label="Fechar"><Ic n="x" s={22}/></button>
      <div className="retro-story__slide" style={{ justifyContent: "center" }}>
        <div className="retro-story__eyebrow" style={{ color: "var(--gold)" }}>Retrospectiva anual</div>
        <div className="retro-story__title" style={{ fontSize: "var(--tipo-39)", marginTop: 18 }}>A retrospectiva de {currentYear} ainda não abriu</div>
        <p className="retro-story__sub" style={{ maxWidth: 320 }}>
          O Sessão Wrapped abre em 1º de dezembro, com tudo o que vocês assistiram no ano. Quando vocês registrarem a primeira sessão, ela já entra na conta.
        </p>
        <div className="retro-story__cta-stack">
          <button className="pill pill--primary pill--block" onClick={onClose}>Voltar para o perfil</button>
        </div>
      </div>
    </div>,
    document.body
  );

  return createPortal(
    <div className={`retro-story retro-story--${bg}`}>
      <div className="retro-story__bars">
        {slides.map((s, i) => (
          <div key={s} className={`retro-story__bar ${i <= idx ? "retro-story__bar--done" : ""}`}/>
        ))}
      </div>
      {availableYears.length > 1 && (
        <div className="retro-year-switch">
          <button className="retro-year-switch__btn" onClick={() => { setYearIdx(i => Math.max(0, i - 1)); setIdx(0); }} disabled={yearIdx === 0} aria-label="Ano mais recente"><Ic n="chev" s={16} style={{ transform: "rotate(90deg)" }}/></button>
          <div className="retro-year-switch__label">{year}</div>
          <button className="retro-year-switch__btn" onClick={() => { setYearIdx(i => Math.min(availableYears.length - 1, i + 1)); setIdx(0); }} disabled={yearIdx === availableYears.length - 1} aria-label="Ano anterior"><Ic n="chev" s={16} style={{ transform: "rotate(-90deg)" }}/></button>
        </div>
      )}
      <button className="retro-story__close" onClick={onClose} aria-label="Fechar"><Ic n="x" s={22}/></button>
      <div className="retro-story__tap" onClick={e => {
        const x = e.clientX / window.innerWidth;
        if (x < 0.35) prev(); else next();
      }}><i/><i/><i/></div>

      {cur === "open" && (
        <div className="retro-story__slide" key="open">
          <div className="retro-story__glow" style={{ background: "radial-gradient(circle,rgba(180,138,208,.2),transparent 65%)" }}/>
          <Lumi name="peeking" size={230} breathe style={{ marginTop: 30, position: "relative" }}/>
          <div className="retro-story__eyebrow" style={{ color: "var(--lilac-retro)", marginTop: 26 }}>Retrospectiva {year}</div>
          <div className="retro-story__title" style={{ fontSize: "var(--tipo-39)", marginTop: 10 }}>O ano de vocês<br/>em cinema</div>
          <p className="retro-story__sub" style={{ maxWidth: 320, marginTop: 12 }}>
            Filmes, memórias, noites especiais e aquele gosto de querer repetir tudo de novo.
          </p>
          <div className="retro-story__cta-stack">
            <button className="pill pill--primary pill--block" onClick={e => { e.stopPropagation(); next(); }} style={{ position: "relative", zIndex: 3 }}>Abrir as cortinas</button>
          </div>
        </div>
      )}

      {cur === "count" && (
        <div className="retro-story__slide" key="count">
          <Lumi name="retrospective" size={200} breathe style={{ marginTop: 14, position: "relative" }}/>
          <div className="retro-story__giant">{count}</div>
          <div style={{ fontFamily: "var(--font-display)", fontSize: "var(--tipo-25)", fontWeight: 500, color: "var(--pipoca)", marginTop: 4, position: "relative" }}>
            noite{count !== 1 ? "s" : ""} juntos este ano
          </div>
          <p className="retro-story__sub">
            {count >= 40 ? <>Quase uma sessão por semana.<br/>Vocês são oficialmente um cineclube.</>
              : count >= 12 ? <>Uma por mês, no mínimo.<br/>O sofá agradece.</>
              : <>Cada uma delas virou memória.<br/>Ano que vem tem mais.</>}
          </p>
        </div>
      )}

      {cur === "genre" && (
        <div className="retro-story__slide" key="genre">
          <div className="retro-story__eyebrow" style={{ color: "var(--pink-genre)" }}>O gênero de vocês</div>
          <Lumi name="inLove" size={190} breathe style={{ marginTop: 20, position: "relative" }}/>
          <div className="retro-story__title" style={{ fontSize: "var(--tipo-49)", marginTop: 18 }}>{capitalizarGenero(topGenres[0][0])}</div>
          <p className="retro-story__sub">
            {topGenres[0][1]} sessõ{topGenres[0][1] === 1 ? "e" : "es"}{genreAvg ? ` · nota média ${notaEstrelas(genreAvg, MEDIA_CASAL)}` : ""}
          </p>
          <div className="retro-genrebars">
            {topGenres.map(([g, c]) => (
              <div key={g}>
                <i style={{ height: `${Math.max(24, Math.round(c / topGenres[0][1] * 96))}px` }}/>
                <span>{g.length > 9 ? capitalizarGenero(g.slice(0, 8)) + "…" : capitalizarGenero(g)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {cur === "movie" && (
        <div className="retro-story__slide" key="movie">
          <div className="retro-story__eyebrow" style={{ color: "var(--gold)" }}>O filme do ano de vocês</div>
          <div className="retro-poster-frame">
            {best.poster && <img src={`${TMDB_IMG}${best.poster}`} alt="" className="poster"/>}
            <img src={lumiSrc("holdingStar")} alt="" className="lumi-star"/>
          </div>
          <div className="retro-story__title" style={{ fontSize: "var(--tipo-39)", marginTop: 24 }}>{best.title}</div>
          <div style={{ fontSize: "var(--tipo-16)", color: "var(--gold)", marginTop: 8, position: "relative" }}>★ {notaEstrelas(mediaEntry(best), MEDIA_CASAL)} · a maior nota do ano</div>
          {bestQuote && <p className="retro-story__sub">“{bestQuote.t.length > 60 ? bestQuote.t.slice(0, 60).trimEnd() + "…" : bestQuote.t}” — {bestQuote.u}</p>}
        </div>
      )}

      {cur === "records" && (
        <div className="retro-story__slide" key="records">
          <div className="retro-story__eyebrow" style={{ color: "var(--cor-luz)" }}>Os recordes de vocês</div>
          <div className="retro-records">
            {records.map(r => (
              <div key={r.t} className="retro-record">
                <img src={lumiSrc(r.lumi)} alt=""/>
                <div>
                  <div className="retro-record__t">{r.t}</div>
                  <div className="retro-record__s">{r.s}</div>
                </div>
              </div>
            ))}
          </div>
          <div className="retro-story__hint" style={{ gap: 10 }}>
            <img src={lumiSrc("rindo")} alt="" style={{ width: 44, height: 44, objectFit: "contain" }}/>
            <span style={{ fontFamily: "var(--font-display)", fontStyle: "italic", fontSize: "var(--tipo-16)", color: "var(--lente)" }}>“Eu vi tudo. Cada sessão.”</span>
          </div>
        </div>
      )}

      {cur === "poster" && (
        <div className="retro-story__slide" key="poster">
          <div ref={cardRef} className="retro-share-card">
            <div className="retro-story__eyebrow" style={{ color: "var(--lilac-retro)" }}>Retrospectiva {year}</div>
            <div style={{ fontFamily: "var(--font-display)", fontSize: "var(--tipo-31)", fontWeight: 600, marginTop: 10, lineHeight: 1.1 }}>
              {coupleLabel(couple)}
            </div>
            <div className="retro-share-card__stats">
              <div><div>{count}</div><div>noite{count !== 1 ? "s" : ""}</div></div>
              {totalMins > 0 && <div><div>{Math.round(totalMins / 60)}h</div><div>de sofá</div></div>}
              {media > 0 && <div><div>★ {notaEstrelas(media, MEDIA_CASAL)}</div><div>nota média</div></div>}
            </div>
            {best && <div style={{ fontSize: "var(--tipo-14)", color: "var(--text-secondary)", marginTop: 14 }}>Filme do ano: <b style={{ color: "var(--pipoca)" }}>{best.title}</b></div>}
            <Lumi name="celebrating" size={130} breathe style={{ margin: "12px auto 0" }}/>
            <div style={{ display: "flex", justifyContent: "center", marginTop: 8 }}>
              <img src={lumiSrc("ui_silhueta")} alt="" style={{ width: 24, height: 24, objectFit: "contain", opacity: 0.7 }}/>
            </div>
          </div>
          <div className="retro-story__cta-stack">
            <button className="pill pill--primary pill--block" disabled={sharing}
              onClick={e => { e.stopPropagation(); shareCard(); }}>
              {sharing ? "Gerando…" : "Compartilhar nos stories"}
            </button>
            <button className="pill pill--outline pill--block" onClick={e => { e.stopPropagation(); setIdx(0); }}>Rever do início</button>
          </div>
        </div>
      )}

      {cur !== "poster" && cur !== "open" && (
        <div className="retro-story__hint">Toque para continuar <Ic n="chev" s={14} style={{ transform: "rotate(-90deg)", color: "var(--lilac-retro)" }}/></div>
      )}
    </div>,
    document.body
  );
};

function exportToPdf(watched, users, couple) {
  const sorted = [...watched].sort((a,b)=>new Date(b.date||b.createdAt)-new Date(a.date||a.createdAt));
  const avgR = w => { const rs=Object.values(w.reviews||{}).map(r=>r.rating).filter(Boolean); return rs.length?rs.reduce((a,b)=>a+b,0)/rs.length:null; };
  const fmtDate = d => dataCurta(d, { ano: true });
  const totalMins = watched.reduce((s,w)=>s+(w.runtime||0),0);
  const cinemaCount = watched.filter(w=>w.where==="cinema").length;
  const all = watched.flatMap(w=>Object.values(w.reviews||{}).map(r=>r.rating).filter(Boolean));
  const globalAvg = all.length?all.reduce((a,b)=>a+b,0)/all.length:null;

  const rows = sorted.map(e => {
    const avg = avgR(e);
    const stars = avg ? estrelasEmTexto(avg) : "";
    const uRatings = users.map(u=>{ const r=e.reviews?.[u]?.rating; return r?`${escapeHtml(u)}: ${estrelasEmTexto(r)}`:null; }).filter(Boolean).join(" · ");
    return `<tr>
      <td class="t">${escapeHtml(e.title)}</td>
      <td>${e.type==="tv"?"Série":"Filme"}</td>
      <td>${escapeHtml(e.year||"")}</td>
      <td>${e.where==="cinema"?"Cinema":"Streaming"}</td>
      <td class="nowrap">${fmtDate(e.date)}</td>
      <td class="nowrap">${avg?`${notaEstrelas(avg, MEDIA_CASAL)} <span class="stars">${stars}</span>`:"—"}</td>
      <td class="small">${uRatings}</td>
    </tr>`;
  }).join("");

  const html = `<!DOCTYPE html><html lang="pt-BR"><head>
<meta charset="UTF-8">
<title>Sessão — ${escapeHtml(coupleLabel(couple))}</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:Georgia,'Times New Roman',serif;color:#1a1a1a;background:#fff;padding:32px 28px;font-size:13px}
h1{font-size:26px;color:#c9394a;margin-bottom:3px}
.sub{font-size:13px;color:#777;margin-bottom:20px}
.stats{display:flex;gap:20px;margin-bottom:20px;padding-bottom:14px;border-bottom:2px solid #f0f0f0;flex-wrap:wrap}
.stat{text-align:center}.stat b{display:block;font-size:18px;font-family:Arial,sans-serif;color:#1a1a1a}
.stat span{font-size:11px;color:#888;text-transform:uppercase;letter-spacing:.5px}
table{width:100%;border-collapse:collapse}
th{text-align:left;padding:7px 6px;border-bottom:2px solid #c9394a;font-size:10px;text-transform:uppercase;letter-spacing:.8px;color:#c9394a;font-family:Arial,sans-serif}
td{padding:6px 6px;border-bottom:1px solid #f0f0f0;vertical-align:top}
tr:nth-child(even) td{background:#fafafa}
td.t{font-weight:600;max-width:210px}
td.nowrap{white-space:nowrap}
td.small{font-size:11px;color:#666}
.stars{color:#c9993a}
.footer{margin-top:20px;font-size:11px;color:#bbb;text-align:right}
@media print{body{padding:0}@page{margin:14mm}}
</style></head><body>
<h1>Sessão ❤️</h1>
<div class="sub">${escapeHtml(coupleLabel(couple))} — Diário cinematográfico</div>
<div class="stats">
  <div class="stat"><b>${watched.length}</b><span>Títulos</span></div>
  <div class="stat"><b>${watched.filter(w=>w.type==="movie").length}</b><span>Filmes</span></div>
  <div class="stat"><b>${watched.filter(w=>w.type==="tv").length}</b><span>Séries</span></div>
  <div class="stat"><b>${cinemaCount}</b><span>No cinema</span></div>
  ${totalMins>0?`<div class="stat"><b>${Math.floor(totalMins/60)}h ${totalMins%60}min</b><span>Assistidos</span></div>`:""}
  ${globalAvg?`<div class="stat"><b>${notaEstrelas(globalAvg, MEDIA_CASAL)} ★</b><span>Nota média</span></div>`:""}
</div>
<table><thead><tr>
  <th>Título</th><th>Tipo</th><th>Ano</th><th>Onde</th><th>Data</th><th>Nota</th><th>Avaliações</th>
</tr></thead><tbody>${rows}</tbody></table>
<div class="footer">Gerado pelo Sessão • ${new Date().toLocaleDateString("pt-BR")}</div>
</body></html>`;

  // no app não há janela nova nem impressão: o arquivo vai para a folha de
  // compartilhamento (abrir no navegador, salvar em Arquivos, imprimir...)
  if (isNativeApp()) {
    saveTextFile(html, `sessao-memorias-${new Date().toISOString().slice(0, 10)}.html`, "text/html", "Memórias do Sessão")
      .catch(e => console.error(e));
    return;
  }
  const win = window.open("", "_blank");
  if (!win) return;
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 400);
}

const AnnualWrappedPrompt = ({ couple, onOpen, onClose }) => {
  useBackClose(onClose);
  const year = String(new Date().getFullYear());
  return createPortal(
    <div className="retro-story retro-story--s5" style={{ justifyContent: "center" }}>
      <button className="retro-story__close" onClick={onClose} aria-label="Fechar">✕</button>
      <div className="retro-story__slide" style={{ justifyContent: "center" }}>
        <Lumi name="celebrating" size={180} breathe style={{ position: "relative" }}/>
        <div className="retro-story__eyebrow" style={{ color: "var(--gold)", marginTop: 18 }}>Surpresa anual</div>
        <div className="retro-story__title" style={{ fontSize: "var(--tipo-31)", marginTop: 10 }}>{coupleLabel(couple)}, preparei algo especial para vocês... ✨</div>
        <p className="retro-story__sub" style={{ maxWidth: 340 }}>
          Hoje é o dia de abrir o Sessão Wrapped {year}. Uma homenagem ao ano de vocês, em filmes, memórias e noites especiais.
        </p>
        <div className="retro-story__cta-stack">
          <button className="pill pill--primary pill--block" onClick={() => { onOpen(); onClose(); }}>Abrir Sessão Wrapped {year}</button>
          <button className="pill pill--outline pill--block" onClick={onClose}>Guardar para depois</button>
        </div>
      </div>
    </div>,
    document.body
  );
};

const WrappedIntroOverlay = ({ year, couple, onClose }) => {
  useBackClose(onClose);
  useEffect(() => {
    const t = window.setTimeout(onClose, 1800);
    return () => window.clearTimeout(t);
  }, [onClose]);

  return createPortal(
    <div className="wrapped-intro">
      <div className="wrapped-intro__halo"/>
      <div className="wrapped-intro__badge">SESSÃO WRAPPED</div>
      <div className="wrapped-intro__title">{year}</div>
      <div className="wrapped-intro__name">{coupleLabel(couple)}</div>
      <div className="wrapped-intro__text">Seu ano em filmes, memórias e noites especiais.</div>
    </div>,
    document.body
  );
};

// nossa história — a película do casal: cada sessão é um fotograma
const DIAS_SEMANA = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const StoryTimelinePage = ({ watched, users, retroYears = [], onOpenRetro, onClose }) => {
  useBackClose(onClose);
  const subRef = useRef(null);
  const voltar = useVoltarDeslizando(subRef, onClose);
  const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  const sorted = [...watched].filter(e => diaDaSessao(e)).sort((a, b) => new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt));

  // os marcos da história: a primeira sessão e a primeira ida ao cinema
  const primeira = sorted[sorted.length - 1] || null;
  const primeiroCinema = [...sorted].reverse().find(e => e.where === "cinema") || null;
  const marco = e => e.id === primeira?.id ? (e.type === "tv" ? "A primeira série juntos" : "O primeiro filme juntos")
    : e.id === primeiroCinema?.id ? "A primeira ida ao cinema" : null;
  const desde = primeira ? new Date(diaDaSessao(primeira) + "T12:00:00").toLocaleDateString("pt-BR", { month: "long", year: "numeric" }) : null;
  const anoAtual = String(new Date().getFullYear());

  // ano → mês, na ordem em que aparecem (mais recentes primeiro)
  const anos = [];
  for (const e of sorted) {
    const d = diaDaSessao(e);
    const y = d.slice(0, 4);
    const m = d.slice(5, 7);
    let ano = anos[anos.length - 1];
    if (!ano || ano.y !== y) { ano = { y, meses: [] }; anos.push(ano); }
    let mes = ano.meses[ano.meses.length - 1];
    if (!mes || mes.m !== m) { mes = { m, nome: MESES[parseInt(m, 10) - 1], itens: [] }; ano.meses.push(mes); }
    mes.itens.push(e);
  }

  const criticaDe = e => {
    for (const u of users) { const t = e.reviews?.[u]?.text?.trim(); if (t) return { texto: t, quem: u }; }
    return null;
  };

  return createPortal(
    <div className="subpage" ref={subRef}>
      <div className="subpage__inner">
        <div className="cfg-head">
          <button className="cfg-back" onClick={voltar} aria-label="Voltar"><Ic n="arrow" s={20}/></button>
          <h1 className="cfg-title">Nossa história</h1>
        </div>
        <p className="historia-sub">
          {sorted.length
            ? `${plural(sorted.length, "capítulo", "capítulos")} desde ${desde}. Cada sessão virou uma cena.`
            : "Cada sessão de vocês vira um capítulo aqui."}
        </p>

        {sorted.length === 0 ? (
          <LumiState lumi="empty" title="A história começa no primeiro filme"
            text="Quando vocês registrarem uma sessão, ela vira o primeiro capítulo."/>
        ) : anos.map(ano => (
          <section key={ano.y} className="historia-ano" aria-labelledby={`historia-${ano.y}`}>
            <h2 className="historia-ano__titulo" id={`historia-${ano.y}`}>{ano.y}</h2>

            {/* a retrospectiva do ano (só anos concluídos) mora aqui dentro */}
            {retroYears.includes(ano.y) && onOpenRetro && (
              <button className="story-wrapped" onClick={() => onOpenRetro(ano.y)}>
                <img src={lumiSrc("retrospective")} alt=""/>
                <span className="story-wrapped__txt">
                  <span className="story-wrapped__title">A retrospectiva de {ano.y}</span>
                  <span className="story-wrapped__text">O ano de vocês em filmes, numa sessão especial</span>
                </span>
                <Ic n="chev" s={18} style={{ transform: "rotate(-90deg)" }}/>
              </button>
            )}

            {ano.meses.map(mes => (
              <section key={mes.m} className="faixa historia-mes" aria-labelledby={`historia-${ano.y}-${mes.m}`}>
                <h3 className="faixa__head" id={`historia-${ano.y}-${mes.m}`}>
                  <span className="faixa__icone" aria-hidden="true"><Ic n="film" s={15}/></span>
                  <span className="faixa__titulo">{mes.nome}{ano.y !== anoAtual && <span className="faixa__ano"> {ano.y}</span>}</span>
                  <span className="faixa__conta">{plural(mes.itens.length, "sessão", "sessões")}</span>
                </h3>
                <ol className="pelicula">
                  {mes.itens.map(e => {
                    const nota = mediaEntry(e);
                    const critica = criticaDe(e);
                    const tag = marco(e);
                    const data = new Date(diaDaSessao(e) + "T12:00:00");
                    return (
                      <li key={e.id || `${e.title}-${diaDaSessao(e)}`} className={`pelicula__cena ${tag ? "pelicula__cena--marco" : ""}`}>
                        <span className="pelicula__quadro" aria-hidden="true">
                          {e.poster
                            ? <img src={`${TMDB_IMG}${e.poster}`} alt="" loading="lazy" decoding="async"/>
                            : <span className="pelicula__semposter"><Ic n={e.type === "tv" ? "tv" : "film"} s={18}/></span>}
                        </span>
                        <div className="pelicula__corpo">
                          {tag && <span className="pelicula__marco"><Ic n="heart" s={12}/>{tag}</span>}
                          <span className="pelicula__dia">{DIAS_SEMANA[data.getDay()]}, {data.getDate()}</span>
                          <span className="pelicula__titulo">{e.title}</span>
                          <span className="pelicula__meta">
                            {e.where === "cinema" ? "No cinema" : "Em casa"} · {e.type === "tv" ? "série" : "filme"}
                            {nota > 0 && <b className="pelicula__nota">★ {notaEstrelas(nota, MEDIA_CASAL)}</b>}
                          </span>
                          {critica && (
                            <span className="pelicula__critica">
                              <q>{critica.texto}</q>
                              {users.length > 1 && <span className="pelicula__autor">{critica.quem}</span>}
                            </span>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </section>
            ))}
          </section>
        ))}

        <div className="acervo-curador">
          <LumiCompanion mood="loving" size={58} className="lumi-co--inline" line="Eu guardo cada capítulo de vocês."/>
        </div>
      </div>
    </div>,
    document.body
  );
};


// profile page — "Perfil do casal · conquistas" + estatísticas (v3)
// as poses do Lumi na cabine de fotos, uma por toque
const POSES_CABINE = ["apaixonado", "piscando", "muito_feliz", "reacao_coracao", "rindo", "vergonha", "animado"];

const ProfilePage = ({ watched, watchlist, couple, users, prefs, onOpenSettings }) => {
  const [retroAno, setRetroAno] = useState(null);
  const [showAwards, setShowAwards] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  // a cabine de fotos: cada toque tira uma foto nova, com o Lumi numa pose diferente
  const [fotos, setFotos] = useState(0);
  const [graficoRef, graficoVisto] = useRevelar();
  const [emocoesRef, emocoesVistas] = useRevelar();

  const total = watched.length;
  const totalMins = watched.reduce((s, w) => s + (w.runtime || 0), 0);
  const compat = coupleCompat(watched, users);
  // o selo da cabine é a data do relacionamento; a contagem de dias é o tempo no app
  const sinceLabel = monthYear(couple.since);
  const relationship = relationshipLine(couple.since);
  const mesversario = proximoMesversario(couple.since);
  const mesversarioTexto = mesversarioLine(mesversario);

  const allR = watched.flatMap(w => Object.values(w.reviews || {}).map(r => r.rating).filter(Boolean));
  const mediaCasal = allR.length ? allR.reduce((a, b) => a + b, 0) / allR.length : 0;

  // estatística de maratonas (franquias com filmes já vistos)
  const sagaStats = (() => {
    const map = {};
    watched.filter(w => w.type === "movie" && w.collection?.id).forEach(w => {
      const c = w.collection;
      if (!map[c.id]) map[c.id] = { name: sagaCleanName(c.name), count: 0, mins: 0 };
      map[c.id].count++;
      map[c.id].mins += w.runtime || 0;
    });
    const list = Object.values(map);
    const biggest = list.sort((a, b) => b.count - a.count)[0] || null;
    return { count: list.length, hours: Math.round(list.reduce((s, x) => s + x.mins, 0) / 60), biggest };
  })();

  // estatísticas do cinema — o cinema agora faz parte da jornada
  const cinemaStats = (() => {
    const cine = watched.filter(w => w.where === "cinema");
    if (!cine.length) return null;
    const first = [...cine].sort((a, b) => new Date(a.date || a.createdAt) - new Date(b.date || b.createdAt))[0];
    const venueCount = {};
    cine.forEach(w => { const v = (w.venue || "").trim(); if (v) venueCount[v] = (venueCount[v] || 0) + 1; });
    const topVenue = Object.entries(venueCount).sort((a, b) => b[1] - a[1])[0] || null;
    const gc = {};
    cine.forEach(w => (w.genres || []).forEach(g => { gc[g] = (gc[g] || 0) + 1; }));
    const topGenre = Object.entries(gc).sort((a, b) => b[1] - a[1])[0] || null;
    const favMovie = [...cine].filter(w => mediaEntry(w) > 0).sort((a, b) => mediaEntry(b) - mediaEntry(a))[0] || null;
    const months = [...new Set(cine.map(w => (w.date || (w.createdAt || "").slice(0, 10)).slice(0, 7)).filter(Boolean))].sort();
    let streak = months.length ? 1 : 0, best = streak;
    for (let i = 1; i < months.length; i++) {
      const [py, pm] = months[i - 1].split("-").map(Number);
      const [cy, cm] = months[i].split("-").map(Number);
      streak = (cy * 12 + cm) - (py * 12 + pm) === 1 ? streak + 1 : 1;
      best = Math.max(best, streak);
    }
    return { n: cine.length, first, topVenue, topGenre, favMovie, monthStreak: best };
  })();

  // Retrospectiva: só anos já concluídos ficam disponíveis (estilo Wrapped)
  const retroYears = anosDaRetrospectiva(watched);
  const retroAvailable = retroYears.length > 0;

  // conquistas (3 em destaque: 2 últimas desbloqueadas + próxima bloqueada)
  const awards = coupleAchievements(watched, users, couple);
  const unlocked = awards.filter(a => a.done);
  const lockedNext = awards.find(a => !a.done);
  const featured = [...unlocked.slice(-2), ...(lockedNext ? [lockedNext] : [])].slice(0, 3);
  // telas largas mostram 5 selos: os 2 conquistados antes dos últimos (no celular ficam escondidos)
  const featuredLargo = unlocked.slice(0, Math.max(0, unlocked.length - 2)).slice(-2).reverse();

  // gênero favorito
  const genreStats = {};
  watched.forEach(w => (w.genres || []).forEach(g => {
    if (!genreStats[g]) genreStats[g] = { n: 0, r: [] };
    genreStats[g].n++;
    Object.values(w.reviews || {}).forEach(rv => rv.rating && genreStats[g].r.push(rv.rating));
  }));
  const favGenre = Object.entries(genreStats).sort((a, b) => b[1].n - a[1].n)[0] || null;
  const favAvg = favGenre?.[1].r.length ? favGenre[1].r.reduce((a, b) => a + b, 0) / favGenre[1].r.length : 0;

  // sessões por mês (ano corrente)
  const yearNow = String(new Date().getFullYear());
  const monthNow = new Date().getMonth();
  const perMonth = Array.from({ length: monthNow + 1 }, (_, m) => {
    const key = `${yearNow}-${String(m + 1).padStart(2, "0")}`;
    return watched.filter(w => (w.date || (w.createdAt || "").slice(0, 10)).startsWith(key)).length;
  });
  const maxMonth = Math.max(1, ...perMonth);
  const monthLetters = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

  // per-user + insight do Lumi
  const userAvgs = users.map(u => {
    const rs = watched.flatMap(w => { const r = w.reviews?.[u]; return r?.rating ? [r.rating] : []; });
    return { name: u, avg: rs.length ? rs.reduce((a, b) => a + b, 0) / rs.length : null, n: rs.length };
  });
  const insight = (() => {
    if (prefs?.lumiComments === false) return null;
    const [a, b] = userAvgs;
    if (!a?.avg || !b?.avg) return null;
    if (Math.abs(a.avg - b.avg) < 0.15) return `${a.name} e ${b.name} avaliam quase igual. Sintonia rara.`;
    const alto = a.avg > b.avg ? a : b, baixo = a.avg > b.avg ? b : a;
    return `${alto.name} dá notas mais altas. ${baixo.name} é o crítico severo do sofá.`;
  })();

  // emoções das noites de vocês — contagem por emoção, ordenada
  const emotionCounts = SESSION_EMOTIONS
    .map(em => ({ ...em, count: watched.filter(w => (w.emotions || []).includes(em.id)).length }))
    .filter(e => e.count > 0)
    .sort((a, b) => b.count - a.count);
  const maxEmotion = emotionCounts[0]?.count || 1;
  const emotionLine = (() => {
    const cry = emotionCounts.find(e => e.id === "choramos");
    const fav = emotionCounts.find(e => e.id === "favorita");
    const top = emotionCounts[0];
    if (cry && cry.count >= 2) return `Vocês choraram juntos em ${cry.count} sessões. 😭`;
    if (fav && fav.count >= 2) return `${fav.count} noites entraram para as favoritas. 🔥`;
    if (top) return `A vibe de vocês é ${top.label.toLowerCase()} ${top.emoji}`;
    return null;
  })();

  const [a, b] = userAvgs;
  const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  const lumiPose = POSES_CABINE[fotos % POSES_CABINE.length];
  const tirarFoto = () => { hapticMedium(); setFotos(f => f + 1); };

  // a ficha técnica do casal: só as linhas que têm o que dizer
  const ficha = [
    users.length === 2 && ["Elenco", `${users[0]} e ${users[1]}`],
    favGenre && ["Gênero", capitalizarGenero(favGenre[0]), [plural(favGenre[1].n, "sessão", "sessões"), favAvg ? `nota ${notaEstrelas(favAvg, MEDIA_CASAL)}` : null].filter(Boolean).join(" · ")],
    mediaCasal > 0 && ["Nota média", `★ ${notaEstrelas(mediaCasal, MEDIA_CASAL)}`],
    totalMins > 0 && ["Duração", plural(Math.round(totalMins / 60), "hora", "horas")],
    ["Na lista a dois", plural(watchlist.length, "título", "títulos")],
    sagaStats.count > 0 && ["Maratonas", plural(sagaStats.count, "franquia", "franquias"), sagaStats.hours ? `${sagaStats.hours}h` : null],
    sagaStats.biggest && ["Maior maratona", sagaStats.biggest.name, plural(sagaStats.biggest.count, "filme", "filmes")],
    cinemaStats?.topVenue && ["Cinema favorito", cinemaStats.topVenue[0], plural(cinemaStats.topVenue[1], "ida", "idas")],
    cinemaStats?.monthStreak > 1 && ["No cinema", `${cinemaStats.monthStreak} meses seguidos`],
    cinemaStats?.topGenre && ["Gênero no cinema", capitalizarGenero(cinemaStats.topGenre[0])],
  ].filter(Boolean);

  return (
    <div>
      {retroAno && <RetroStory watched={watched} users={users} couple={couple} anoInicial={retroAno} onClose={() => setRetroAno(null)}/>}
      {showAwards && <AchievementsPage watched={watched} users={users} couple={couple} prefs={prefs} onClose={() => setShowAwards(false)}/>}
      {showHistory && <StoryTimelinePage watched={watched} users={users}
        retroYears={retroYears} onOpenRetro={ano => setRetroAno(ano)} onClose={() => setShowHistory(false)}/>}

      {/* a cabine de fotos do casal: tocar na tira tira uma foto nova */}
      <header className={`casal-hero ${mesversario?.hoje ? "casal-hero--festa" : ""}`}>
        <button className="casal-hero__gear" onClick={onOpenSettings} aria-label="Configurações">
          <Ic n="settings" s={20}/>
        </button>
        {mesversario?.hoje && (
          <span className="casal-hero__coracoes" aria-hidden="true"><i/><i/><i/><i/><i/><i/></span>
        )}
        <button type="button" className="cabine" onClick={tirarFoto} aria-label="Tirar outra foto na cabine">
          <span key={fotos} className={`fotocabine ${fotos ? "fotocabine--clique" : ""}`} aria-hidden="true">
            <span className="fotocabine__quadro fotocabine__quadro--a">{couple.name1?.[0]?.toUpperCase()}</span>
            <span className="fotocabine__quadro fotocabine__quadro--lumi"><img src={lumiSrc(lumiPose)} alt=""/></span>
            <span className="fotocabine__quadro fotocabine__quadro--b">{couple.name2?.[0]?.toUpperCase() || "?"}</span>
            {sinceLabel && <span className="fotocabine__data">♥ {sinceLabel}</span>}
          </span>
          {fotos > 0 && <span key={`flash-${fotos}`} className="cabine__flash" aria-hidden="true"/>}
        </button>
        <h1 className="casal-hero__nomes">
          {couple.name2 ? <>{couple.name1} <span className="casal-hero__amp">&amp;</span> {couple.name2}</> : coupleLabel(couple)}
        </h1>
        {relationship && <p className="casal-hero__juntos">{relationship}</p>}
        <p className="casal-hero__dias">{sessaoDaysLine(couple.createdAt)}</p>
        {mesversarioTexto && (
          <p className={`casal-hero__mesversario ${mesversario.hoje ? "casal-hero__mesversario--hoje" : ""}`}>
            <Ic n="heart" s={14}/> {mesversarioTexto}
          </p>
        )}
      </header>

      {/* a carteirinha do cineclube: três números num ingresso */}
      <dl className="carteirinha">
        <div><dt>sessões</dt><dd>{total}</dd></div>
        <div><dt>horas juntos</dt><dd>{Math.round(totalMins / 60)}</dd></div>
        <div><dt>em sintonia</dt><dd>{compat !== null ? `${compat}%` : "—"}</dd></div>
      </dl>

      {/* os selos postais das conquistas */}
      <section className="faixa faixa--solta" aria-labelledby="casal-selos">
        <h2 className="faixa__head" id="casal-selos">
          <span className="faixa__icone" aria-hidden="true"><Ic n="star" s={15}/></span>
          <span className="faixa__titulo">Selos de vocês</span>
          <button className="faixa__acao" onClick={() => setShowAwards(true)} aria-label={`Ver todos os selos: ${unlocked.length} de ${awards.length} conquistados`}>
            {unlocked.length} de {awards.length}<Ic n="chev" s={14} style={{ transform: "rotate(-90deg)" }}/>
          </button>
        </h2>
        <div className="pf-medals pf-medals--selos">
          {featured.map(aw => (
            <button key={aw.id} type="button" className={`medal ${aw.done ? "" : "medal--locked"}`} onClick={() => setShowAwards(true)}>
              <img src={lumiSrc(aw.lumi)} alt=""/>
              <span>{aw.label}</span>
            </button>
          ))}
          {featuredLargo.map(aw => (
            <button key={aw.id} type="button" className="medal medal--so-largo" onClick={() => setShowAwards(true)}>
              <img src={lumiSrc(aw.lumi)} alt=""/>
              <span>{aw.label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* o Sessão Wrapped do ano atual, na temporada (dezembro) */}
      {temporadaDoWrapped() && retroYears.includes(yearNow) && (
        <button type="button" className="story-wrapped" onClick={() => setRetroAno(yearNow)}>
          <img src={lumiSrc("retrospective")} alt=""/>
          <span className="story-wrapped__txt">
            <span className="story-wrapped__title">Sessão Wrapped {yearNow}</span>
            <span className="story-wrapped__text">O ano de vocês em filmes, numa sessão especial</span>
          </span>
          <Ic n="chev" s={18} style={{ transform: "rotate(-90deg)" }}/>
        </button>
      )}

      {/* a linha do tempo e a retrospectiva */}
      <button className="historia" onClick={() => setShowHistory(true)}>
        <img src={lumiSrc("retrospective")} alt="" className="historia__lumi"/>
        <span className="historia__txt">
          <span className="historia__t">Nossa história</span>
          <span className="historia__s">
            {retroAvailable ? `A linha do tempo das noites de vocês e a retrospectiva de ${retroYears[0]}` : "A linha do tempo das noites de vocês"}
          </span>
        </span>
        <Ic n="chev" s={18} style={{ transform: "rotate(-90deg)" }}/>
      </button>

      {/* sintonia: a média de cada um na mesma régua de corações */}
      {a?.avg && b?.avg && (
        <section className="faixa faixa--solta" aria-labelledby="casal-sintonia">
          <h2 className="faixa__head" id="casal-sintonia">
            <span className="faixa__icone faixa__icone--coracao" aria-hidden="true"><Ic n="heart" s={15}/></span>
            <span className="faixa__titulo">Sintonia</span>
            {compat !== null && <span className="faixa__conta">{compat}%</span>}
          </h2>
          <NotaDoCasal me={{ name: a.name, rating: a.avg }} partner={{ name: b.name, rating: b.avg }}
            verdict={insight || `${a.name} e ${b.name}, a média de cada um nas notas.`}/>
        </section>
      )}

      {/* nosso cinema */}
      {cinemaStats && (
        <section className="faixa faixa--solta" aria-labelledby="casal-cinema">
          <h2 className="faixa__head" id="casal-cinema">
            <span className="faixa__icone" aria-hidden="true"><Ic n="ticket" s={15}/></span>
            <span className="faixa__titulo">Nosso cinema</span>
            <span className="faixa__conta">{plural(cinemaStats.n, "ida", "idas")}</span>
          </h2>
          <div className="pf-cinema-card">
            {cinemaStats.favMovie && (
              <div className="pf-cinema-card__row">
                {cinemaStats.favMovie.poster
                  ? <img src={`${TMDB_IMG}${cinemaStats.favMovie.poster}`} alt="" className="pf-cinema-card__poster"/>
                  : <div className="pf-cinema-card__poster"/>}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="pf-cinema-card__eyebrow">O favorito na tela grande</div>
                  <div className="pf-cinema-card__title">{cinemaStats.favMovie.title}</div>
                </div>
                <span className="pf-cinema-card__nota">★ {notaEstrelas(mediaEntry(cinemaStats.favMovie), MEDIA_CASAL)}</span>
              </div>
            )}
            {cinemaStats.first && (
              <div className="pf-cinema-card__first">
                <img src={lumiSrc("holdingPopcorn")} alt=""/>
                <span>Primeira ida juntos: {cinemaStats.first.title}, {fmtShortDate(cinemaStats.first.date || (cinemaStats.first.createdAt || "").slice(0, 10))}</span>
              </div>
            )}
          </div>
        </section>
      )}

      {total > 0 && (
        <>
          {/* a ficha técnica: linhas impressas com picote, no lugar dos cartões de números */}
          <section className="faixa faixa--solta" aria-labelledby="casal-ficha">
            <h2 className="faixa__head" id="casal-ficha">
              <span className="faixa__icone" aria-hidden="true"><Ic n="film" s={15}/></span>
              <span className="faixa__titulo">Ficha técnica</span>
            </h2>
            <dl className="ficha">
              {ficha.map(([rotulo, valor, extra]) => (
                <div key={rotulo} className="ficha__linha">
                  <dt>{rotulo}</dt>
                  <dd>{valor}{extra && <small> · {extra}</small>}</dd>
                </div>
              ))}
            </dl>
          </section>

          {/* o ano de vocês: as barras crescem quando a pessoa chega nelas */}
          <section className="faixa faixa--solta" aria-labelledby="casal-ano">
            <h2 className="faixa__head" id="casal-ano">
              <span className="faixa__icone" aria-hidden="true"><Ic n="grid4" s={15}/></span>
              <span className="faixa__titulo">O ano de vocês</span>
              <span className="faixa__conta">{yearNow}</span>
            </h2>
            <div ref={graficoRef} className={`ano ${graficoVisto ? "ano--visto" : ""}`}
              role="img" aria-label={`Sessões por mês em ${yearNow}: ${perMonth.map((n, m) => `${MESES[m]} ${n}`).join(", ")}`}>
              {perMonth.map((n, m) => (
                <div key={m} className={`ano__mes ${m === monthNow ? "ano__mes--agora" : ""} ${n === 0 ? "ano__mes--zero" : ""}`}
                  style={{ "--h": `${n === 0 ? 4 : Math.max(14, Math.round(n / maxMonth * 100))}%`, "--i": m }}>
                  <span className="ano__n">{n || ""}</span>
                  <i/>
                  <span className="ano__letra">{monthLetters[m]}</span>
                </div>
              ))}
            </div>
          </section>

          {/* as emoções das noites de vocês */}
          {emotionCounts.length > 0 && (
            <section className="faixa faixa--solta" aria-labelledby="casal-emocoes">
              <h2 className="faixa__head" id="casal-emocoes">
                <span className="faixa__icone faixa__icone--coracao" aria-hidden="true"><Ic n="heart" s={15}/></span>
                <span className="faixa__titulo">O que vocês sentiram</span>
              </h2>
              <div ref={emocoesRef} className={`emocoes ${emocoesVistas ? "emocoes--vistas" : ""}`}>
                {emotionCounts.slice(0, 6).map((em, i) => (
                  <div key={em.id} className="emocoes__linha" style={{ "--w": `${em.count / maxEmotion * 100}%`, "--i": i }}>
                    <span className="emocoes__cara" aria-hidden="true">{em.emoji}</span>
                    <span className="emocoes__nome">{em.label}</span>
                    <span className="emocoes__trilho"><span/></span>
                    <span className="emocoes__n">{em.count}</span>
                  </div>
                ))}
              </div>
              {emotionLine && (
                <div className="acervo-curador">
                  <LumiCompanion mood="loving" size={58} className="lumi-co--inline" talk={prefs?.lumiComments !== false} line={emotionLine}/>
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
};

// O que acontece com o diário quando você sai dele (ou exclui a conta): nunca
// apaga o que é da outra pessoa — o diário fica com ela.
const leaveCopy = (kind, staying) => {
  const quem = staying || "sua pessoa";
  if (kind === "handover") return `O diário continua com ${quem}: memórias, fotos e lista ficam com ${quem}. Suas avaliações saem das memórias.`;
  if (kind === "partner") return `O diário continua com ${quem}. Suas avaliações saem das memórias; o resto fica com ${quem}.`;
  return null;
};

// "Exportar antes" — a última chance de levar uma cópia das memórias
const ExportBeforeLeaving = ({ onExport, disabled }) => onExport ? (
  <button type="button" className="pill pill--outline pill--block delete-account__export" onClick={onExport} disabled={disabled}>
    Exportar as memórias antes
  </button>
) : null;

const LeaveCoupleModal = ({ kind, staying, leaving, error, onCancel, onConfirm, onExport }) => (
  <Overlay onClose={() => { if (!leaving) onCancel(); }}>
    <Modal title="Sair do diário" onClose={onCancel} closeDisabled={leaving} maxW={440}>
      <div className="delete-account">
        <Lumi name="sad" size={82} style={{ margin: "0 auto" }} alt="Lumi preocupado" />
        <p className="delete-account__copy">{leaveCopy(kind, staying)}</p>
        <p className="delete-account__copy">Sua conta continua: depois você pode criar um diário novo ou entrar em outro com um convite.</p>
        <ExportBeforeLeaving onExport={onExport} disabled={leaving}/>
        {error && <p className="delete-account__error" role="alert">{error}</p>}
        <div className="delete-account__actions">
          <button type="button" className="button button--ghost" onClick={onCancel} disabled={leaving}>Cancelar</button>
          <button type="button" className="button button--danger" onClick={onConfirm} disabled={leaving}>
            {leaving ? "Saindo…" : "Sair do diário"}
          </button>
        </div>
      </div>
    </Modal>
  </Overlay>
);

const DeleteAccountModal = ({ kind, staying, deleting, error, onCancel, onConfirm, onExport, needsPassword = false }) => {
  const [confirmation, setConfirmation] = useState("");
  const [password, setPassword] = useState("");
  const inputRef = useRef(null);
  const exact = confirmation.trim().toUpperCase() === "EXCLUIR";
  const copy = kind === "solo"
    ? "Você é a única pessoa neste diário. A conta, as memórias, avaliações, fotos e a lista serão apagadas."
    : kind === "handover" || kind === "partner"
      ? `Sua conta será apagada. ${leaveCopy(kind, staying)}`
      : "Sua conta do Sessão será apagada permanentemente.";

  useEffect(() => {
    inputRef.current?.focus();
    const closeOnEscape = event => { if (event.key === "Escape" && !deleting) onCancel(); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [deleting, onCancel]);

  return (
    <Overlay onClose={() => { if (!deleting) onCancel(); }}>
      <Modal title="Excluir conta" onClose={onCancel} closeDisabled={deleting} maxW={440}>
        <div className="delete-account">
          <Lumi name="sad" size={82} style={{ margin: "0 auto" }} alt="Lumi preocupado" />
          <p className="delete-account__copy">{copy}</p>
          <p className="delete-account__warning">Essa ação não pode ser desfeita.</p>
          <ExportBeforeLeaving onExport={onExport} disabled={deleting}/>
          <label className="delete-account__label" htmlFor="delete-account-confirmation">
            Digite <strong>EXCLUIR</strong> para confirmar
          </label>
          <input
            ref={inputRef}
            id="delete-account-confirmation"
            className="text-input"
            value={confirmation}
            onChange={event => setConfirmation(event.target.value)}
            autoComplete="off"
            maxLength={16}
            disabled={deleting}
          />
          {needsPassword && <>
            <label className="delete-account__label" htmlFor="delete-account-password">Sua senha do Sessão</label>
            <input id="delete-account-password" className="text-input" type="password" value={password}
              onChange={event => setPassword(event.target.value)} autoComplete="current-password" disabled={deleting}/>
          </>}
          {error && <p className="delete-account__error" role="alert">{error}</p>}
          <div className="delete-account__actions">
            <button type="button" className="button button--ghost" onClick={onCancel} disabled={deleting}>Cancelar</button>
            <button type="button" className="button button--danger" onClick={() => onConfirm(password)} disabled={!exact || (needsPassword && !password) || deleting}>
              {deleting ? "Excluindo com segurança…" : "Excluir minha conta"}
            </button>
          </div>
        </div>
      </Modal>
    </Overlay>
  );
};

// configurações — "Lumi ajustável" (v3)
// linha de ajuste liga/desliga: a linha inteira é o interruptor (toque de 44px+)
const CfgSwitchRow = ({ icon, on, onToggle, disabled, children }) => (
  <button type="button" role="switch" aria-checked={!!on} className="cfg-row" onClick={onToggle} disabled={disabled}>
    <img src={icon} alt=""/>
    <span className="cfg-row__label">{children}</span>
    <span className={`toggle ${on ? "toggle--on" : ""}`} aria-hidden="true"><i/></span>
  </button>
);

// "Lembretes de sexta": notificação local, só no app (a web não agenda notificações)
const FridayReminderRow = ({ on, onChange }) => {
  const native = remindersAvailable();
  const [permission, setPermission] = useState(native ? "prompt" : "unavailable");
  useEffect(() => {
    if (native) reminderPermission().then(setPermission).catch(() => {});
  }, [native]);
  const active = native && on && permission === "granted";
  const toggle = async () => {
    if (active) { onChange(false); return; }
    const granted = await askReminderPermission();
    setPermission(await reminderPermission());
    onChange(granted);
  };
  return (
    <CfgSwitchRow icon={lumiSrc("notification")} on={active} onToggle={toggle} disabled={!native}>
      Lembretes de sexta
      {!native && <small className="cfg-badge">no app</small>}
      {native && permission === "denied"
        ? <small className="cfg-row__hint">notificações bloqueadas nos ajustes do celular</small>
        : <small className="cfg-row__hint">um toque para escolherem o filme da noite</small>}
    </CfgSwitchRow>
  );
};

// o que o Lumi responde quando cada ajuste muda
const REACOES_AJUSTES = {
  lumiComments: { on: { mood: "veryHappy", line: "Oba! Volto a comentar as noites de vocês." } },
  onThisDay: {
    on: { mood: "loving", line: "Vou lembrar vocês do que viram nesse mesmo dia, em outros anos." },
    off: { mood: "winking", line: "Combinado: guardo essas lembranças só comigo." },
  },
  fridayReminders: {
    on: { mood: "excited", line: "Toda sexta eu dou um toque: noite de filme!" },
    off: { mood: "happy", line: "Sem lembretes. Vocês sabem o caminho da pipoca." },
  },
};

// o ícone de cada linha, num quadradinho
const CfgIcone = ({ n, perigo = false }) => (
  <span className={`cfg-row__icone ${perigo ? "cfg-row__icone--perigo" : ""}`} aria-hidden="true"><Ic n={n} s={17}/></span>
);

const SettingsPage = ({ couple, users, watched, prefs, onPref, onSaveStreamings, onClose, onSignOut, onDeleteAccount, onLeaveCouple }) => {
  useBackClose(onClose);
  const subRef = useRef(null);
  const voltar = useVoltarDeslizando(subRef, onClose);
  const [carimbo, setCarimbo] = useState(0);   // cada cópia carimba o ingresso de novo
  const [editStreamings, setEditStreamings] = useState(false);
  const [reacao, setReacao] = useState(null);
  const nStreamings = (couple.streamings || []).length;
  const completo = !!couple.uid2;
  const desde = monthYear(couple.since);
  const conviteTexto = `Entra no nosso diário Sessão com o código ${couple.inviteCode}: ${publicOrigin()}/?convite=${couple.inviteCode}`;

  useEffect(() => {
    if (!carimbo) return;
    const t = setTimeout(() => setCarimbo(0), 1800);
    return () => clearTimeout(t);
  }, [carimbo]);

  const copiar = () => {
    navigator.clipboard?.writeText(couple.inviteCode || "").then(() => {
      hapticSuccess();
      setCarimbo(c => c + 1);
    }).catch(() => {});
  };
  const mudar = (chave, valor) => {
    hapticSelect();
    onPref(chave, valor);
    setReacao(REACOES_AJUSTES[chave]?.[valor ? "on" : "off"] || null);
  };

  return createPortal(
    <div className="subpage" ref={subRef}>
      <div className="subpage__inner">
        <div className="cfg-head">
          <button className="cfg-back" onClick={voltar} aria-label="Voltar"><Ic n="arrow" s={20}/></button>
          <h1 className="cfg-title">Configurações</h1>
        </div>

        {/* o diário do casal como um ingresso: o código é o que abre a porta */}
        <div className="cfg-ingresso">
          <div className="cfg-ingresso__corpo">
            <div className="pf-avatars" style={{ justifyContent: "flex-start" }}>
              <div className="pf-ava pf-ava--a" style={{ width: 40, height: 40, fontSize: "var(--tipo-16)", borderWidth: 2 }}>{couple.name1?.[0]?.toUpperCase()}</div>
              {couple.name2 && <div className="pf-ava pf-ava--b" style={{ width: 40, height: 40, fontSize: "var(--tipo-16)", borderWidth: 2, marginLeft: -12 }}>{couple.name2[0]?.toUpperCase()}</div>}
            </div>
            <div className="cfg-ingresso__nomes">{coupleLabel(couple)}</div>
            <div className="cfg-ingresso__desde">{desde ? `juntos desde ${desde}` : sessaoDaysLine(couple.createdAt)}</div>
          </div>
          {couple.inviteCode && (
            <div className="cfg-ingresso__canhoto">
              <span className="cfg-ingresso__rotulo">{completo ? "código do casal" : "convite para o diário"}</span>
              <span className="cfg-ingresso__codigo">{couple.inviteCode}</span>
              {!completo && canShareText() && (
                <button className="cfg-ingresso__copiar" onClick={() => shareText({ title: "Nosso diário Sessão", text: conviteTexto })}>
                  <Ic n="share" s={14}/> Convidar
                </button>
              )}
              <button className={`cfg-ingresso__copiar ${!completo && canShareText() ? "cfg-ingresso__copiar--leve" : ""}`} onClick={copiar}>
                <Ic n="copy" s={14}/> Copiar
              </button>
              {carimbo > 0 && <span key={carimbo} className="cfg-ingresso__carimbo" aria-hidden="true">Copiado!</span>}
              <span className="sr-only" aria-live="polite">{carimbo ? "Código copiado" : ""}</span>
            </div>
          )}
        </div>

        <div className="cfg-section">O Lumi</div>
        {/* prévia ao vivo: ele responde a cada ajuste; com os comentários desligados, só reage */}
        <div className="cfg-lumi">
          <LumiCompanion key={reacao?.line || "base"} mood={prefs.lumiComments ? (reacao?.mood || "happy") : "shy"} size={64}
            className="lumi-co--inline" talk={prefs.lumiComments}
            line={reacao?.line || "Eu comento as noites de vocês. Se preferir silêncio, é só desligar aqui embaixo."}/>
        </div>
        <div className="cfg-group">
          <CfgSwitchRow icon={lumiSrc("headSmiling")} on={prefs.lumiComments} onToggle={() => mudar("lumiComments", !prefs.lumiComments)}>
            Comentários do Lumi
            <small className="cfg-row__hint">as frases dele pelas telas do app</small>
          </CfgSwitchRow>
          <FridayReminderRow on={prefs.fridayReminders} onChange={v => mudar("fridayReminders", v)}/>
          <CfgSwitchRow icon={lumiSrc("milestone365")} on={prefs.onThisDay} onToggle={() => mudar("onThisDay", !prefs.onThisDay)}>
            Lembranças de “nesse dia”
            <small className="cfg-row__hint">o que vocês viram nessa data, em outros anos</small>
          </CfgSwitchRow>
        </div>

        {onSaveStreamings && (
          <>
            <div className="cfg-section">Sugestões do Lumi</div>
            <div className="cfg-group">
              <button className="cfg-row" onClick={() => setEditStreamings(v => !v)} aria-expanded={editStreamings}>
                <CfgIcone n="tv"/>
                <span className="cfg-row__label">
                  Nossos streamings
                  <small className="cfg-row__hint">
                    {nStreamings ? `${nStreamings} ${nStreamings === 1 ? "serviço" : "serviços"}: o Lumi só sugere o que dá pra ver neles` : "Ainda não escolhidos"}
                  </small>
                </span>
                <span className={`cfg-row__chev ${editStreamings ? "cfg-row__chev--aberto" : ""}`}><Ic n="chev" s={16}/></span>
              </button>
            </div>
            {editStreamings && (
              <Streamings inicial={couple.streamings || []}
                onSalvar={async ids => { await onSaveStreamings(ids); setEditStreamings(false); }}/>
            )}
          </>
        )}

        <div className="cfg-section">Conta</div>
        <div className="cfg-group">
          <button className="cfg-row" onClick={() => exportToPdf(watched, users, couple)}>
            <CfgIcone n="download"/>
            <span className="cfg-row__label">
              Exportar memórias
              <small className="cfg-row__hint">um PDF com as noites de vocês</small>
            </span>
            <span className="cfg-row__chev"><Ic n="chev" s={16}/></span>
          </button>
          <button className="cfg-row" onClick={() => openSitePage("/privacy.html")}>
            <CfgIcone n="lock"/>
            <span className="cfg-row__label">Privacidade</span>
            <span className="cfg-row__chev"><Ic n="chev" s={16}/></span>
          </button>
          <button className="cfg-row" onClick={() => openSitePage("/credits.html")}>
            <CfgIcone n="info"/>
            <span className="cfg-row__label">Sobre e créditos</span>
            <span className="cfg-row__chev cfg-row__chev--fora"><Ic n="arrow" s={15}/></span>
          </button>
          <a className="cfg-row" href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`Sessão ${appVersion}`)}`}>
            <CfgIcone n="mail"/>
            <span className="cfg-row__label">Fale com a gente</span>
            <span className="cfg-row__chev cfg-row__chev--fora"><Ic n="arrow" s={15}/></span>
          </a>
          <button className="cfg-row" onClick={onSignOut}>
            <CfgIcone n="logout"/>
            <span className="cfg-row__label">Sair da conta</span>
          </button>
        </div>

        <div className="cfg-section">Zona de cuidado</div>
        <div className="cfg-group">
          {onLeaveCouple && couple.uid2 && (
            <button className="cfg-row" onClick={onLeaveCouple}>
              <CfgIcone n="logout" perigo/>
              <span className="cfg-row__label cfg-row__label--danger">
                Sair do diário
                <small className="cfg-row__hint">o diário fica com a outra pessoa; sua conta continua</small>
              </span>
              <span className="cfg-row__chev"><Ic n="chev" s={16}/></span>
            </button>
          )}
          <button className="cfg-row" onClick={onDeleteAccount}>
            <CfgIcone n="trash" perigo/>
            <span className="cfg-row__label cfg-row__label--danger">Excluir minha conta e meus dados</span>
            <span className="cfg-row__chev"><Ic n="chev" s={16}/></span>
          </button>
        </div>

        {/* o rodapé: um Lumi pequeno que brinca quando tocam nele */}
        <div className="cfg-footer">
          <LumiCompanion mood="happy" size={58} className="lumi-co--inline cfg-footer__lumi"/>
          <p className="cfg-footer__frase">Feito com carinho para as noites de vocês</p>
          <p className="cfg-footer__versao">Sessão · versão {appVersion}</p>
        </div>
      </div>
    </div>,
    document.body
  );
};

// modo cinema — hub + ingresso + check-in (v3)
// modo cinema — "quando a sessão é fora de casa" (fiel ao canvas ROW 7)
// hub âmbar · marcar sessão com filme real (TMDB) · ingresso admit-two · check-in
const icsEscape = s => String(s || "").replace(/\\/g, "\\\\").replace(/[,;]/g, m => "\\" + m).replace(/\n/g, "\\n");
const downloadIcs = plan => {
  const [y, mo, d] = plan.date.split("-");
  const [h, mi] = (plan.time || "20:00").split(":");
  const pad = n => String(n).padStart(2, "0");
  const start = `${y}${mo}${d}T${pad(h)}${pad(mi)}00`;
  const endH = (parseInt(h) + 3) % 24;
  const end = `${y}${mo}${d}T${pad(endH)}${pad(mi)}00`;
  const ics = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Sessao//PT-BR",
    "BEGIN:VEVENT",
    `UID:sessao-cinema-${plan.date}@sessao.app`,
    `DTSTART:${start}`, `DTEND:${end}`,
    `SUMMARY:${icsEscape(`🎟 Cinema: ${plan.title}`)}`,
    `LOCATION:${icsEscape(plan.venue)}`,
    `DESCRIPTION:${icsEscape(`Sessão a dois${plan.seats ? ` · lugares ${plan.seats}` : ""} — marcada no Sessão ❤`)}`,
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
  saveTextFile(ics, `sessao-cinema-${plan.date}.ics`, "text/calendar", "Adicionar ao calendário")
    .catch(e => console.error(e));
};



// error boundary — o Lumi assume quando algo quebra
export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() { return { hasError: true }; }
  componentDidCatch(error, info) { console.error("ErrorBoundary:", error, info); }
  render() {
    if (this.state.hasError) {
      return (
        <div className="error-screen">
          <LumiState
            lumi="error"
            title="Ops, o filme queimou"
            text={<>Algo deu errado, mas as memórias<br/>de vocês estão seguras.</>}
            cta="Tentar de novo"
            ctaVariant="outline"
            onCta={() => window.location.reload()}
          />
        </div>
      );
    }
    return this.props.children;
  }
}

// root
export default function App() {
  // auth + couple state
  const [authUser,   setAuthUser]   = useState(null);
  const [couple,     setCouple]     = useState(null);   // Firestore couple doc data
  const [coupleId,   setCoupleId]   = useState(null);   // Firestore doc id
  const [authLoading,setAuthLoading]= useState(true);
  const [loginLoading,setLoginLoading]=useState(false);
  const [enterSolo, setEnterSolo] = useState(false);

  // app state
  const [watchedBanco, setWatchedBanco] = useState([]);
  const [enviando, setEnviando] = useState(false);       // há escrita deste aparelho esperando o servidor
  const [pendentes, setPendentes] = useState(() => new Set()); // quais memórias, para a linha "Enviando…"
  const faseDoEnvio = useFaseDaBarra(enviando);
  // as memórias como a tela usa: as notas de cada um sob o nome dele (veja notas.js).
  // reviewsBanco guarda o formato do banco, que as escritas precisam respeitar.
  const watched = useMemo(() => watchedBanco.map(e => ({ ...e, reviews: notasParaTela(e.reviews, couple), reviewsBanco: e.reviews || {} })),
    [watchedBanco, couple]);
  const [watchlistBanco, setWatchlistBanco] = useState([]);
  // quem quer ver cada título, pelos nomes de hoje (veja quemQuer.js)
  const watchlist = useMemo(() => watchlistBanco.map(item => quemQuerParaTela(item, couple)), [watchlistBanco, couple]);
  const [dataReadyFor, setDataReadyFor] = useState(null);
  const [bootDelay, setBootDelay] = useState(true);
  const [celebration, setCelebration] = useState(null);
  const [online,    setOnline]    = useState(typeof navigator !== "undefined" ? navigator.onLine : true);
  const [showSettings, setShowSettings] = useState(false);
  const [showDeleteAccount, setShowDeleteAccount] = useState(() => (
    typeof window !== "undefined" && new URLSearchParams(window.location.search).get("action") === "delete-account"
  ));
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteAccountError, setDeleteAccountError] = useState("");
  const [showLeave, setShowLeave] = useState(false);
  const [handingOff, setHandingOff] = useState(false); // entre o lote da saída e a confirmação
  const [leaving, setLeaving] = useState(false);
  const [leaveError, setLeaveError] = useState("");
  // falha ao achar o diário na entrada (rede, cota do dia): tela de erro, nunca
  // splash infinito — e nunca a tela de "criar casal", que faria um diário duplicado
  const [bootError, setBootError] = useState(null);
  const [bootTry, setBootTry] = useState(0);
  // falha nos listeners do diário: aviso com "tentar de novo" no lugar do conteúdo
  const [dataError, setDataError] = useState(null);
  const [listenTry, setListenTry] = useState(0);
  // exclusões esperando o "desfazer" (chave "watched:id" / "watchlist:id")
  const [pendingDeletes, setPendingDeletes] = useState(() => new Set());
  const [cineModal,    setCineModal]    = useState(null); // { mode:"plan"|"ticket"|"checkin", item }
  const [epSheet,      setEpSheet]      = useState(null);
  // preferências do Lumi (Configurações) — persistidas localmente
  const [prefs, setPrefs] = useState(() => {
    try { return { lumiComments:true, fridayReminders:true, onThisDay:true, ...JSON.parse(localStorage.getItem("sessao-prefs")||"{}") }; }
    catch { return { lumiComments:true, fridayReminders:true, onThisDay:true }; }
  });
  const setPref = (k, v) => setPrefs(p => {
    const next = { ...p, [k]: v };
    localStorage.setItem("sessao-prefs", JSON.stringify(next));
    return next;
  });
  const { page, setPage, irPara, navRef } = useAbas();
  const [addModal,  setAddModal]  = useState(null);
  const { avisos, avisar: addToast, remover: removerAviso } = useAvisos();
  const [confirm,      setConfirm]      = useState(null);
  const [showRoulette, setShowRoulette] = useState(false);
  const [showProgramacao, setShowProgramacao] = useState(false);
  const [showMatch, setShowMatch] = useState(false);
  const [showAdivinha, setShowAdivinha] = useState(false);
  const [showEscolher, setShowEscolher] = useState(false);
  const [cinemaFilme, setCinemaFilme] = useState(null); // filme escolhido no "Marcar ida ao cinema"
  const [menuOpen,     setMenuOpen]     = useState(false);
  const menuRef = useRef(null);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [showInstallBanner, setShowInstallBanner] = useState(false);

  // atalho do ícone, notificação ou link: a ação espera o diário carregar
  const [pendingAction, setPendingAction] = useState(null);
  useEffect(() => listenForActions(action => {
    if (action.acao === "convite") {
      try { sessionStorage.setItem(PENDING_INVITE, action.codigo); } catch { /* sem storage */ }
      return;
    }
    setPendingAction(action);
  }), []);

  // "voltar" do celular: fecha o que estiver aberto e, fora do Início, volta pro Início
  useBackClose(() => setPage("home"), page !== "home");
  useBackClose(() => setMenuOpen(false), menuOpen);
  useBackClose(() => setConfirm(null), !!confirm);
  useBackClose(() => setCelebration(null), !!celebration);

  // derived
  // currentUser remains a name string for UI compatibility
  const membros = membrosDoCasal(couple).filter(m => m.rotulo);
  const currentUser = membros.find(m => m.uid === authUser?.uid)?.rotulo || null;
  const users = membros.map(m => m.rotulo);
  const dataReady = !!coupleId && dataReadyFor === coupleId;
  const leaveKindNow = leaveKind(couple, authUser?.uid);
  const stayingNow = stayingName(couple, authUser?.uid);
  const neverPaired = !!couple && "name2" in couple && couple.name2 == null;

  // fora do diário (saiu, passou adiante, foi apagado): volta para a escolha de casal
  const resetCouple = useCallback(() => {
    setCouple(null); setCoupleId(null);
    setWatchedBanco([]); setWatchlistBanco([]);
    setDataReadyFor(null); setDataError(null);
    setEnterSolo(false);
  }, []);

  // captura o retorno do login via redirect (mobile/PWA)
  useEffect(() => {
    if (!isNativeApp()) getRedirectResult(auth).catch(e => console.error(e));
  }, []);

  // A página pública de exclusão direciona para este fluxo após o login.
  useEffect(() => {
    if (!authUser || typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("action") !== "delete-account") return;
    url.searchParams.delete("action");
    window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
  }, [authUser]);

  // auth listener — `bootTry` refaz a busca quando a pessoa toca em "Tentar de novo"
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async user => {
      setAuthUser(user);
      setBootError(null);
      if (!user) { setWatchedBanco([]); setWatchlistBanco([]); setCouple(null); setCoupleId(null); setAuthLoading(false); return; }
      try {
        // look for existing couple (as uid1 or uid2)
        const [s1, s2] = await Promise.all([
          getDocs(query(collection(db,"couples"), where("uid1","==",user.uid))),
          getDocs(query(collection(db,"couples"), where("uid2","==",user.uid))),
        ]);
        const snap = !s1.empty ? s1 : s2;
        if (!snap.empty) {
          const pairDoc = snap.docs[0];
          setCoupleId(pairDoc.id);
          setCouple(pairDoc.data());
        } else {
          setWatchedBanco([]);
          setWatchlistBanco([]);
        }
      } catch (error) {
        console.error(error);
        setBootError(error);
      } finally {
        setAuthLoading(false);
      }
    });
    return () => unsub();
  }, [bootTry]);

  const retryBoot = () => { setBootError(null); setAuthLoading(true); setBootTry(t => t + 1); };

  // Mantém os dois aparelhos sincronizados quando o parceiro aceita o convite.
  // Sem acesso (a pessoa saiu ou passou o diário adiante) ou diário apagado: sai dele.
  useEffect(() => {
    if (!coupleId) return;
    return onSnapshot(doc(db, "couples", coupleId), snapshot => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        // Este aparelho lembra que o diário já teve as duas pessoas: se uma sair, quem
        // fica recebe um aviso e continua no diário (em vez de "Diário criado!").
        if (data.name2) writeFlag("pareado", coupleId, true);
        else if (readFlag("pareado", coupleId)) {
          writeFlag("pareado", coupleId, false);
          writeFlag("solo", coupleId, true);
          addToast("Sua pessoa saiu do diário. As memórias continuam aqui; o código novo para convidar está nas Configurações.", "info");
        }
        setCouple(data);
      } else if (!snapshot.metadata.fromCache) resetCouple();
    }, error => {
      console.error(error);
      if (error.code === "permission-denied") resetCouple();
      else setDataError(error);
    });
  }, [coupleId, resetCouple, addToast]);

  // splash: garante um tempo mínimo de respiro do Lumi antes do conteúdo
  useEffect(() => {
    const t = setTimeout(() => setBootDelay(false), 1600);
    return () => clearTimeout(t);
  }, []);

  // Firestore real-time listeners — `listenTry` religa depois de um erro
  useEffect(() => {
    if (!coupleId) return;
    const onError = error => {
      console.error(error);
      if (error.code === "permission-denied") resetCouple();
      else setDataError(error);
    };
    // IMPORTANTE: id:d.id vem DEPOIS do spread pra que o ID real do documento
    // sempre vença um eventual campo "id" antigo salvo nos dados (registros
    // criados com id gerado no cliente). Sem isso, updateDoc aponta pro doc errado.
    // includeMetadataChanges: avisa quando as escritas deste aparelho ainda não
    // chegaram ao servidor (e quando chegam), para a tela não fingir que já foram.
    const unW  = onSnapshot(collection(db,"couples",coupleId,"watched"), { includeMetadataChanges: true },
      snap => {
        setEnviando(snap.metadata.hasPendingWrites);
        const ids = snap.docs.filter(d => d.metadata.hasPendingWrites).map(d => d.id);
        setPendentes(antes => (antes.size === ids.length && ids.every(i => antes.has(i)) ? antes : new Set(ids)));
        setWatchedBanco(snap.docs.map(d=>({...d.data(),id:d.id}))); setDataReadyFor(coupleId);
      }, onError);
    const unWL = onSnapshot(collection(db,"couples",coupleId,"watchlist"),
      snap => setWatchlistBanco(snap.docs.map(d=>({...d.data(),id:d.id}))), onError);
    return () => { unW(); unWL(); };
  }, [coupleId, listenTry, resetCouple]);

  const retryListen = () => { setDataError(null); setListenTry(t => t + 1); };

  // Notas antigas guardadas pelo nome: cada pessoa move as próprias para a chave da
  // conta quando abre o app (as regras só deixam mexer nas próprias). Silencioso: se
  // falhar, a tela continua lendo o formato antigo e tenta de novo na próxima abertura.
  const migrandoNotas = useRef(false);
  const migracaoFalhou = useRef(false);
  useEffect(() => {
    const uid = authUser?.uid;
    if (!coupleId || !couple || !uid || migrandoNotas.current || migracaoFalhou.current) return;
    const pendentes = notasParaMigrar(watchedBanco, couple, uid);
    if (!pendentes.length) return;
    migrandoNotas.current = true;
    (async () => {
      try {
        for (const lote of chunkItems(pendentes)) {
          const batch = writeBatch(db);
          lote.forEach(({ id, nome, nota }) => batch.update(doc(db, "couples", coupleId, "watched", id),
            new FieldPath("reviews", uid), nota, new FieldPath("reviews", nome), deleteField()));
          await batch.commit();
        }
      } catch (e) {
        console.error(e);
        migracaoFalhou.current = true;
      } finally {
        migrandoNotas.current = false;
      }
    })();
  }, [watchedBanco, couple, coupleId, authUser]);

  // Títulos antigos da lista (quem quer só pelo nome) passam a guardar as contas
  // também. Qualquer um dos dois pode fazer: a lista é dos dois.
  const migrandoLista = useRef(false);
  const migracaoListaFalhou = useRef(false);
  useEffect(() => {
    if (!coupleId || !couple || !authUser?.uid || migrandoLista.current || migracaoListaFalhou.current) return;
    const pendentes = listaParaMigrar(watchlistBanco, couple);
    if (!pendentes.length) return;
    migrandoLista.current = true;
    (async () => {
      try {
        for (const lote of chunkItems(pendentes)) {
          const batch = writeBatch(db);
          lote.forEach(({ id, ...campos }) => batch.update(doc(db, "couples", coupleId, "watchlist", id), campos));
          await batch.commit();
        }
      } catch (e) {
        console.error(e);
        migracaoListaFalhou.current = true;
      } finally {
        migrandoLista.current = false;
      }
    })();
  }, [watchlistBanco, couple, coupleId, authUser]);

  // Código do convite com a vaga aberta. Diário que nunca teve parceiro e ainda não
  // está no índice (convites antigos): indexa o MESMO código, que a pessoa pode já ter
  // recebido. Depois de uma saída o código antigo foi tirado do índice: gera um novo,
  // para quem saiu não voltar com ele.
  const isOwner = !!couple && couple.uid1 === authUser?.uid;
  const seatOpen = !!couple && !couple.uid2;
  const inviteCode = couple?.inviteCode;
  useEffect(() => {
    if (!coupleId || !isOwner || !seatOpen || !authUser) return;
    let cancelled = false;
    (async () => {
      const current = isInviteCodeValid(inviteCode) ? await getDoc(doc(db, "inviteCodes", inviteCode)) : null;
      if (cancelled || (current?.exists() && current.data().coupleId === coupleId)) return;
      const createdAt = new Date().toISOString();
      if (current && !current.exists() && neverPaired) {
        await setDoc(doc(db, "inviteCodes", inviteCode), { coupleId, createdBy: authUser.uid, createdAt });
        return;
      }
      const code = generateInviteCode();
      const batch = writeBatch(db);
      batch.update(doc(db, "couples", coupleId), { inviteCode: code });
      batch.set(doc(db, "inviteCodes", code), { coupleId, createdBy: authUser.uid, createdAt });
      await batch.commit();
    })().catch(error => console.warn("Não foi possível preparar o código do convite", error));
    return () => { cancelled = true; };
  }, [coupleId, isOwner, seatOpen, inviteCode, neverPaired, authUser]);


  useEffect(() => {
    if (!menuOpen) return;
    const close = e => { if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menuOpen]);

  // A escrita parada na fila não sai sozinha quando o app volta do segundo plano no
  // iPhone: a conexão fica "aberta" mas morta. Ao voltar depois de um tempo, ou ao
  // voltar a internet, religa a conexão do Firestore para a fila sair e as notas
  // da outra pessoa chegarem sem precisar fechar e abrir o app.
  useEffect(() => {
    let saiuEm = null;
    let religando = false;
    const religar = async () => {
      if (religando) return;
      religando = true;
      try { await disableNetwork(db); await enableNetwork(db); }
      catch (e) { console.error(e); }
      finally { religando = false; }
    };
    const aoMudarVisibilidade = () => {
      if (document.visibilityState === "hidden") { saiuEm = Date.now(); return; }
      if (saiuEm && Date.now() - saiuEm > 15000) religar();
      saiuEm = null;
    };
    document.addEventListener("visibilitychange", aoMudarVisibilidade);
    window.addEventListener("online", religar);
    return () => {
      document.removeEventListener("visibilitychange", aoMudarVisibilidade);
      window.removeEventListener("online", religar);
    };
  }, []);

  useEffect(() => {
    const handleOffline = () => { setOnline(false); addToast("Você está offline — salvando localmente", "warning"); };
    const handleOnline  = () => { setOnline(true); addToast("Conexão restaurada — sincronizando...", "success"); };
    window.addEventListener("offline", handleOffline);
    window.addEventListener("online",  handleOnline);
    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online",  handleOnline);
    };
  }, [addToast]);

  useEffect(() => {
    if (localStorage.getItem("pwa-install-dismissed")) return;
    const handler = e => { e.preventDefault(); setInstallPrompt(e); setShowInstallBanner(true); };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice;
    setShowInstallBanner(false);
    setInstallPrompt(null);
  };
  const dismissInstall = () => {
    setShowInstallBanner(false);
    localStorage.setItem("pwa-install-dismissed", "1");
  };

  // auth actions — popup primeiro (suave no desktop); se o navegador bloquear
  // o popup (comum em mobile/PWA), cai pro redirect, que é mais robusto.
  const handleAppleLogin = async () => {
    setLoginLoading(true);
    try { await nativeAppleSignIn(auth); }
    catch (e) { console.error(e); }
    finally { setLoginLoading(false); }
  };

  const handleLogin = async () => {
    setLoginLoading(true);
    const provider = new GoogleAuthProvider();
    try {
      // no app Android o seletor de contas é o nativo
      if (isNativeApp()) { await nativeGoogleSignIn(auth); return; }
      await signInWithPopup(auth, provider);
    } catch (e) {
      const fallback = ["auth/popup-blocked","auth/popup-closed-by-user","auth/cancelled-popup-request","auth/operation-not-supported-in-environment"];
      if (fallback.includes(e.code)) {
        try { await signInWithRedirect(auth, provider); return; }
        catch (re) { console.error(re); }
      } else {
        console.error(e);
      }
    } finally {
      setLoginLoading(false);
    }
  };

  const handleSignOut = async () => {
    await nativeSignOut();
    await signOut(auth);
    setWatchedBanco([]);
    setWatchlistBanco([]);
    setCouple(null); setCoupleId(null);
    setEnterSolo(false);
  };

  // O documento do código atual, se ele existir e apontar para este diário (apagar um
  // documento inexistente seria recusado pelas regras e derrubaria o lote inteiro).
  const ourInviteRef = async () => {
    if (!isInviteCodeValid(couple?.inviteCode)) return null;
    const ref = doc(db, "inviteCodes", couple.inviteCode);
    const snapshot = await getDoc(ref);
    return snapshot.exists() && snapshot.data().coupleId === coupleId ? ref : null;
  };

  // Sair do diário (com ou sem excluir a conta). Primeiro as próprias avaliações saem
  // das memórias; depois, num lote só, a vaga abre (ou o diário passa para a outra
  // pessoa) e o código antigo sai do índice — quem saiu não volta com ele.
  const leaveCoupleWrites = async () => {
    const update = leaveUpdate(couple, authUser?.uid, deleteField());
    if (!coupleId || !update) throw new Error("NOT_PAIRED");
    const watchedSnapshot = await getDocs(collection(db, "couples", coupleId, "watched"));
    const entriesWithReview = watchedSnapshot.docs.filter(item => tenhoNota(item.data().reviews, couple, authUser?.uid));
    for (const entries of chunkItems(entriesWithReview)) {
      const batch = writeBatch(db);
      entries.forEach(item => batch.update(item.ref, {
        reviews: semMinhasNotas(item.data().reviews, couple, authUser?.uid),
      }));
      await batch.commit();
    }
    const inviteRef = await ourInviteRef();
    // as marcas saem antes: o snapshot local do lote chega antes da confirmação e não
    // deve avisar "sua pessoa saiu" justamente para quem está saindo
    ["solo", "pareado"].forEach(flag => writeFlag(flag, coupleId, false));
    const batch = writeBatch(db);
    batch.update(doc(db, "couples", coupleId), update);
    if (inviteRef) batch.delete(inviteRef);
    setHandingOff(true);
    try {
      await batch.commit();
      resetCouple();
    } finally {
      setHandingOff(false);
    }
  };

  const handleLeaveCouple = async () => {
    setLeaving(true);
    setLeaveError("");
    try {
      if (!navigator.onLine) throw new Error("OFFLINE");
      await leaveCoupleWrites();
      setShowLeave(false);
      setShowSettings(false);
      setPage("home");
      addToast("Você saiu do diário", "info");
    } catch (error) {
      console.error(error);
      setLeaveError(error.message === "OFFLINE"
        ? "Conecte-se à internet para sair do diário."
        : "Não foi possível sair agora. Verifique a conexão e tente novamente.");
    } finally {
      setLeaving(false);
    }
  };

  const exportMemories = () => exportToPdf(watched, users, couple);

  const handleDeleteAccount = async password => {
    setDeletingAccount(true);
    setDeleteAccountError("");
    try {
      if (!navigator.onLine) throw new Error("OFFLINE");
      const user = auth.currentUser;
      if (!user) throw new Error("NO_USER");

      // Confirma novamente a identidade antes de qualquer remoção irreversível.
      let beforeDelete = async () => {};
      if (hasPassword(user)) await reauthWithPassword(user, password);
      else if (isNativeApp()) beforeDelete = await nativeReauth(user);
      else await reauthenticateWithPopup(user, new GoogleAuthProvider());

      if (coupleId && leaveKindNow === "solo") {
        // Só esta pessoa no diário: ele sai inteiro. As subcoleções precisam sair antes do
        // documento do casal, que autoriza o acesso. As fotos moram no próprio Firestore
        // (ver src/photoAlbum.js), então entram no mesmo lote de exclusão do acervo.
        const snapshots = await Promise.all(["watched", "watchlist", "photos", "sugestoes"]
          .map(name => getDocs(collection(db, "couples", coupleId, name))));
        const childRefs = snapshots.flatMap(snapshot => snapshot.docs.map(item => item.ref));
        for (const refs of chunkItems(childRefs)) {
          const batch = writeBatch(db);
          refs.forEach(itemRef => batch.delete(itemRef));
          await batch.commit();
        }
        const inviteRef = await ourInviteRef();
        if (inviteRef) await deleteDoc(inviteRef);
        await deleteDoc(doc(db, "couples", coupleId));
      } else if (coupleId && leaveKindNow) {
        // Há outra pessoa: o diário fica com ela, só a sua parte sai.
        await leaveCoupleWrites();
      }

      await beforeDelete();
      await deleteUser(user);
      await nativeSignOut();
      ["sessao-onboarded", "sessao-prefs", "pwa-install-dismissed"].forEach(key => localStorage.removeItem(key));
      setShowDeleteAccount(false);
      setShowSettings(false);
      addToast("Conta e dados excluídos", "success");
    } catch (error) {
      console.error(error);
      const messages = {
        OFFLINE: "Conecte-se à internet e tente novamente.",
        NO_USER: "Sua sessão terminou. Entre novamente para excluir a conta.",
        "auth/popup-closed-by-user": "A confirmação da sua conta foi cancelada. Tente novamente.",
        "auth/network-request-failed": "Não foi possível confirmar sua conta. Verifique a conexão.",
        "auth/requires-recent-login": "Entre novamente e repita a exclusão.",
        "auth/invalid-credential": "Senha incorreta.",
        "auth/wrong-password": "Senha incorreta.",
        "auth/too-many-requests": "Muitas tentativas. Espere alguns minutos e tente de novo.",
        "permission-denied": "A exclusão foi bloqueada pelas regras de segurança. Atualize o app e tente novamente.",
      };
      setDeleteAccountError(messages[error.code || error.message] || "Não foi possível concluir a exclusão. Verifique a conexão e tente novamente; se o erro continuar, fale com o suporte antes de criar outra conta.");
    } finally {
      setDeletingAccount(false);
    }
  };

  // couple actions
  const handleCreateCouple = async (name1, since) => {
    const inviteCode = generateInviteCode();
    const pairRef = doc(collection(db, "couples"));
    const batch = writeBatch(db);
    const pairData = {
      name1, name2: null, uid1: authUser.uid, uid2: null,
      since: since||null, inviteCode, createdAt: new Date().toISOString(),
    };
    batch.set(pairRef, pairData);
    batch.set(doc(db, "inviteCodes", inviteCode), {
      coupleId: pairRef.id,
      createdBy: authUser.uid,
      createdAt: new Date().toISOString(),
    });
    await batch.commit();
    setCoupleId(pairRef.id);
    setCouple(pairData);
  };

  const handleJoinCouple = async (code, name2) => {
    const normalizedCode = normalizeInviteCode(code);
    if (!isInviteCodeValid(normalizedCode)) {
      throw new Error("Confira o código do convite e tente de novo.");
    }
    const invite = await getDoc(doc(db, "inviteCodes", normalizedCode));
    if (!invite.exists()) throw new Error("Convite inválido — confira o código e tente de novo.");

    const pairRef = doc(db, "couples", invite.data().coupleId);
    try {
      // joinedWith prova para as regras que quem entra tem o código atual
      await updateDoc(pairRef, { name2, uid2: authUser.uid, joinedWith: normalizedCode });
    } catch (error) {
      console.error(error);
      throw new Error("Este convite expirou ou já foi usado.", { cause: error });
    }
    const pair = await getDoc(pairRef);
    if (!pair.exists()) throw new Error("Não foi possível abrir o diário deste casal.");
    setCoupleId(pair.id);
    setCouple(pair.data());
  };

  // data operations (Firestore)
  const addWatched = async entry => {
    // descarta o "id" gerado no cliente — o Firestore gera o ID real do documento
    const data = { ...entry };
    delete data.id;
    delete data.reviewsBanco;
    data.reviews = notasParaBanco({ tela: entry.reviews || {}, banco: {}, couple, uid: authUser?.uid });
    const veioDaWatchlist = addModal?.fromWatchlist;
    const watchlistId = addModal?.watchlistId;
    // espera o servidor só 4 s: sem conexão o addDoc nunca resolve e o formulário ficaria
    // preso em "Enviando…". Passado o prazo a memória já está no aparelho; avisa e segue.
    const situacao = await esperarServidor(addDoc(collection(db,"couples",coupleId,"watched"), data), 4000,
      e => { console.error(e); addToast("Não foi possível guardar a memória","error"); });
    if (situacao === "pendente") addToast(textoDaGuardada,"warning");
    // agora que a sessão foi salva, remove o título da watchlist (se veio de lá)
    if (watchlistId) {
      deleteDoc(doc(db,"couples",coupleId,"watchlist",watchlistId))
        .catch(err => { console.error(err); });
    }
    setAddModal(null);
    // marcos: celebra ao cruzar totais especiais (100 filmes, 50 sessões...)
    const total = watched.length + 1;
    const movies = watched.filter(w=>w.type==="movie").length + (data.type==="movie" ? 1 : 0);
    const milestone =
      movies === 100 ? { lumi:"milestone100", title:"100 filmes", quote:'"Cem histórias vividas juntos.\nQue coleção linda."' } :
      total === 50   ? { lumi:"achievement", title:"50 sessões", quote:'"Meio caminho para o clube dos cem."' } :
      total === 10   ? { lumi:"celebrating", title:"10 sessões", quote:'"O cineclube de vocês está pegando no tranco ✦"' } :
      total === 1    ? { lumi:"hugHeart", title:"A primeira memória", quote:'"Toda grande história começa com um primeiro filme."' } :
      null;

    // saga concluída? (esse filme completa a franquia)
    let sagaDone = null;
    if (data.collection?.id && data.collection.total) {
      const seen = new Set(watched.filter(w => w.collection?.id === data.collection.id && w.tmdbId).map(w => w.tmdbId));
      if (data.tmdbId) seen.add(data.tmdbId);
      if (seen.size >= data.collection.total) {
        const mins = watched.filter(w => w.collection?.id === data.collection.id).reduce((s, w) => s + (w.runtime || 0), 0) + (data.runtime || 0);
        sagaDone = { name: sagaCleanName(data.collection.name), films: data.collection.total, hours: Math.floor(mins / 60), min: mins % 60 };
      }
    }

    if (sagaDone) {
      setCelebration({ type:"milestone", eyebrow:"Maratona concluída", lumi:"celebrating",
        title:`${sagaDone.name} ✦`, quote:`"${sagaDone.films} filmes · ${sagaDone.hours}h${sagaDone.min?` ${sagaDone.min}min`:""} juntos ❤️"`,
        primaryLabel:"Que jornada!", secondaryLabel:"Compartilhar ✦", confetti:true });
    } else if (milestone) {
      setCelebration({ type:"milestone", eyebrow:"Conquista desbloqueada", primaryLabel:"Continuar",
        secondaryLabel:"Compartilhar ✦", confetti:true, ...milestone });
    } else if (veioDaWatchlist) {
      // saiu da watchlist → virou memória (celebração teal do design)
      const meses = entry.addedAt ? Math.floor((Date.now()-new Date(entry.addedAt))/2592000000) : 0;
      setCelebration({
        type:"episode", lumi:"hugHeart",
        eyebrow:"saiu da lista",
        title:"Virou memória ✦",
        quote: meses >= 1 ? `"${meses === 1 ? "1 mês" : meses+" meses"} de espera.\nValeu cada dia."` : `"${data.title} agora é\nparte da história de vocês."`,
        nextLabel:"guardada como", nextValue:`memória nº ${total}`,
        primaryLabel:"Que lindo",
      });
    } else {
      // confirmação bonita — a sessão virou memória
      setCelebration({
        type: "episode", lumi: "hearts",
        eyebrow: "✨ memória registrada",
        title: data.title,
        quote: `"Entrou para a história de vocês ❤"`,
        primaryLabel: "Que lindo",
      });
    }
  };

  const editWatched = async entry => {
    const { id, reviewsBanco, ...data } = entry;
    const banco = watched.find(w => w.id === id)?.reviewsBanco || reviewsBanco || {};
    data.reviews = notasParaBanco({ tela: data.reviews || {}, banco, couple, uid: authUser?.uid });
    await setDoc(doc(db,"couples",coupleId,"watched",id), data);
    addToast("Registro atualizado","info");
  };

  // Com persistentLocalCache, a escrita aplica no cache local na hora e o onSnapshot
  // atualiza a UI imediatamente; a Promise só resolve quando o servidor confirma.
  // Esperamos por ela só alguns segundos (senão a UI trava "Salvando..." quando a
  // conexão oscila) e, passado o prazo, NÃO dizemos "salva": a crítica está só neste
  // aparelho e o parceiro não vê até ela sair (era o que acontecia no iPhone).
  // Devolve em que pé ficou: "chegou", "guardada" (só neste aparelho), "falhou". `aoMudar`
  // recebe cada passo, para o botão de quem escreveu mostrar Enviando… → Chegou ✓.
  const saveReview = async (id, user, review, aoMudar) => {
    const allowed = canWriteReview({ currentUserName: user, reviewData: { [user]: review }, previousReviews: watched.find(w => w.id === id)?.reviews || {} });
    if (!allowed || user !== currentUser || !authUser?.uid) {
      addToast("Você só pode salvar sua própria avaliação","error");
      return "falhou";
    }
    const campos = camposDaMinhaNota(couple, authUser.uid, review)
      .flatMap(c => [new FieldPath(...c.caminho), c.apagar ? deleteField() : c.valor]);
    const falhou = e => { console.error(e); addToast("Não foi possível salvar a avaliação","error"); };
    const situacao = await acompanharEnvio(updateDoc(doc(db,"couples",coupleId,"watched",id), ...campos), { aoMudar, aoFalhar: falhou });
    // "chegou" não ganha aviso: o botão já disse "Chegou para fulano ✓"
    if (situacao === "guardada") addToast(textoDaGuardada,"warning");
    return situacao;
  };

  const saveStatus = async (id, status) => {
    updateDoc(doc(db,"couples",coupleId,"watched",id), { status })
      .catch(e => { console.error(e); addToast("Não foi possível atualizar o status","error"); });
    addToast("Status atualizado","info");
  };

  // Continuar assistindo — abre o navegador de episódios (dados reais da TMDB).
  // O próprio EpisodeSheet salva progresso/histórico no Firestore.
  const continueEpisode = entry => setEpSheet(entry);

  // Saga detectada → adiciona a franquia inteira à watchlist (só os ainda não vistos
  // e que já não estão na lista), tagueando cada filme com a coleção.
  const addSagaToWatchlist = async (col, meta = {}) => {
    try {
      const full = await tmdbCollection(col.id);
      const watchedIds = new Set(watched.filter(w => w.tmdbId).map(w => w.tmdbId));
      const listIds = new Set(watchlist.filter(w => w.tmdbId).map(w => w.tmdbId));
      const tag = { id: col.id, name: col.name, poster: full.poster || col.poster || null, total: full.parts.length };
      const toAdd = full.parts.filter(p => !watchedIds.has(p.id) && !listIds.has(p.id));
      if (!toAdd.length) { setAddModal(null); addToast("Vocês já têm essa saga toda ✦", "info"); return; }
      await Promise.all(toAdd.map((p, i) => addDoc(collection(db, "couples", coupleId, "watchlist"), {
        tmdbId: p.id, type: "movie", title: p.title, poster: p.poster, year: p.year,
        collection: tag, sagaOrder: full.parts.findIndex(x => x.id === p.id),
        priority: meta.priority || "normal",
        ...camposDeQuemQuer([meta.suggestedBy || currentUser], meta.suggestedBy || currentUser, couple),
        addedAt: new Date(Date.now() + i).toISOString(),
      })));
      setAddModal(null);
      addToast(`${sagaCleanName(col.name)} na lista 🍿 (${toAdd.length} filmes)`, "success");
    } catch (e) {
      console.error(e);
      addToast("Não foi possível montar a maratona", "error");
    }
  };

  // "Assistimos juntos" — só conta o que o casal viu junto
  const toggleTogether = entry => {
    const next = entry.watchedTogether === false;
    updateDoc(doc(db,"couples",coupleId,"watched",entry.id), { watchedTogether: next })
      .catch(e => { console.error(e); addToast("Não foi possível atualizar","error"); });
    addToast(next ? "Marcado como assistido juntos ❤" : "Removido de 'assistimos juntos'", "info");
  };

  const addWatchlist = async entry => {
    const data = { ...entry };
    delete data.id;
    Object.assign(data, camposDeQuemQuer(data.wantedBy?.length ? data.wantedBy : [data.suggestedBy].filter(Boolean), data.suggestedBy, couple));
    await addDoc(collection(db,"couples",coupleId,"watchlist"), data);
    setAddModal(null);
    addToast("Adicionado à lista","info");
  };

  // "Eu também quero" — adiciona a pessoa atual ao wantedBy do título
  const alsoWant = entry => {
    const current = entry.wantedBy?.length ? entry.wantedBy : [entry.suggestedBy].filter(Boolean);
    if (current.includes(currentUser)) return;
    const quem = [...current, currentUser];
    const { wantedBy, queremUid } = camposDeQuemQuer(quem, undefined, couple);
    updateDoc(doc(db,"couples",coupleId,"watchlist",entry.id), { wantedBy, queremUid })
      .catch(e => { console.error(e); addToast("Não foi possível salvar","error"); });
    addToast(quem.length >= 2 ? "Agora é vontade dos dois ❤️" : "Marcado que você quer ✦", "success");
  };

  // Sugestões do Lumi: os streamings ficam no casal (os dois compartilham) e os
  // "já vimos / não é pra nós" numa subcoleção, para nunca repetir a sugestão.
  const saveStreamings = async ids => {
    try {
      await updateDoc(doc(db, "couples", coupleId), { streamings: ids });
      addToast("Streamings de vocês salvos", "success");
    } catch (e) {
      console.error(e);
      addToast("Não foi possível salvar os streamings", "error");
      throw e;
    }
  };
  // Match a dois: o que vocês quiserem vai para a lista com o nome de quem quis
  const salvarNaLista = async (cartas, pessoas) => {
    try {
      await Promise.all(cartas.map(c => {
        if (c.naLista?.id) {
          const { wantedBy, queremUid } = camposDeQuemQuer(querendoJuntos(c.naLista, pessoas), undefined, couple);
          return updateDoc(doc(db, "couples", coupleId, "watchlist", c.naLista.id), { wantedBy, queremUid });
        }
        return addDoc(collection(db, "couples", coupleId, "watchlist"), { ...itemDaLista(c, pessoas), ...camposDeQuemQuer(pessoas, pessoas[0], couple) });
      }));
      addToast(cartas.length === 1 ? "Guardado na lista a dois" : `${cartas.length} títulos guardados na lista`, "success");
    } catch (e) {
      console.error(e);
      addToast("Não foi possível guardar na lista", "error");
      throw e;
    }
  };
  const saveVeredito = (key, veredito) =>
    setDoc(doc(db, "couples", coupleId, "sugestoes", key), { veredito, por: currentUser, em: new Date().toISOString() });
  const loadVereditos = async () =>
    new Set((await getDocs(collection(db, "couples", coupleId, "sugestoes"))).docs.map(d => d.id));

  // Excluir espera o aviso do "desfazer" sair da tela antes de apagar de verdade.
  // Recriar o documento depois não funciona: a memória pode ter a crítica da outra
  // pessoa, que ninguém além dela pode gravar. O aviso segura a exclusão: enquanto a
  // pessoa mexe nele o tempo para, e se o app fechar antes, nada é apagado.
  const forgetPending = key => setPendingDeletes(s => { const next = new Set(s); next.delete(key); return next; });
  const commitDelete = async (item, coll, id) => {
    await deleteDoc(doc(db, "couples", coupleId, coll, id));
    // as fotos da memória moram em documentos próprios: saem junto
    if (coll === "watched" && item.albumId) {
      await Promise.all(albumKinds(item).map(kind => removePhoto(coupleId, item.albumId, kind).catch(e => console.error(e))));
    }
  };
  const requestDelete = (item, type) => {
    setConfirm({
      message: "Remover? Você ainda pode desfazer por alguns segundos.",
      onConfirm: () => {
        setConfirm(null);
        const coll = type==="watched" ? "watched" : "watchlist";
        const key = `${coll}:${item.id}`;
        setPendingDeletes(s => new Set(s).add(key));
        addToast(type==="watched" ? "Removido do acervo" : "Removido da lista", "info", {
          desfazer: () => forgetPending(key),
          onClose: motivo => {
            if (motivo === "desfazer") return;
            commitDelete(item, coll, item.id)
              .catch(e => { console.error(e); addToast("Não foi possível remover", "error"); })
              .finally(() => forgetPending(key));
          },
        });
      },
    });
  };
  // o que as telas mostram: sem os itens esperando o "desfazer"
  const watchedView = useMemo(() => pendingDeletes.size ? watched.filter(w => !pendingDeletes.has(`watched:${w.id}`)) : watched, [watched, pendingDeletes]);
  const watchlistView = useMemo(() => pendingDeletes.size ? watchlist.filter(w => !pendingDeletes.has(`watchlist:${w.id}`)) : watchlist, [watchlist, pendingDeletes]);

  const markWatched = e => {
    // NÃO remove da watchlist aqui — só depois que a sessão for realmente salva.
    // Se o casal cancelar o formulário, o item continua na watchlist.
    const { id, plan, ...data } = e;
    // um filme que tinha uma sessão marcada vira memória de cinema já pré-preenchida
    setAddModal({ type:"watched", movie:data, fromWatchlist:true, watchlistId:id, cinema: !!plan, plan: plan || null });
  };

  // ---------- Cinema: o plano vive no item da watchlist ----------
  const openPlan    = item => setCineModal({ mode: "plan",    item });
  const openTicket  = item => setCineModal({ mode: "ticket",  item });
  const openCheckin = item => setCineModal({ mode: "checkin", item });
  const savePlan = async (item, plan) => {
    setCineModal(null);
    updateDoc(doc(db,"couples",coupleId,"watchlist",item.id), { plan })
      .catch(e => { console.error(e); addToast("Não foi possível marcar a sessão","error"); });
    addToast("Sessão marcada 🎟 — está na lista com data", "success");
    // no app, a primeira sessão marcada é o momento de pedir o lembrete
    if (remindersAvailable() && await askReminderPermission()) setReminderTick(t => t + 1);
  };
  // marcar do zero: se o filme já está na lista, ele ganha a data; se não, entra com ela.
  // O id sai antes da escrita, então o ingresso aparece na hora (até offline).
  const marcarCinema = async (movie, plan) => {
    const existente = watchlist.find(w => w.tmdbId && w.tmdbId === movie.tmdbId && (w.type || "movie") === (movie.type || "movie"));
    let item;
    if (existente) {
      item = { ...existente, plan };
      updateDoc(doc(db,"couples",coupleId,"watchlist",existente.id), { plan })
        .catch(e => { console.error(e); addToast("Não foi possível marcar a sessão","error"); });
    } else {
      const ref = doc(collection(db,"couples",coupleId,"watchlist"));
      const data = { ...movie, priority: "alta", ...camposDeQuemQuer(users.length ? [...users] : [currentUser], currentUser, couple), addedAt: new Date().toISOString(), plan };
      item = { ...quemQuerParaTela(data, couple), id: ref.id };
      setDoc(ref, data).catch(e => { console.error(e); addToast("Não foi possível marcar a sessão","error"); });
    }
    setCineModal({ mode: "ticket", item });
    addToast("Ingresso guardado na lista a dois 🎟", "success");
    if (remindersAvailable() && await askReminderPermission()) setReminderTick(t => t + 1);
  };
  const clearPlan = item => {
    setCineModal(null);
    updateDoc(doc(db,"couples",coupleId,"watchlist",item.id), { plan: deleteField() })
      .catch(e => { console.error(e); addToast("Não foi possível desmarcar","error"); });
    addToast("Sessão desmarcada — o filme continua na lista", "info");
  };

  const accountDeletionModal = showDeleteAccount ? (
    <DeleteAccountModal
      kind={leaveKindNow}
      staying={stayingNow}
      onExport={coupleId && watched.length ? exportMemories : undefined}
      deleting={deletingAccount}
      error={deleteAccountError}
      onCancel={() => {
        if (deletingAccount) return;
        setShowDeleteAccount(false);
        setDeleteAccountError("");
      }}
      onConfirm={handleDeleteAccount}
      needsPassword={hasPassword(auth.currentUser)}
    />
  ) : null;

  const leaveModal = showLeave && (leaveKindNow === "handover" || leaveKindNow === "partner") ? (
    <LeaveCoupleModal
      kind={leaveKindNow}
      staying={stayingNow}
      leaving={leaving}
      error={leaveError}
      onExport={watched.length ? exportMemories : undefined}
      onCancel={() => { if (!leaving) { setShowLeave(false); setLeaveError(""); } }}
      onConfirm={handleLeaveCouple}
    />
  ) : null;

  // aplica a ação recebida assim que o diário estiver pronto (ajuste de estado
  // durante a renderização, sem efeito em cascata)
  if (pendingAction && couple && dataReadyFor === coupleId) {
    const { acao, id } = pendingAction;
    setPendingAction(null);
    if (acao === "registrar") setAddModal("watched");
    else if (acao === "querover") setAddModal("watchlist");
    else if (acao === "roleta") setShowRoulette(true);
    else if (acao === "lista") setPage("watchlist");
    else if (acao === "cinema") {
      setPage("watchlist");
      const item = watchlist.find(w => w.id === id);
      if (item?.plan) setCineModal({ mode: "ticket", item });
    }
  }

  // lembretes locais acompanham a lista a dois e a preferência de sexta
  const [reminderTick, setReminderTick] = useState(0);
  useEffect(() => {
    if (!couple) return;
    syncReminders({ watchlist, fridayReminders: prefs.fridayReminders }).catch(e => console.error(e));
  }, [couple, watchlist, prefs.fridayReminders, reminderTick]);

  // render guards
  if (import.meta.env.DEV && typeof window !== "undefined" && window.location.search.includes("v3demo")) return <V3Demo />;
  if (authLoading || bootDelay) return <SplashScreen />;

  if (!authUser) return <LoginScreen onLogin={handleLogin} onAppleLogin={handleAppleLogin} loading={loginLoading}
    onInstall={installPrompt ? handleInstall : null}/>;

  // o diário não carregou: explica e deixa tentar de novo (nunca cai em "criar casal")
  if (bootError) return (
    <div className="error-screen">
      <LumiState lumi="error" title="O projetor travou" text={loadErrorMessage(bootError)}
        cta="Tentar de novo" ctaVariant="outline" onCta={retryBoot}/>
      <button type="button" onClick={handleSignOut} className="auth-signout">Sair / trocar de conta</button>
    </div>
  );

  if (!couple) return <>
    <CoupleSetup authUser={authUser} onCreate={handleCreateCouple} onJoin={handleJoinCouple} onSignOut={handleSignOut}/>
    {accountDeletionModal}
  </>;

  // First user created couple but partner hasn't joined yet (name2 is null)
  // saindo do diário: o estado local já mudou, mas a saída ainda não foi confirmada
  if (handingOff) return <SplashScreen/>;

  // "Começar enquanto espero" fica guardado no aparelho; quem já teve as duas pessoas
  // no diário (alguém saiu) segue direto para ele
  if (!couple.name2 && !enterSolo && !readFlag("solo", coupleId) && !readFlag("pareado", coupleId)) return <>
    <InviteScreen inviteCode={couple.inviteCode} couple={couple} onSignOut={handleSignOut}
      onContinue={() => { writeFlag("solo", coupleId, true); setEnterSolo(true); }}/>
    {accountDeletionModal}
  </>;

  return (
    <PendentesCtx.Provider value={pendentes}>
      <style>{`
        input[type=date]::-webkit-calendar-picker-indicator{filter:invert(1) opacity(.4);}
        select option{background:#2a1c1f;color:#fbefdf;}
        @keyframes slideUp{from{opacity:0;transform:translateY(16px);}to{opacity:1;transform:translateY(0);}}
      `}</style>

      {confirm && (
        <ConfirmModal message={confirm.message} onConfirm={confirm.onConfirm} onCancel={()=>setConfirm(null)}/>
      )}
      {celebration && (
        <CelebrateModal
          {...celebration}
          variant={celebration.type}
          onClose={()=>setCelebration(null)}
          onPrimary={()=>{ celebration.onPrimary?.(); setCelebration(null); }}
          onSecondary={celebration.onSecondary ? ()=>{ celebration.onSecondary(); setCelebration(null); } : undefined}
        />
      )}
      <Avisos avisos={avisos} onRemover={removerAviso}/>
      {accountDeletionModal}
      {leaveModal}

      <div className="v3-shell">

        {/* modals */}
        {showRoulette && (
          <Roleta
            watchlist={watchlist}
            onClose={() => setShowRoulette(false)}
            onRegistrar={item => { setShowRoulette(false); setShowEscolher(false); setAddModal({ type: "watched", movie: item, fromWatchlist: true }); }}
          />
        )}
        {addModal==="cinema" && (
          <SearchModal headTitle="Marcar ida ao cinema" headSub="qual filme vocês vão ver?" headLumi="cinemaSign"
            vitrine={VITRINE_CINEMA}
            onSelect={m => { setAddModal(null); setCinemaFilme(m); }} onClose={() => setAddModal(null)}/>
        )}
        {cinemaFilme && (() => {
          const existente = watchlist.find(w => w.tmdbId && w.tmdbId === cinemaFilme.tmdbId);
          return (
            <CinemaPlanSheet item={cinemaFilme} initial={existente?.plan || null} novo={!existente?.plan}
              onSave={plan => { const m = cinemaFilme; setCinemaFilme(null); marcarCinema(m, plan); }}
              onClose={() => setCinemaFilme(null)}/>
          );
        })()}
        {addModal==="watchlist" && (
          <AddWatchlistModal users={users} currentUser={currentUser} onSave={addWatchlist} onSaveSaga={addSagaToWatchlist} onClose={()=>setAddModal(null)}/>
        )}
        {(addModal==="watched"||(addModal?.type==="watched")) && (
          <WatchedForm users={users} currentUser={currentUser} coupleId={coupleId} addToast={addToast} prefs={prefs}
            initial={addModal?.movie ? {
              movie: addModal.movie,
              ...(addModal.cinema ? { where: "cinema" } : {}),
              ...(addModal.plan ? { date: addModal.plan.date, venue: addModal.plan.venue, cinemaTime: addModal.plan.time, seats: addModal.plan.seats, imax: addModal.plan.imax } : {}),
            } : null}
            onSave={addWatched} onClose={()=>setAddModal(null)}/>
        )}
        {showSettings && (
          <SettingsPage couple={couple} users={users} watched={watched}
            prefs={prefs} onPref={setPref} onSaveStreamings={saveStreamings}
            onClose={()=>setShowSettings(false)} onSignOut={handleSignOut}
            onDeleteAccount={() => { setDeleteAccountError(""); setShowDeleteAccount(true); }}
            onLeaveCouple={() => { setLeaveError(""); setShowLeave(true); }}/>
        )}
        {showEscolher && (
          <Escolher users={users} watchlist={watchlist} streamings={couple.streamings || []}
            prefs={prefs} onSessao={() => setShowProgramacao(true)} onAdivinha={() => setShowAdivinha(true)}
            onMatch={() => setShowMatch(true)} onRoleta={() => setShowRoulette(true)}
            onClose={() => setShowEscolher(false)}/>
        )}
        {showProgramacao && (
          <Programacao users={users} currentUser={currentUser} watched={watched} watchlist={watchlist}
            streamings={couple.streamings || []} prefs={prefs}
            onSaveStreamings={saveStreamings} onAddWatchlist={addWatchlist} onAlsoWant={alsoWant}
            onVeredito={saveVeredito} loadVereditos={loadVereditos}
            onOutroJeito={() => { setShowProgramacao(false); setShowEscolher(true); }}
            onClose={() => setShowProgramacao(false)}/>
        )}
        {showMatch && (
          <Match users={users} watched={watched} watchlist={watchlist}
            streamings={couple.streamings || []} prefs={prefs}
            onSaveStreamings={saveStreamings} onSalvarNaLista={salvarNaLista} loadVereditos={loadVereditos}
            onClose={() => setShowMatch(false)}/>
        )}
        {showAdivinha && (
          <Adivinha users={users} currentUser={currentUser} watched={watched} watchlist={watchlist}
            streamings={couple.streamings || []} prefs={prefs}
            onSaveStreamings={saveStreamings} onSalvarNaLista={salvarNaLista} onVeredito={saveVeredito} loadVereditos={loadVereditos}
            onClose={() => setShowAdivinha(false)}/>
        )}
        {cineModal && (() => {
          const live = watchlist.find(w => w.id === cineModal.item.id) || cineModal.item;
          if (cineModal.mode === "plan") return (
            <CinemaPlanSheet item={live} initial={live.plan || null}
              onSave={plan => savePlan(live, plan)} onClose={() => setCineModal(null)}/>
          );
          if (cineModal.mode === "ticket") return (
            <TicketModal item={live} couple={couple}
              onEdit={() => setCineModal({ mode: "plan", item: live })}
              onClear={() => clearPlan(live)}
              onCheckin={() => setCineModal({ mode: "checkin", item: live })}
              onRegister={() => { setCineModal(null); markWatched(live); }}
              onClose={() => setCineModal(null)}/>
          );
          return (
            <CheckinModal item={live}
              onRegister={() => { setCineModal(null); markWatched(live); }}
              onTicket={() => setCineModal({ mode: "ticket", item: live })}
              onClose={() => setCineModal(null)}/>
          );
        })()}
        {epSheet && (() => {
          const live = watched.find(w=>w.id===epSheet.id) || epSheet;
          return (
            <EpisodeSheet entry={live} coupleId={coupleId}
              onClose={()=>setEpSheet(null)} addToast={addToast}/>
          );
        })()}

        {/* pages */}
        <div className="app-shell__content">
          {dataError ? (
            <LumiState lumi="error" title="O diário não carregou" text={loadErrorMessage(dataError)}
              cta="Tentar de novo" ctaVariant="outline" onCta={retryListen}/>
          ) : !dataReady ? <ContentSkeleton/> : (
            <div key={page} className="v3-page">
              {page==="home"      && <HomePage      watched={watchedView} watchlist={watchlistView} couple={couple} currentUser={currentUser} users={users} coupleId={coupleId} addToast={addToast}
                                       onEscolher={()=>setShowEscolher(true)} onAdd={()=>setAddModal("watched")}
                                       onSaveReview={saveReview} onUpdateStatus={saveStatus} onContinueEpisode={continueEpisode} onToggleTogether={toggleTogether}
                                       onOpenSettings={()=>setShowSettings(true)}
                                       onOpenTicket={openTicket} onOpenCheckin={openCheckin} onGoWatchlist={()=>setPage("watchlist")}
                                       onGoDiary={()=>setPage("diary")} onGoProfile={()=>setPage("profile")}
                                       onEdit={editWatched} onDelete={e=>requestDelete(e,"watched")} prefs={prefs}/>}
              {page==="diary"     && <DiaryPage     watched={watchedView} users={users} currentUser={currentUser} coupleId={coupleId} addToast={addToast}
                                       onDelete={e=>requestDelete(e,"watched")} onEdit={editWatched} onSaveReview={saveReview} onUpdateStatus={saveStatus}
                                       onContinueEpisode={continueEpisode} onToggleTogether={toggleTogether}
                                       onAddToWatchlist={()=>setAddModal("watchlist")} prefs={prefs}/>}
              {page==="watchlist" && <WatchlistPage watchlist={watchlistView} watched={watchedView} users={users} currentUser={currentUser}
                                       onDelete={e=>requestDelete(e,"watchlist")} onMarkWatched={markWatched} onEscolher={()=>setShowEscolher(true)} onAlsoWant={alsoWant}
                                       onPlan={openPlan} onOpenTicket={openTicket} onCheckin={openCheckin} prefs={prefs}/>}
              {page==="profile"   && <ProfilePage   watched={watchedView} watchlist={watchlistView} couple={couple} users={users} prefs={prefs}
                                       onOpenSettings={()=>setShowSettings(true)}/>}
            </div>
          )}
        </div>

        {/* offline — o Lumi guarda tudo até a conexão voltar */}
        {!online && (
          <div className="offline-bar" role="status">
            <img src={lumiSrc("offline")} alt="" className="offline-bar__lumi"/>
            <span className="offline-bar__text">"Sem internet. Guardo tudo até vocês voltarem."</span>
          </div>
        )}

        {/* escrita deste aparelho ainda não chegou ao servidor (com internet) */}
        {online && <BarraEnvio fase={faseDoEnvio}/>}

        {/* Install banner */}
        {showInstallBanner && (
          <div className="install-banner">
            <span className="install-banner__text">📱 Instale o Sessão no seu celular</span>
            <button onClick={handleInstall} className="install-banner__btn">Instalar</button>
            <button onClick={dismissInstall} className="install-banner__close"><Ic n="x" s={14}/></button>
          </div>
        )}

        {/* sheet de adicionar (FAB) */}
        {menuOpen && (
          <AddSheet onClose={() => setMenuOpen(false)}
            onEscolha={acao => {
              setMenuOpen(false);
              if (acao === "escolher") setShowEscolher(true);
              else setAddModal(acao);
            }}/>
        )}

        {/* bottom nav v3 */}
        <BarraAbas page={page} irPara={aba => { setShowSettings(false); irPara(aba); }} navRef={navRef} onMais={() => { hapticTap(); setMenuOpen(o => !o); }}/>
      </div>
    </PendentesCtx.Provider>
  );
}
