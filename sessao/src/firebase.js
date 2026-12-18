import { initializeApp } from "firebase/app";
import { getAuth, initializeAuth, indexedDBLocalPersistence } from "firebase/auth";
import { Capacitor } from "@capacitor/core";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from "firebase/firestore";

// A config web do Firebase NÃO é segredo — o Google documenta que ela pode ser
// pública no código do cliente (a segurança vem das regras do Firestore + Auth).
// Por isso ela fica embutida como padrão e o app sempre inicializa, mesmo sem os
// secrets no CI. As variáveis de ambiente, se existirem, têm prioridade.
const firebaseConfig = {
  apiKey:            import.meta.env.VITE_FIREBASE_API_KEY             || "AIzaSyAfoOKUg7pnkTCmly8qteuZzR6nv_qugV4",
  authDomain:        import.meta.env.VITE_FIREBASE_AUTH_DOMAIN         || "sess-80b2c.firebaseapp.com",
  projectId:         import.meta.env.VITE_FIREBASE_PROJECT_ID          || "sess-80b2c",
  storageBucket:     import.meta.env.VITE_FIREBASE_STORAGE_BUCKET      || "sess-80b2c.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "540199190223",
  appId:             import.meta.env.VITE_FIREBASE_APP_ID              || "1:540199190223:web:259784e09619c1c908c1ba",
};

const app = initializeApp(firebaseConfig);

// No app Android (Capacitor) o login é nativo (ver nativeAuth.js): sem popup/redirect,
// o Auth só precisa guardar a sessão no IndexedDB do WebView.
export const auth = Capacitor.isNativePlatform()
  ? initializeAuth(app, { persistence: indexedDBLocalPersistence })
  : getAuth(app);
// e-mails do Firebase Auth (senha nova, verificação) em português
auth.languageCode = "pt-BR";
export const db   = initializeFirestore(app, {
  // o Safari do iPhone às vezes segura a conexão em tempo real (WebChannel) sem
  // avisar, e as escritas ficam paradas no aparelho: detecta isso e troca para
  // long polling, que é mais lento mas chega.
  experimentalAutoDetectLongPolling: true,
  localCache: persistentLocalCache({
    tabManager: persistentMultipleTabManager(),
  }),
});
// Sem Storage: o plano gratuito do Firebase não o inclui, então as fotos das
// memórias ficam no próprio Firestore (ver src/photoAlbum.js).
