// YubiPet — Real WebAuthn, no server — vault v5
// Solo personal project, public WebAuthn only

export type StoredCred = { id: string; rawIdB64: string; createdAt: number; transports?: string[]; label?: string };

const VAULT_KEY = 'yubipet_vault_v5';
const LEGACY_KEYS = ['slasso_vault_v4','viking_vault_cred_v3','yubiguard_cred','slasso_vault_cred_v3','yubipet_vault_v4_old'];
const CHALLENGE_KEY = 'yubipet_challenge';

function buf2b64url(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let str = '';
  for (let i = 0; i < bytes.length; i++) str += String.fromCharCode(bytes[i]);
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/,'');
}
function b64url2buf(b64url: string): ArrayBuffer {
  let b64 = b64url.replace(/-/g,'+').replace(/_/g,'/');
  const pad = b64.length % 4; if (pad) b64 += '='.repeat(4-pad);
  const str = atob(b64);
  const buf = new ArrayBuffer(str.length);
  const bytes = new Uint8Array(buf);
  for (let i=0;i<str.length;i++) bytes[i]=str.charCodeAt(i);
  return buf;
}

export function isWebAuthnSupported(): {supported:boolean, details:string}{
  const hasCred = !!window.PublicKeyCredential;
  const hasNav = !!navigator.credentials;
  let details = '';
  if (!hasCred) details = 'Pet is napping — browser too old or not HTTPS. Use Chrome/Edge/Safari latest to wake her!';
  else details = 'Your pet is awake inside YubiKey — purring, ready! WebAuthn ready.';
  return { supported: hasCred && hasNav, details };
}

export async function detectPlatformAuthenticator(): Promise<boolean> {
  if (!window.PublicKeyCredential) return false;
  try {
    // @ts-ignore
    if (PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable) {
      return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    }
  } catch {}
  return false;
}

export async function detectConditionalMediation(): Promise<boolean> {
  if (!window.PublicKeyCredential) return false;
  try {
    // @ts-ignore
    if (PublicKeyCredential.isConditionalMediationAvailable) {
      return await PublicKeyCredential.isConditionalMediationAvailable();
    }
  } catch {}
  return false;
}

function randomChallenge(): Uint8Array {
  const c = new Uint8Array(32);
  crypto.getRandomValues(c);
  const b64 = buf2b64url(c.buffer);
  localStorage.setItem(CHALLENGE_KEY, b64);
  return c;
}

export function getStored(): StoredCred | null {
  try {
    for (const k of [VAULT_KEY, ...LEGACY_KEYS]){
      const s = localStorage.getItem(k);
      if (s) {
        const parsed = JSON.parse(s);
        if (k!==VAULT_KEY){
          localStorage.setItem(VAULT_KEY, JSON.stringify(parsed));
        }
        return parsed;
      }
    }
    return null;
  } catch { return null; }
}
export function saveStored(cred: StoredCred){ localStorage.setItem(VAULT_KEY, JSON.stringify(cred)); }
export function clearStored(){
  localStorage.removeItem(VAULT_KEY);
  LEGACY_KEYS.forEach(k=>localStorage.removeItem(k));
}

export async function registerCredential(username = 'yubipet-human'): Promise<{ok:boolean, cred?:StoredCred, error?:string, raw?: PublicKeyCredential}>{
  if (!window.PublicKeyCredential) return {ok:false, error:'Pet cannot wake here. Use Chrome/Edge/Safari latest + HTTPS (who-e.com)'};
  const challenge = randomChallenge();
  const userId = new Uint8Array(16); crypto.getRandomValues(userId);
  const host = location.hostname;
  const rpId = (host==='localhost' || host==='127.0.0.1') ? 'localhost' : host;
  const opts: PublicKeyCredentialCreationOptions = {
    challenge,
    rp: { name: 'YubiPet — Fana Longhouse 60.264N', id: rpId },
    user: { id: userId, name: username, displayName: "YubiPet's Human" },
    pubKeyCredParams: [{type:'public-key', alg:-7},{type:'public-key', alg:-257}],
    timeout: 60000,
    attestation: 'none',
    authenticatorSelection: {
      authenticatorAttachment: 'cross-platform' as AuthenticatorAttachment,
      residentKey: 'discouraged' as any,
      requireResidentKey: false,
      userVerification: 'preferred' as UserVerificationRequirement,
    },
  };
  try {
    const existing = getStored();
    if (existing) {
      (opts as any).excludeCredentials = [{ id: b64url2buf(existing.rawIdB64), type:'public-key', transports: existing.transports || ['usb','nfc','ble','internal'] }];
    }
    const cred = await navigator.credentials.create({ publicKey: opts }) as PublicKeyCredential | null;
    if (!cred) return {ok:false, error:'Pet rolled over and napped — did you cancel? Tap gold disc when it blinks!'};
    const rawId = (cred as any).rawId as ArrayBuffer;
    const rawIdB64 = buf2b64url(rawId);
    const stored: StoredCred = { id: rawIdB64, rawIdB64, createdAt: Date.now(), transports: (cred as any).response?.getTransports?.() || ['usb','nfc'], label: 'YubiPet' };
    saveStored(stored);
    return {ok:true, cred: stored, raw: cred };
  } catch (e:any) {
    let msg = e?.message || String(e);
    if (e?.name === 'NotAllowedError') msg = 'Pet heard boop, but you walked away — tap gold disc! She purrs when booped. ✨🐾';
    if (e?.name === 'InvalidStateError') msg = 'Pet already guards this home! Already sealed. Try Battle to play!';
    if (e?.name === 'NotSupportedError') msg = 'This browser does not know pets — try different browser or enable WebAuthn';
    if (e?.name === 'SecurityError') msg = 'Pet only appears on HTTPS or localhost — security spirits demand it.';
    return {ok:false, error: msg };
  }
}

export async function authenticateWithCredential(): Promise<{ok:boolean, error?:string, assertion?: any}>{
  const stored = getStored();
  if (!stored) return {ok:false, error:'No pet sealed yet — do Seal the Hoard first!'};
  if (!window.PublicKeyCredential) return {ok:false, error:'WebAuthn not supported'};
  const challenge = randomChallenge();
  const allowCred = [{ id: b64url2buf(stored.rawIdB64), type:'public-key' as const, transports: (stored.transports as any) || ['usb','nfc','ble','internal'] }];
  const opts: PublicKeyCredentialRequestOptions = {
    challenge,
    timeout: 60000,
    rpId: location.hostname === 'localhost' ? 'localhost' : location.hostname,
    allowCredentials: allowCred as any,
    userVerification: 'preferred' as UserVerificationRequirement,
  };
  try {
    const assert = await navigator.credentials.get({ publicKey: opts }) as PublicKeyCredential | null;
    if (!assert) return {ok:false, error:'Paw swat missed — no response'};
    return {ok:true, assertion: assert };
  } catch (e:any){
    let msg = e?.message || String(e);
    if (e?.name === 'NotAllowedError') msg = 'Tap denied / timeout — boop gold disc! 🔔🐾';
    return {ok:false, error: msg };
  }
}

export const b64utils = { buf2b64url, b64url2buf };

export const petTalks: string[] = [
  "Mrow? You used hunter2 again? Nap time 😾",
  "Purr-otection enabled ✨",
  "That link smelled fishy 🎣",
  "*paw swat* Phisher deleted! Treat? 🐟",
  "Gold disc = doorbell 🔔 boop me!",
  "Nine lives, two keys. You have one? Brave.",
  "I'm not lazy, I'm in low-power mode... zZz",
  "Feed me security, not passwords 😼",
  "Tap my house, I swat raiders. Simple 🐾",
  "Fish? I work for fish and honor ᛟ",
  "Your password entropy? Low. Treats needed? 🐟",
  "Who-e are you? Tap to prove! 😼",
];

export const raiderQuips = [
  "Give us your passwords! 🏴‍☠️",
  "We smelled hunter2! 🪓",
  "Your hoard has no pet! Easy loot!",
  "Password scrolls, give! 💰",
  "Phish? You mean free fish? 🎣 — you, before",
];

export const petSass = [
  "Mrow? Again? 😾",
  "Purr. Safe now. You're welcome.",
  "My house. My rules. *swat*",
  "That phishing stank like lutefisk 🚫🐟",
  "Boop disc = I protect. Deal?",
  "Two keys, nine lives. Math.",
];
