// YubiPet v9 — Scandi retro polished, fully customizable 3D Scout-like kitty
// Solo personal project, no Yubico/employer, free-tier only — https://who-e.com
// Customization like Hatch avatar picker top-right: fur, bandana, hat, eyes — 3D chibi

import { fireConfetti as _fireConfetti, fireTreats as _fireTreats } from './sprite';
import type { Mood, Hat } from './sprite';
import {
  getPlatformInfo, registerCredential, authenticateWithCredential,
  getVault, saveVault, clearVault, petTalks, raiderQuips
} from './webauthn';
import type { YubiPetCred } from './webauthn';
import {
  loadState, saveState, loadAccounts, saveAccounts,
  addXP, completeLevel, addTreats, feedPet, cleanMess, battleWon, revive,
  exportJSON, importJSON, generateVictoryCard, petSound,
  GameState, AccountItem
} from './game';
import { defaultCustom, saveCustom, FURS, BANDANAS, EYES, scout3DSVG, ScoutCustom } from './scout3d';

let state: GameState = loadState();
let accounts: AccountItem[] = loadAccounts();
let vault: YubiPetCred[] = getVault();
let tab: 'home'|'vault'|'manager'|'guide'|'share' = 'home';
let nickname = localStorage.getItem('yubipet_nick_v1') || 'Fana Guard';
let talkIdx = Math.floor(Math.random()*petTalks.length);
let info: Awaited<ReturnType<typeof getPlatformInfo>> | null = null;
let custom: ScoutCustom = defaultCustom();
let showCustom = false;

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

function popHearts(emoji='✨', count=4){
  const stage = document.querySelector('.pet-stage') as HTMLElement;
  if(!stage) return;
  for(let i=0;i<count;i++){
    const d = document.createElement('div');
    d.className='treat-pop';
    d.textContent = [emoji,'🐟','✨','💛'][Math.floor(Math.random()*4)];
    d.style.left = (40+Math.random()*20)+'%';
    d.style.top = (58+Math.random()*12)+'%';
    d.style.animationDelay = (Math.random()*0.12)+'s';
    stage.appendChild(d);
    setTimeout(()=>d.remove(), 1000);
  }
}

function topLine(){
  const mini = scout3DSVG(custom, mood(), 36, state.hat as Hat);
  return `<div class="shell-top">
    <span class="brand">◍ YUBIPET <span style="opacity:0.5">•</span> LVL ${state.level} • ${state.xp}XP</span>
    <div style="display:flex;align-items:center;gap:8px">
      <span style="font-size:9px;color:var(--ink-dim)">VAULT ${vault.length}</span>
      <button id="btn-custom" class="avatar-btn" title="Customize — fur, bandana, hat, eyes, like Scout avatar top-right">${mini}</button>
    </div>
  </div>`;
}

function lcdBlock(){
  const m = mood();
  const h = Math.round(state.hunger), ha = Math.round(state.happy), he = Math.round(state.health), me = Math.round(state.mess);
  const petSVG = scout3DSVG(custom, m, 124, state.hat as Hat);
  return `
    <div class="lcd">
      <div class="lcd-inner">
        <div class="lcd-title"><span>● ${state.ghost?'GHOST MODE':'SCANDI 3D SCOUT'} • ${m.toUpperCase()}</span><span style="opacity:0.6">${nickname}</span></div>
        <div class="pet-stage">
          <div class="pet-svg-wrap">${petSVG}</div>
          <div class="pet-ascii">${m==='ghost'?' ( x_x) GHOST • needs care ':' /\\_/\\  chibi scout • tiny bandana • Scandi '}</div>
        </div>
        <div class="lcd-meta">
          <div class="meter"><span class="lab">HUN</span><span class="bar"><span class="fill" style="width:${100-state.hunger}%"></span></span><span class="val">${h}% hungry</span></div>
          <div class="meter"><span class="lab">HAP</span><span class="bar"><span class="fill" style="width:${state.happy}%"></span></span><span class="val">${ha}% happy</span></div>
          <div class="meter"><span class="lab">HEA</span><span class="bar"><span class="fill" style="width:${state.health}%"></span></span><span class="val">${he}% health</span></div>
          <div class="meter"><span class="lab">MES</span><span class="bar"><span class="fill" style="width:${state.mess}%"></span></span><span class="val">${me}% mess</span></div>
        </div>
        <div class="lcd-footer">${state.lastBattleAt?`last battle ${fmtAgo(state.lastBattleAt)} • `:''}${state.treats} treats • ${state.streak} winters • retro polished Scandi</div>
        ${state.ghost?`<div style="position:absolute;inset:0;display:grid;place-items:center;background:rgba(20,16,10,0.72);color:var(--paper);font-weight:700;text-align:center;font-size:12px;z-index:2;border-radius:14px">GHOST<br/>needs care • ${state.lives} lives left</div>`:''}
      </div>
    </div>
  `;
}

function controlsBlock(){
  return `
    <div class="controls">
      <button id="btn-feed" class="ctrl"><span class="ic">🐟</span><span>FEED</span></button>
      <button id="btn-play" class="ctrl"><span class="ic">⚔️</span><span>PLAY</span></button>
      <button id="btn-care" class="ctrl"><span class="ic">✧</span><span>CARE</span></button>
    </div>
  `;
}

function talkBlock(){
  const t = petTalks[talkIdx % petTalks.length];
  return `<div class="talk"><b style="font-family:Fraunces,serif;font-size:13px">${t}</b><br/><span class="muted">${raiderQuips[Math.floor(Math.random()*raiderQuips.length)].slice(0,76)} — customize top-right • fur • bandana • hat</span> <button id="btn-talk" style="border:0;background:transparent;text-decoration:underline;font-size:10px;font-weight:700;cursor:pointer;text-transform:uppercase;letter-spacing:0.08em">talk ↻</button></div>`;
}

function questForTab(){
  if(tab!=='home') return '';
  const doneCount = state.completed.length;
  const next = [1,2,3,4,5].find(n=>!state.completed.includes(n)) || 5;
  const quests: Record<number,{title:string,desc:string,actions:string}> = {
    1:{title:'01 — WAKE • Probe', desc:'Plug YubiKey. No terminal. We probe WebAuthn, CTAP2 cross-platform, platform auth — YubiKey = cross-platform.', actions:`<button id="q1-probe" class="btn small">🔍 PROBE</button><button id="q1-done" class="btn small primary">✓ AWAKE +25XP</button>`},
    2:{title:'02 — PIN • Friendly', desc:'PIN lives in chip. Yubico says numeric 6+ best. 8 tries total, 3 wrong → unplug/replug, 8 → BLOCKED → reset wipes ALL logins. Bio Multi shares PIN with PIV if PIV enabled. Friendly quest in MANAGER.', actions:`<button id="q2-go-man" class="btn small primary">→ MANAGER PIN QUEST</button><button id="q2-set-pin" class="btn small">TRY SET PIN</button>`},
    3:{title:'03 — SEAL • Real create()', desc:`rpId=${location.hostname} so phishing fails, 32B challenge, ES256/RS256, excludeCredentials no dupes, residentKey 25 YK5 /100 Bio. Nickname before create. Vault local only.`, actions:`
      <div style="display:grid;gap:7px;width:100%">
        <input id="pet-nick" class="input" placeholder="nickname for this key" value="${nickname.replace(/"/g,'&quot;')}"/>
        <label class="check"><input type="checkbox" id="rk-req"/> Passkey — resident (stays on key)</label>
        <div class="btn-row"><button id="q3-seal" class="btn primary">ᛟ SEAL — REAL CREATE()</button><span id="seal-status" style="font-size:10px;font-weight:700"></span></div>
      </div>`},
    4:{title:'04 — BATTLE • Real get()', desc:'allowCredentials=vault. evil-login.com cannot use who-e.com cred — browser blocks. That is anti-phish core.', actions:`<div class="btn-row"><button id="q4-battle" class="btn primary">⚔️ BATTLE — REAL GET()</button><button id="q4-swat" class="btn small">PAW-SWAT 3×3</button><span id="battle-status" style="font-size:10px;font-weight:700"></span></div><div id="swat-area" style="display:none;margin-top:8px"><div style="font-size:10px">hit the ◉ — 11s</div><div id="swat-grid" style="display:grid;grid-template-columns:repeat(3,52px);gap:5px;margin-top:6px"></div><div style="font-size:10px;margin-top:6px"><span id="swat-score">0</span> • high <span id="swat-high">${state.pawScore}</span></div></div>`},
    5:{title:'05 — OATH • 2nd key + paper', desc:'Add to GitHub/Google/Apple + 2nd YubiKey + paper recovery codes (not screenshot). Reset wipes FIDO2/U2F. Check catalog. Export vault JSON.', actions:`
      <div id="oath-list" style="display:grid;gap:4px;margin:6px 0">${accounts.slice(0,6).map(a=>`<label class="check"><input type="checkbox" ${a.done?'checked':''} data-acc="${a.id}"/> ${a.icon} ${a.label} — <span style="color:var(--ink-dim)">${a.hint}</span></label>`).join('')}</div>
      <div class="btn-row"><button id="q5-oath" class="btn primary">📜 TAKE OATH +250XP • 9 LIVES</button><span id="oath-status" style="font-size:10px"></span></div>`},
  };
  const cur = quests[next];
  return `
    <div class="panel">
      <div class="panel-title"><span>QUEST</span><span class="progress"><span>${doneCount}/5 done</span><span class="dots">${[1,2,3,4,5].map(n=>`<span class="dot ${state.completed.includes(n)?'on':''}"></span>`).join('')}</span></span></div>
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
      <div class="btn-row"><button data-test="${c.rawIdB64}" class="btn small test-cred">TEST GET()</button><button data-del="${c.rawIdB64}" class="btn small ghost">REMOVE LOCAL</button></div>
    </div>`).join('') : `<div class="prose">No creds yet — SEAL in PET. Real create() needed. Browser cannot list YubiKey contents (privacy), so we track locally yubipet_vault_v1[] .</div>`;
  return `<div class="panel"><div class="panel-title"><span>VAULT — local only, no tracking</span><span>${vault.length}</span></div><div class="prose" style="margin-bottom:8px">Metadata only — private keys stay on YubiKey chip. Export JSON backup.</div><div class="btn-row" style="margin-bottom:10px"><button id="exp-vault" class="btn small">EXPORT JSON</button><button id="imp-vault" class="btn small">IMPORT</button><button id="clr-vault" class="btn small ghost">CLEAR LOCAL</button><input type="file" id="imp-file" accept=".json" style="display:none"/></div><div>${list}</div></div>`;
}

function viewManager(){
  return `<div class="panel"><div class="panel-title"><span>MANAGER — friendly ykman TUI</span><span><a href="https://www.yubico.com/support/download/yubikey-manager/" target="_blank">OFFICIAL ↓</a></span></div><div class="prose" style="margin-bottom:8px">90% just need FIDO2 + PIN via real browser dialog. No ykman terminal.</div><div style="border:1.7px solid var(--line);border-radius:10px;background:var(--paper);padding:9px 10px"><div class="action-title">🔑 PIN QUEST — 8 / 3 / 8 rule</div><div class="prose" style="font-size:11px;white-space:pre-wrap;font-family:IBM Plex Mono">PIN = phone lock for YubiKey, numeric 6+ best per Yubico
8 tries total
3 wrong → unplug + replug = reboot
8 wrong → BLOCKED → reset wipes ALL logins
Bio Multi: shared with PIV if PIV enabled
Default min: 4 regular, 6 FIPS</div><div class="btn-row"><button id="mgr-check-pin" class="btn small">CHECK STATUS</button><button id="mgr-set-pin" class="btn small primary">SET PIN via WebAuthn</button><button id="mgr-test-pin" class="btn small">TEST PIN</button></div><div id="mgr-pin-status" style="margin-top:6px;font-size:10px;font-weight:700;color:var(--ink-dim)"></div></div></div>`;
}

function viewGuide(){
  return `<div class="panel"><div class="panel-title"><span>GUIDE — Scandi + Yubico</span></div><div class="prose" style="font-size:11px"><b style="font-family:Fraunces">Scandi retro polished</b> — beige #E8DFC6 shell, sage LCD #9EA888, ink, soft shadows 11px, rounded 28px, tiny bandana like Scout, cute 3D chibi with depth layers, bob/happy animations subtle, no confetti spam.<br/><br/>Customizable fully — fur, bandana (solid/dot/stripe/check), eyes, hats unlocked by XP, stored yubipet_scout_custom_v1, top-right avatar button like Hatch.<br/><br/>WebAuthn: rp.id=hostname, rp.name=YubiPet, user.id 32B, challenge 32B, ES256/RS256, exclude vault, resident 25/100, hints security-key.<br/><br/>${accounts.map(a=>`${a.icon} <a href="${a.url}" target="_blank">${a.label}</a> — ${a.hint}`).join('<br/>')}</div></div>`;
}

function viewShare(){
  return `<div class="panel"><div class="panel-title"><span>SHARE — Victory card 1080×1350</span></div><div style="display:grid;place-items:center"><canvas id="victory-canvas" width="1080" height="1350" style="width:100%;max-width:340px;border:2px solid #000;border-radius:12px;box-shadow:3px 3px 0 #000;background:#FFFEF7"></canvas></div><div class="btn-row"><button id="share-web" class="btn small primary">SHARE</button><button id="dl-card" class="btn small">DOWNLOAD PNG</button><button id="copy-link" class="btn small">COPY who-e.com</button></div><div id="share-status" style="margin-top:6px;font-size:10px;font-weight:700"></div></div>`;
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

function customizerSheet(){
  if(!showCustom) return '';
  return `<div class="custom-overlay" id="custom-overlay">
    <div class="custom-sheet">
      <div class="custom-head"><div class="ttl">Customize — 3D Scout Kitty</div><button id="btn-close-custom" class="btn small">✕ CLOSE</button></div>
      <div class="custom-body">
        <div style="display:grid;place-items:center;padding:6px 0 2px">
          <div style="width:120px;height:120px">${scout3DSVG(custom, 'happy', 120, custom.hat)}</div>
          <div style="font-size:10px;color:var(--ink-dim);margin-top:4px;letter-spacing:0.08em;text-transform:uppercase">Preview • ${custom.hat!=='none'?custom.hat:'bare'} • totally customizable</div>
        </div>
        <div class="custom-sec"><div class="custom-sec-title"><span>Fur — Scandi muted fluff</span><span style="font-size:9px">${FURS.length} options</span></div><div class="swatch-grid">${FURS.map(f=>`<button class="swatch ${custom.fur===f.c1?'on':''}" style="background:${f.c1}" data-fur="${f.id}" title="${f.name}"></button>`).join('')}</div></div>
        <div class="custom-sec"><div class="custom-sec-title"><span>Bandana — tiny Scout bandana</span><span style="font-size:9px">${custom.bandanaPat}</span></div><div class="swatch-grid">${BANDANAS.map(b=>`<button class="swatch ${custom.bandana===b.color && custom.bandanaPat===b.pat?'on':''} ${b.pat!=='solid'?'pattern-'+b.pat:''}" style="background:${b.color==='transparent'? '#fff' : b.color}" data-bandana="${b.id}" title="${b.name} — ${b.pat}">${b.id==='none'?'∅':''}</button>`).join('')}</div><div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">${(['solid','dot','stripe','check'] as const).map(p=>`<button class="pill-opt ${custom.bandanaPat===p?'on':''}" data-pat="${p}">${p}</button>`).join('')}</div></div>
        <div class="custom-sec"><div class="custom-sec-title"><span>Eyes — like Scout</span></div><div class="swatch-grid">${EYES.map(e=>`<button class="swatch ${custom.eye===e.color?'on':''}" style="background:${e.color}" data-eye="${e.id}" title="${e.name}"></button>`).join('')}</div></div>
        <div class="custom-sec"><div class="custom-sec-title"><span>Hat — unlocked by XP</span><span style="font-size:9px">${state.hatsUnlocked.length} unlocked</span></div><div style="display:flex;gap:6px;flex-wrap:wrap">${(['none','viking','rain','bunad','yubi','crown'] as const).map(h=>{const unlocked = state.hatsUnlocked.includes(h) || h==='none'; return `<button class="pill-opt ${custom.hat===h?'on':''}" data-hat="${h}" ${!unlocked?'disabled':''} title="${unlocked?h:'locked need lvl'}">${h} ${!unlocked?'🔒':''}</button>`;}).join('')}</div><div style="font-size:10px;color:var(--ink-dim);margin-top:6px">Hats unlock as you level — PLAY BATTLE to gain XP. Top-right avatar button = instant customization like Hatch.</div></div>
        <div class="custom-sec" style="display:flex;gap:8px"><button id="btn-rand-custom" class="btn small">🎲 RANDOMIZE</button><button id="btn-reset-custom" class="btn small ghost">RESET CREAM</button></div>
      </div>
      <div class="custom-footer"><div style="font-size:10px;color:var(--ink-dim)">Saved locally • ${custom.fur} fur • ${custom.bandana} bandana • no tracking</div><div style="display:flex;gap:6px"><button id="btn-save-custom" class="btn small primary">SAVE ✓</button></div></div>
    </div>
  </div>`;
}

function shell(){
  let body=''; if(tab==='home') body=questForTab(); else if(tab==='vault') body=viewVault(); else if(tab==='manager') body=viewManager(); else if(tab==='guide') body=viewGuide(); else body=viewShare();
  return `${topLine()}${lcdBlock()}${controlsBlock()}${talkBlock()}${body}${tabsBlock()}<div class="foot">Solo personal project, no connection to Yubico/employer, built public/free-tier only • Scandi retro polished • 3D Scout customizable • Yubico docs: developers.yubico.com • who-e.com • MIT • v9 custom 3D — no horn/fart</div>${customizerSheet()}`;
}

function render(){
  const app = document.getElementById('app')!;
  app.innerHTML = `<div class="shell">${shell()}</div>`;
  bind();
  if(tab==='share') drawVictory();
}

function bind(){
  document.querySelectorAll('[data-tab]').forEach(b=> b.addEventListener('click', (e)=>{ const t=(e.currentTarget as HTMLElement).getAttribute('data-tab') as typeof tab; if(t){ tab=t; petSound('boop'); render(); }}));
  el('btn-talk')?.addEventListener('click',()=>{ talkIdx++; popHearts('💬',2); render(); });
  el('btn-custom')?.addEventListener('click',()=>{ showCustom=true; render(); });
  el('btn-close-custom')?.addEventListener('click',()=>{ showCustom=false; render(); });
  el('custom-overlay')?.addEventListener('click',(e)=>{ if((e.target as HTMLElement).id==='custom-overlay'){ showCustom=false; render(); }});
  document.querySelectorAll('[data-fur]').forEach(b=> b.addEventListener('click',(e)=>{ const id=(e.currentTarget as HTMLElement).getAttribute('data-fur')!; const f=FURS.find(x=>x.id===id); if(!f) return; custom.fur=f.c1; custom.fur2=f.c2; custom.fur3=f.c3; saveCustom(custom); petSound('boop'); render(); popHearts('✨',3); }));
  document.querySelectorAll('[data-bandana]').forEach(b=> b.addEventListener('click',(e)=>{ const id=(e.currentTarget as HTMLElement).getAttribute('data-bandana')!; const bnd=BANDANAS.find(x=>x.id===id); if(!bnd) return; custom.bandana=bnd.color; custom.bandanaPat=bnd.pat; saveCustom(custom); petSound('boop'); render(); }));
  document.querySelectorAll('[data-pat]').forEach(b=> b.addEventListener('click',(e)=>{ const pat=(e.currentTarget as HTMLElement).getAttribute('data-pat') as ScoutCustom['bandanaPat']; if(!pat) return; custom.bandanaPat=pat; if(custom.bandana==='transparent') custom.bandana='#F0E442'; saveCustom(custom); render(); }));
  document.querySelectorAll('[data-eye]').forEach(b=> b.addEventListener('click',(e)=>{ const id=(e.currentTarget as HTMLElement).getAttribute('data-eye')!; const ey=EYES.find(x=>x.id===id); if(!ey) return; custom.eye=ey.color; saveCustom(custom); render(); }));
  document.querySelectorAll('[data-hat]').forEach(b=> b.addEventListener('click',(e)=>{ const h=(e.currentTarget as HTMLElement).getAttribute('data-hat') as Hat; if(!h) return; custom.hat=h; state.hat=h; saveCustom(custom); saveState(state); petSound('boop'); render(); popHearts('👑',3); }));
  el('btn-rand-custom')?.addEventListener('click',()=>{ const rf=FURS[Math.floor(Math.random()*FURS.length)]; const rb=BANDANAS[Math.floor(Math.random()*BANDANAS.length)]; const re=EYES[Math.floor(Math.random()*EYES.length)]; custom.fur=rf.c1; custom.fur2=rf.c2; custom.fur3=rf.c3; custom.bandana=rb.color; custom.bandanaPat=rb.pat; custom.eye=re.color; saveCustom(custom); render(); popHearts('🎲',4); });
  el('btn-reset-custom')?.addEventListener('click',()=>{ const def=FURS[0]; custom={ fur:def.c1, fur2:def.c2, fur3:def.c3, bandana:'#F0E442', bandanaPat:'solid', eye:'#111110', blush:'#E8A9A0', hat:'none' }; saveCustom(custom); render(); });
  el('btn-save-custom')?.addEventListener('click',()=>{ showCustom=false; saveCustom(custom); petSound('victory'); popHearts('✨',5); render(); });

  el('btn-feed')?.addEventListener('click',()=>{ if(state.treats<=0){ petSound('meow'); alert('No treats — do quests!'); return; } feedPet(state); petSound('boop'); popHearts('🐟',4); addXP(state,6); render(); });
  el('btn-care')?.addEventListener('click',()=>{ if(state.ghost){ if(state.lives<=0){ alert('No lives'); return; } if(revive(state)){ petSound('purr'); popHearts('💚',5); alert('Revived! 1 life used'); addXP(state,32);} } else { cleanMess(state); petSound('purr'); popHearts('✨',4); addXP(state,12); } render(); });
  el('btn-play')?.addEventListener('click',()=>{ vault.length? doBattle() : startSwat(); });

  el('q1-probe')?.addEventListener('click', async()=>{ info=await getPlatformInfo(); petSound('boop'); render(); });
  el('q1-done')?.addEventListener('click',()=>{ if(!state.completed.includes(1)){ completeLevel(state,1); addXP(state,28); petSound('victory'); popHearts('✨',5); } render(); });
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
    addXP(state,88); state.lives=9; state.ghost=false; saveState(state); petSound('victory'); popHearts('👑',6);
    const s=el('oath-status'); if(s) s.textContent=`Oath sworn! 9 lives — ${done} linked`;
    render();
  });

  document.querySelectorAll('[data-acc]').forEach(cb=>{
    cb.addEventListener('change',(e)=>{
      const id=(e.currentTarget as HTMLElement).getAttribute('data-acc')!;
      const checked=(e.currentTarget as HTMLInputElement).checked;
      accounts=accounts.map(a=> a.id===id?{...a,done:checked}:a);
      saveAccounts(accounts);
      if(checked){ addXP(state,14); petSound('boop'); popHearts('✓',2); }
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

  el('mgr-check-pin')?.addEventListener('click', async ()=>{
    const s=el('mgr-pin-status'); if(s) s.textContent='Checking… browser cannot read PIN (privacy).';
    info=await getPlatformInfo(); await new Promise(r=>setTimeout(r,500));
    if(s) s.textContent=`WebAuthn ${info?.webAuthn.supported?'OK':'NO'} • Secure ${info?.secureContext?'YES':'NO'} • rpId ${info?.rpId} — If never set PIN, browser prompts on SEAL.`;
    petSound('boop');
  });
  el('mgr-set-pin')?.addEventListener('click', async ()=> { await doSeal(true); });
  el('mgr-test-pin')?.addEventListener('click', async ()=> { await doBattle(); });

  el('share-web')?.addEventListener('click', async ()=>{
    const canvas=el('victory-canvas') as HTMLCanvasElement | null; if(!canvas) return;
    try{
      const blob: Blob|null = await new Promise(r=> canvas.toBlob(b=>r(b),'image/png'));
      if(!blob) throw new Error('no blob');
      const file=new File([blob],'yubipet.png',{type:'image/png'});
      // @ts-ignore
      if(navigator.canShare && navigator.canShare({files:[file]})){
        // @ts-ignore
        await navigator.share({title:'YubiPet Custom Scout', text:`My Scout ${nickname} — ${state.streak} winters @ who-e.com`, files:[file]});
      } else await navigator.clipboard.writeText('https://who-e.com');
      const st=el('share-status'); if(st) st.textContent='Shared!';
      petSound('victory');
    } catch{ const st=el('share-status'); if(st) st.textContent='Download PNG instead'; }
  });
  el('dl-card')?.addEventListener('click',()=>{
    const canvas=el('victory-canvas') as HTMLCanvasElement | null; if(!canvas) return;
    const url=canvas.toDataURL('image/png'); const a=document.createElement('a'); a.href=url; a.download=`yubipet-custom-${state.level}.png`; a.click(); petSound('boop');
  });
  el('copy-link')?.addEventListener('click', async ()=>{
    try{ await navigator.clipboard.writeText('https://who-e.com'); petSound('boop'); } catch{}
    const st=el('share-status'); if(st) st.textContent='Copied who-e.com';
  });

  window.addEventListener('keydown', (e)=>{
    if(e.key==='1' || e.key==='F1'){ e.preventDefault(); tab='home'; render(); }
    if(e.key==='2' || e.key==='F2'){ e.preventDefault(); tab='vault'; render(); }
    if(e.key==='3' || e.key==='F3'){ e.preventDefault(); tab='manager'; render(); }
    if(e.key==='4' || e.key==='F4'){ e.preventDefault(); tab='guide'; render(); }
    if(e.key==='5' || e.key==='F5'){ e.preventDefault(); tab='share'; render(); }
    if(e.key==='Escape' && showCustom){ showCustom=false; render(); }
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
    petSound('forge'); popHearts('✨',6); addTreats(state,3);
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
    if(!res.ok){ if(statusEl) statusEl.textContent='❌ '+(res.error||'Failed'); petSound('alarm'); return; }
    vault=getVault();
    if(!state.completed.includes(4)) completeLevel(state,4);
    battleWon(state); addXP(state,48); petSound('victory'); popHearts('⚔️',5);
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
    c.addEventListener('click',()=>{ if(i===active){ score++; if(scoreEl) scoreEl.textContent=String(score); petSound('swat'); popHearts('💥',2); active=-1; c.textContent='·'; } });
    cells.push(c); grid.appendChild(c);
  }
  let iv=setInterval(()=>{ if(active!==-1 && cells[active]) cells[active].textContent='·'; active=Math.floor(Math.random()*9); cells[active].textContent='◉'; petSound('boop'); },800);
  setTimeout(()=>{ clearInterval(iv); if(active!==-1) cells[active].textContent='·'; if(score>state.pawScore){ state.pawScore=score; saveState(state); } addXP(state, score*3); petSound(score>6?'victory':'meow'); area.style.display='none'; render(); },11000);
}

function drawVictory(){
  const canvas=el('victory-canvas') as HTMLCanvasElement | null; if(!canvas) return;
  const src=generateVictoryCard(state);
  const ctx=canvas.getContext('2d')!; ctx.drawImage(src,0,0,canvas.width,canvas.height);
  ctx.fillStyle='rgba(0,0,0,0.06)'; ctx.fillRect(0,0,canvas.width,120);
  ctx.fillStyle='#111'; ctx.font='bold 22px monospace'; ctx.fillText(`Scout: ${custom.fur} + ${custom.bandana} bandana + ${custom.hat}`, 48, 80);
}

async function init(){
  vault=getVault(); state=loadState(); accounts=loadAccounts(); custom=defaultCustom();
  if(state.hat && state.hat!=='none'){ custom.hat = state.hat as Hat; }
  try{ info=await getPlatformInfo(); } catch{}
  render();
  setInterval(()=>{ state=loadState(); vault=getVault(); if(Math.random()<0.08) render(); }, 60000);
}
init();
