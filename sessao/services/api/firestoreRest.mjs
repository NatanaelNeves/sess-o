/**
 * Leitura do Firestore pela API REST, sempre COM O TOKEN DA PRÓPRIA PESSOA: quem decide
 * o que pode ser lido são as Security Rules. Não há conta de serviço nem Admin SDK aqui.
 */
export class FirestoreHttpError extends Error {
  constructor(status) {
    super(`Firestore respondeu ${status}`);
    this.name = 'FirestoreHttpError';
    this.firestoreStatus = status;
  }
}

// só o que o documento do casal tem de útil aqui (uid1/uid2): texto ou nulo
const decodeFields = (fields = {}) =>
  Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, value?.stringValue ?? null]));

export function createFirestoreClient({ projectId, emulatorHost, fetchImpl = fetch, timeoutMs = 10_000 }) {
  const origin = emulatorHost ? `http://${emulatorHost}` : 'https://firestore.googleapis.com';
  const base = `${origin}/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents`;

  return {
    /** `{ exists: false }` no 404; FirestoreHttpError nos outros casos (0 = sem resposta). */
    async getDocument(path, token) {
      let response;
      try {
        response = await fetchImpl(`${base}/${path.split('/').map(encodeURIComponent).join('/')}`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch {
        throw new FirestoreHttpError(0);
      }
      if (response.status === 404) return { exists: false, data: null };
      if (!response.ok) throw new FirestoreHttpError(response.status);
      let doc;
      try { doc = await response.json(); } catch { throw new FirestoreHttpError(0); }
      return { exists: true, data: decodeFields(doc.fields) };
    },
  };
}
