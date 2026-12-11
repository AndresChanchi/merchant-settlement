import { readFileSync } from 'node:fs';
import { createHash, createPublicKey, ECDH, verify } from 'node:crypto';
import { runInNewContext } from 'node:vm';

const code = readFileSync(new URL('./action.js', import.meta.url), 'utf8');
const api = runInNewContext(code + '\n({encodeSnapshot})');
const { LIT_USAGE_API_KEY, LIT_EXPECTED_PUBLIC_KEY, ORACLE_DEPLOYMENT } = process.env;
const bootstrap = process.argv.includes('--bootstrap');
if (!LIT_USAGE_API_KEY || !/^[0-9a-f]{64}$/.test(ORACLE_DEPLOYMENT ?? '')) throw new Error('Set operator key and 32-byte deployment ID');
if (!bootstrap && !/^(02|03)[0-9a-f]{64}$/.test(LIT_EXPECTED_PUBLIC_KEY ?? '')) throw new Error('Pin the approved oracle public key before execution');
const res = await fetch('https://api2.chipotle.litprotocol.com/core/v1/lit_action', {
  method:'POST', headers:{'Content-Type':'application/json','X-Api-Key':LIT_USAGE_API_KEY},
  body:JSON.stringify({code,js_params:{deployment:ORACLE_DEPLOYMENT}}),
  signal:AbortSignal.timeout(120000),
});
if (!res.ok) throw new Error(`Lit HTTP ${res.status}`);
const data = await res.json();
if (data.has_error || !data.response) throw new Error('Lit Action did not succeed');
const out = typeof data.response === 'string' ? JSON.parse(data.response) : data.response;
if (out.issuer !== 'https://accounts.google.com' || out.snapshot.deployment !== ORACLE_DEPLOYMENT) throw new Error('Wrong issuer/deployment');
if (!/^(02|03)[0-9a-f]{64}$/.test(out.publicKey) || !/^[0-9a-f]{128}$/.test(out.signature)) throw new Error('Invalid signature format');
if (LIT_EXPECTED_PUBLIC_KEY && out.publicKey !== LIT_EXPECTED_PUBLIC_KEY) throw new Error('Oracle key mismatch');
const payload = Buffer.from(api.encodeSnapshot(out.snapshot));
const digest = createHash('sha256').update(payload).digest('hex');
if (payload.toString('hex') !== out.payload || digest !== out.digest) throw new Error('Payload/digest mismatch');
const now=Date.now();
if (out.snapshot.observedAt > now+30000 || out.snapshot.expiresAt <= now) throw new Error('Expired or future observation');
const point = ECDH.convertKey(Buffer.from(out.publicKey,'hex'),'secp256k1',undefined,undefined,'uncompressed');
const publicKey=createPublicKey({key:{kty:'EC',crv:'secp256k1',x:point.subarray(1,33).toString('base64url'),y:point.subarray(33,65).toString('base64url')},format:'jwk'});
if (!verify('sha256',payload,{key:publicKey,dsaEncoding:'ieee-p1363'},Buffer.from(out.signature,'hex'))) throw new Error('Invalid oracle signature');
if (bootstrap) console.error('BOOTSTRAP ONLY: self-consistency is verified; independently authorize the action identity/public key before trusting it on-chain.');
console.log(JSON.stringify({status:bootstrap?'bootstrap-unpinned':'signature-verified',...out},null,2));
