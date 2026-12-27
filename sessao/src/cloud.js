// A parte do Sessão que mora no Azure (fotos e cópias de segurança). Sem o endereço da API
// (desenvolvimento e demonstração) tudo continua no Firestore, como antes.
import { collection, doc, getDocFromServer, getDocsFromServer } from "firebase/firestore";
import { auth, db } from "./firebase";
import { createPhotoApi } from "./photoApi";
import { backupOncePerDay } from "./coupleBackup";

const API_URL = (import.meta.env.VITE_API_BASE_URL || "").trim();

export const cloudApi = API_URL
  ? createPhotoApi({ baseUrl: API_URL, getToken: async () => auth.currentUser?.getIdToken() })
  : null;

// fotos não entram: elas já estão no Blob
async function collectCouple(coupleId) {
  const [couple, ...lists] = await Promise.all([
    getDocFromServer(doc(db, "couples", coupleId)),
    ...["watched", "watchlist", "sugestoes"].map(name => getDocsFromServer(collection(db, "couples", coupleId, name))),
  ]);
  const [watched, watchlist, sugestoes] = lists.map(list => list.docs.map(item => ({ ...item.data(), id: item.id })));
  return { couple: couple.data(), watched, watchlist, sugestoes };
}

export async function backupToday(coupleId) {
  if (!cloudApi) return false;
  return backupOncePerDay({
    coupleId,
    today: new Date().toLocaleDateString("en-CA"),
    storage: localStorage,
    collect: () => collectCouple(coupleId),
    send: data => cloudApi.backup(coupleId, data),
  });
}
