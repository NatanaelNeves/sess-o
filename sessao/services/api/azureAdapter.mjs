/** Convert a Functions v4 HTTP request into the bounded HTTP handler contract. */
export async function adaptAzureRequest(request, handleHttp) {
  const headers = Object.fromEntries(request.headers.entries());
  const nodeLikeRequest = {
    headers,
    method: request.method,
    url: new URL(request.url).pathname,
    async *[Symbol.asyncIterator]() {
      if (!request.body) return;
      const reader = request.body.getReader();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          yield Buffer.from(value);
        }
      } finally { reader.releaseLock(); }
    },
  };
  const responseHeaders = {};
  let status = 500;
  let body = '';
  const nodeLikeResponse = {
    setHeader(name, value) { responseHeaders[name] = value; },
    writeHead(code, headersToAdd) { status = code; Object.assign(responseHeaders, headersToAdd); },
    end(value) { body = value ?? ''; },
  };
  await handleHttp(nodeLikeRequest, nodeLikeResponse);
  return { status, headers: responseHeaders, body: status === 204 ? undefined : body };
}
