// YubiPet — Real WebAuthn per Yubico docs (https://developers.yubico.com/ + https://support.yubico.com/ + https://docs.yubico.com/)
// Maintains YubiKey connections properly via third-party webapp local vault tracking
// Solo personal project, no connection to Yubico/employer, public free-tier only

export type YubiPetCred = {
  id: string; // same as rawIdB64 short
  rawIdB64: string;
  rpId: string;
  rpName: string;
  userName: string; // "yubipet"
  nickname: string; // Yubico best practice: collect nickname BEFORE create()
  createdAt: number;
  lastUsedAt: number;
  transports?: string[]; // usb,nfc,ble,internal,hybrid
  alg: number; // -7 ES256 or -257 RS256
  residentKey: boolean; // discoverable = passkey, stored on YubiKey (25 max on YK5, 100 on Bio)
  userVerification: string; // preferred / required / discouraged
  aaguid?: string; // placeholder — attestation none can't get real aaguid, but we store unknown
  icon?: string; // emoji for UI
  credProps?: { rk?: boolean };
};

const VAULT_KEY = 'yubipet_vault_v1';
const LEGACY_SINGLE_KEYS = [
  'yubipet_vault_v5', 'yubipet_vault_v4_old',
  'yubipet_vault_v4', 'yubipet_vault_cred_v3',
  'viking_vault_cred_v3', 'yubiguard_cred'
];
const CHALLENGE_KEY = 'yubipet_last_challenge_v1';

// ---- b64url helpers ----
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
  const arr = new Uint8Array(buf);
  for (let i=0;i<str.length;i++) arr[i]=str.charCodeAt(i);
  return buf;
}
function randomBytes(len: number): Uint8Array {
  const a = new Uint8Array(len);
  crypto.getRandomValues(a);
  return a;
}

// ---- Probes per Yubico docs ----
export function isWebAuthnSupported(): { supported: boolean; details: string } {
  const hasPKC = typeof window !== 'undefined' && !!window.PublicKeyCredential;
  const hasCred = typeof navigator !== 'undefined' && !!navigator.credentials;
  const isSecure = typeof location !== 'undefined' ? (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1') : false;
  if (!hasPKC || !hasCred) return { supported: false, details: 'Browser too old for security pet — use latest Chrome/Edge/Safari/Firefox. Needs HTTPS (who-e.com has it).' };
  if (!isSecure) return { supported: false, details: 'WebAuthn needs HTTPS or localhost — who-e.com provides HTTPS automatically via Vercel.' };
  return { supported: true, details: 'WebAuthn ready — your YubiPet can live inside YubiKey! Touch gold disc to wake.' };
}

export async function detectExternalCTAP2(): Promise<boolean> {
  // https://developers.yubico.com/WebAuthn/ — YubiKeys expose CTAP2 as cross-platform
  try {
    // @ts-ignore
    if (window.PublicKeyCredential && typeof PublicKeyCredential.isExternalCTAP2SecurityKeySupported === 'function') {
      // @ts-ignore
      return await PublicKeyCredential.isExternalCTAP2SecurityKeySupported();
    }
  } catch {}
  // heuristic fallback: assume yes if WebAuthn exists (most desktops support CTAP2)
  return false;
}
export async function detectPlatformAuthenticator(): Promise<boolean> {
  try {
    // @ts-ignore
    if (PublicKeyCredential?.isUserVerifyingPlatformAuthenticatorAvailable) {
      // @ts-ignore
      return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    }
  } catch {}
  return false;
}
export async function detectConditionalMediation(): Promise<boolean> {
  try {
    // @ts-ignore
    if (PublicKeyCredential?.isConditionalMediationAvailable) {
      // @ts-ignore
      return await PublicKeyCredential.isConditionalMediationAvailable();
    }
  } catch {}
  return false;
}
export async function getPlatformInfo() {
  const [ext, plat, cond] = await Promise.all([
    detectExternalCTAP2(),
    detectPlatformAuthenticator(),
    detectConditionalMediation()
  ]);
  const wa = isWebAuthnSupported();
  return {
    webAuthn: wa,
    externalCTAP2: ext,
    platformAuth: plat,
    conditionalMediation: cond,
    rpId: (typeof location !== 'undefined' ? (location.hostname === 'localhost' || location.hostname === '127.0.0.1' ? 'localhost' : location.hostname) : 'who-e.com'),
    secureContext: typeof window !== 'undefined' ? window.isSecureContext : false
  };
}

// ---- Vault (yubipet_vault_v1 = array) ----
function migrateLegacySingleToArray(): YubiPetCred[] | null {
  for (const k of LEGACY_SINGLE_KEYS) {
    try {
      const raw = localStorage.getItem(k);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      // legacy single cred obj
      if (parsed && (parsed.rawIdB64 || parsed.id)) {
        const rawId = parsed.rawIdB64 || parsed.id;
        const cred: YubiPetCred = {
          id: rawId,
          rawIdB64: rawId,
          rpId: parsed.rpId || location.hostname,
          rpName: parsed.rpName || 'YubiPet — Who-e.com',
          userName: 'yubipet',
          nickname: parsed.label || parsed.nickname || 'My YubiKey',
          createdAt: parsed.createdAt || Date.now(),
          lastUsedAt: parsed.lastUsedAt || Date.now(),
          transports: parsed.transports || ['usb','nfc'],
          alg: -7,
          residentKey: !!parsed.residentKey,
          userVerification: 'preferred',
          aaguid: 'unknown-attestation-none'
        };
        // don't auto-migrate here, caller will save
        return [cred];
      }
      if (Array.isArray(parsed) && parsed.length && parsed[0].rawIdB64) {
        return parsed as YubiPetCred[];
      }
    } catch {}
  }
  return null;
}

export function getVault(): YubiPetCred[] {
  try {
    const raw = localStorage.getItem(VAULT_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) return arr as YubiPetCred[];
      // backwards compat: single object stored under same key early dev
      if (arr && arr.rawIdB64) return [arr as YubiPetCred];
    }
    const migrated = migrateLegacySingleToArray();
    if (migrated) {
      localStorage.setItem(VAULT_KEY, JSON.stringify(migrated));
      return migrated;
    }
    return [];
  } catch { return []; }
}
export function saveVault(vault: YubiPetCred[]) {
  localStorage.setItem(VAULT_KEY, JSON.stringify(vault));
}
export function clearVault() {
  localStorage.removeItem(VAULT_KEY);
  LEGACY_SINGLE_KEYS.forEach(k=>localStorage.removeItem(k));
}

// helpers for excludeCredentials & allowCredentials
function vaultToExcludeCredentials(vault: YubiPetCred[]): PublicKeyCredentialDescriptor[] {
  return vault.map(c => ({
    id: b64url2buf(c.rawIdB64),
    type: 'public-key' as const,
    transports: (c.transports as AuthenticatorTransport[]) || ['usb','nfc','ble','internal','hybrid'] as any
  }));
}

// legacy single-stored compat for old game.ts
export function getStored(): YubiPetCred | null {
  const v = getVault();
  return v.length ? v[v.length-1] : null;
}
export function saveStored(cred: YubiPetCred) {
  const v = getVault();
  const exists = v.findIndex(x=>x.rawIdB64===cred.rawIdB64);
  if (exists>=0) v[exists]=cred;
  else v.push(cred);
  saveVault(v);
}

// ---- Real register per Yubico WebAuthn checklist ----
// Docs refs:
// - https://developers.yubico.com/WebAuthn/ (registration flow, rp {id, name}, user {id, name, displayName}, challenge 32B, pubKeyCredParams -7:-257, authenticatorSelection, attestation, timeout, hints security-key, extensions credProps+minPinLength)
// - https://support.yubico.com/hc/en-us/articles/360016615919-Understanding-YubiKey-PINs (numeric-only PIN best practice, 8 attempts, 3 fails reinsert, ykman fido info)
// - YubiPet spec: collect nickname BEFORE create() per Yubico best practice
export async function registerCredential(
  nickname: string,
  optsIn: { residentKey?: 'discouraged'|'preferred'|'required', userVerification?: 'discouraged'|'preferred'|'required' } = {}
): Promise<{ ok: boolean; cred?: YubiPetCred; error?: string; raw?: PublicKeyCredential }> {
  if (typeof window === 'undefined' || !window.PublicKeyCredential) return { ok:false, error:'Browser does not support WebAuthn — use latest Chrome/Edge/Safari on HTTPS (who-e.com).' };

  const probe = isWebAuthnSupported();
  if (!probe.supported) return { ok:false, error: probe.details };

  const nicknameClean = (nickname || '').trim().slice(0,48) || 'My YubiKey';
  const residentReq = optsIn.residentKey || 'discouraged'; // default 2FA style, not passkey — YubiKeys: 25 max on YK5, 100 on Bio — use discouraged unless user opts into passkey
  const uv = optsIn.userVerification || (residentReq === 'required' ? 'required' : 'preferred');
  // Yubico docs:
  // Scenario 1 WebAuthn/FIDO2 => UV REQUIRED; Scenario 2 2nd factor => UV DISCOURAGED. We use preferred as balanced default, required when residentKey required (passwordless per spec precedence).

  const challengeBytes = randomBytes(32);
  const challenge = challengeBytes;
  try { localStorage.setItem(CHALLENGE_KEY, buf2b64url(challengeBytes.buffer)); } catch {}

  const userId = randomBytes(32);
  const hostname = location.hostname;
  const rpId = (hostname === 'localhost' || hostname === '127.0.0.1') ? 'localhost' : hostname; // rpId must equal effective domain or suffix — we use location.hostname so phishing fails
  const vault = getVault();

  const creationOptions: PublicKeyCredentialCreationOptions = {
    challenge,
    rp: {
      name: 'YubiPet — Who-e.com', // rpName per Yubico best practice human-readable
      id: rpId
    },
    user: {
      id: userId,
      name: 'yubipet', // Yubico best practice: stable account identifier, not email
      displayName: nicknameClean // user-visible nickname — collected BEFORE create() per docs
    },
    pubKeyCredParams: [
      { type: 'public-key', alg: -7 }, // ES256 — YubiKey default, most secure
      { type: 'public-key', alg: -257 } // RS256 — compatibility fallback per Yubico walkthrough
    ],
    excludeCredentials: vaultToExcludeCredentials(vault) as any, // prevent duplicate registration of same key
    authenticatorSelection: {
      authenticatorAttachment: 'cross-platform' as AuthenticatorAttachment, // YubiKeys are cross-platform
      residentKey: residentReq as any,
      requireResidentKey: residentReq === 'required',
      userVerification: uv as UserVerificationRequirement
    },
    attestation: 'none' as AttestationConveyancePreference, // privacy-preserving for third-party demo; Yubico docs says use direct + save raw for model inspection — we explain in Guide
    timeout: 60000,
    hints: ['security-key'] as any, // transport hint — guide user to insert security key
    extensions: {
      // @ts-ignore
      credProps: true, // tells if credential was created as resident
      // @ts-ignore
      minPinLength: true, // Yubico: get min PIN length policy
      // @ts-ignore
      hmacCreateSecret: false // don't need, but noted as CTAP extension per WebAuthn readiness checklist
    } as any
  };

  try {
    const cred = await navigator.credentials.create({ publicKey: creationOptions }) as PublicKeyCredential | null;
    if (!cred) return { ok:false, error:'No credential created — did you cancel? Tap gold disc on YubiKey when it blinks! 🔔' };

    const rawId = (cred as any).rawId as ArrayBuffer;
    const rawIdB64 = buf2b64url(rawId);
    const resp = (cred as any).response as AuthenticatorAttestationResponse;
    let transports: string[] = [];
    try { transports = (resp as any).getTransports?.() || []; } catch { transports = ['usb','nfc']; }
    if (!transports.length) transports = ['usb','nfc'];

    // Try to read extensions result
    let isResidentFromExt = false;
    try {
      // @ts-ignore
      const extResults = (cred as any).getClientExtensionResults?.() || {};
      if (extResults.credProps?.rk) isResidentFromExt = true;
    } catch {}

    const yCred: YubiPetCred = {
      id: rawIdB64,
      rawIdB64,
      rpId,
      rpName: 'YubiPet — Who-e.com',
      userName: 'yubipet',
      nickname: nicknameClean,
      createdAt: Date.now(),
      lastUsedAt: Date.now(),
      transports,
      alg: -7,
      residentKey: residentReq === 'required' || isResidentFromExt,
      userVerification: uv,
      aaguid: 'none-attestation-privacy', // would be real if attestation:direct per Yubico checklist
      icon: residentReq === 'required' ? 'ᛟ' : '🐾',
      credProps: { rk: isResidentFromExt }
    };

    const newVault = [...vault];
    const existingIdx = newVault.findIndex(c=>c.rawIdB64===rawIdB64);
    if (existingIdx>=0) newVault[existingIdx]=yCred;
    else newVault.push(yCred);
    saveVault(newVault);

    return { ok:true, cred: yCred, raw: cred };
  } catch (e:any) {
    let msg = e?.message || String(e);
    const name = e?.name || '';
    // Human-friendly per Yubico PIN docs: 3 fails needs reinsert, 8 blocks
    if (name === 'NotAllowedError') msg = 'Tap canceled or timed out — touch gold disc 🟡 when it blinks! If you typed PIN wrong 3 times, remove and reinsert YubiKey (reboots it). 8 wrong PINs blocks FIDO2 → needs reset (ykman fido reset) — will unregister from ALL sites! Check https://www.yubico.com/works-with-yubikey/catalog/ first.';
    else if (name === 'InvalidStateError') msg = 'This YubiKey already guards this home — already sealed! Try BATTLE to test it, or use a different nickname. (excludeCredentials prevented duplicate).';
    else if (name === 'NotSupportedError') msg = 'Authenticator not supported — try Chrome/Edge latest. YubiKey needs FIDO2 enabled (Yubico Authenticator → Toggle applications).';
    else if (name === 'SecurityError') msg = 'Security error — WebAuthn requires HTTPS or localhost. who-e.com is HTTPS, so if on custom host, check protocol.';
    else if (name === 'AbortError') msg = 'Aborted — try again, tap disc firmly.';
    return { ok:false, error: msg };
  }
}

export async function authenticateWithCredential(
  credentialIdB64?: string,
  optsIn: { userVerification?: 'discouraged'|'preferred'|'required' } = {}
): Promise<{ ok: boolean; error?: string; assertion?: PublicKeyCredential; cred?: YubiPetCred }> {
  const vault = getVault();
  if (!vault.length) return { ok:false, error:'No YubiPet sealed yet — do SEAL first! (real create())' };

  const chosen = credentialIdB64 ? vault.find(c=>c.rawIdB64===credentialIdB64) : vault[vault.length-1];
  if (!chosen) return { ok:false, error:'Credential not found in vault — maybe deleted? Import backup JSON.' };

  const challenge = randomBytes(32);
  try { localStorage.setItem(CHALLENGE_KEY, buf2b64url(challenge.buffer)); } catch {}

  const allowCredentials = (credentialIdB64 ? [chosen] : vault).map(c=>({
    id: b64url2buf(c.rawIdB64),
    type: 'public-key' as const,
    transports: (c.transports as AuthenticatorTransport[]) || ['usb','nfc','ble','internal','hybrid'] as any
  }));

  const requestOptions: PublicKeyCredentialRequestOptions = {
    challenge,
    timeout: 60000,
    rpId: location.hostname === 'localhost' || location.hostname === '127.0.0.1' ? 'localhost' : location.hostname,
    allowCredentials: allowCredentials as any,
    userVerification: (optsIn.userVerification || 'preferred') as UserVerificationRequirement,
    hints: ['security-key'] as any
  };

  try {
    const assertion = await navigator.credentials.get({ publicKey: requestOptions }) as PublicKeyCredential | null;
    if (!assertion) return { ok:false, error:'No response — paw swat missed.' };
    // update lastUsedAt
    const now = Date.now();
    const newVault = vault.map(c=> c.rawIdB64===chosen.rawIdB64 ? { ...c, lastUsedAt: now } : c);
    saveVault(newVault);
    return { ok:true, assertion, cred: { ...chosen, lastUsedAt: now } };
  } catch (e:any){
    let msg = e?.message || String(e);
    const name = e?.name || '';
    if (name === 'NotAllowedError') msg = 'Tap denied or timed out — touch gold disc! If PIN prompt fails 3x → reinsert YubiKey. 8 fails → blocked! Check retries in Yubico Authenticator or `ykman fido info`.';
    return { ok:false, error: msg };
  }
}

export const b64utils = { buf2b64url, b64url2buf, randomBytes };

export const petTalks: string[] = [
  "Mrow? That password again? I'm napping 😾",
  "Purr-otection enabled — real WebAuthn inside me ✨",
  "Gold disc = doorbell 🔔 boop when it blinks!",
  "Smelled phishing from Fana — *swat* gone 🎣",
  "Check `ykman fido info` for PIN retries — I can't read it via Web API!",
  "Resident keys: YK5 holds 25, Bio 100. Non-resident = unlimited. I track locally.",
  "Who-e.com uses rpId = hostname — so evil-login.com can't use my cred. That's the whole trick.",
  "PIN tip: numeric-only — WebAuthn clients only require alphanumeric. Best for UX per Yubico.",
  "3 wrong PINs → reinsert. 8 → blocked → `ykman fido reset` wipes ALL sites. Check catalog first!",
  "Attestation none = privacy. Direct = you can see my model (AAGUID). We use none here.",
  "Nine lives, two keys. Got second key? Brave hooman 👑",
  "Feed me GitHub, not passwords. Go seal 🐟",
  "FIDO2 reset warning: Google, GitHub etc affected if they used FIDO U2F/FIDO2. Not TOTP.",
  "alwaysUv — if True, ignores RP UV discouraged. FIPS wants it always."
];

export const raiderQuips = [
  "Give us passwords! 🏴‍☠️ we smell hunter2!",
  "No YubiKey? Easy loot!",
  "Phish? Totally legit fish market! 🎣 — you before",
  "Your hoard unguarded — 80% breaches stolen creds!",
  "Password reuse? My favorite!",
  "Mmm, SMS 2FA — drafty house 🏚️"
];
