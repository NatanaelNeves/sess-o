import { doc, getDoc, setDoc, deleteDoc } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { auth, db } from "./firebase";
import { cloudApi } from "./cloud";
import { createPhotoSync } from "./photoSync";
import { createIndexedDbStore } from "./photoStore";

// As fotos das sessões moram no Azure Blob, num container privado, atrás da nossa API
// (ver src/cloud.js e services/api). Sem o endereço da API elas seguem no próprio
// Firestore, cada uma como data URL num documento só dela (o plano gratuito não tem Storage).
export const MAX_PHOTO_DOC_BYTES = 600 * 1024;
// no Blob dá para guardar maior: ~1,2 MB de imagem (a API recusa acima de 1,5 MB)
export const MAX_PHOTO_UPLOAD_BYTES = 1.6 * 1024 * 1024;

// tentativas em ordem: a primeira que couber vence
const COMPRESSION_STEPS = [
  ...(cloudApi ? [{ maxDim: 1600, quality: 0.82 }, { maxDim: 1600, quality: 0.72 }, { maxDim: 1280, quality: 0.72 }] : []),
  { maxDim: 1100, quality: 0.72 },
  { maxDim: 900,  quality: 0.62 },
  { maxDim: 720,  quality: 0.55 },
  { maxDim: 560,  quality: 0.45 },
];
const MAX_DATA_URL = cloudApi ? MAX_PHOTO_UPLOAD_BYTES : MAX_PHOTO_DOC_BYTES;

const loadImage = file => new Promise((resolve, reject) => {
  const img = new Image();
  const url = URL.createObjectURL(file);
  img.onload  = () => { URL.revokeObjectURL(url); resolve(img); };
  img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("load failed")); };
  img.src = url;
});

const drawToDataUrl = (img, maxDim, quality) => {
  let { width, height } = img;
  if (width > height && width > maxDim) { height = Math.round(height * maxDim / width); width = maxDim; }
  else if (height > maxDim) { width = Math.round(width * maxDim / height); height = maxDim; }
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  canvas.getContext("2d").drawImage(img, 0, 0, width, height);
  return canvas.toDataURL("image/jpeg", quality);
};

// comprime até caber no limite (base64 é ASCII, então o tamanho em caracteres
// é o tamanho em bytes do data URL)
export const compressPhotoToDataUrl = async file => {
  const img = await loadImage(file);
  for (const step of COMPRESSION_STEPS) {
    const out = drawToDataUrl(img, step.maxDim, step.quality);
    if (out.length <= MAX_DATA_URL) return out;
  }
  throw new Error("compress failed");
};

// um álbum por sessão; o id é gerado no cliente para funcionar tanto ao criar
// (quando o documento do acervo ainda não existe) quanto ao editar
export const newAlbumId = () => (
  globalThis.crypto?.randomUUID?.() ||
  `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`
);

const photoDoc = (coupleId, albumId, kind) =>
  doc(db, "couples", coupleId, "photos", `${albumId}__${kind}`);

const legacy = {
  read: async (coupleId, albumId, kind) => {
    const snap = await getDoc(photoDoc(coupleId, albumId, kind));
    return snap.exists() ? snap.data() : null;
  },
  remove: (coupleId, albumId, kind) => deleteDoc(photoDoc(coupleId, albumId, kind)),
};

const sync = cloudApi && createPhotoSync({
  api: cloudApi,
  legacy,
  store: createIndexedDbStore(),
  getUid: () => auth.currentUser?.uid ?? null,
  isOnline: () => navigator.onLine,
});

// manda o que ficou na fila: ao abrir o app, quando a rede volta e ao voltar para a tela
const flushPhotos = () => { if (sync && navigator.onLine && auth.currentUser) sync.flush().catch(console.error); };
if (sync && typeof window !== "undefined") {
  onAuthStateChanged(auth, flushPhotos);
  window.addEventListener("online", flushPhotos);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") flushPhotos(); });
  setInterval(() => sync.pendingCount().then(count => { if (count) flushPhotos(); }), 60_000);
}

// savePhoto e removePhoto resolvem "pendente" quando o envio ficou na fila do aparelho
export const savePhoto = (coupleId, albumId, kind, dataUrl) => (sync
  ? sync.save(coupleId, albumId, kind, dataUrl)
  : setDoc(photoDoc(coupleId, albumId, kind), { albumId, kind, data: dataUrl, createdAt: new Date().toISOString() }));

export const removePhoto = (coupleId, albumId, kind) => (sync
  ? sync.remove(coupleId, albumId, kind)
  : legacy.remove(coupleId, albumId, kind));

// carrega só as fotos que a entrada diz ter, e só quando alguém abre o álbum
export const loadAlbum = async (coupleId, albumId, kinds) => {
  if (!coupleId || !albumId || !kinds?.length) return {};
  if (sync) return sync.load(coupleId, albumId, kinds);
  const docs = await Promise.all(kinds.map(kind => legacy.read(coupleId, albumId, kind)));
  return Object.fromEntries(kinds.map((kind, i) => [kind, docs[i]?.data]).filter(([, data]) => data));
};

// quantas fotos ainda esperam o envio (para a barra "Enviando…")
export const subscribePendingPhotos = listener => (sync ? sync.subscribe(listener) : () => {});

// apagar o diário ou a conta: as fotos e cópias no Azure saem primeiro
export const deleteCouplePhotos = async coupleId => { if (sync) await sync.deleteCouple(coupleId); };

// antes de sair do diário: o que estava na fila ainda pode subir (com prazo)
export const sendPendingPhotos = async () => {
  if (sync) await Promise.race([sync.flush(), new Promise(resolve => setTimeout(resolve, 15_000))]);
};
// depois de sair: a cópia local do diário não fica no aparelho (a fila, sim)
export const forgetLocalPhotos = async coupleId => { if (sync) await sync.clearCouple(coupleId, { keepOutbox: true }); };

// quais fotos essa entrada tem — aceita tanto o mapa de flags novo quanto o
// mapa de URLs antigo (Storage), já que os dois têm as mesmas chaves
export const albumKinds = entry => Object.entries(entry?.photos || {})
  .filter(([, v]) => !!v)
  .map(([k]) => k);
