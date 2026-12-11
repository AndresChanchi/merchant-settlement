const ISSUER = "https://accounts.google.com";
const JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs";
const DOMAIN = "merchant-settlement:openid-jwks:v1\n";
const MAX_KEYS = 8;
const MAX_TTL_SECONDS = 3600;
const MAX_RESPONSE_BYTES = 32768;

function requireValue(ok, message) { if (!ok) throw new Error(message); }
function ascii(text) {
  requireValue(typeof text === "string" && /^[\x20-\x7e\n]*$/.test(text), "non-ASCII field");
  return Uint8Array.from(text, c => c.charCodeAt(0));
}
function fromHex(text, length) {
  requireValue(typeof text === "string" && text.length === 2 * length && !/[^0-9a-f]/.test(text), "invalid hex");
  return Uint8Array.from({length}, (_, i) => parseInt(text.slice(i*2, i*2+2), 16));
}
function concat(parts) {
  const result = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let offset = 0;
  for (const part of parts) { result.set(part, offset); offset += part.length; }
  return result;
}
function u64(value) {
  requireValue(Number.isSafeInteger(value) && value >= 0, "invalid timestamp");
  let n = BigInt(value);
  const bytes = new Uint8Array(8);
  for (let i=7; i>=0; i--) { bytes[i] = Number(n & 255n); n >>= 8n; }
  return bytes;
}
function decodeBase64url(value) {
  requireValue(typeof value === "string" && value.length > 0 && !/[^A-Za-z0-9_-]/.test(value), "invalid base64url");
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  requireValue(value.length % 4 !== 1, "invalid base64url length");
  const output = [];
  let acc = 0, bits = 0;
  for (const ch of value) {
    acc = (acc << 6) | alphabet.indexOf(ch); bits += 6;
    if (bits >= 8) { bits -= 8; output.push((acc >> bits) & 255); acc &= (1 << bits) - 1; }
  }
  requireValue(acc === 0, "noncanonical base64url");
  return Uint8Array.from(output);
}
function normalize(jwks, hash) {
  requireValue(jwks && Array.isArray(jwks.keys) && jwks.keys.length > 0 && jwks.keys.length <= MAX_KEYS, "invalid key count");
  const keys = jwks.keys.map(k => {
    requireValue(k && k.kty === "RSA" && k.alg === "RS256" && k.use === "sig" && k.e === "AQAB", "unsupported JWK");
    requireValue(typeof k.kid === "string" && k.kid.length >= 1 && k.kid.length <= 128 && !/[^A-Za-z0-9_-]/.test(k.kid), "invalid kid");
    requireValue(typeof k.n === "string" && k.n.length === 342, "invalid RSA modulus encoding");
    const modulus = decodeBase64url(k.n);
    requireValue(modulus.length === 256 && modulus[0] >= 128 && (modulus[255] & 1) === 1, "invalid RSA-2048 modulus");
    return { kidHash: hash(ascii(k.kid)), modulusHash: hash(modulus) };
  }).sort((a,b) => a.kidHash < b.kidHash ? -1 : a.kidHash > b.kidHash ? 1 : 0);
  requireValue(keys.every((k,i) => i === 0 || keys[i-1].kidHash !== k.kidHash), "duplicate kid");
  return keys;
}
function encodeSnapshot(snapshot) {
  const { deployment, observedAt, expiresAt, keys } = snapshot;
  requireValue(Number.isSafeInteger(observedAt) && observedAt >= 0 && Number.isSafeInteger(expiresAt) && expiresAt > observedAt && expiresAt-observedAt <= MAX_TTL_SECONDS*1000, "invalid freshness");
  requireValue(Array.isArray(keys) && keys.length >= 1 && keys.length <= MAX_KEYS, "invalid key count");
  requireValue(keys.every((k,i) => i === 0 || keys[i-1].kidHash < k.kidHash), "unordered or duplicate key");
  return concat([ascii(DOMAIN), fromHex(deployment,32), u64(observedAt), u64(expiresAt), Uint8Array.of(keys.length), ...keys.flatMap(k => [fromHex(k.kidHash,32), fromHex(k.modulusHash,32)])]);
}
function ttl(cacheControl, age) {
  requireValue(typeof cacheControl === "string" && !/(?:^|,)\s*(?:no-cache|no-store)(?:\s*,|$)/i.test(cacheControl), "uncacheable JWKS");
  const matches = [...cacheControl.matchAll(/(?:^|,)\s*max-age=(\d+)\s*(?=,|$)/gi)];
  requireValue(matches.length === 1, "missing or ambiguous max-age");
  requireValue(age === null || /^\d+$/.test(age), "invalid Age");
  const remaining = Number(matches[0][1]) - Number(age || 0);
  requireValue(Number.isSafeInteger(remaining) && remaining > 0, "stale JWKS");
  return Math.min(remaining, MAX_TTL_SECONDS);
}
async function main(params) {
  const deployment = params?.deployment;
  fromHex(deployment,32);
  const response = await fetch(JWKS_URL, {redirect:"error"});
  requireValue(response.ok, "JWKS HTTP failure");
  const observedAt = Date.now();
  const expiresAt = observedAt + ttl(response.headers.get("cache-control"), response.headers.get("age"))*1000;
  const body = await response.text();
  requireValue(body.length <= MAX_RESPONSE_BYTES, "oversized JWKS response");
  const hash = bytes => ethers.utils.sha256(bytes).slice(2);
  const keys = normalize(JSON.parse(body), hash);
  const snapshot = {deployment, observedAt, expiresAt, keys};
  const payload = encodeSnapshot(snapshot);
  const digest = ethers.utils.sha256(payload);
  const signingKey = new ethers.utils.SigningKey(await Lit.Actions.getLitActionPrivateKey());
  const signed = signingKey.signDigest(digest);
  return {issuer: ISSUER, snapshot, payload: ethers.utils.hexlify(payload).slice(2), digest: digest.slice(2), signature: signed.r.slice(2)+signed.s.slice(2), publicKey: signingKey.compressedPublicKey.slice(2)};
}
