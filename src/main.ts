// YubiPet v7 — TUI Edition — makes YubiKey Manager approachable via friendly retro game
// Solo personal project, no connection to Yubico/employer, public free-tier only — https://who-e.com
// Replaces ykman + YubiKey Manager desktop (https://www.yubico.com/support/download/yubikey-manager/) with cute TUI quests + real WebAuthn

import { yubiPetSVG, fireConfetti, fireTreats, HATS } from './sprite';
import type { Mood, Hat } from './sprite';
import {
  isWebAuthnSupported, getPlatformInfo, registerCredential, authenticateWithCredential,
  getVault, saveVault, clearVault, petTalks, raiderQuips
} from './webauthn';
import type { YubiPetCred } from './webauthn';
import {
  loadState, saveState, loadAccounts, saveAccounts,
  addXP, completeLevel, addTreats, feedPet, cleanMess, battleWon, revive,
  exportJSON, importJSON, generateVictoryCard, petSound, raidHorn,
  GameState, AccountItem
} from './game';

let state: GameState = loadState();
let accounts: AccountItem[] = loadAccounts();
let vault: YubiPetCred[] = getVault();
let tab: 'home'|'vault'|'manager'|'guide'|'share' = 'home';
let nickname = localStorage.getItem('yubipet_nick_v1') || 'My YubiKey';
let talkIdx = Math.floor(Math.random()*petTalks.length);
let info: Awaited<ReturnType<typeof getPlatformInfo>> | null = null;

function el(id:string){ return document.getElementById(id); }
function shortId(s:string){ return s.slice(0,8)+'…'+s.slice(-4); }
function fmtAgo(ts:number){
  const s=Math.floor((Date.now()-ts)/1000);
  if(s<60) return 'now';
  if(s<3600) return `${Math.floor(s/60)}m`;
  if(s<86400) return `${Math.floor(s/3600)}h`;
  return `${Math.floor(s/86400)}d`;
}
function mood(): Mood {
  if(state.ghost) return 'ghost';
  if(state.mess>=62 || state.health<24) return 'judgmental';
  if(state.happy>80 && state.hunger<26) return 'purr';
  if(state.happy>72) return 'happy';
  if(state.hunger>74) return 'sleepy';
  return (state.petMood as Mood) || 'idle';
}
const TALK = ()=> petTalks[talkIdx % petTalks.length];

function asciiPet(m: Mood){
  // cute TUI cat inside YubiKey
  const faces: Record<string,string>={
    idle: `( o.o )`,
    happy:`( ^.^ )`,
    sleepy:`(-.-) zZ`,
    purr:`( =^·^= )`,
    judgmental:`( ¬_¬ )`,
    battle:`( >o<)⚔`,
    ghost:`( x_x)`,
    swat:`( >o<)`,
    thinking:`( o_o)?`,
  };
  const f = faces[m] || faces.idle;
  return `┌─ YUBIKEY 5C NFC ─────────┐
│  YUBICO ● GOLD DISC [◉]  │
│                          │
│       /\\_/\\               │
│      ${f}  - ${state.hat==='none'?'':`[${state.hat}]`} │
│       > ^ <              │
│   ${state.ghost?'░ GHOST ░':'█ ALIVE █'}  LVL ${String(state.level).padStart(2,'0')}    │
│  HUN ${String(Math.round(state.hunger)).padStart(3)}% HAP ${String(Math.round(state.happy)).padStart(3)}%  │
└──────────────────────────┘`;
}

function tuiWin(color: 'cyan'|'yellow'|'green'|'pink'|'orange'|'red'|'violet', title: string, body: string, extraClass=''){
  return `<div class="tui-win ${color} ${extraClass}"><div class="tui-titlebar"><span>${title}</span><span>${color==='yellow'?'●':'○'}</span></div><div class="tui-body">${body}</div></div>`;
}

function topbar(){
  return `<div class="tui-screen">
  <div class="tui-topbar">
    <span class="dot" style="background:${state.ghost?'#6B7280':'#00D084'}"></span>
    <span class="title">YubiPet v7 TUI — ${location.hostname} — ${state.ghost?'👻 GHOST MODE':'😺 TAMAGOTCHI LIVE'} — LVL ${state.level} • ${state.xp} XP • ${state.honor} HONOR • ${state.streak} WINTERS • LIVES ${state.lives}</span>
    <span class="tui-badge" style="background:var(--yellow);color:#000">PWA OFFLINE</span>
  </div>
  <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">
    <span class="tui-badge" style="border-color:var(--cyan);color:var(--cyan)">RPID=${info?.rpId||location.hostname}</span>
    <span class="tui-badge" style="border-color:var(--green);color:var(--green)">VAULT ${vault.length}</span>
    <span class="tui-badge" style="border-color:var(--pink);color:var(--pink)">TREATS ${state.treats} 🐟</span>
    <span class="tui-badge" style="border-color:var(--orange);color:var(--orange)">${TALK()}</span>
    <button id="btn-talk" class="tui-badge" style="background:#000;cursor:pointer">↻ TALK</button>
  </div>
  </div>`;
}

function petBox(){
  const m = mood();
  const phished = state.mess>=58 || state.health<28;
  return tuiWin('yellow', `┤ PET STATUS — ${state.ghost?'GHOST 👻':'ALIVE 😺'} — ${m.toUpperCase()} ├`, `
    <div class="tui-grid cols2">
      <div>
        <div class="tama-lcd" style="padding:10px">
          <div class="tui-ascii" style="color:#1A2E1A">${asciiPet(m)}</div>
          <div style="margin-top:8px;display:flex;gap:8px;justify-content:center;position:relative;z-index:2">${yubiPetSVG(m, 72, state.hat)}</div>
          ${state.ghost?`<div style="position:absolute;inset:0;display:grid;place-items:center;background:rgba(255,77,90,0.88);z-index:3;color:#fff;font-weight:900;text-align:center">👻 GHOST<br/>Revive costs 1 life<br/>${state.lives} left</div>`:''}
          ${phished && !state.ghost?`<div style="position:absolute;inset:0;display:grid;place-items:center;background:rgba(255,77,90,0.86);z-index:3;color:#fff;font-weight:900;text-align:center">🚨 PHISHED! 💩 ${Math.round(state.mess)}% MESS<br/>CARE to clean!</div>`:''}
        </div>
        <div style="margin-top:10px" class="tui-list">
          <div class="tui-meter"><span class="label">HUN</span><div class="tui-track"><div class="tui-fill" style="width:${100-state.hunger}%;background:var(--orange)"></div></div><span>${Math.round(state.hunger)}%</span></div>
          <div class="tui-meter"><span class="label">HAP</span><div class="tui-track"><div class="tui-fill" style="width:${state.happy}%;background:var(--pink)"></div></div><span>${Math.round(state.happy)}%</span></div>
          <div class="tui-meter"><span class="label">HEA</span><div class="tui-track"><div class="tui-fill" style="width:${state.health}%;background:var(--green)"></div></div><span>${Math.round(state.health)}%</span></div>
          <div class="tui-meter"><span class="label">MES</span><div class="tui-track"><div class="tui-fill" style="width:${state.mess}%;background:var(--red)"></div></div><span>${Math.round(state.mess)}%</span></div>
          <div class="tui-meter"><span class="label">RISK</span><div class="tui-track"><div class="tui-fill" style="width:${state.risk}%;background:linear-gradient(90deg, var(--green), var(--yellow), var(--red))"></div></div><span>${Math.round(state.risk)}%</span></div>
        </div>
        <div style="margin-top:10px;font-size:11px;opacity:0.8">HUN +0.4/h if no SEAL • HAP -0.6/h if no BATTLE 12h • 💩 38% every 8h • ${state.lastBattleAt?`last battle ${fmtAgo(state.lastBattleAt)}`:'no battle yet'}</div>
      </div>
      <div>
        <div class="tui-ascii" style="font-size:12px;color:var(--dim)">[ PET CONTROLS — REAL WEBAUTHN ]</div>
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-top:8px">
          <button id="btn-feed" class="tui-btn primary">[F] FEED<br/>🐟<br/>${state.treats>0?'1 treat':'NO TREATS'}</button>
          <button id="btn-play" class="tui-btn cyan">[P] PLAY<br/>⚔️<br/>BATTLE</button>
          <button id="btn-care" class="tui-btn green">[C] CARE<br/>🛡️<br/>CLEAN ${Math.round(state.mess)}%</button>
        </div>
        <div style="margin-top:12px" class="prose">
          <b style="color:var(--yellow)">What is this?</b><br/>
          YubiPet lives <b>inside your YubiKey</b>. Real <code>navigator.credentials.create()</code> feeds, real <code>get()</code> plays. Sleeps when unplugged, purrs when you tap gold disc. This replaces scary <span class="ykman">ykman</span> with cute quests.
        </div>
        <div style="margin-top:12px;display:flex;gap:6px;flex-wrap:wrap">
          <span class="tui-badge" style="border-color:var(--green)">SECURE CTX ${info?.secureContext?'YES':'NEEDS HTTPS'}</span>
          <span class="tui-badge" style="border-color:var(--cyan)">CTAP2 ${info?.externalCTAP2?'YES':'?'}</span>
          <span class="tui-badge" style="border-color:var(--violet)">CMA ${info?.conditionalMediation?'YES':'NO'}</span>
        </div>
        <div style="margin-top:12px;display:flex;gap:8px">
          <button id="btn-horn" class="tui-btn">[H] HORN 📯 WAKE</button>
          <button id="btn-boop" class="tui-btn">🐾 BOOP</button>
        </div>
      </div>
    </div>
  `);
}

function questCard(n:number, title:string, color: 'cyan'|'yellow'|'green'|'pink'|'orange', icon:string, desc:string, actions:string, done:boolean){
  const pct = done?100: Math.min(90, n*18+state.xp%18);
  return `<div class="tui-win ${color}" style="opacity:${done?0.92:1}">
    <div class="tui-titlebar"><span>${icon} QUEST ${n}. ${title} ${done?'✓ DONE':''}</span><span>${done?'100%':pct+'%'}</span></div>
    <div class="tui-body"><div class="prose" style="margin-bottom:8px">${desc}</div><div style="display:flex;gap:8px;flex-wrap:wrap">${actions}</div></div>
  </div>`;
}

function viewHome(){
  const plat = info?`<div class="prose" style="background:#000;border:1px solid #333;padding:8px;font-size:11px">
    WebAuthn ${info.webAuthn.supported?'✅':'❌'} ${info.webAuthn.details} | CTAP2 ${info.externalCTAP2?'YES':'?'} | Platform ${info.platformAuth?'YES':'NO'} | rpId ${info.rpId}
  </div>`:``;

  return `<div class="tui-screen">
    ${petBox()}
    <div class="tui-grid">
      ${questCard(1,'WAKE — PROBE', 'cyan','😼',
        `YubiPet probes <code>PublicKeyCredential</code>, <code>isExternalCTAP2SecurityKeySupported</code> (YubiKeys = cross-platform), platform auth, conditional mediation. No CLI needed — just plug YubiKey.`,
        `<button id="q1-probe" class="tui-btn cyan">🔍 [1] PROBE AGAIN</button><button id="q1-done" class="tui-btn">✓ MARK AWAKE +25 XP</button>`,
        state.completed.includes(1)
      )}
      ${questCard(2,'FEED CLAW — PIN THE FRIENDLY WAY', 'green','🔑',
        `Real YubiKey Manager asks for <span class="ykman">ykman fido access change-pin</span> — scary. YubiPet says: PIN is like phone lock, <b>numeric 6+ digits</b> is best (Yubico says numeric-only because browsers only require alphanumeric). 8 tries total. 3 wrong → unplug/replug = reboot. 8 wrong → blocked → needs <span class="ykman">ykman fido reset</span> (wipes ALL logins! check <a href="https://www.yubico.com/works-with-yubikey/catalog/" target="_blank">catalog</a>).<br/><br/>👉 Go to <b>MANAGER</b> tab for friendly PIN quest, or set PIN here via real WebAuthn — browser will ask for PIN if needed. No terminal needed.`,
        `<button id="q2-go-man" class="tui-btn green">➜ GO TO MANAGER [F3] FOR PIN QUEST</button><button id="q2-set-pin" class="tui-btn">🔑 TRY SET PIN (real create)</button>`,
        state.completed.includes(2)
      )}
      ${questCard(3,'SEAL HOARD — REAL create()', 'yellow','ᛟ',
        `Real <code>create()</code> per Yubico checklist: rpId=hostname (so phishing fails), challenge 32B random, pubKeyCredParams -7 ES256/-257 RS256, excludeCredentials (no dupes), cross-platform, residentKey discouraged (2FA) vs required (passkey 25 slots YK5/100 Bio), hints security-key, credProps+minPinLength. <b>Nickname before create()</b> per Yubico best practice — vault stores metadata only <code>yubipet_vault_v1</code>.`,
        `<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;width:100%">
          <input id="pet-nick" class="tui-btn" style="text-align:left;min-width:200px;background:#000" placeholder="Pet nickname — e.g. Fana Guard" value="${nickname.replace(/"/g,'&quot;')}"/>
          <label style="display:flex;align-items:center;gap:6px;font-size:11px"><input type="checkbox" id="rk-req"/> Passkey (resident, stored on key)</label>
          <button id="q3-seal" class="tui-btn primary">ᛟ [S] SEAL — REAL CREATE()</button>
          <span id="seal-status" style="font-size:11px;font-weight:700"></span>
        </div>`,
        state.completed.includes(3)
      )}
      ${questCard(4,'BATTLE — REAL get() vs PHISHER', 'orange','⚔️',
        `Real <code>get()</code> — allowCredentials=vault, rpId=hostname. If evil site <code>evil-login.com</code> tries to use your cred bound to who-e.com, browser blocks — that's Yubico anti-phish! No ykman needed. Win battles = happy pet + treats.`,
        `<button id="q4-battle" class="tui-btn cyan">⚔️ [B] BATTLE — REAL GET()</button><button id="q4-swat" class="tui-btn">🎮 PAW-SWAT MINI</button><span id="battle-status" style="font-size:11px"></span><div id="swat-area" style="display:none;margin-top:8px"><div class="tui-ascii">PAW-SWAT 3x3 — 12s — WHACK 🏴‍☠️</div><div id="swat-grid" style="display:grid;grid-template-columns:repeat(3,56px);gap:6px;margin-top:6px"></div><div style="font-size:11px;margin-top:6px"><span id="swat-score">0</span> swats • High <span id="swat-high">${state.pawScore}</span></div></div>`,
        state.completed.includes(4)
      )}
      ${questCard(5,'OATH — KEEP CONNECTIONS ALIVE', 'pink','📜',
        `YubiKey Manager shows apps: FIDO2, OTP, PIV, OATH, OpenPGP. We make it friendly in MANAGER tab. For now: connect real accounts (GitHub, Google, Apple) — export vault JSON for backup (private keys stay on YubiKey). Reset wipes U2F+FIDO2 — check catalog first.`,
        `<div id="oath-list" style="margin:8px 0;display:grid;gap:6px">${accounts.slice(0,6).map(a=>`<label style="font-size:11px;display:flex;align-items:center;gap:6px"><input type="checkbox" ${a.done?'checked':''} data-acc="${a.id}"/> ${a.icon} ${a.label} — ${a.hint}</label>`).join('')}</div><button id="q5-oath" class="tui-btn green">📜 TAKE OATH +250 XP — 9 LIVES</button><span id="oath-status" style="font-size:11px"></span>`,
        state.completed.includes(5)
      )}
    </div>
    ${plat}
  </div>`;
}

function viewVault(){
  const list = vault.length? vault.map(c=>`
    <div class="tui-win cyan"><div class="tui-titlebar"><span>${c.icon||'🐾'} ${c.nickname} — ${shortId(c.rawIdB64)} — ${c.residentKey?'PASSKEY':'2FA'}</span><span>${c.alg===-7?'ES256':'RS256'}</span></div>
    <div class="tui-body">
      <div style="font-size:11px;color:var(--dim)">rpId ${c.rpId} • ${c.rpName} • transports ${(c.transports||[]).join('+')||'usb+nfc'} • created ${new Date(c.createdAt).toLocaleDateString()} • last ${fmtAgo(c.lastUsedAt)} • aaguid ${c.aaguid||'none'}</div>
      <div style="margin-top:8px;display:flex;gap:8px"><button data-test="${c.rawIdB64}" class="tui-btn cyan test-cred">[T] TEST GET()</button><button data-del="${c.rawIdB64}" class="tui-btn" style="border-color:var(--red);color:var(--red)">[D] REMOVE</button></div>
    </div></div>`).join('') : `<div class="tui-win red"><div class="tui-titlebar"><span>VAULT EMPTY</span></div><div class="tui-body">No credentials sealed yet — go HOME → SEAL HOARD. Real create() needed.</div></div>`;

  return `<div class="tui-screen">
    ${tuiWin('cyan','┤ VAULT — yubipet_vault_v1[] — local only, no tracking ├',
      `<div class="prose">Browser cannot list YubiKey contents (privacy). So YubiPet tracks locally: rawIdB64, rpId, nickname, transports, alg, resident bool. Private key stays on YubiKey, never leaves chip. This mirrors what YubiKey Manager shows but in friendly TUI. Export JSON for backup.</div>
       <div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap">
         <button id="exp-vault" class="tui-btn">[E] EXPORT JSON</button>
         <button id="imp-vault" class="tui-btn">[I] IMPORT JSON</button>
         <button id="clr-vault" class="tui-btn" style="border-color:var(--red);color:var(--red)">CLEAR LOCAL (key stays)</button>
         <input type="file" id="imp-file" accept=".json" style="display:none"/>
       </div>`
    )}
    <div class="tui-grid">${list}</div>
    ${tuiWin('green','┤ ACCOUNTS — yubipet_accounts_v1 ├',
      `<div style="display:grid;gap:6px">${accounts.map(a=>`<label style="display:flex;align-items:center;gap:8px;font-size:12px"><input type="checkbox" ${a.done?'checked':''} data-acc="${a.id}"/> <span style="min-width:22px">${a.icon}</span><b style="text-transform:uppercase;letter-spacing:0.06em">${a.label}</b><span style="font-size:11px;color:var(--dim)">${a.hint}</span>${a.url?`<a href="${a.url}" target="_blank" class="tui-badge" style="margin-left:auto">OPEN ↗</a>`:''}</label>`).join('')}</div>`
    )}
    ${tuiWin('violet','┤ YUBIKEY HEALTH — friendly diag ├',
      `<div class="tui-grid cols2 prose" style="font-size:12px">
        <div><b>WebAuthn:</b> ${info?.webAuthn.supported?'✅ '+info.webAuthn.details:'❌ No'}<br/>Secure: ${info?.secureContext?'YES':'NEEDS HTTPS'}<br/>rpId ${info?.rpId}</div>
        <div>CTAP2: ${info?.externalCTAP2?'YES':'?'}<br/>Platform: ${info?.platformAuth?'YES':'NO'}<br/>Conditional Mediation: ${info?.conditionalMediation?'YES':'NO'}</div>
      </div>
      <div class="prose" style="margin-top:8px">YubiKey Manager does <span class="ykman">ykman fido info</span> to show PIN set? retries left? min length? alwaysUv? Web API can't read that — that's why Manager app exists. We explain same info friendly in MANAGER tab.</div>`
    )}
  </div>`;
}

function viewManager(){
  // friendly TUI replacement for https://www.yubico.com/support/download/yubikey-manager/
  const pinQuest = `
    <div class="tui-grid cols2">
      <div class="tui-win yellow"><div class="tui-titlebar"><span>🔑 PIN QUEST — friendly version of ykman fido</span><span>STEP 1/3</span></div>
        <div class="tui-body prose">
          <b style="color:var(--yellow)">What is PIN?</b> Like phone lock for your YubiKey. Yubico says <b>numeric-only, 6+ digits</b> is best. Not stored anywhere, stays in secure chip.
          <div style="margin:8px 0;padding:8px;background:#000;border:1px solid #333">
            <div class="tui-ascii">PIN RULES (Yubico docs):
  8 tries total
  3 wrong → unplug + replug = reboot 🔌
  8 wrong → BLOCKED → reset wipes ALL logins!
  Bio Multi: shared with PIV if PIV enabled
  Default min: 4 regular, 6 FIPS</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">
            <button id="mgr-check-pin" class="tui-btn cyan">[1] CHECK STATUS</button>
            <button id="mgr-set-pin" class="tui-btn primary">[2] SET PIN via WebAuthn</button>
            <button id="mgr-test-pin" class="tui-btn green">[3] TEST PIN — PLAY</button>
          </div>
          <div id="mgr-pin-status" style="margin-top:8px;font-size:11px;font-weight:700"></div>
          <div style="margin-top:10px;font-size:11px;color:var(--dim)">Can't read PIN via browser (privacy). Real YubiKey Manager desktop does <span class="ykman">ykman fido info</span> to show retries left, <span class="ykman">ykman fido access change-pin</span> to set, <span class="ykman">ykman fido access set-min-pin-length 6</span> to enforce. We trigger real browser PIN dialog via create() — same chip, no terminal.</div>
        </div>
      </div>
      <div class="tui-win green"><div class="tui-titlebar"><span>🛡️ QUICK FIXES — no ykman needed</span><span>HELP</span></div>
        <div class="tui-body prose" style="font-size:12px">
          <b>PIN forgot? 3 wrong tries?</b> → Unplug YubiKey, replug, wait blink, try again.<br/>
          <b>Blocked (8 wrong)?</b> → Needs reset — but it <b>wipes all sites</b>! Check <a href="https://www.yubico.com/works-with-yubikey/catalog/" target="_blank">Works catalog</a> first to see impact.<br/>
          <b>NFC not working?</b> → Hold key flat on phone NFC spot 1-2s, don't move, touch gold when phone vibrates.<br/>
          <b>USB not blinking?</b> → Yubico Authenticator → ⚙️ Toggle apps → Enable FIDO2. Windows run as admin.<br/>
          <div style="margin-top:8px">
            <a href="https://www.yubico.com/support/download/yubikey-manager/" target="_blank" class="tui-btn" style="width:100%">⬇ DOWNLOAD YUBIKEY MANAGER (desktop) — official</a>
            <div style="font-size:10px;color:var(--dim);margin-top:4px">Official app for deep settings: PIV, OTP, OpenPGP, enable/disable interfaces. YubiPet covers 90% friendly.</div>
          </div>
        </div>
      </div>
    </div>
  `;

  const apps = `
    <div class="tui-win cyan"><div class="tui-titlebar"><span>📱 APPLICATIONS — friendly names for YubiKey Manager apps</span><span>TUI EDITION</span></div>
    <div class="tui-body">
      <div class="tui-grid cols2">
        ${[
          {k:'FIDO2 / WebAuthn', icon:'🔐', desc:'Passwordless login — GitHub, Google, Apple without passwords. This is what YubiPet uses! rpId binding stops phishing.', on:true, help:'Enabled if your key blinks on create()/get(). Disable via Manager if needed (not recommended). 25 resident passkeys max YK5 / 100 Bio.'},
          {k:'FIDO U2F', icon:'🛡️', desc:'Old 2FA — backup for sites still using U2F. Same chip, same gold touch.', on:true, help:'Same as FIDO2, legacy name. If you reset FIDO2, U2F wipes too.'},
          {k:'OTP — One-time Password', icon:'⌨️', desc:'Press gold disc → types one-time code like Yubico OTP. Old-school, works everywhere.', on:false, help:'YubiKey Manager → OTP → Configure. Slot 1 = short press, Slot 2 = long press 3s.'},
          {k:'OATH — Authenticator codes', icon:'🔢', desc:'6-digit codes like Google Authenticator but stored in YubiKey — needs Yubico Authenticator app to view.', on:true, help:'Yubico Authenticator app shows codes. Unlike phone, codes stay if phone dies.'},
          {k:'PIV — Certificates / Smart card', icon:'🏢', desc:'Work laptops ask for certificate (PIV). Shares PIN with FIDO2 on Bio Multi-protocol keys — careful if you set min length.', on:false, help:'Needs PIV management via Manager or ykman piv. Bio Multi: if PIV enabled, PIN 6-8 chars prior 5.7.4 else 6-63.'},
          {k:'OpenPGP', icon:'✉️', desc:'Encrypt emails, sign git commits — for nerds. Not needed for YubiPet feeding.', on:false, help:'Manager → OpenPGP → configure. Different PIN (6 admin + 6 user) than FIDO2 PIN.'},
        ].map(app=>`
          <div style="border:1.5px solid #333;background:#000;padding:10px;display:flex;gap:10px">
            <div style="font-size:22px">${app.icon}</div>
            <div style="flex:1">
              <div style="display:flex;align-items:center;gap:8px"><b style="font-size:12px;text-transform:uppercase;letter-spacing:0.06em">${app.k}</b><span class="tui-badge" style="background:${app.on?'var(--green)':'#333'};color:${app.on?'#000':'#999'};font-size:10px">${app.on?'ON':'OFF'}</span><button data-help="${app.k}" class="tui-badge help-app" style="background:#000;color:var(--cyan);cursor:pointer">[?]</button></div>
              <div style="font-size:11px;color:var(--dim);margin-top:4px">${app.desc}</div>
              <div id="help-${app.k.replace(/[^a-z0-9]/gi,'')}" style="display:none;margin-top:6px;font-size:11px;color:var(--yellow);border:1px dashed var(--dim);padding:6px">${app.help}</div>
              <div style="margin-top:6px;display:flex;gap:6px"><button class="tui-btn" style="font-size:10px;padding:4px 8px;min-height:28px" data-toggle="${app.k}">TOGGLE (needs Manager)</button><button class="tui-btn" style="font-size:10px;padding:4px 8px;min-height:28px" data-learn="${app.k}">LEARN</button></div>
            </div>
          </div>
        `).join('')}
      </div>
      <div style="margin-top:10px;font-size:11px;color:var(--dim)" class="prose">Toggle buttons simulate — real enable/disable needs YubiKey Manager desktop (Toggle Applications). YubiPet explains friendly instead of <span class="ykman">ykman config usb --disable ...</span>. For most users: keep FIDO2 ON, others OFF unless needed.</div>
    </div></div>
  `;

  const advanced = tuiWin('violet','┤ ADVANCED — min PIN length, alwaysUv, attestation, reset ├', `
    <div class="prose" style="font-size:12px">
      <div class="tui-grid cols2">
        <div>
          <b style="color:var(--violet)">minPinLength</b>: Org can enforce longer PIN via <span class="ykman">ykman fido access set-min-pin-length 6</span> or SDK <code>TrySetPinConfig</code> + allow-list RPs. Regular default 4, FIPS 6. Prior 5.7.4 Bio Multi: 6-8 if PIV enabled else 4-63. 5.7.4+ : 6-8 if PIV or 6-63 if not.<br/><br/>
          <b style="color:var(--violet)">alwaysUv</b>: If True → ignores RP <code>userVerification discouraged</code>, forces PIN/biometric every time. FIPS wants it. Check with <span class="ykman">ykman fido info</span> before toggling — <span class="ykman">toggle-always-uv</span> toggles both ways!<br/><br/>
          <b style="color:var(--violet)">Attestation</b>: Yubico checklist says use <code>direct</code> + save raw for model inspection (AAGUID → image). We use <code>none</code> privacy for demo, explain direct.
        </div>
        <div>
          <b style="color:var(--red)">⚠️ RESET</b> <span class="ykman">ykman fido reset</span><br/>
          Steps: remove key → reinsert → touch within 30s (5s window after power-up). Wipes U2F+FIDO2 ALL registrations! Check <a href="https://www.yubico.com/works-with-yubikey/catalog/" target="_blank">catalog</a> — Google/GitHub affected if FIDO2/U2F, TOTP/Yubico OTP not.<br/><br/>
          <button id="mgr-reset-info" class="tui-btn" style="border-color:var(--red);color:var(--red)">[R] RESET INFO — DON'T DO BLINDLY</button>
          <div style="margin-top:8px;font-size:11px">Friendly version: think reset = factory reset phone — need re-add YubiKey everywhere.</div>
        </div>
      </div>
    </div>
  `);

  return `<div class="tui-screen">
    ${tuiWin('yellow','┤ YUBIKEY MANAGER — FRIENDLY TUI EDITION — makes https://www.yubico.com/support/download/yubikey-manager/ less scary ├',
      `<div class="prose">Official YubiKey Manager desktop app is powerful but looks like terminal + checkboxes — scary. YubiPet TUI makes same tasks a cute quest: set PIN, enable apps, test login. <b>90% of users just need FIDO2 + PIN</b> — we do that with real WebAuthn, no <span class="ykman">ykman</span> download. For PIV/OTP/OpenPGP deep config, we link to official download with friendly guide.`+
      `<br/><br/><span class="tui-badge" style="background:var(--green);color:#000">NO TERMINAL NEEDED</span> <span class="tui-badge" style="background:var(--cyan);color:#000">REAL WEBAUTHN</span> <span class="tui-badge" style="background:var(--yellow);color:#000">RETRO TUI</span></div>`
    )}
    ${pinQuest}
    ${apps}
    ${advanced}
    ${tuiWin('orange','┤ HOW YUBIPET REPLACES ykman COMMANDS — cheat sheet ├',
      `<div class="prose" style="font-size:11px"><table style="width:100%;border-collapse:collapse"><tr><th style="text-align:left;border-bottom:1px solid #333">You want</th><th style="text-align:left;border-bottom:1px solid #333">Scary ykman</th><th style="text-align:left;border-bottom:1px solid #333">YubiPet friendly</th></tr>
        <tr><td>Check if PIN set, retries left</td><td><span class="ykman">ykman fido info</span></td><td>MANAGER → CHECK STATUS → shows probe + explains retries 8/3/8 rule</td></tr>
        <tr><td>Set/change PIN</td><td><span class="ykman">ykman fido access change-pin</span></td><td>FEED → SEAL HOARD or MANAGER → SET PIN — browser asks, no terminal</td></tr>
        <tr><td>Enforce longer PIN</td><td><span class="ykman">ykman fido access set-min-pin-length 6</span></td><td>MANAGER → Advanced → explains min length + org policy</td></tr>
        <tr><td>Toggle always require PIN</td><td><span class="ykman">ykman fido access toggle-always-uv</span></td><td>MANAGER → Advanced → explains alwaysUv FIPS</td></tr>
        <tr><td>Reset YubiKey</td><td><span class="ykman">ykman fido reset</span></td><td>MANAGER → RESET INFO — warning + catalog check + re-add guide</td></tr>
        <tr><td>List creds</td><td>No ykman list-all (privacy)</td><td>VAULT — local tracking yubipet_vault_v1[], export JSON</td></tr>
      </table></div>`
    )}
  </div>`;
}

function viewGuide(){
  return `<div class="tui-screen">
    ${tuiWin('cyan','┤ GUIDE — YUBICO DOCS IN TUI — WebAuthn, PIN, rpId ├',
      `<div class="prose">
        <h3>1. WebAuthn checklist — Yubico</h3>
        <div class="tui-ascii" style="font-size:11px;background:#000;padding:8px;border:1px solid #333">
  CREATE()                                 GET()
  --------                                 ------
  rp.id = hostname (who-e.com)             rpId = hostname
  rp.name = "YubiPet — Who-e.com"          allowCredentials = vault[]
  user.id = random 32B                     challenge = random 32B
  user.name = "yubipet"                    uv = preferred
  displayName = NICKNAME (before create!)  hints = ["security-key"]
  challenge = random 32B
  pubKeyCredParams = -7 ES256, -257 RS256
  excludeCredentials = vault (no dupes)
  authenticatorSelection:
    attachment = cross-platform (YubiKey)
    residentKey = discouraged (2FA) / required (passkey 25/100)
    userVerification = preferred / required
  attestation = none (privacy) / direct (model)
  timeout 60000
  extensions: credProps, minPinLength

  Yubico: explicit UV — required = passwordless (Scenario1), discouraged = 2nd factor (Scenario2)
  We use preferred balanced, required when resident.
  Use transport hint security-key to guide UX (if no NFC).
  Consider HMAC Secret, Cred Protect.
        </div>
        <h3>2. rpId binding — why phishing fails</h3>
        <p>Registration: <code>rp.id = location.hostname</code>. Auth: <code>rpId = location.hostname</code>. Browser enforces: evil-login.com can't use cred bound to who-e.com — throws. That's the core trick. Always hostname, not hard-coded.</p>
        <div class="tui-ascii" style="background:#000;padding:8px;border:1px solid var(--green)">
  who-e.com creates cred → rpId=who-e.com
  User goes to evil-login.com (phish)
  evil-login.com tries get() with same id
  → Browser: ❌ rpId mismatch — credential not found
  → Phisher sunk ⚓️
        </div>
        <h3>3. Resident vs non-resident</h3>
        <p>Non-resident = server stores wrapper, YubiKey unlimited. Resident/discoverable = passkey stored on key, YK5 25 max, Bio 100, login without username (empty allowCredentials). Browser can't enumerate — no list-all API. Need resident discovery via empty allowCredentials + required.</p>
        <h3>4. YubiKey Manager friendly</h3>
        <p>Official: <a href="https://www.yubico.com/support/download/yubikey-manager/" target="_blank">Download YubiKey Manager</a> — desktop GUI for FIDO2 PIN, OTP slots, PIV certs, OATH, OpenPGP, enable/disable interfaces.<br/>YubiPet TUI: same concepts but cute quests — no terminal, real WebAuthn for PIN/FIDO2, explains others, links to official when needed.</p>
        <h3>5. Links — add YubiKey to real accounts</h3>
        <div style="display:grid;gap:4px">${accounts.map(a=>`<div> ${a.icon} <a href="${a.url}" target="_blank">${a.label}</a> — ${a.hint}</div>`).join('')}</div>
        <h3>6. Docs</h3>
        <div style="font-size:11px">
          <a href="https://developers.yubico.com/WebAuthn/" target="_blank">WebAuthn Overview</a> • <a href="https://developers.yubico.com/WebAuthn/WebAuthn-Readiness-Checklist/" target="_blank">Readiness Checklist</a> • <a href="https://support.yubico.com/hc/en-us/articles/360016615919" target="_blank">PINs</a> • <a href="https://docs.yubico.com/hardware/yubikey/yk-manual/fido2.html" target="_blank">FIDO2 Manual</a> • <a href="https://www.yubico.com/support/download/yubikey-manager/" target="_blank">YubiKey Manager</a> • <a href="https://www.yubico.com/works-with-yubikey/catalog/" target="_blank">Catalog</a>
        </div>
      </div>`
    )}
  </div>`;
}

function viewShare(){
  return `<div class="tui-screen">
    ${tuiWin('pink','┤ SHARE — VICTORY CARD 1080x1350 — parchment ├',
      `<div style="display:grid;place-items:center"><canvas id="victory-canvas" width="1080" height="1350" style="width:100%;max-width:420px;border:2px solid #000;box-shadow:4px 4px 0 #000"></canvas></div>
       <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap"><button id="share-web" class="tui-btn primary">📤 SHARE</button><button id="dl-card" class="tui-btn">💾 DOWNLOAD PNG</button><button id="copy-link" class="tui-btn">🔗 COPY who-e.com</button></div>
       <div id="share-status" style="margin-top:8px;font-size:11px;font-weight:700"></div>`
    )}
    ${tuiWin('cyan','┤ STATS ├', `<div style="font-size:12px">LVL ${state.level} • XP ${state.xp} • HONOR ${state.honor} • TREATS ${state.treats} • STREAK ${state.streak} • RISK ${Math.round(state.risk)}% • MESS ${Math.round(state.mess)}% • VAULT ${vault.length} • ACC DONE ${accounts.filter(a=>a.done).length}/${accounts.length} • SWAT HIGH ${state.pawScore}<br/>rpId ${info?.rpId||location.hostname} • who-e.com • local only • no tracking</div>`)}
  </div>`;
}

function bottomNav(){
  const items: {id:typeof tab, label:string, k:string, icon:string}[] = [
    {id:'home', label:'PET', k:'F1', icon:'🐾'},
    {id:'vault', label:'VAULT', k:'F2', icon:'🛡️'},
    {id:'manager', label:'MANAGER', k:'F3', icon:'🔧'},
    {id:'guide', label:'GUIDE', k:'F4', icon:'📚'},
    {id:'share', label:'SHARE', k:'F5', icon:'🎨'},
  ];
  return `<nav class="tui-bottombar">${items.map(it=>`<button data-tab="${it.id}" class="${tab===it.id?'active':''}"><span class="k">${it.k}</span> <span>${it.icon}</span> <span>${it.label}</span></button>`).join('')}<div style="flex:1"></div><div style="padding:0 10px;color:var(--dim);display:flex;gap:8px;align-items:center"><span>█</span><span class="tui-blink">_</span><span>${raiderQuips[Math.floor(Math.random()*raiderQuips.length)].slice(0,42)}</span></div></nav>`;
}

function render(){
  const app = document.getElementById('app')!;
  let main='';
  if(tab==='home') main=viewHome();
  else if(tab==='vault') main=viewVault();
  else if(tab==='manager') main=viewManager();
  else if(tab==='guide') main=viewGuide();
  else main=viewShare();

  app.innerHTML = `${topbar()}${main}${bottomNav()}<div style="max-width:980px;margin:12px auto;padding:0 12px;font-size:10px;color:var(--dim);text-align:center">Solo personal project, no connection to Yubico/employer, free-tier only • Yubico docs: developers.yubico.com • who-e.com • MIT • ${new Date().getFullYear()} • TUI v7 — makes YubiKey Manager friendly, no ykman needed</div>`;
  bind();
  if(tab==='share') drawVictory();
}

function bind(){
  document.querySelectorAll('[data-tab]').forEach(b=> b.addEventListener('click', (e)=>{
    const t=(e.currentTarget as HTMLElement).getAttribute('data-tab') as typeof tab;
    if(t){ tab=t; petSound('boop'); render(); }
  }));
  el('btn-talk')?.addEventListener('click',()=>{ talkIdx++; render(); });
  el('btn-boop')?.addEventListener('click',()=>{ talkIdx++; petSound('meow'); fireTreats(3); render(); });
  el('btn-horn')?.addEventListener('click',()=>{ raidHorn(); fireConfetti(30,'coins'); petSound('horn'); });
  // home PET controls
  el('btn-feed')?.addEventListener('click',()=>{
    if(state.treats<=0){ petSound('meow'); alert('No treats 🐟 — do quests!'); return; }
    feedPet(state); petSound('boop'); fireTreats(4); addXP(state,6); render();
  });
  el('btn-care')?.addEventListener('click',()=>{
    if(state.ghost){ if(state.lives<=0){ alert('No lives'); return; } if(revive(state)){ petSound('purr'); fireConfetti(40,'confetti'); alert('Revived! 1 life used'); addXP(state,32);} }
    else { cleanMess(state); petSound('purr'); fireTreats(5); addXP(state,12); }
    render();
  });
  el('btn-play')?.addEventListener('click',()=>{ vault.length? doBattle() : startSwat(); });

  el('q1-probe')?.addEventListener('click', async()=>{ info=await getPlatformInfo(); petSound('boop'); render(); });
  el('q1-done')?.addEventListener('click',()=>{ if(!state.completed.includes(1)){ completeLevel(state,1); addXP(state,28); petSound('victory'); fireConfetti(28,'confetti'); } render(); });
  el('q2-go-man')?.addEventListener('click',()=>{ tab='manager'; render(); });
  el('q2-set-pin')?.addEventListener('click',()=>{ tab='manager'; render(); setTimeout(()=> el('mgr-set-pin')?.click(), 200); });
  const nickInput = el('pet-nick') as HTMLInputElement | null;
  nickInput?.addEventListener('input',(e)=>{ nickname=(e.target as HTMLInputElement).value; localStorage.setItem('yubipet_nick_v1', nickname); });
  el('q3-seal')?.addEventListener('click',()=> doSeal());
  el('q4-battle')?.addEventListener('click',()=> doBattle());
  el('q4-swat')?.addEventListener('click',()=> startSwat());
  el('q5-oath')?.addEventListener('click',()=>{
    const done=accounts.filter(a=>a.done).length;
    if(done<3 && !confirm(`Only ${done} accounts ticked — need 3+ for 9 lives. Continue?`)) return;
    if(!state.completed.includes(5)) completeLevel(state,5);
    addXP(state,88); state.lives=9; state.ghost=false; saveState(state); petSound('victory'); fireConfetti(60,'coins');
    const s=el('oath-status'); if(s) s.textContent=`Oath sworn! 9 lives — ${done} linked`;
    render();
  });

  // swat + vault bindings
  document.querySelectorAll('[data-acc]').forEach(cb=>{
    cb.addEventListener('change',(e)=>{
      const id=(e.currentTarget as HTMLElement).getAttribute('data-acc')!;
      const checked=(e.currentTarget as HTMLInputElement).checked;
      accounts=accounts.map(a=> a.id===id?{...a,done:checked}:a);
      saveAccounts(accounts);
      if(checked){ addXP(state,14); petSound('boop'); }
      saveState(state);
    });
  });
  document.querySelectorAll('.test-cred').forEach(b=> b.addEventListener('click', async (e)=>{
    const id=(e.currentTarget as HTMLElement).getAttribute('data-test')!; await doBattle(id);
  }));
  document.querySelectorAll('[data-del]').forEach(b=> b.addEventListener('click', (e)=>{
    const id=(e.currentTarget as HTMLElement).getAttribute('data-del')!;
    if(!confirm(`Remove ${shortId(id)} local? Key stays on YubiKey.`)) return;
    vault=vault.filter(c=>c.rawIdB64!==id); saveVault(vault); state.credentialCount=vault.length; saveState(state); petSound('swat'); render();
  }));
  el('exp-vault')?.addEventListener('click',()=>{
    const blob=new Blob([exportJSON(state)],{type:'application/json'});
    const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download=`yubipet-backup-${new Date().toISOString().slice(0,10)}.json`; a.click(); URL.revokeObjectURL(url);
  });
  const impFile = el('imp-file') as HTMLInputElement | null;
  el('imp-vault')?.addEventListener('click',()=> impFile?.click());
  impFile?.addEventListener('change', async (e)=>{
    const file=(e.target as HTMLInputElement).files?.[0]; if(!file) return;
    const text=await file.text();
    if(importJSON(text)){ vault=getVault(); accounts=loadAccounts(); state=loadState(); petSound('victory'); alert('Import OK'); render(); } else alert('Invalid JSON');
  });
  el('clr-vault')?.addEventListener('click',()=>{
    if(!confirm('Clear local vault? YubiKey keeps keys, but tracking lost. Backup first!')) return;
    clearVault(); vault=[]; state.credentialCount=0; saveState(state); petSound('alarm'); render();
  });

  // manager bindings
  el('mgr-check-pin')?.addEventListener('click', async ()=>{
    const s=el('mgr-pin-status'); if(s) s.textContent='Checking… (browser cannot read PIN — privacy). We explain retries rule.';
    info=await getPlatformInfo(); await new Promise(r=>setTimeout(r,600));
    if(s) s.textContent=`WebAuthn ${info?.webAuthn.supported?'OK':'NO'} • Secure ${info?.secureContext?'YES':'NO'} • rpId ${info?.rpId} — PIN status: cannot read via Web API, need Yubico Authenticator → shows PIN set? retries left (8 total, 3 fails → replug). If you never set PIN, browser will prompt on next SEAL.`;
    petSound('boop');
  });
  el('mgr-set-pin')?.addEventListener('click', async ()=> { await doSeal(true); });
  el('mgr-test-pin')?.addEventListener('click', async ()=> { await doBattle(); });
  el('mgr-reset-info')?.addEventListener('click', ()=>{
    const s=el('mgr-pin-status');
    if(s) s.textContent='RESET = factory reset FIDO — removes from device, wipes U2F+FIDO2 all sites, need re-add everywhere. Steps: remove key, reinsert, touch within 30s (5s window). Check catalog first! https://www.yubico.com/works-with-yubikey/catalog/';
    alert('⚠️ ykman fido reset wipes ALL FIDO2/U2F! Check catalog, re-register after. For most users: never reset unless blocked (8 wrong PIN).');
  });
  document.querySelectorAll('.help-app').forEach(b=> b.addEventListener('click',(e)=>{
    const k=(e.currentTarget as HTMLElement).getAttribute('data-help')!;
    const id='help-'+k.replace(/[^a-z0-9]/gi,'');
    const div=el(id); if(div) div.style.display = div.style.display==='none'?'block':'none';
  }));
  document.querySelectorAll('[data-toggle]').forEach(b=> b.addEventListener('click',(e)=>{
    const k=(e.currentTarget as HTMLElement).getAttribute('data-toggle')!;
    alert(`Toggle ${k} → needs YubiKey Manager desktop (official). YubiPet explains friendly: keep FIDO2 ON, others OFF unless you need OTP/PIV/OATH. Download: https://www.yubico.com/support/download/yubikey-manager/ — then Apps → toggle.`);
  }));
  document.querySelectorAll('[data-learn]').forEach(b=> b.addEventListener('click',(e)=>{
    const k=(e.currentTarget as HTMLElement).getAttribute('data-learn')!;
    alert(`${k} — Learn: Official docs https://docs.yubico.com/ + YubiKey Manager shows ON/OFF. YubiPet TUI keeps it simple: FIDO2 = passwordless login (what we use), OTP = old codes, OATH = authenticator 6-digits inside key, PIV = work certs, OpenPGP = nerd email.`);
  }));

  // share
  el('share-web')?.addEventListener('click', async ()=>{
    const canvas=el('victory-canvas') as HTMLCanvasElement | null; if(!canvas) return;
    try{
      const blob: Blob|null = await new Promise(r=> canvas.toBlob(b=>r(b),'image/png'));
      if(!blob) throw new Error('no blob');
      const file=new File([blob],'yubipet.png',{type:'image/png'});
      // @ts-ignore
      if(navigator.canShare && navigator.canShare({files:[file]})){
        // @ts-ignore
        await navigator.share({title:'YubiPet', text:`I kept YubiPet alive ${state.streak} winters @ who-e.com`, files:[file]});
      } else await navigator.clipboard.writeText('https://who-e.com');
      const st=el('share-status'); if(st) st.textContent='Shared!';
      petSound('victory');
    } catch{ const st=el('share-status'); if(st) st.textContent='Download PNG instead'; }
  });
  el('dl-card')?.addEventListener('click',()=>{
    const canvas=el('victory-canvas') as HTMLCanvasElement | null; if(!canvas) return;
    const url=canvas.toDataURL('image/png'); const a=document.createElement('a'); a.href=url; a.download=`yubipet-${state.level}-${state.streak}w.png`; a.click(); petSound('boop');
  });
  el('copy-link')?.addEventListener('click', async ()=>{
    try{ await navigator.clipboard.writeText('https://who-e.com'); petSound('boop'); } catch{}
    const st=el('share-status'); if(st) st.textContent='Copied who-e.com';
  });

  // keyboard F1-F5
  window.addEventListener('keydown', (e)=>{
    if(e.key==='F1'){ e.preventDefault(); tab='home'; render(); }
    if(e.key==='F2'){ e.preventDefault(); tab='vault'; render(); }
    if(e.key==='F3'){ e.preventDefault(); tab='manager'; render(); }
    if(e.key==='F4'){ e.preventDefault(); tab='guide'; render(); }
    if(e.key==='F5'){ e.preventDefault(); tab='share'; render(); }
  }, {once:true});
}

async function doSeal(fromManager=false){
  const statusEl = fromManager? el('mgr-pin-status') : el('seal-status');
  const nick = (el('pet-nick') as HTMLInputElement)?.value || nickname || 'My YubiKey';
  nickname = nick; localStorage.setItem('yubipet_nick_v1', nick);
  const rk = (el('rk-req') as HTMLInputElement)?.checked ? 'required' : 'discouraged' as const;
  if(statusEl) statusEl.textContent='⏳ Waiting for YubiKey touch… 🔔 boop gold disc!';
  petSound('boop');
  try{
    const res = await registerCredential(nick, { residentKey: rk, userVerification: rk==='required'?'required':'preferred' });
    if(!res.ok){ if(statusEl) statusEl.textContent='❌ '+(res.error||'Failed'); petSound('alarm'); return; }
    vault=getVault(); state.credentialCount=vault.length;
    if(!state.completed.includes(3)) completeLevel(state,3);
    if(!state.completed.includes(2)) completeLevel(state,2);
    addXP(state, rk==='required'?96:72);
    if(statusEl) statusEl.textContent=`✅ Sealed! ${res.cred?.nickname} ${shortId(res.cred!.rawIdB64)} — PIN ${rk==='required'?'passkey':'2FA'} OK — hunger -32`;
    state.hunger=Math.max(0,state.hunger-32); saveState(state);
    petSound('forge'); fireConfetti(48,'coins'); addTreats(state,3);
    render();
  } catch(e:any){
    if(statusEl) statusEl.textContent='❌ '+(e?.message||String(e));
    petSound('alarm');
  }
}

async function doBattle(credId?:string){
  const statusEl = el('battle-status') || el('mgr-pin-status');
  if(statusEl) statusEl.textContent='⏳ Touch disc to battle… ⚔️';
  petSound('boop');
  try{
    const res = await authenticateWithCredential(credId, {userVerification:'preferred'});
    if(!res.ok){
      if(statusEl) statusEl.textContent='❌ '+(res.error||'Failed');
      petSound('alarm'); return;
    }
    vault=getVault();
    if(!state.completed.includes(4)) completeLevel(state,4);
    battleWon(state); addXP(state,48); petSound('victory'); fireConfetti(40,'coins'); fireTreats(6);
    if(statusEl) statusEl.textContent=`✅ Victory! rpId ${res.cred?.rpId} held — phishing fails. Happy +18`;
    render();
  } catch(e:any){
    if(statusEl) statusEl.textContent='❌ '+(e?.message||String(e));
    petSound('alarm');
  }
}

function startSwat(){
  const area=el('swat-area'); const grid=el('swat-grid'); const scoreEl=el('swat-score');
  if(!area||!grid) return;
  area.style.display='block'; grid.innerHTML=''; let score=0; let active=-1; const cells: HTMLElement[]=[];
  for(let i=0;i<9;i++){
    const c=document.createElement('button'); c.className='tui-btn'; c.style.width='56px'; c.style.height='56px'; c.textContent='·';
    c.addEventListener('click',()=>{ if(i===active){ score++; if(scoreEl) scoreEl.textContent=String(score); petSound('swat'); active=-1; c.textContent='·'; } });
    cells.push(c); grid.appendChild(c);
  }
  let iv=setInterval(()=>{
    if(active!==-1 && cells[active]) cells[active].textContent='·';
    active=Math.floor(Math.random()*9); cells[active].textContent='🏴‍☠️'; petSound('boop');
  },800);
  setTimeout(()=>{
    clearInterval(iv); if(active!==-1) cells[active].textContent='·';
    if(score>state.pawScore){ state.pawScore=score; saveState(state); }
    addXP(state, score*3); petSound(score>6?'victory':'meow'); alert(`Swat ${score} — ${score>6?'YubiPet proud!':'Practice!'}`);
    area.style.display='none'; render();
  },12000);
}

function drawVictory(){
  const canvas=el('victory-canvas') as HTMLCanvasElement | null; if(!canvas) return;
  const src=generateVictoryCard(state);
  const ctx=canvas.getContext('2d')!; ctx.drawImage(src,0,0,canvas.width,canvas.height);
}

async function init(){
  vault=getVault(); state=loadState(); accounts=loadAccounts();
  try{ info=await getPlatformInfo(); } catch{}
  render();
  setInterval(()=>{ state=loadState(); vault=getVault(); if(Math.random()<0.08) render(); }, 60000);
}
init();
