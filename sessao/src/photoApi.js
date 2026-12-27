// Cliente HTTP da API de fotos (Azure Function). Vai sempre com o token do Firebase da
// própria pessoa; quem decide o que ela pode ver são as Rules, no servidor.
export class PhotoApiError extends Error {
  constructor(status) {
    super(`API de fotos respondeu ${status}`);
    this.name = "PhotoApiError";
    this.status = status; // 0 = sem resposta (rede)
  }
}

// recusas que não mudam tentando de novo; o resto (rede, 401, 429, 5xx) volta para a fila
export const isPermanent = error => [400, 403, 413, 415].includes(error?.status);

export function createPhotoApi({ baseUrl, getToken, fetchImpl = (...args) => fetch(...args) }) {
  const base = baseUrl.replace(/\/+$/, "");
  const path = (coupleId, ...rest) => ["/v1/couples", coupleId, ...rest].map((part, i) => (i ? encodeURIComponent(part) : part)).join("/");

  async function send(url, init, timeoutMs) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchImpl(url, { ...init, signal: controller.signal });
      if (!response.ok) throw new PhotoApiError(response.status);
      return response;
    } catch (error) {
      throw error instanceof PhotoApiError ? error : new PhotoApiError(0);
    } finally {
      clearTimeout(timer);
    }
  }

  async function request(method, route, { body, type, timeoutMs = 20_000 } = {}) {
    let token;
    try { token = await getToken(); } catch { throw new PhotoApiError(0); }
    if (!token) throw new PhotoApiError(401);
    const headers = { Authorization: `Bearer ${token}`, ...(type ? { "Content-Type": type } : {}) };
    const response = await send(`${base}${route}`, { method, headers, body }, timeoutMs);
    try { return await response.json(); } catch { throw new PhotoApiError(0); }
  }

  return {
    list: async (coupleId, albumId) => (await request("GET", path(coupleId, "albums", albumId, "photos"))).photos,
    upload: (coupleId, albumId, kind, bytes) =>
      request("PUT", path(coupleId, "albums", albumId, "photos", kind), { body: bytes, type: "image/jpeg", timeoutMs: 60_000 }),
    remove: (coupleId, albumId, kind) => request("DELETE", path(coupleId, "albums", albumId, "photos", kind)),
    removeCouple: coupleId => request("DELETE", path(coupleId, "data"), { timeoutMs: 60_000 }),
    backup: (coupleId, data) =>
      request("PUT", path(coupleId, "backup"), { body: JSON.stringify(data), type: "application/json", timeoutMs: 60_000 }),
    // o link de leitura já leva a permissão: vai sem o token
    download: async url => new Uint8Array(await (await send(url, {}, 30_000)).arrayBuffer()),
  };
}
