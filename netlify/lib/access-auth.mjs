const encoder = new TextEncoder();

export function safeEqual(left, right) {
  const a = encoder.encode(String(left));
  const b = encoder.encode(String(right));
  let diff = a.length ^ b.length;
  const length = Math.max(a.length, b.length);
  for (let i = 0; i < length; i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diff === 0;
}

function toBase64Url(bytes) {
  let binary = "";
  for (const byte of new Uint8Array(bytes)) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

async function hmacSignature(payload, secret, cryptoApi = globalThis.crypto) {
  const key = await cryptoApi.subtle.importKey("raw", encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return toBase64Url(await cryptoApi.subtle.sign("HMAC", key, encoder.encode(payload)));
}

export async function createSessionToken(secret, expiresAt, cryptoApi = globalThis.crypto) {
  const expiry = Math.floor(Number(expiresAt));
  if (!secret || secret.length < 32 || !Number.isSafeInteger(expiry)) throw new Error("invalid_session_configuration");
  return `${expiry}.${await hmacSignature(`v1:${expiry}`, secret, cryptoApi)}`;
}

export async function verifySessionToken(token, secret, now = Date.now(), cryptoApi = globalThis.crypto) {
  if (typeof token !== "string" || !secret || secret.length < 32) return false;
  const match = /^(\d{10,13})\.([A-Za-z0-9_-]{40,50})$/.exec(token);
  if (!match) return false;
  const expiry = Number(match[1]);
  if (!Number.isSafeInteger(expiry) || expiry <= now) return false;
  try {
    return safeEqual(match[2], await hmacSignature(`v1:${expiry}`, secret, cryptoApi));
  } catch {
    return false;
  }
}
