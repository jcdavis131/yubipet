// YubiPet v8 Classic — muted basic tamagotchi, pet-centered, no horn/fart
// Solo personal project, no Yubico/employer, public free-tier only — https://who-e.com
// Classic aesthetic: small shell 400px, beige #E8DFC6, LCD #9EA888, no neon

import { yubiPetSVG, fireConfetti, fireTreats } from './sprite';
import type { Mood } from './sprite';
import {
  isWebAuthnSupported, getPlatformInfo, registerCredential, authenticateWithCredential,
  getVault, saveVault, clearVault, petTalks, raiderQuips
} from './webauthn';
import type { YubiPetCred } from './webauthn';
import {
  loadState, saveState, loadAccounts, saveAccounts,
  addXP, completeLevel, addTreats, feedPet, cleanMess, battleWon, revive,
  exportJSON, importJSON, generateVictoryCard, petSound,
  GameState, AccountItem
} from './game';

let state: GameState = loadState();
let accounts: AccountItem[] = loadAccounts();
let vault: YubiPetCred[] = getVault();
let tab: 'home'|'vault'|'manager'|'guide'|'share' = 'home';
let nickname = localStorage.getItem('yubipet_nick_v1') || 'Fana Guard';
let talkIdx = Math.floor(Math.random()*petTalks.length);
let info: Awaited<ReturnType<typeof getPlatformInfo>> | null = null;

function el(id:string){ return document.getElementById(id); }
function shortId(s:string){ return s.slice(0,6)+'…'+s.slice(-3); }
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

function asciiPet(m: Mood){
  const faces: Record<string,string> = {
    idle: '( o.o )',
    happy: '( ^.^ )',
    sleepy: '(-.-) zZ',
    purr: '( =^·^= )',
    judgmental: '( ¬_¬ )',
    battle: '( >o< )',
    ghost: '( x_x )',
    swat: '( >o< )',
    thinking: '( o_o )',
  };
  const f = faces[m] || faces.idle;
  const lvl = String(state.level).padStart(2,'0');
  const alive = state.ghost ? 'GHOST' : 'ALIVE';
  // super basic centered, no YUBIKEY box
  return `  /\\_/\\  
 ${f}
  > ^ < 
 ${alive} LVL${lvl}`;
}

function bar(pct:number){
  const filled = Math.round((pct/100)*10);
  return '█'.repeat(filled) + '░'.repeat(10-filled);
}

function topLine(){
  return `<div class="shell-top"><span class="brand">YUBIPET</span><span>LVL ${state.level} • ${state.xp}XP • VAULT ${vault.length}</span><span class="ver">CLASSIC</span></div>`;
}

function lcdBlock(){
  const m = mood();
  const h = Math.round(state.hunger), ha = Math.round(state.happy), he = Math.round(state.health), me = Math.round(state.mess);
  return `
    <div class="lcd">
      <div class="lcd-inner">
        <div class="lcd-title">● ${state.ghost?'GHOST MODE':'TAMAGOTCHI LIVE'} • ${m.toUpperCase()} • ${nickname}</div>
        <div class="pet-ascii">${asciiPet(m)}</div>
        <div class="pet-svg-wrap">${yubiPetSVG(m, 56, state.hat)}</div>
        <div class="lcd-meta">
          <div class="meter"><span class="lab">HUN</span><span class="bar"><span class="fill" style="width:${100-state.hunger}%"></span></span><span class="val">${bar(100-h)} ${h}%</span></div>
          <div class="meter"><span class="lab">HAP</span><span class="bar"><span class="fill" style="width:${state.happy}%"></span></span><span class="val">${bar(ha)} ${ha}%</span></div>
          <div class="meter"><span class="lab">HEA</span><span class="bar"><span class="fill" style="width:${state.health}%"></span></span><span class="val">${bar(he)} ${he}%</span></div>
          <div class="meter"><span class="lab">MES</span><span class="bar"><span class="fill" style="width:${state.mess}%"></span></span><span class="val">${bar(me)} ${me}%</span></div>
        </div>
        <div class="lcd-footer">${state.lastBattleAt?`last battle ${fmtAgo(state.lastBattleAt)} • `:' '}${state.treats} treats • ${state.streak} winters • ${fmtAgo(state.lastSeenAt)} ago</div>
        ${state.ghost?`<div style="position:absolute;inset:0;display:grid;place-items:center;background:rgba(20,16,10,0.72);color:var(--paper);font-weight:700;text-align:center;font-size:12px;z-index:2">GHOST<br/>needs care • ${state.lives} lives</div>`:''}
      </div>
    </div>
  `;
}

function controlsBlock(){
  return `
    <div class="controls">
      <button id="btn-feed" class="ctrl"><span class="ic">🐟</span><span>FEED</span></button>
      <button id="btn-play" class="ctrl"><span class="ic">⚔️</span><span>PLAY</span></button>
      <button id="btn-care" class="ctrl"><span class="ic">🧹</span><span>CARE</span></button>
    </div>
  `;
}

function talkBlock(){
  const t = petTalks[talkIdx % petTalks.length];
  const quip = raiderQuips[Math.floor(Math.random()*raiderQuips.length)];
  return `<div class="talk"><b>${t}</b><br/><span class="muted">${quip.slice(0,72)}</span> <button id="btn-talk" style="border:0;background:transparent;text-decoration:underline;font-size:10px;font-weight:700;cursor:pointer;text-transform:uppercase">talk ↻</button></div>`;
}

function questForTab(){
  if(tab!=='home') return '';
  const doneCount = state.completed.length;
  const next = [1,2,3,4,5].find(n=>!state.completed.includes(n)) || 5;
  const quests: Record<number,{title:string,desc:string,actions:string}> = {
    1:{title:'1. WAKE — PROBE', desc:'Plug YubiKey. YubiPet checks WebAuthn, CTAP2, platform auth. No terminal, no ykman.', actions:`<button id="q1-probe" class="btn small">🔍 PROBE</button><button id="q1-done" class="btn small primary">✓ MARK AWAKE +25XP</button>`},
    2:{title:'2. FEED CLAW — PIN FRIENDLY', desc:'PIN stays in chip. Numeric 6+ digits best per Yubico. 8 tries total. 3 wrong → unplug/replug. 8 wrong → BLOCKED → reset wipes ALL logins. Bio Multi shares PIN with PIV if enabled. Go to MANAGER for friendly PIN quest.', actions:`<button id="q2-go-man" class="btn small primary">→ MANAGER FOR PIN</button><button id="q2-set-pin" class="btn small">TRY SET PIN</button>`},
    3:{title:'3. SEAL HOARD — REAL create()', desc:`rpId=${location.hostname} so phishing fails, 32B challenge, -7 ES256/-257 RS256, excludeCredentials (no dupes), cross-platform, residentKey discouraged (2FA) vs required (passkey 25 YK5/100 Bio). Nickname before create per Yubico. Vault ${vault.length} stored locally only.`, actions:`
      <div style="display:grid;gap:6px;width:100%">
        <input id="pet-nick" class="input" placeholder="nickname for this key" value="${nickname.replace(/"/g,'&quot;')}"/>
        <label class="check"><input type="checkbox" id="rk-req"/> Passkey (resident, stays on key)</label>
        <div class="btn-row"><button id="q3-seal" class="btn primary">ᛟ SEAL — REAL CREATE()</button><span id="seal-status" style="font-size:10px;font-weight:700"></span></div>
      </div>`},
    4:{title:'4. BATTLE — REAL get()', desc:'allowCredentials=vault. If evil-login.com tries your who-e.com cred, browser blocks — that is anti-phish. Win = happy + treats. No ykman.', actions:`<div class="btn-row"><button id="q4-battle" class="btn primary">⚔️ BATTLE — REAL GET()</button><button id="q4-swat" class="btn small">PAW-SWAT</button><span id="battle-status" style="font-size:10px;font-weight:700"></span></div><div id="swat-area" style="display:none;margin-top:8px"><div style="font-size:10px">3×3 — 12s — hit raids</div><div id="swat-grid" style="display:grid;grid-template-columns:repeat(3,52px);gap:5px;margin-top:6px"></div><div style="font-size:10px;margin-top:6px"><span id="swat-score">0</span> • high <span id="swat-high">${state.pawScore}</span></div></div>`},
    5:{title:'5. OATH — 2ND KEY + CODES', desc:'Add to GitHub/Google/Apple + second key + paper codes (not screenshot). Reset wipes FIDO2/U2F — check catalog first. Export vault JSON for backup — private keys stay on YubiKey chip.', actions:`
      <div id="oath-list" style="display:grid;gap:4px;margin:6px 0">${accounts.slice(0,6).map(a=>`<label class="check"><input type="checkbox" ${a.done?'checked':''} data-acc="${a.id}"/> ${a.icon} ${a.label} — <span style="color:var(--ink-dim)">${a.hint}</span></label>`).join('')}</div>
      <div class="btn-row"><button id="q5-oath" class="btn primary">📜 TAKE OATH +250XP</button><span id="oath-status" style="font-size:10px"></span></div>`},
  };
  const cur = quests[next];
  const total = 5;
  return `
    <div class="panel">
      <div class="panel-title"><span>QUEST</span><span class="progress"><span>${doneCount}/${total} done</span><span class="dots">${[1,2,3,4,5].map(n=>`<span class="dot ${state.completed.includes(n)?'on':''}"></span>`).join('')}</span></span></div>
      <div class="action-title">${cur.title} ${state.completed.includes(next)?'✓':''}</div>
      <div class="prose">${cur.desc}</div>
      <div style="margin-top:8px">${cur.actions}</div>
    </div>
  `;
}

function viewVault(){
  const list = vault.length? vault.map(c=>`
    <div class="vault-item">
      <div class="id">${c.icon||'🐾'} ${c.nickname} — ${shortId(c.rawIdB64)} — ${c.residentKey?'PASSKEY':'2FA'}</div>
      <div class="meta">rpId ${c.rpId} • ${c.alg===-7?'ES256':'RS256'} • ${new Date(c.createdAt).toLocaleDateString()} • last ${fmtAgo(c.lastUsedAt)}</div>
      <div class="btn-row"><button data-test="${c.rawIdB64}" class="btn small test-cred">TEST</button><button data-del="${c.rawIdB64}" class="btn small ghost">REMOVE</button></div>
    </div>`).join('') : `<div class="prose">No creds yet — do SEAL in PET tab. Real create() needed. Browser can't list YubiKey (privacy), so we track locally yubipet_vault_v1.</div>`;

  return `
    <div class="panel">
      <div class="panel-title"><span>VAULT — local only</span><span>${vault.length}</span></div>
      <div class="prose" style="margin-bottom:8px">Local tracking — private key stays on YubiKey chip. Export JSON backup.</div>
      <div class="btn-row" style="margin-bottom:10px"><button id="exp-vault" class="btn small">EXPORT JSON</button><button id="imp-vault" class="btn small">IMPORT</button><button id="clr-vault" class="btn small ghost">CLEAR LOCAL</button><input type="file" id="imp-file" accept=".json" style="display:none"/></div>
      <div>${list}</div>
    </div>
    <div class="panel" style="margin-top:10px">
      <div class="panel-title"><span>ACCOUNTS</span><span>${accounts.filter(a=>a.done).length}/${accounts.length}</span></div>
      <div style="display:grid;gap:3px">${accounts.map(a=>`<label class="check"><input type="checkbox" ${a.done?'checked':''} data-acc="${a.id}"/> ${a.icon} <b>${a.label}</b> <span style="font-size:10px;color:var(--ink-dim)">${a.hint}</span></label>`).join('')}</div>
    </div>
  `;
}

function viewManager(){
  return `
    <div class="panel">
      <div class="panel-title"><span>MANAGER — friendly ykman</span><span><a href="https://www.yubico.com/support/download/yubikey-manager/" target="_blank">OFFICIAL ↓</a></span></div>
      <div class="prose" style="margin-bottom:8px">Replaces scary terminal with quests. No <code>ykman fido info</code> needed for 90% — just FIDO2 + PIN via browser dialog.</div>
      <div style="border:1.6px solid var(--line);border-radius:8px;background:var(--paper);padding:8px 9px">
        <div class="action-title">🔑 PIN QUEST — 8 / 3 / 8 rule</div>
        <div class="prose" style="font-size:11px;white-space:pre-wrap">PIN = phone lock for YubiKey
8 tries total
3 wrong → unplug + replug = reboot
8 wrong → BLOCKED → reset wipes ALL logins
Numeric 6+ digits best (Yubico)
Bio Multi: shared with PIV if PIV enabled
Default min: 4 regular, 6 FIPS</div>
        <div class="btn-row"><button id="mgr-check-pin" class="btn small">CHECK STATUS</button><button id="mgr-set-pin" class="btn small primary">SET PIN</button><button id="mgr-test-pin" class="btn small">TEST PIN</button></div>
        <div id="mgr-pin-status" style="margin-top:6px;font-size:10px;font-weight:700;color:var(--ink-dim)"></div>
      </div>
      <div style="margin-top:10px;display:grid;gap:6px">
        ${[
          {k:'FIDO2 / WebAuthn', on:true, desc:'Passwordless — GitHub, Google, Apple. rpId binding stops phishing. 25 resident YK5 / 100 Bio.'},
          {k:'FIDO U2F', on:true, desc:'Old 2FA backup. Same chip, same gold touch.'},
          {k:'OTP', on:false, desc:'Press disc → types code. Slot1 short, Slot2 long 3s.'},
          {k:'OATH TOTP', on:true, desc:'6-digit codes inside YubiKey — needs Authenticator app.'},
          {k:'PIV', on:false, desc:'Work certs / smart card. Shares PIN with FIDO2 on Bio Multi.'},
          {k:'OpenPGP', on:false, desc:'Encrypt/sign — different PIN.'},
        ].map(a=>`<div style="border:1.2px solid #000;border-radius:8px;padding:7px 8px;background:var(--paper);display:flex;gap:8px"><div style="font-size:14px">${a.on?'●':'○'}</div><div style="flex:1"><div style="font-size:10px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase">${a.k} ${a.on?'ON':'OFF'}</div><div style="font-size:10px;color:var(--ink-dim)">${a.desc}</div></div></div>`).join('')}
      </div>
      <div style="margin-top:10px" class="prose"><b>Cheat sheet — ykman → friendly</b><br/>
        <code>ykman fido info</code> → MANAGER CHECK<br/>
        <code>change-pin</code> → SET PIN via WebAuthn<br/>
        <code>set-min-pin-length 6</code> → Advanced explains org policy<br/>
        <code>fido reset</code> → DANGER wipes all — check <a href="https://www.yubico.com/works-with-yubikey/catalog/" target="_blank">catalog</a> first
      </div>
    </div>
  `;
}

function viewGuide(){
  return `
    <div class="panel">
      <div class="panel-title"><span>GUIDE — Yubico checklist</span></div>
      <div class="prose" style="font-size:11px">
        <b>create()</b><br/>
        rp.id = hostname (who-e.com)<br/>rp.name = YubiPet<br/>user.id 32B random<br/>challenge 32B<br/>-7 ES256/-257 RS256<br/>excludeCredentials = vault<br/>cross-platform / resident discouraged↔required<br/>hints security-key / credProps+minPinLength / 60s<br/><br/>
        <b>get()</b><br/>rpId=hostname, allowCredentials=vault, 32B challenge — evil-login.com fails rpId binding.<br/><br/>
        <b>PIN</b> numeric 6+ best. 3→replug, 8→blocked→reset wipes. Bio shared with PIV.<br/>
        <b>Resident</b> YK5 25 max, Bio 100, otherwise unlimited non-resident.<br/>
        <b>alwaysUv</b> True forces PIN even if RP discouraged — FIPS wants it. toggle-always-uv toggles both ways.<br/>
        <b>Attestation</b> none=privacy, direct=save raw for AAGUID model check.<br/><br/>
        ${accounts.map(a=>`${a.icon} <a href="${a.url}" target="_blank">${a.label}</a> — ${a.hint}`).join('<br/>')}<br/><br/>
        <a href="https://developers.yubico.com/WebAuthn/" target="_blank">WebAuthn Overview</a> • <a href="https://support.yubico.com/hc/en-us/articles/360016615919" target="_blank">PIN docs</a> • <a href="https://www.yubico.com/support/download/yubikey-manager/" target="_blank">Manager</a> • <a href="https://www.yubico.com/works-with-yubikey/catalog/" target="_blank">Catalog</a>
      </div>
    </div>
  `;
}

function viewShare(){
  return `
    <div class="panel">
      <div class="panel-title"><span>SHARE — Victory card 1080×1350</span></div>
      <div style="display:grid;place-items:center"><canvas id="victory-canvas" width="1080" height="1350" style="width:100%;max-width:340px;border:2px solid #000;border-radius:8px;box-shadow:3px 3px 0 #000;background:#FFFEF7"></canvas></div>
      <div class="btn-row"><button id="share-web" class="btn small primary">SHARE</button><button id="dl-card" class="btn small">DOWNLOAD PNG</button><button id="copy-link" class="btn small">COPY who-e.com</button></div>
      <div id="share-status" style="margin-top:6px;font-size:10px;font-weight:700"></div>
    </div>
    <div class="panel" style="margin-top:10px"><div class="prose" style="font-size:10px">LVL ${state.level} • XP ${state.xp} • HONOR ${state.honor} • TREATS ${state.treats} • STREAK ${state.streak} • RISK ${Math.round(state.risk)}% • VAULT ${vault.length} • rpId ${info?.rpId||location.hostname}</div></div>
  `;
}

function tabsBlock(){
  const t = [
    {id:'home', label:'PET', k:'1'},
    {id:'vault', label:'VAULT', k:'2'},
    {id:'manager', label:'MGR', k:'3'},
    {id:'guide', label:'GUIDE', k:'4'},
    {id:'share', label:'SHARE', k:'5'},
  ] as const;
  return `<div class="tabs">${t.map(it=>`<button data-tab="${it.id}" class="tab ${tab===it.id?'on':''}">[${it.k}] ${it.label}</button>`).join('')}</div>`;
}

function shell(){
  let body='';
  if(tab==='home') body = questForTab();
  else if(tab==='vault') body = viewVault();
  else if(tab==='manager') body = viewManager();
  else if(tab==='guide') body = viewGuide();
  else body = viewShare();

  return `
    ${topLine()}
    ${lcdBlock()}
    ${controlsBlock()}
    ${talkBlock()}
    ${body}
    ${tabsBlock()}
    <div class="foot">Solo personal project, no connection to Yubico/employer, built public/free-tier only • Yubico docs: developers.yubico.com • who-e.com • MIT • Classic v8 muted centered • no horn/fart unless you ask</div>
  `;
}

function render(){
  const app = document.getElementById('app')!;
  app.innerHTML = `<div class="shell">${shell()}</div>`;
  bind();
  if(tab==='share') drawVictory();
}

function bind(){
  document.querySelectorAll('[data-tab]').forEach(b=> b.addEventListener('click', (e)=>{
    const t=(e.currentTarget as HTMLElement).getAttribute('data-tab') as typeof tab;
    if(t){ tab=t; petSound('boop'); render(); }
  }));
  el('btn-talk')?.addEventListener('click',()=>{ talkIdx++; render(); });
  // centralized controls
  el('btn-feed')?.addEventListener('click',()=>{
    if(state.treats<=0){ petSound('meow'); alert('No treats — do quests!'); return; }
    feedPet(state); petSound('boop'); fireTreats(4); addXP(state,6); render();
  });
  el('btn-care')?.addEventListener('click',()=>{
    if(state.ghost){ if(state.lives<=0){ alert('No lives'); return; } if(revive(state)){ petSound('purr'); fireConfetti(30,'confetti'); alert('Revived! 1 life used'); addXP(state,32);} }
    else { cleanMess(state); petSound('purr'); fireTreats(5); addXP(state,12); }
    render();
  });
  el('btn-play')?.addEventListener('click',()=>{ vault.length? doBattle() : startSwat(); });

  el('q1-probe')?.addEventListener('click', async()=>{ info=await getPlatformInfo(); petSound('boop'); render(); });
  el('q1-done')?.addEventListener('click',()=>{ if(!state.completed.includes(1)){ completeLevel(state,1); addXP(state,28); petSound('victory'); fireConfetti(22,'confetti'); } render(); });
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
    addXP(state,88); state.lives=9; state.ghost=false; saveState(state); petSound('victory'); fireConfetti(40,'coins');
    const s=el('oath-status'); if(s) s.textContent=`Oath sworn! 9 lives — ${done} linked`;
    render();
  });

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

  // manager bindings — no horn
  el('mgr-check-pin')?.addEventListener('click', async ()=>{
    const s=el('mgr-pin-status'); if(s) s.textContent='Checking… browser cannot read PIN (privacy). Explaining 8/3/8 rule.';
    info=await getPlatformInfo(); await new Promise(r=>setTimeout(r,500));
    if(s) s.textContent=`WebAuthn ${info?.webAuthn.supported?'OK':'NO'} • Secure ${info?.secureContext?'YES':'NO'} • rpId ${info?.rpId} — If you never set PIN, browser will prompt on next SEAL.`;
    petSound('boop');
  });
  el('mgr-set-pin')?.addEventListener('click', async ()=> { await doSeal(true); });
  el('mgr-test-pin')?.addEventListener('click', async ()=> { await doBattle(); });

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
        await navigator.share({title:'YubiPet Classic', text:`I kept YubiPet alive ${state.streak} winters @ who-e.com`, files:[file]});
      } else await navigator.clipboard.writeText('https://who-e.com');
      const st=el('share-status'); if(st) st.textContent='Shared!';
      petSound('victory');
    } catch{ const st=el('share-status'); if(st) st.textContent='Download PNG instead'; }
  });
  el('dl-card')?.addEventListener('click',()=>{
    const canvas=el('victory-canvas') as HTMLCanvasElement | null; if(!canvas) return;
    const url=canvas.toDataURL('image/png'); const a=document.createElement('a'); a.href=url; a.download=`yubipet-classic-${state.level}-${state.streak}w.png`; a.click(); petSound('boop');
  });
  el('copy-link')?.addEventListener('click', async ()=>{
    try{ await navigator.clipboard.writeText('https://who-e.com'); petSound('boop'); } catch{}
    const st=el('share-status'); if(st) st.textContent='Copied who-e.com';
  });

  // keyboard 1-5 + F1-F5
  window.addEventListener('keydown', (e)=>{
    if(e.key==='1' || e.key==='F1'){ e.preventDefault(); tab='home'; render(); }
    if(e.key==='2' || e.key==='F2'){ e.preventDefault(); tab='vault'; render(); }
    if(e.key==='3' || e.key==='F3'){ e.preventDefault(); tab='manager'; render(); }
    if(e.key==='4' || e.key==='F4'){ e.preventDefault(); tab='guide'; render(); }
    if(e.key==='5' || e.key==='F5'){ e.preventDefault(); tab='share'; render(); }
  }, {once:true});
}

async function doSeal(fromManager=false){
  const statusEl = fromManager? el('mgr-pin-status') : el('seal-status');
  const nick = (el('pet-nick') as HTMLInputElement)?.value || nickname || 'Fana Guard';
  nickname = nick; localStorage.setItem('yubipet_nick_v1', nick);
  const rk = (el('rk-req') as HTMLInputElement)?.checked ? 'required' : 'discouraged' as const;
  if(statusEl) statusEl.textContent='⏳ Touch gold disc…';
  petSound('boop');
  try{
    const res = await registerCredential(nick, { residentKey: rk, userVerification: rk==='required'?'required':'preferred' });
    if(!res.ok){ if(statusEl) statusEl.textContent='❌ '+(res.error||'Failed'); petSound('alarm'); return; }
    vault=getVault(); state.credentialCount=vault.length;
    if(!state.completed.includes(3)) completeLevel(state,3);
    if(!state.completed.includes(2)) completeLevel(state,2);
    addXP(state, rk==='required'?96:72);
    if(statusEl) statusEl.textContent=`✅ Sealed! ${res.cred?.nickname} ${shortId(res.cred!.rawIdB64)}`;
    state.hunger=Math.max(0,state.hunger-32); saveState(state);
    petSound('forge'); fireConfetti(30,'coins'); addTreats(state,3);
    render();
  } catch(e:any){
    if(statusEl) statusEl.textContent='❌ '+(e?.message||String(e));
    petSound('alarm');
  }
}

async function doBattle(credId?:string){
  const statusEl = el('battle-status') || el('mgr-pin-status');
  if(statusEl) statusEl.textContent='⏳ Touch to battle…';
  petSound('boop');
  try{
    const res = await authenticateWithCredential(credId, {userVerification:'preferred'});
    if(!res.ok){
      if(statusEl) statusEl.textContent='❌ '+(res.error||'Failed');
      petSound('alarm'); return;
    }
    vault=getVault();
    if(!state.completed.includes(4)) completeLevel(state,4);
    battleWon(state); addXP(state,48); petSound('victory'); fireConfetti(24,'coins'); fireTreats(4);
    if(statusEl) statusEl.textContent=`✅ Victory! rpId ${res.cred?.rpId} held`;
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
    const c=document.createElement('button'); c.className='btn'; c.style.width='52px'; c.style.height='52px'; c.textContent='·';
    c.addEventListener('click',()=>{ if(i===active){ score++; if(scoreEl) scoreEl.textContent=String(score); petSound('swat'); active=-1; c.textContent='·'; } });
    cells.push(c); grid.appendChild(c);
  }
  let iv=setInterval(()=>{
    if(active!==-1 && cells[active]) cells[active].textContent='·';
    active=Math.floor(Math.random()*9); cells[active].textContent='◉'; petSound('boop');
  },800);
  setTimeout(()=>{
    clearInterval(iv); if(active!==-1) cells[active].textContent='·';
    if(score>state.pawScore){ state.pawScore=score; saveState(state); }
    addXP(state, score*3); petSound(score>6?'victory':'meow');
    area.style.display='none'; render();
  },11000);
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
