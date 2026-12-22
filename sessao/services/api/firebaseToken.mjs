import { createRemoteJWKSet, decodeJwt, decodeProtectedHeader, errors, jwtVerify } from 'jose';

// Google's public keys for Firebase ID tokens. jose caches them and refetches on rotation.
const GOOGLE_JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const CLOCK_TOLERANCE_SECONDS = 5;

function authError(status, message) {
  return Object.assign(new Error(message), { status });
}

function checkFirebaseClaims(payload, projectId, nowSeconds) {
  const valid = payload.iss === `https://securetoken.google.com/${projectId}`
    && payload.aud === projectId
    && typeof payload.sub === 'string' && payload.sub.length > 0 && payload.sub.length <= 128
    && typeof payload.exp === 'number' && payload.exp > nowSeconds - CLOCK_TOLERANCE_SECONDS
    && typeof payload.iat === 'number' && payload.iat <= nowSeconds + CLOCK_TOLERANCE_SECONDS
    && typeof payload.auth_time === 'number' && payload.auth_time <= nowSeconds + CLOCK_TOLERANCE_SECONDS;
  if (!valid) throw authError(401, 'Sessão inválida');
}

/**
 * Verifies a Firebase ID token against Google's public keys (RS256) and checks
 * issuer, audience, expiry and subject for THIS project only.
 *
 * `allowUnsignedEmulatorTokens` exists only for the local Auth emulator, which
 * issues unsigned tokens. The caller turns it on only when the project is a
 * `demo-*` project AND both emulator hosts point at 127.0.0.1.
 */
export function createFirebaseTokenVerifier({
  projectId,
  keySet = createRemoteJWKSet(new URL(GOOGLE_JWKS_URL), { timeoutDuration: 5000 }),
  allowUnsignedEmulatorTokens = false,
  now = () => Date.now(),
}) {
  return async function verifyFirebaseIdToken(token) {
    const nowSeconds = Math.floor(now() / 1000);
    let header;
    try { header = decodeProtectedHeader(token); } catch { throw authError(401, 'Sessão inválida'); }

    if (header.alg === 'none') {
      if (!allowUnsignedEmulatorTokens) throw authError(401, 'Sessão inválida');
      let payload;
      try { payload = decodeJwt(token); } catch { throw authError(401, 'Sessão inválida'); }
      checkFirebaseClaims(payload, projectId, nowSeconds);
      return { uid: payload.sub };
    }

    try {
      const { payload } = await jwtVerify(token, keySet, {
        algorithms: ['RS256'],
        issuer: `https://securetoken.google.com/${projectId}`,
        audience: projectId,
        clockTolerance: CLOCK_TOLERANCE_SECONDS,
        currentDate: new Date(now()),
      });
      checkFirebaseClaims(payload, projectId, nowSeconds);
      return { uid: payload.sub };
    } catch (error) {
      if (error?.status) throw error;
      // Google's keys unreachable or unreadable is our outage, not a bad token.
      const keyOutage = error instanceof errors.JWKSTimeout
        || !(error instanceof errors.JOSEError)
        || error.code === 'ERR_JOSE_GENERIC';
      throw authError(keyOutage ? 503 : 401, keyOutage ? 'Serviço indisponível' : 'Sessão inválida');
    }
  };
}
