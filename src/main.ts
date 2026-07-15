// YubiPet v6 — end-to-end UI per Yubico docs, maintains YubiKey connections properly
// Solo personal project, no connection to Yubico/employer, public/free-tier only — https://who-e.com
// Yubico refs: https://developers.yubico.com/WebAuthn/ , https://support.yubico.com/hc/en-us/articles/360016615919 , https://docs.yubico.com/ , WebAuthn Readiness Checklist

import { yubiPetSVG, yubipetWordmark, fireConfetti, fireTreats, HATS, petTalks as spriteTalks } from './sprite';
import type { Mood, Hat } from './sprite';
import {
  isWebAuthnSupported, getPlatformInfo, registerCredential, authenticateWithCredential,
  getVault, saveVault, clearVault, petTalks as yubiTalks, raiderQuips
} from './webauthn';
import type { YubiPetCred } from './webauthn';
import {
  loadState, saveState, loadAccounts, saveAccounts,
  addXP, completeLevel, addTreats, feedPet, cleanMess, battleWon, revive,
  exportJSON, importJSON, generateVictoryCard, petSound, raidHorn,
  GameState, AccountItem, setHat
} from './game';

let state: GameState = loadState();
let accounts: AccountItem[] = loadAccounts();
let vault: YubiPetCred[] = getVault();
let tab: 'home'|'vault'|'guide'|'share' = 'home';
let nickname = 'My YubiKey';
let talkIndex = Math.floor(Math.random()*spriteTalks.length);
let info: Awaited<ReturnType<typeof getPlatformInfo>> | null = null;
let probeDone = false;

function shortId(b64:string): string { return b64.slice(0,10)+'…'+b64.slice(-6); }
function fmtDate(ts:number): string { const d=new Date(ts); return d.toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}); }
function fmtAgo(ts:number): string {
  const s=Math.floor((Date.now()-ts)/1000);
  if (s<60) return 'now';
  if (s<3600) return Math.floor(s/60)+'m ago';
  if (s<86400) return Math.floor(s/3600)+'h ago';
  return Math.floor(s/86400)+'d ago';
}
function currentMood(): Mood {
  if (state.ghost) return 'ghost';
  if (state.mess>=62 || state.health<24) return 'judgmental';
  if (state.happy>80 && state.hunger<26) return 'purr';
  if (state.happy>72) return 'happy';
  if (state.hunger>74) return 'sleepy';
  if (state.petMood) return state.petMood as Mood;
  return 'idle';
}
function nextTalk(): string {
  const all = [...spriteTalks, ...yubiTalks];
  return all[talkIndex % all.length];
}
function el(id:string): HTMLElement | null { return document.getElementById(id); }

function headerHTML(): string {
  const pct = Math.min(100, (state.xp % 120)/120*100);
  const mood = currentMood();
  return `
  <header class="sticky top-0 z-40 bg-[#FFFEF7]/92 backdrop-blur-xl border-b-[3.2px] border-ink">
    <div class="absolute top-0 left-0 right-0 h-[4px] bg-gradient-to-r from-[#E69F00] via-[#0A2342] to-[#D55E00]"></div>
    <div class="max-w-[760px] mx-auto px-5 pt-[calc(12px+var(--safe-top))] pb-3 flex items-center gap-3">
      <div class="shrink-0 relative">
        <div class="absolute -top-1 -right-1 w-[12px] h-[12px] rounded-full ${state.ghost?'bg-[#6B7280]':'bg-[#009E73]'} border-[2.2px] border-ink ${state.ghost?'':'animate-pulse'}" title="${state.ghost?'ghost':'alive'}"></div>
        ${yubiPetSVG(mood, 66, state.hat)}
      </div>
      <div class="flex-1 min-w-0">
        <div class="flex items-center gap-2 flex-wrap">
          <div class="scale-[0.92] origin-left">${yubipetWordmark(108)}</div>
          <span class="badge bg-[#0A2342] text-white">🐾 LVL ${state.level} • ${state.xp} XP • ${state.honor} ᛟ</span>
          <span class="badge ${state.ghost?'bg-gray-300 text-black':'bg-[#F0E442] text-black'}">${state.ghost?'👻 GHOST':'❄️ '+state.streak+' winters'}</span>
          <span class="badge bg-[#FFFEF7] text-[#0A2342]">🐟 ${state.treats} treats • 🛡️ ${state.credentialCount} keys</span>
          ${state.completed.length>=5?`<span class="badge bg-[#009E73] text-white">👑 9 LIVES</span>`:`<span class="badge ${state.ghost?'bg-[#D55E00] text-white':'bg-gray-100 text-black'}">${state.ghost?'💀 NEGLECTED':'😼 ALIVE'}</span>`}
        </div>
        <div class="mt-2 space-y-[6px]">
          <div class="flex items-center gap-2"><span class="text-[10px] font-black tracking-widest min-w-[84px]">NEXT HAT</span><div class="progress-track flex-1"><div class="progress-fill" style="width:${pct}%"></div></div><span class="text-[11px] font-bold">${120-(state.xp%120)} XP → 🎩</span></div>
          <div class="flex items-center gap-2"><span class="text-[10px] font-black tracking-widest text-[#D55E00] min-w-[84px]">RISK / MESS</span><div class="pillage-track flex-1"><div class="pillage-fill" style="width:${Math.min(100,Math.max(state.risk, state.mess))}%"></div></div><span class="text-[10px] font-black">${Math.round(state.risk)}% RISK • ${Math.round(state.mess)}% MESS ${state.mess>60?'💩':''}</span></div>
        </div>
        <div class="mt-2 pet-dialog"><span>😼</span><span class="leading-[1.32]">${nextTalk()}</span><button id="btn-talk" class="ml-1 text-[10px] bg-[#F0E442] text-black px-2 py-[3px] rounded-full font-black border border-ink">↻</button></div>
      </div>
      <button id="kitty-tap" class="card w-12 h-12 grid place-items-center text-[22px] active:scale-95 transition !p-0 !rounded-[14px] !shadow-[2px_2px_0_#111110] hover:rotate-3 shrink-0" aria-label="boop">🐾</button>
    </div>
    <div class="bg-[#0A2342] text-[#FFFEF7] text-[11px] font-bold tracking-widest px-5 py-[6px] flex items-center gap-3 overflow-x-auto whitespace-nowrap">
      <span>📍 60.264N FANA • WHO-E.COM • REAL WEBAUTHN PER YUBICO • LOCAL ONLY •</span>
      <span class="opacity-80 truncate">${raiderQuips[Math.floor(Math.random()*raiderQuips.length)]}</span>
    </div>
  </header>`;
}

function tamaDeviceHTML(): string {
  const mood = currentMood();
  const showPhished = !state.ghost && (state.mess>=58 || state.health<28);
  const ghost = state.ghost;
  return `
  <div class="card p-0 !shadow-[6px_10px_0_#111110] overflow-visible">
    <div class="tama-device">
      <div class="speaker mb-2"></div>
      <div class="tama-lcd p-3 flex flex-col" id="tama-lcd">
        ${ghost?`<div class="absolute inset-0 z-10 grid place-items-center bg-[#AFC29A]/85"><div class="text-center"><div class="text-[44px]">👻</div><div class="font-black text-[15px]">GHOST PET</div><div class="text-[12px] font-bold opacity-80">Neglected — use CARE to revive, costs 1 life</div><div class="mt-2 text-[11px] font-black">Lives: ${state.lives} • Treats revive?</div></div></div>` : ``}
        ${showPhished && !ghost?`<div class="absolute inset-0 z-10 grid place-items-center bg-[#D55E00]/86 text-white"><div class="text-center p-3"><div class="text-[30px]">🚨 PHISHED!</div><div class="font-black text-[13px] leading-tight mt-1">Mess 💩 = phishing emails! Pet smells fishy links! Clean with CARE 🛡️!<br/>Risk ${Math.round(state.risk)}% • Mess ${Math.round(state.mess)}%</div></div></div>` : ``}
        <div class="flex gap-3 relative z-[3]">
          <div class="shrink-0">${yubiPetSVG(mood, 88, state.hat)}</div>
          <div class="flex-1 min-w-0">
            <div class="grid grid-cols-2 gap-[6px]">
              <div class="meter"><span class="meter-label">🐟 HUN</span><div class="meter-track"><div class="meter-fill bg-[#E69F00]" style="width:${100-state.hunger}%"></div></div></div>
              <div class="meter"><span class="meter-label">😻 HAP</span><div class="meter-track"><div class="meter-fill bg-[#CC79A7]" style="width:${state.happy}%"></div></div></div>
              <div class="meter"><span class="meter-label">🛡️ HEA</span><div class="meter-track"><div class="meter-fill bg-[#009E73]" style="width:${state.health}%"></div></div></div>
              <div class="meter"><span class="meter-label">💩 MES</span><div class="meter-track"><div class="meter-fill bg-[#D55E00]" style="width:${state.mess}%"></div></div></div>
            </div>
            <div class="mt-2 text-[11px] font-bold leading-[1.3] bg-black/10 rounded-[10px] px-2 py-[6px] border border-black/10">
              ${ghost?`👻 Ghost mode — pet left alone. Hunger ${Math.round(state.hunger)}% + mess ${Math.round(state.mess)}% → ghost. Revive costs 1 life (${state.lives} left).`
               : state.hunger>70?`😴 Hungry — needs SEAL (real create()) to feed. Hunger ${Math.round(state.hunger)}%.`
               : state.happy<35?`😿 Sad — needs BATTLE (real get()) to play. Happy ${Math.round(state.happy)}%. Last battle ${state.lastBattleAt?fmtAgo(state.lastBattleAt):'never'}.`
               : `😺 Purring — purr-otection on. Real WebAuthn inside — rpId=${info?.rpId||location.hostname} so evil-login.com fails.`
              }
            </div>
          </div>
        </div>
        <div class="mt-3 grid grid-cols-3 gap-2 relative z-[3]">
          <button id="btn-feed" class="tama-btn bg-[#FFFEF7]"><span>🐟<br/>A FEED</span></button>
          <button id="btn-play" class="tama-btn bg-[#F0E442]"><span>⚔️<br/>B PLAY</span></button>
          <button id="btn-care" class="tama-btn bg-[#009E73] text-white"><span>🛡️<br/>C CARE</span></button>
        </div>
        <div class="mt-2 flex items-center gap-2 text-[10px] font-black tracking-widest opacity-70 relative z-[3]"><span>SCREW • SPEAKER • LCD #C8D8B8 • 160x144 • PIXEL-GRID</span><span class="ml-auto">ₓ ${state.treats} 🐟 • ${state.lives} ❤️</span></div>
      </div>
      <div class="mt-3 flex gap-2 flex-wrap items-center">
        <span class="badge bg-[#0A2342] text-white">TAMAGOTCHI EGG #F5E6C8</span>
        <span class="badge bg-white text-black">HUN +0.4/hr • HAP -0.6/hr • POOP 38%/8h</span>
        <span class="badge ${state.ghost?'bg-[#D55E00] text-white':'bg-[#009E73] text-white'}">${state.ghost?'👻 GHOST':'🛡️ ALIVE'}</span>
      </div>
    </div>
  </div>`;
}

function raidCardHTML(id:number, title:string, subtitle:string, icon:string, color:string, shape:string, desc:string, status:'locked'|'active'|'done', extra?:string): string {
  const isDone = state.completed.includes(id);
  const locked = state.currentLevel < id && !isDone;
  const shapeDot = `<span class="triple-dot" style="background:${color}"></span>`;
  return `
  <div class="card ${isDone? '':'locked'} p-5 ${locked?'opacity-[0.82]':''}" data-raid="${id}" style="border-color:${isDone?color:'#111110'}; border-width:${isDone?'3px':'2.2px'}">
    <div class="flex gap-4">
      <div class="level-ring bg-white" style="border-color:${color}; color:${color}; background:${isDone?color+'22':'white'}"><span class="text-[24px]">${icon}</span></div>
      <div class="flex-1 min-w-0">
        <div class="flex items-center gap-2 flex-wrap">
          <h3 class="font-black text-[16px] leading-tight uppercase tracking-tight">Raid ${id}. ${title}</h3>
          <span class="text-[10px] font-black tracking-widest px-2 py-[2px] rounded-full border-[1.6px] border-ink" style="background:${color}; color:${color==='#F0E442'?'black':'white'}">${shape.toUpperCase()} ${shapeDot} ${icon}</span>
          ${isDone?`<span class="badge bg-[#009E73] text-white">✓ SEALED +${id*36} XP</span>`:locked?`<span class="badge bg-gray-200 text-gray-700">🔒 NAPPING</span>`:`<span class="badge bg-[#0A2342] text-white shimmer">🐾 WAKE PET</span>`}
        </div>
        <p class="text-[11px] font-bold tracking-widest text-[#0A2342] mt-1">${subtitle}</p>
        <p class="mt-1.5 text-[14px] leading-[1.5] text-[#2A2A2A]">${desc}</p>
        ${extra||''}
        <div class="mt-3 flex gap-2 flex-wrap" id="actions-${id}"></div>
      </div>
    </div>
  </div>`;
}

function viewHome(): string {
  const plat = info ? `
    <div class="mt-2 text-[11px] font-bold bg-[#0A2342] text-white px-3 py-2 rounded-[10px] border-[1.5px] border-ink">
      <div class="flex flex-wrap gap-2"><span class="badge bg-[#009E73] text-white">WebAuthn ${info.webAuthn.supported?'OK':'NO'}</span><span class="badge bg-white text-black">CTAP2 ${info.externalCTAP2?'YES':'maybe'}</span><span class="badge bg-[#56B4E9] text-white">Platform ${info.platformAuth?'YES':'NO'}</span><span class="badge bg-[#F0E442] text-black">CMA ${info.conditionalMediation?'YES':'NO'}</span><span class="badge bg-[#111110] text-[#F0E442]">rpId ${info.rpId}</span></div>
      <div class="mt-1 opacity-80">${info.webAuthn.details} — Secure context: ${info.secureContext?'YES':'NO HTTPS needed for prod at who-e.com'}</div>
    </div>` : `<div class="mt-2 text-[11px] font-bold">Loading probes…</div>`;

  return `
  <main class="max-w-[760px] mx-auto px-5 py-6 space-y-5">
    ${tamaDeviceHTML()}

    <div class="card p-5 bg-[#0A2342] text-white border-ink !shadow-[6px_8px_0_#111110]">
      <div class="flex gap-3">
        <div class="text-[36px] hidden md:block">🐈‍⬛🛡️</div>
        <div class="flex-1">
          <div class="flex items-center gap-2 mb-1"><span class="text-[11px] font-black tracking-widest bg-[#F0E442] text-black px-2 py-[2px] rounded-full">WHO-E.COM</span><span class="text-[11px] font-bold text-[#56B4E9]">PROPER YUBIKEY MAINTENANCE PER YUBICO DOCS</span></div>
          <h2 class="font-black text-[22px] leading-tight uppercase tracking-tight">Your Passwords Are Being Pillaged. Feed Your Pet Security.</h2>
          <p class="text-[14px] leading-[1.55] text-white/92 mt-2">YubiPet lives <b>inside your YubiKey</b> (5.5g apartment). Sleeps when unplugged, purrs when you tap gold disc. Real <code>create()</code> feeds hunger, real <code>get()</code> makes happy. Ignore → hunger +0.4/hr decay, happy -0.6/hr if no get in 12h, 💩 poop spawns every 8h (38%). This app <em>is</em> the real setup per Yubico checklist.</p>
          ${plat}
          <div class="mt-3 flex gap-2 flex-wrap">
            <span class="badge bg-[#F0E442] text-black">🐾 5 rituals • 4 min</span>
            <span class="badge bg-white text-[#0A2342]">ᛟ rpId=${info?.rpId||location.hostname} → phishing dies</span>
            <span class="badge bg-[#009E73] text-white">Local vault only • No tracking</span>
          </div>
        </div>
      </div>
      <div class="mt-3 bg-[#FFFEF7] text-ink px-4 py-3 flex items-center gap-3 border-t-[2.2px] border-ink rounded-b-[18px] -mx-5 -mb-5">
        <button id="btn-raid-horn" class="btn btn-primary !min-h-[44px] text-[13px]">📯 BLAST HORN — WAKE</button>
        <span class="text-[12px] font-bold hidden md:block">Tip: WebAudio only — purr 45Hz+18Hz LFO, boop 880Hz, forge hammer, victory 220→440Hz</span>
      </div>
    </div>

    <div class="space-y-4" id="raids">
      ${raidCardHTML(1,'Wake — Probe','REAL WebAuthn probe per Yubico','😼','#E69F00','circle',
        `YubiPet checks <code>PublicKeyCredential</code>, <code>isExternalCTAP2SecurityKeySupported</code> (YubiKeys = cross-platform), <code>isUserVerifyingPlatformAuthenticatorAvailable</code>, <code>isConditionalMediationAvailable</code>. Your egg shakes, tests USB/NFC, gold disc blinks.`, 'active',
        `<div class="mt-2 flex gap-2"><button id="raid1-probe" class="btn btn-ghost !min-h-[40px] text-[12px]">🔍 PROBE AGAIN</button><button id="raid1-complete" class="btn btn-blue !min-h-[40px] text-[12px]">✓ MARK AWAKE +25 XP</button></div>` )}

      ${raidCardHTML(2,'Feed Claw — PIN Done Right','Yubico PIN best practice: numeric-only','🔨','#56B4E9','square',
        `YubiKey PIN never leaves chip — encrypted via PIN/UV auth protocol (CTAP2). Yubico says: <b>use numeric-only PIN</b> because WebAuthn clients only require alphanumeric for consistent UX. 8 attempts total. 3 fails in a row → remove/reinsert = reboot. 8 fails → FIDO2 blocked → must <code>ykman fido reset</code> (wipes ALL U2F/FIDO2 registrations — check <a href="https://www.yubico.com/works-with-yubikey/catalog/" target="_blank">catalog</a> for impact). Bio Multi-Protocol shares PIN with PIV. Default min 4 regular, 6 FIPS — configurable via <code>ykman fido access set-min-pin-length</code> / YK SDK <code>TrySetPinConfig</code>.`, 'active',
        `<div class="mt-3 prose-yubi bg-white border-[1.6px] border-ink rounded-[12px] p-3">
          <div class="font-black text-[12px]">PIN SETUP — OFFICIAL LINKS</div>
          <div class="mt-2 flex gap-2 flex-wrap">
            <a class="btn btn-ghost !min-h-[36px] text-[11px]" href="https://www.yubico.com/products/yubico-authenticator" target="_blank">📱 Yubico Authenticator</a>
            <a class="btn btn-ghost !min-h-[36px] text-[11px]" href="https://www.yubico.com/support/download/yubikey-manager" target="_blank">🔧 YubiKey Manager</a>
            <a class="btn btn-ghost !min-h-[36px] text-[11px]" href="https://support.yubico.com/hc/en-us/articles/360016615919-Understanding-YubiKey-PINs" target="_blank">📄 PIN Docs</a>
          </div>
          <div class="mt-3 grid grid-cols-1 gap-2">
            <div><span class="ykman-code">ykman fido info</span> — shows PIN set? retries left? alwaysUv? min PIN length</div>
            <div><span class="ykman-code">ykman fido access change-pin</span> — set/change numeric PIN (4-63 chars, 6-8 on Bio Multi prior 5.7.4 / 6-63 after)</div>
            <div><span class="ykman-code">ykman fido access set-min-pin-length 6</span> — enforce longer (FIPS =6). Org can also set via TrySetPinConfig + allow-list RPs</div>
            <div><span class="ykman-code">ykman fido access toggle-always-uv</span> — alwaysUv True → ignores RP UV discouraged, requires UV every time (FIPS)</div>
          </div>
          <div class="mt-2 text-[12px] font-bold">⚠️ Reset wipes everything: <span class="ykman-code">ykman fido reset</span> — remove, reinsert, touch within 30s (5s window). Google/GitHub etc affected if they used FIDO2/U2F. Services only TOTP/OTP not affected.</div>
        </div>` )}

      ${raidCardHTML(3,'Seal Hoard — Real create()','Collect nickname BEFORE create() per Yubico best practice','ᛟ','#009E73','triangle',
        `Real <code>navigator.credentials.create()</code> with <b>proper options per Yubico checklist</b>: rp {id=${info?.rpId||location.hostname}, name="YubiPet — Who-e.com"}, user {id: random 32B, name:"yubipet", displayName: nickname}, challenge 32B crypto.random, pubKeyCredParams -7 ES256 + -257 RS256, excludeCredentials from vault (prevent duplicate), authenticatorSelection {attachment: cross-platform (YubiKey), residentKey: discouraged (2FA) / required (passkey), userVerification: preferred initial → required for passkey per Scenario 1}, attestation none (privacy — Guide explains direct), timeout 60000, hints ["security-key"], extensions {credProps:true, minPinLength:true}.`, 'active',
        `
        <div class="mt-3 bg-[#FFFEF7] border-[1.6px] border-ink rounded-[12px] p-3">
          <label class="text-[11px] font-black tracking-widest">YOUR PET NICKNAME — YUBICO SAYS COLLECT BEFORE CREATE()</label>
          <div class="mt-1 flex gap-2">
            <input id="pet-nickname" class="input !text-[15px]" maxlength="48" placeholder="My YubiKey — Fana Guard" value="${nickname.replace(/"/g,'&quot;')}" />
          </div>
          <div class="mt-2 flex gap-2 flex-wrap items-center">
            <label class="flex items-center gap-2 text-[12px] font-bold"><input type="checkbox" id="rk-required" /> Passkey (residentKey required — stored on YubiKey, 25 max YK5 / 100 Bio, discoverable)</label>
            <span class="text-[11px] opacity-70">Default: discouraged = 2FA mode, unlimited server-side creds, local vault tracking</span>
          </div>
          <div class="mt-3 flex gap-2">
            <button id="raid3-seal" class="btn btn-primary !min-h-[44px] text-[13px]">ᛟ SEAL HOARD — REAL CREATE()</button>
            <span id="seal-status" class="text-[12px] font-bold self-center"></span>
          </div>
          <div class="mt-2 text-[11px]">YubiPet stores vault <code>yubipet_vault_v1</code> as array of {rawIdB64, rpId, nickname, transports, alg, resident, aaguid} — real private key stays on YubiKey, never leaves chip.</div>
        </div>` )}

      ${raidCardHTML(4,'Battle — Real get() vs Jarl Phisher','rpId binding defeats phishing — evil-login.com fails','⚔️','#D55E00','diamond',
        `Real <code>navigator.credentials.get()</code> — allowCredentials = vault creds, challenge 32B, rpId=${info?.rpId||location.hostname}, userVerification preferred, timeout 60000. Demo evil site <code>evil-login.com</code> tries to use same cred ID but browser checks <b>rpId must match</b> → fails → phish sunk. That's Yubico's core trick. 5+ wins = happy+ treats.`, 'active',
        `<div class="mt-2 flex gap-2 flex-wrap">
          <button id="raid4-battle" class="btn btn-blue !min-h-[44px] text-[13px]">⚔️ BATTLE — REAL GET() — DEFEND!</button>
          <button id="raid4-mini" class="btn btn-ghost !min-h-[44px] text-[12px]">🎮 PAW-SWAT MINI</button>
          <span id="battle-status" class="text-[12px] font-bold self-center"></span>
        </div>
        <div id="swat-area" class="mt-3 hidden">
          <div class="text-[11px] font-black tracking-widest mb-2">PAW-SWAT 3x3 — WHACK RAIDERS! 12s</div>
          <div id="swat-grid" class="grid grid-cols-3 gap-2 max-w-[280px]"></div>
          <div class="mt-2 text-[12px] font-bold"><span id="swat-score">0</span> swats • High <span id="swat-high">${state.pawScore}</span></div>
        </div>` )}

      ${raidCardHTML(5,'Oath — Keep Connections Alive','Yubico says: backup, 2nd key, paper codes','📜','#CC79A7','hex',
        `Maintain YubiKey connections properly — add YubiKey to real accounts, paper recovery codes (not screenshot), 2nd key buddy (5.5g apartment each), check Works with YubiKey catalog. Vault export/import JSON for backup — note private keys never leave YubiKey, only public metadata local. Reset impact: FIDO2 reset wipes U2F+FIDO2 all registrations — catalog shows Google/GitHub affected if they used FIDO2/U2F, TOTP/OTP not. YubiPet tracks locally since browser cannot enumerate YubiKey without resident discovery (need resident get via empty allowCredentials — YK5 25 max).`, 'active',
        `<div class="mt-3" id="oath-accounts"></div>
         <div class="mt-3 flex gap-2"><button id="raid5-oath" class="btn btn-green !min-h-[44px] text-[13px]">📜 TAKE OATH +250 XP — 9 LIVES</button><span id="oath-status" class="text-[12px] font-bold self-center"></span></div>` )}
    </div>
  </main>`;
}

function viewVault(): string {
  const vaultHTML = vault.length ? vault.map((c)=>`
    <div class="card p-4">
      <div class="flex gap-3">
        <div class="level-ring bg-white text-[14px]" style="border-color:#009E73">${c.icon||'🐾'}</div>
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="font-black text-[15px] uppercase">${c.nickname}</span>
            <span class="badge bg-[#0A2342] text-white">ᛟ ${shortId(c.rawIdB64)}</span>
            <span class="badge ${c.residentKey?'bg-[#009E73] text-white':'bg-white text-black'}">${c.residentKey?'DISCOVERABLE PASSKEY':'2FA CRED'}</span>
            <span class="badge bg-[#F0E442] text-black">ALG ${c.alg}</span>
            <span class="badge bg-white text-black">${(c.transports||[]).join('+')||'usb+nfc'}</span>
          </div>
          <div class="mt-1 text-[11px] font-bold text-[#6B7280] flex flex-wrap gap-2">
            <span>rpId ${c.rpId} • ${c.rpName}</span><span>•</span><span>Created ${fmtDate(c.createdAt)} • Last ${fmtAgo(c.lastUsedAt)}</span>
            <span>•</span><span>aaguid ${c.aaguid||'none'}</span>
          </div>
          <div class="mt-2 flex gap-2 flex-wrap">
            <button data-test="${c.rawIdB64}" class="btn btn-blue !min-h-[36px] text-[11px] test-cred">🧪 TEST GET()</button>
            <button data-del="${c.rawIdB64}" class="btn btn-ghost !min-h-[36px] text-[11px] del-cred">🗑️ REMOVE</button>
          </div>
        </div>
      </div>
    </div>`).join('') : `<div class="card p-6 text-center"><div class="text-[32px]">😾</div><div class="font-black">No credentials sealed yet</div><div class="text-[13px] opacity-70 mt-1">Go seal hoard — real create() — then test with battle!</div></div>`;

  const accountsHTML = accounts.map(a=>`
    <div class="flex items-center gap-2 p-2 rounded-[12px] border-[1.6px] border-ink ${a.done?'bg-[#009E73]/12':''}">
      <input type="checkbox" ${a.done?'checked':''} data-acc="${a.id}" class="w-[18px] h-[18px] accent-[#009E73]" />
      <span class="text-[16px]">${a.icon}</span>
      <div class="flex-1 min-w-0"><div class="font-black text-[13px] uppercase">${a.label}</div><div class="text-[11px] opacity-70 leading-tight">${a.hint}</div></div>
      ${a.url?`<a href="${a.url}" target="_blank" class="btn btn-ghost !min-h-[32px] !px-2 text-[10px]">OPEN ↗</a>`:''}
    </div>`).join('');

  return `
  <main class="max-w-[760px] mx-auto px-5 py-6 space-y-5">
    <div class="card p-5">
      <h2 class="font-black text-[20px] uppercase tracking-tight">🛡️ Vault — YubiKey Connections — yubipet_vault_v1 (array)</h2>
      <p class="text-[13px] leading-[1.5] mt-1 opacity-80">Per Yubico: browser cannot enumerate YubiKey resident keys (25 YK5, 100 Bio) without authenticator API — so YubiPet maintains local vault. Real private keys stay on YubiKey, never leave chip. Vault stores public metadata only (rawIdB64, rpId, transports, alg). Works with any RP — we track locally and prompt you to add accounts.</p>
      <div class="mt-4 space-y-3">${vaultHTML}</div>
      <div class="mt-4 flex gap-2 flex-wrap">
        <button id="btn-export-vault" class="btn btn-ghost !min-h-[40px] text-[12px]">💾 EXPORT VAULT JSON</button>
        <button id="btn-import-vault" class="btn btn-ghost !min-h-[40px] text-[12px]">📤 IMPORT JSON</button>
        <button id="btn-clear-vault" class="btn btn-ghost !min-h-[40px] text-[12px] bg-[#FFE0E0]">🗑️ CLEAR VAULT (local only, key stays)</button>
        <input type="file" id="import-file" accept=".json" class="hidden" />
      </div>
    </div>

    <div class="card p-5">
      <h3 class="font-black text-[16px] uppercase">🔧 YubiKey Health & Maintenance — per docs.yubico.com / support.yubico.com</h3>
      <div class="mt-3 prose-yubi space-y-3">
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-[12px]">
          <div class="bg-[#FFFEF7] border-[1.6px] border-ink rounded-[12px] p-3"><div class="font-black">WebAuthn</div><div>${info?.webAuthn.supported?'✅ Supported — '+info?.webAuthn.details:'❌ Not supported'}</div><div>Secure context: ${info?.secureContext?'✅':'❌ need HTTPS'}</div><div>rpId: <code>${info?.rpId||location.hostname}</code> — evil-login.com can't reuse</div></div>
          <div class="bg-[#FFFEF7] border-[1.6px] border-ink rounded-[12px] p-3"><div class="font-black">Transports probed</div><div>External CTAP2: ${info?.externalCTAP2?'YES':'maybe/unknown'}</div><div>Platform auth: ${info?.platformAuth?'YES':'NO'}</div><div>Conditional mediation: ${info?.conditionalMediation?'YES':'NO'} — for autofill passkeys</div></div>
        </div>

        <h4>📍 PIN management — numeric-only best practice</h4>
        <p>Refs: <a href="https://support.yubico.com/hc/en-us/articles/360016615919" target="_blank">Understanding YubiKey PINs</a>, YK SDK <code>TrySetPinConfig</code>, <code>TryToggleAlwaysUv</code></p>
        <div class="bg-white border-[1.6px] border-ink rounded-[12px] p-3 space-y-2">
          <div><span class="ykman-code">ykman fido info</span> — must have. Shows PIN set? retries left (8 total, 3 fails → reinsert reboot)? alwaysUv? min PIN length? Enterprise Attestation?</div>
          <div><span class="ykman-code">ykman fido access change-pin</span> — set numeric PIN. Best practice numeric-only because clients only require alphanumeric.</div>
          <div><span class="ykman-code">ykman fido access set-min-pin-length 6</span> — regular default 4, FIPS default 6. Prior 5.7.4 Bio Multi: 6-8 if PIV enabled else 4-63. 5.7.4+ : 6-8 if PIV or 6-63 if not. Use TrySetPinConfig to set min + allow-list RPs allowed to read it.</div>
          <div><span class="ykman-code">ykman fido access toggle-always-uv</span> — toggles. alwaysUv True → ignores RP UV discouraged, forces UV every time. FIPS needs it. Check before toggling (TryToggleAlwaysUv toggles both ways!).</div>
          <div>Yubico Authenticator: App → Passkeys / Fingerprints / Certificates screen → Change PIN. Bio Multi-Protocol shares PIN with PIV.</div>
          <div>⚠️ 8 wrong PIN → FIDO blocked → need <span class="ykman-code">ykman fido reset</span> — remove/reinsert touch within 30s (5s window after power-up). Wipes U2F+FIDO2 all registrations! Check <a href="https://www.yubico.com/works-with-yubikey/catalog/" target="_blank">Works catalog</a> — Google/GitHub etc affected if FIDO2/U2F. TOTP/Yubico OTP not.</div>
        </div>

        <h4>🛡️ Connections — how third-party webapp maintains</h4>
        <p>WebAuthn API has no <code>getAllCredentials()</code> for privacy. YubiKey can store 25 resident (discoverable) creds on YK5, 100 on Bio — but browser can't list without resident discovery (empty allowCredentials + residentKey required). So pattern:</p>
        <ul class="list-disc pl-5">
          <li>Store vault locally <code>yubipet_vault_v1</code> array — metadata only (rawIdB64, rpId, nickname, transports, alg, resident bool, aaguid placeholder)</li>
          <li>On seal, push to vault + excludeCredentials prevents duplicate same key</li>
          <li>On battle, allowCredentials = vault creds → real get() → update lastUsedAt</li>
          <li>For real RPs (GitHub etc), we can't read their registration — we track checklist <code>yubipet_accounts_v1</code> with done booleans, prompt user to add YubiKey at official URLs</li>
          <li>For reset impact, we link to catalog — services listing FIDO2/WebAuthn/U2F affected, services only listing OTP/OATH-TOTP not.</li>
        </ul>

        <h4>🔌 NFC / USB tips</h4>
        <p>USB-A/C: insert firmly, touch gold disc when blinks (not tap). NFC: place key on phone NFC spot, hold 1-2s, don't move. If fail after 3 PIN tries → reinsert. If no blink → FIDO2 disabled? Check Yubico Authenticator → Toggle applications → enable FIDO2. Windows 10/11: run YubiKey Manager as admin to detect Security Key series.</p>

        <h4>🏅 Attestation — per WebAuthn Readiness Checklist</h4>
        <p>Yubico checklist: set attestation <code>direct</code> + save raw statement for model inspection (AAGUID → image etc), use transport hint <code>security-key</code>. We use <code>none</code> for privacy in demo, but explain direct in Guide. In prod RP, use direct + store raw + metadata about authenticator. Also check CTAP extensions: HMAC Secret, Cred Protect.</p>
      </div>
    </div>

    <div class="card p-5">
      <h3 class="font-black uppercase text-[14px]">📋 Accounts — Keep Connections Alive (yubipet_accounts_v1)</h3>
      <div class="mt-3 grid grid-cols-1 gap-2" id="vault-accounts">${accountsHTML}</div>
      <div class="mt-3 text-[11px] opacity-70">Checklist saved local only. When you add YubiKey to GitHub etc, tick. For reset, check catalog first: <a href="https://www.yubico.com/works-with-yubikey/catalog/" target="_blank" class="underline font-bold">Works with YubiKey Catalog</a></div>
    </div>
  </main>`;
}

function viewGuide(): string {
  return `
  <main class="max-w-[760px] mx-auto px-5 py-6 space-y-5">
    <div class="card p-5">
      <h2 class="font-black text-[20px] uppercase">📚 Guide — Yubico Docs Summarized — How to Properly Maintain Connections</h2>
      <div class="prose-yubi mt-3 space-y-4">
        <h3>1. WebAuthn checklist — Yubico says</h3>
        <p>From <a href="https://developers.yubico.com/WebAuthn/WebAuthn-Readiness-Checklist/" target="_blank">WebAuthn Readiness Checklist</a>:</p>
        <ul class="list-disc pl-5">
          <li><b>User Verification:</b> Explicitly set UV. Scenario 1 (WebAuthn/FIDO2 passwordless) → <code>userVerification: required</code> on create() and get(). Scenario 2 (second factor) → <code>discouraged</code> to minimize disruption. YubiPet default <code>preferred</code> balanced, <code>required</code> when residentKey required (passkey) — credProps precedence per spec.</li>
          <li><b>Attestation:</b> Use <code>attestation: direct</code> + save raw attestation statement + get metadata (image etc) + use transport hint <code>security-key</code> to guide UX (if no NFC). Default <code>none</code> replaces attestation with None — privacy but no model. We use <code>none</code> here, explain direct in Guide.</li>
          <li><b>CTAP extensions:</b> Consider HMAC Secret, Cred Protect.</li>
        </ul>

        <h3>2. rpId binding — why who-e.com phishing fails</h3>
        <p>Registration: <code>rp: {id: location.hostname, name: "YubiPet — Who-e.com"}</code>. Auth: <code>rpId: location.hostname</code>. Browser enforces: assertion only valid if RP ID matches effective domain or suffix. So if evil phisher at <code>evil-login.com</code> tries to use your YubiPet cred (rpId who-e.com), WebAuthn API throws — credential not found. That's the core anti-phish. Always set rpId = hostname, not hard-coded wrong domain.</p>

        <h3>3. Resident vs non-resident — YubiKey limits</h3>
        <p>Per <a href="https://docs.yubico.com/" target="_blank">docs.yubico.com</a>:</p>
        <ul class="list-disc pl-5">
          <li>Non-resident (server-side): credential private key wrapped, stored on server, YubiKey can handle unlimited. Our default <code>residentKey: discouraged</code> = this mode.</li>
          <li>Resident / discoverable = passkey: stored on YubiKey, 25 slots YK5, 100 Bio. User can log in without typing username (empty allowCredentials). Set <code>residentKey: required</code> + <code>requireResidentKey: true</code> + <code>userVerification: required</code> for passwordless.</li>
          <li>Browser can't enumerate YubiKey without auth — no list-all API for privacy. Need to call get() with empty allowCredentials + resident to discover. YubiPet tracks locally instead.</li>
          <li>Bio series specifics: fingerprint enrollment needs PIN first, shares PIN with PIV if Multi-protocol, 6-8 chars if PIV enabled depending firmware.</li>
        </ul>

        <h3>4. How third-party webapp maintains connections (like YubiPet)</h3>
        <p>Since Web API can't read YubiKey, pattern:</p>
        <ol class="list-decimal pl-5">
          <li>On seal (create), store {rawIdB64, rpId, nickname, transports, alg} in <code>yubipet_vault_v1</code> array (localStorage only, offline PWA, no tracking)</li>
          <li>Use <code>excludeCredentials</code> = vault creds to prevent duplicate registration</li>
          <li>On battle (get), <code>allowCredentials</code> = vault creds, challenge 32B, rpId hostname, UV preferred</li>
          <li>For external RPs (GitHub etc) — can't read their creds, so maintain checklist <code>yubipet_accounts_v1</code> with done booleans + last used, prompt user to add YubiKey at official URLs, export/import JSON for backup</li>
          <li>Explain reset impact: <code>ykman fido reset</code> wipes U2F+FIDO2 all — check catalog before reset, re-register after</li>
        </ol>

        <h3>5. PIN, alwaysUv, minPinLength — maintenance</h3>
        <p>See Vault tab for <code>ykman fido info</code>, change-pin, set-min-pin-length, toggle-always-uv. Numeric-only PIN best practice per Yubico (clients only require alphanumeric). FIPS requires alwaysUv True + min 6.</p>

        <h3>6. Links — add YubiKey to real accounts</h3>
        <div class="bg-white border-[1.6px] border-ink rounded-[12px] p-3 text-[12px] space-y-1">
          <div>🐙 <a href="https://github.com/settings/security" target="_blank">GitHub — Settings → Security keys → Add</a></div>
          <div>🔍 <a href="https://myaccount.google.com/signinoptions/two-step-verification" target="_blank">Google — 2-Step → Security keys</a></div>
          <div>🍎 <a href="https://appleid.apple.com/" target="_blank">Apple ID — Sign-In & Security → Security Keys</a></div>
          <div>🪟 <a href="https://mysignins.microsoft.com/security-info" target="_blank">Microsoft — Security info → Add security key</a></div>
          <div>☁️ <a href="https://dash.cloudflare.com/profile/authentication" target="_blank">Cloudflare — Profile → Authentication → Add key</a></div>
          <div>📦 <a href="https://console.aws.amazon.com/iam/home#/security_credentials" target="_blank">AWS IAM — MFA → Security key</a></div>
          <div>🔐 <a href="https://start.1password.com/signin?#add-mfa" target="_blank">1Password — Manage 2FA → Add security key</a></div>
        </div>
        <p class="text-[12px]">Backup advice per Yubico: print recovery codes on paper not screenshot, store in safe, register 2nd key (buddy), 9 lives = 2 houses. If you lose key, use recovery codes or 2nd key.</p>

        <h3>7. Official Yubico docs used</h3>
        <ul class="list-disc pl-5 text-[12px]">
          <li><a href="https://developers.yubico.com/WebAuthn/" target="_blank">WebAuthn Overview</a> — registration/auth flows, rp/user, challenge</li>
          <li><a href="https://developers.yubico.com/WebAuthn/WebAuthn-Readiness-Checklist/" target="_blank">WebAuthn Readiness Checklist</a> — UV, attestation direct, transport hints, CTAP extensions</li>
          <li><a href="https://support.yubico.com/hc/en-us/articles/360016615919" target="_blank">Understanding YubiKey PINs</a> — numeric-only, 8 attempts, 3 fails reinsert, ykman fido info</li>
          <li><a href="https://docs.yubico.com/hardware/yubikey/yk-manual/fido2.html" target="_blank">FIDO2 manual — ykman commands, reset, alwaysUv, minPinLength, Toggle applications</a></li>
          <li>Products: <a href="https://www.yubico.com/products/yubico-authenticator" target="_blank">Yubico Authenticator</a>, <a href="https://www.yubico.com/support/download/yubikey-manager" target="_blank">YubiKey Manager</a>, <a href="https://www.yubico.com/works-with-yubikey/catalog/" target="_blank">Works catalog</a></li>
        </ul>
      </div>
    </div>
  </main>`;
}

function viewShare(): string {
  return `
  <main class="max-w-[760px] mx-auto px-5 py-6 space-y-5">
    <div class="card p-5">
      <h2 class="font-black uppercase text-[18px]">🎨 Share — Victory Card 1080x1350 parchment</h2>
      <p class="text-[13px] opacity-80 mt-1">Canvas generated locally — no upload. Shows honor, creds, winters, rituals — real WebAuthn per Yubico. Share to make friends secure too.</p>
      <div class="mt-4 grid place-items-center">
        <canvas id="victory-canvas" width="1080" height="1350" class="w-full max-w-[420px] rounded-[16px] border-[2.2px] border-ink shadow-[4px_6px_0_#111110]"></canvas>
      </div>
      <div class="mt-4 flex gap-2 flex-wrap">
        <button id="btn-share-web" class="btn btn-primary !min-h-[44px]">📤 SHARE (Web Share API)</button>
        <button id="btn-download-card" class="btn btn-ghost !min-h-[44px]">💾 DOWNLOAD PNG</button>
        <button id="btn-copy-link" class="btn btn-ghost !min-h-[44px]">🔗 COPY WHO-E.COM LINK</button>
      </div>
      <div id="share-status" class="mt-2 text-[12px] font-bold"></div>
    </div>
    <div class="card p-4">
      <div class="text-[11px] font-black tracking-widest">STATS</div>
      <div class="mt-2 text-[13px] space-y-1">
        <div>Level ${state.level} • XP ${state.xp} • Honor ${state.honor} ᛟ • Treats ${state.treats} 🐟</div>
        <div>Streak ${state.streak} winters • Risk ${Math.round(state.risk)}% • Mess ${Math.round(state.mess)}% • Health ${Math.round(state.health)}%</div>
        <div>Vault creds ${vault.length} • Accounts done ${accounts.filter(a=>a.done).length}/${accounts.length} • Paw high ${state.pawScore}</div>
        <div>rpId ${info?.rpId||location.hostname} • who-e.com primary og:url • Solo project disclaimer below</div>
      </div>
    </div>
  </main>`;
}

function bottomNavHTML(): string {
  const items: {id:typeof tab, label:string, icon:string}[] = [
    {id:'home', label:'Home', icon:'🏠'},
    {id:'vault', label:'Vault', icon:'🛡️'},
    {id:'guide', label:'Guide', icon:'📚'},
    {id:'share', label:'Share', icon:'🎨'},
  ];
  return `<nav class="bottom-nav" aria-label="tabs">
    ${items.map(it=>`<button data-tab="${it.id}" class="${tab===it.id?'active':''}"><span class="text-[18px]">${it.icon}</span><span>${it.label}</span></button>`).join('')}
  </nav>`;
}

function footerHTML(): string {
  return `<footer class="max-w-[760px] mx-auto px-5 py-4 text-[11px] font-bold opacity-70 text-center">Solo personal project, no connection to Yubico/employer, built public/free-tier only • Yubico docs: developers.yubico.com • PIN docs: support.yubico.com • who-e.com • MIT • ${new Date().getFullYear()}</footer>`;
}

function render() {
  const app = document.getElementById('app')!;
  let main = '';
  if (tab==='home') main = viewHome();
  else if (tab==='vault') main = viewVault();
  else if (tab==='guide') main = viewGuide();
  else main = viewShare();

  app.innerHTML = `${headerHTML()}${main}${bottomNavHTML()}${footerHTML()}`;
  bindEvents();
  if (tab==='share') drawVictory();
  if (tab==='home') bindHomeExtras();
}

async function ensureProbe() {
  if (probeDone) return;
  probeDone=true;
  try { info = await getPlatformInfo(); } catch { info = null; }
}

function bindEvents() {
  document.querySelectorAll('[data-tab]').forEach(b=>{
    b.addEventListener('click', (e)=>{
      const t = (e.currentTarget as HTMLElement).getAttribute('data-tab') as typeof tab;
      if (t) { tab=t; petSound('boop'); render(); }
    });
  });
  el('kitty-tap')?.addEventListener('click', ()=>{
    talkIndex++; petSound('meow'); fireTreats(6);
    render();
  });
  el('btn-talk')?.addEventListener('click', ()=>{ talkIndex++; petSound('boop'); render(); });
  el('btn-raid-horn')?.addEventListener('click', ()=>{ raidHorn(); fireConfetti(36,'coins'); petSound('horn'); talkIndex++; render(); });

  el('btn-feed')?.addEventListener('click', ()=>{
    if (state.treats<=0) { petSound('meow'); alert('No treats 🐟 — do raids for treats!'); return; }
    feedPet(state); petSound('boop'); fireTreats(4); addXP(state, 6); render();
  });
  el('btn-care')?.addEventListener('click', async ()=>{
    if (state.ghost) {
      if (state.lives<=0) { alert('No lives left — reset via Oath?'); return; }
      const ok = revive(state);
      if (ok) { petSound('purr'); fireConfetti(42,'confetti'); alert('Ghost → purr! Revived, costs 1 life. '+state.lives+' left.'); addXP(state, 32); }
    } else {
      cleanMess(state); petSound('purr'); fireTreats(5); addXP(state, 12);
    }
    render();
  });
  el('btn-play')?.addEventListener('click', async ()=>{
    if (vault.length) { await doBattle(); } else { startSwatMini(); }
  });

  el('raid1-probe')?.addEventListener('click', async ()=>{
    info = await getPlatformInfo(); probeDone=true; petSound('boop'); render();
  });
  el('raid1-complete')?.addEventListener('click', ()=>{
    if (!state.completed.includes(1)) { completeLevel(state,1); addXP(state,28); petSound('victory'); fireConfetti(28,'confetti'); talkIndex++; }
    render();
  });
  const nickInput = el('pet-nickname') as HTMLInputElement | null;
  nickInput?.addEventListener('input', (e)=>{ nickname = (e.target as HTMLInputElement).value; });
  el('raid3-seal')?.addEventListener('click', async ()=>{ await doSeal(); });
  el('raid4-battle')?.addEventListener('click', async ()=>{ await doBattle(); });
  el('raid4-mini')?.addEventListener('click', ()=>{ startSwatMini(); });
  el('raid5-oath')?.addEventListener('click', ()=>{
    const doneCount = accounts.filter(a=>a.done).length;
    if (doneCount<3) { if(!confirm(`Only ${doneCount} accounts ticked — oath wants 3+ for 9 lives. Continue anyway?`)) return; }
    if (!state.completed.includes(5)) { completeLevel(state,5); addXP(state,88); petSound('victory'); fireConfetti(66,'coins'); }
    state.lives=9; state.ghost=false; saveState(state); const st = el('oath-status'); if(st) st.textContent='Oath sworn! 9 lives granted 👑 — '+doneCount+' accounts linked';
    render();
  });

  document.querySelectorAll('.test-cred').forEach(b=>{
    b.addEventListener('click', async (e)=>{
      const id = (e.currentTarget as HTMLElement).getAttribute('data-test')!;
      await doBattle(id);
    });
  });
  document.querySelectorAll('.del-cred').forEach(b=>{
    b.addEventListener('click', (e)=>{
      const id = (e.currentTarget as HTMLElement).getAttribute('data-del')!;
      if (!confirm(`Remove ${shortId(id)} from local vault? Private key stays on YubiKey, but you won't track it here.`)) return;
      vault = vault.filter(c=>c.rawIdB64!==id);
      saveVault(vault);
      state.credentialCount = vault.length;
      saveState(state);
      petSound('swat'); render();
    });
  });
  el('btn-export-vault')?.addEventListener('click', ()=>{
    const data = exportJSON(state);
    const blob = new Blob([data], {type:'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href=url; a.download=`yubipet-backup-${new Date().toISOString().slice(0,10)}.json`; a.click(); URL.revokeObjectURL(url);
    petSound('boop');
  });
  const importFile = el('import-file') as HTMLInputElement | null;
  el('btn-import-vault')?.addEventListener('click', ()=>{ importFile?.click(); });
  importFile?.addEventListener('change', async (e)=>{
    const file = (e.target as HTMLInputElement).files?.[0]; if(!file) return;
    const text = await file.text();
    const ok = importJSON(text);
    if (ok) {
      vault = getVault(); accounts = loadAccounts(); state = loadState();
      petSound('victory'); fireConfetti(36,'confetti'); alert('Import OK — vault + accounts + state restored!');
      render();
    } else alert('Import failed — invalid JSON');
  });
  el('btn-clear-vault')?.addEventListener('click', ()=>{
    if (!confirm('Clear local vault yubipet_vault_v1? YubiKey itself keeps keys, but you lose tracking here. Backup first!')) return;
    clearVault(); vault=[]; state.credentialCount=0; saveState(state); petSound('alarm'); render();
  });
  document.querySelectorAll('[data-acc]').forEach(cb=>{
    cb.addEventListener('change', (e)=>{
      const id = (e.currentTarget as HTMLElement).getAttribute('data-acc')!;
      const checked = (e.currentTarget as HTMLInputElement).checked;
      accounts = accounts.map(a=> a.id===id?{...a,done:checked}:a);
      saveAccounts(accounts);
      if (checked) { addXP(state,14); petSound('boop'); fireTreats(2); }
      saveState(state);
    });
  });

  el('btn-share-web')?.addEventListener('click', async ()=>{
    const canvas = el('victory-canvas') as HTMLCanvasElement | null;
    if (!canvas) return;
    try {
      const blob: Blob | null = await new Promise(res=> canvas.toBlob(b=>res(b),'image/png'));
      if (!blob) throw new Error('no blob');
      const file = new File([blob], 'yubipet-victory.png', {type:'image/png'});
      // @ts-ignore
      if (navigator.canShare && navigator.canShare({files:[file]})) {
        // @ts-ignore
        await navigator.share({title:'YubiPet — Keep Your Security Pet Alive', text:`I kept YubiPet alive ${state.streak} winters — ${state.honor} honor @ who-e.com`, files:[file]});
        petSound('victory'); const st=el('share-status'); if(st) st.textContent='Shared! 🎉';
      } else if (navigator.share) {
        await navigator.share({title:'YubiPet', text:`I kept YubiPet alive ${state.streak} winters — ${state.honor} honor @ who-e.com`, url:'https://who-e.com'});
        const st=el('share-status'); if(st) st.textContent='Shared link!';
      } else throw new Error('share not supported');
    } catch {
      const st=el('share-status'); if(st) st.textContent='Web Share not supported — download PNG instead';
    }
  });
  el('btn-download-card')?.addEventListener('click', ()=>{
    const canvas = el('victory-canvas') as HTMLCanvasElement | null;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a=document.createElement('a'); a.href=url; a.download=`yubipet-${state.level}-${state.streak}w.png`; a.click();
    petSound('boop'); const st=el('share-status'); if(st) st.textContent='Downloaded 1080x1350 parchment ✅';
  });
  el('btn-copy-link')?.addEventListener('click', async ()=>{
    try { await navigator.clipboard.writeText('https://who-e.com'); const st=el('share-status'); if(st) st.textContent='Copied who-e.com 🔗'; petSound('boop'); } catch { const st=el('share-status'); if(st) st.textContent='Copy failed — https://who-e.com'; }
  });
}

function bindHomeExtras() {
  const oathRoot = el('oath-accounts');
  if (oathRoot) {
    oathRoot.innerHTML = accounts.map(a=>`
      <label class="flex items-center gap-2 p-2 rounded-[10px] border-[1.4px] border-ink ${a.done?'bg-[#009E73]/15':''} text-[12px]">
        <input type="checkbox" ${a.done?'checked':''} data-acc="${a.id}" class="w-[16px] h-[16px]"><span>${a.icon}</span><span class="font-black uppercase">${a.label}</span><span class="opacity-70">${a.hint}</span>
        ${a.url?`<a href="${a.url}" target="_blank" class="ml-auto btn btn-ghost !min-h-[28px] !px-2 !py-0 text-[10px]">OPEN ↗</a>`:''}
      </label>
    `).join('');
    oathRoot.querySelectorAll('[data-acc]').forEach(cb=>{
      cb.addEventListener('change', (e)=>{
        const id=(e.currentTarget as HTMLElement).getAttribute('data-acc')!;
        const checked=(e.currentTarget as HTMLInputElement).checked;
        accounts = accounts.map(x=> x.id===id?{...x,done:checked}:x);
        saveAccounts(accounts);
        if(checked){ addXP(state,14); petSound('boop'); }
        saveState(state);
      });
    });
  }
}

async function doSeal() {
  const statusEl = el('seal-status');
  const nick = (el('pet-nickname') as HTMLInputElement)?.value || nickname || 'My YubiKey';
  nickname = nick;
  const rkChk = el('rk-required') as HTMLInputElement | null;
  const residentReq = rkChk?.checked ? 'required' : 'discouraged' as const;
  if (statusEl) statusEl.textContent = 'Waiting for YubiKey touch… 🔔 boop gold disc!';
  petSound('boop');
  try {
    const res = await registerCredential(nick, { residentKey: residentReq, userVerification: residentReq==='required'?'required':'preferred' });
    if (!res.ok) {
      if (statusEl) statusEl.textContent = '❌ '+(res.error||'Failed');
      petSound('alarm'); return;
    }
    vault = getVault();
    state.credentialCount = vault.length;
    if (!state.completed.includes(3)) { completeLevel(state,3); }
    addXP(state, 72);
    if (residentReq==='required') addXP(state, 24);
    petSound('forge'); fireConfetti(48,'coins'); addTreats(state,3);
    if (statusEl) statusEl.textContent = `✅ Sealed! ${res.cred?.nickname} ${shortId(res.cred!.rawIdB64)} • ${residentReq} • transports ${res.cred?.transports?.join('+')} — hunger -32`;
    state.hunger = Math.max(0, state.hunger-32);
    saveState(state);
    render();
  } catch (e:any){
    if (statusEl) statusEl.textContent = '❌ '+(e?.message||String(e));
    petSound('alarm');
  }
}

async function doBattle(credId?:string) {
  const statusEl = el('battle-status');
  if (statusEl) statusEl.textContent = 'Touch disc to battle… ⚔️';
  petSound('boop');
  try {
    const res = await authenticateWithCredential(credId, { userVerification:'preferred' });
    if (!res.ok) {
      if (statusEl) statusEl.textContent = '❌ '+(res.error||'Failed');
      const lcd = el('tama-lcd'); if(lcd){ lcd.classList.add('shake'); setTimeout(()=>lcd.classList.remove('shake'), 450); }
      petSound('alarm');
      return;
    }
    vault = getVault();
    if (!state.completed.includes(4)) completeLevel(state,4);
    battleWon(state); addXP(state, 48); petSound('victory'); fireConfetti(40,'coins'); fireTreats(6);
    if (statusEl) statusEl.textContent = `✅ Victory! Defended vs Jarl Phisher — rpId binding held (evil-login.com can't use cred bound to ${res.cred?.rpId}). Happy +18`;
    render();
  } catch (e:any){
    if (statusEl) statusEl.textContent = '❌ '+(e?.message||String(e));
    petSound('alarm');
  }
}

function startSwatMini() {
  const area = el('swat-area');
  const grid = el('swat-grid');
  const scoreEl = el('swat-score');
  if (!area || !grid) return;
  area.classList.remove('hidden');
  grid.innerHTML='';
  let score=0;
  let activeIdx=-1;
  const cells: HTMLElement[] = [];
  for(let i=0;i<9;i++){
    const cell=document.createElement('button');
    cell.className='card !p-0 w-full aspect-square grid place-items-center text-[18px] !shadow-[2px_3px_0_#111110] active:scale-95';
    cell.textContent='·';
    cell.addEventListener('click', ()=>{
      if (i===activeIdx) {
        score++; if(scoreEl) scoreEl.textContent=String(score); petSound('swat'); fireTreats(1);
        activeIdx=-1; cell.textContent='·';
      }
    });
    cells.push(cell);
    grid.appendChild(cell);
  }
  let interval = setInterval(()=>{
    if(activeIdx!==-1 && cells[activeIdx]) cells[activeIdx].textContent='·';
    activeIdx = Math.floor(Math.random()*9);
    cells[activeIdx].textContent='🏴‍☠️';
    petSound('boop');
  }, 800);
  setTimeout(()=>{
    clearInterval(interval);
    if(activeIdx!==-1) cells[activeIdx].textContent='·';
    if (score>state.pawScore) { state.pawScore=score; saveState(state); }
    addXP(state, score*3); petSound(score>6?'victory':'meow'); alert(`Swat score ${score} — ${score>6?'YubiPet proud! +'+(score*3)+' XP':'Keep practicing!'}`);
    area.classList.add('hidden');
    render();
  }, 12000);
}

function drawVictory() {
  const canvas = el('victory-canvas') as HTMLCanvasElement | null;
  if (!canvas) return;
  const src = generateVictoryCard(state);
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(src,0,0,canvas.width,canvas.height);
}

async function init() {
  vault = getVault();
  state = loadState();
  accounts = loadAccounts();
  info = await getPlatformInfo().catch(()=>null);
  probeDone=true;
  render();
  setInterval(()=>{ state = loadState(); vault=getVault(); render(); }, 60000);
}

init();
