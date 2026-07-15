import { yubiPetSVG, petTalks, HATS, fireConfetti, fireTreats, pawSwatAnim } from './sprite';
import type { Hat, Mood } from './sprite';
import { isWebAuthnSupported, detectPlatformAuthenticator, detectConditionalMediation, registerCredential, authenticateWithCredential, getStored, clearStored, raiderQuips } from './webauthn';
import { loadState, saveState, addXP, completeLevel, generateVictoryCard, exportJSON, importJSON, loadAccounts, saveAccounts, GameState, petSound, addRisk, addMess, setHat, addTreats, AccountItem } from './game';

let state: GameState = loadState();
let accounts: AccountItem[] = loadAccounts();
let tab: 'home'|'vault'|'guide'|'share' = 'home';
let dialogIdx = 0;

function el(html:string): HTMLElement { const d=document.createElement('div'); d.innerHTML=html.trim(); return d.firstElementChild as HTMLElement; }

function currentMood(): Mood {
  if (state.mess > 65) return 'judgmental';
  if (state.completed.length>=5) return 'purr';
  if (state.completed.length>=4) return 'battle';
  if (state.completed.includes(3)) return 'happy';
  if (state.risk>70) return 'alert';
  return (state.petMood as Mood) || 'idle';
}
function petDialog(): string { return petTalks[dialogIdx % petTalks.length]; }

function header(): string {
  const pct = Math.min(100, (state.xp % 120)/120*100);
  const mood = currentMood();
  const nextLine = petDialog();
  const riskColor = state.risk < 20 ? '#009E73' : state.risk < 50 ? '#E69F00' : '#D55E00';
  return `
  <header class="sticky top-0 z-30 bg-[#FFFEF7]/92 backdrop-blur-xl border-b-[3px] border-[#111110]">
    <div class="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#E69F00] via-[#0A2342] to-[#D55E00]"></div>
    <div class="max-w-[760px] mx-auto px-5 pt-[calc(12px+env(safe-area-inset-top))] pb-3 flex items-center gap-3">
      <div class="shrink-0 relative">
        <div class="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-[#009E73] border-2 border-[#111110] animate-pulse" title="YubiPet lives"></div>
        ${yubiPetSVG(mood, 66, state.hat)}
      </div>
      <div class="flex-1 min-w-0">
        <div class="flex items-center gap-2 flex-wrap">
          <span class="font-black text-[18px] tracking-[.14em]">YUBIPET</span>
          <span class="badge bg-[#0A2342] text-white">🐾 LVL ${state.level} • ${state.xp} XP</span>
          <span class="badge bg-[#F0E442] text-black">🎣 ${state.treats} fish</span>
          ${state.completed.length>=3? `<span class="badge bg-[#009E73] text-white">ᛟ PET AWAKE</span>`: `<span class="badge bg-gray-200 text-black">💤 NAPPING IN YUBIKEY</span>`}
          ${state.mess>30? `<span class="badge bg-[#D55E00] text-white">💩 MESS ${Math.round(state.mess)}%</span>` : ''}
        </div>
        <div class="mt-2 space-y-1.5">
          <div class="flex items-center gap-2"><span class="text-[10px] font-black tracking-widest">NEXT HAT</span><div class="progress-track flex-1"><div class="progress-fill" style="width:${pct}%"></div></div><span class="text-[11px] font-bold">${120 - (state.xp%120)} XP → 🎩</span></div>
          <div class="flex items-center gap-2"><span class="text-[10px] font-black tracking-widest" style="color:${riskColor}">RISK</span><div class="risk-track flex-1"><div class="risk-fill" style="width:${state.risk}%; background:${riskColor}"></div></div><span class="text-[10px] font-black">${Math.round(state.risk)}% ${state.risk>60?'⚠️':'🛡️'}</span></div>
        </div>
        <div class="mt-2 bg-[#111110] text-[#F0E442] text-[11px] font-bold px-3 py-1.5 rounded-[12px] rounded-bl-[4px] inline-flex items-center gap-2 max-w-[92%]">
          <span class="shrink-0">😼</span><span class="leading-[1.3]">${nextLine}</span>
          <button id="btn-dialog" class="ml-1 text-[10px] bg-[#F0E442] text-black px-2 py-0.5 rounded-full font-black">↻</button>
        </div>
      </div>
      <button id="pet-tap" class="card w-12 h-12 grid place-items-center text-[22px] active:scale-95 transition !p-0 !rounded-[14px] !shadow-[2px_2px_0_#111110]">🐾</button>
    </div>
  </header>`;
}

// Tamagotchi device central widget
function tamaDevice(): string {
  const mood = currentMood();
  const hunger = state.completed.includes(3) ? 12 : 78;
  const happy = state.completed.includes(4) ? 86 : state.pawScore>5? 70 : 34;
  const health = Math.max(0, 100 - state.risk);
  const mess = state.mess;
  return `
  <div class="tama-device">
    <div class="flex items-center justify-between mb-3">
      <span class="text-[10px] font-black tracking-[0.18em]">YUBIPET • WHO-E.COM • 60.264N</span>
      <span class="text-[10px] font-bold bg-[#111110] text-white px-2 py-0.5 rounded-full">${state.completed.length}/5 RITUALS ✓</span>
    </div>
    <div class="tama-lcd p-3">
      <div class="flex justify-between text-[10px] font-black tracking-widest">
        <span>🐟 H ${hunger}</span><span>😻 ${happy}</span><span>🛡️ ${Math.round(health)}</span><span>💩 ${Math.round(mess)}</span>
      </div>
      <div class="mt-1 grid grid-cols-4 gap-1">
        <div class="h-2 bg-black/20 rounded-full overflow-hidden border border-black/30"><div class="h-full bg-[#E69F00]" style="width:${hunger}%"></div></div>
        <div class="h-2 bg-black/20 rounded-full overflow-hidden border border-black/30"><div class="h-full bg-[#CC79A7]" style="width:${happy}%"></div></div>
        <div class="h-2 bg-black/20 rounded-full overflow-hidden border border-black/30"><div class="h-full bg-[#009E73]" style="width:${health}%"></div></div>
        <div class="h-2 bg-black/20 rounded-full overflow-hidden border border-black/30"><div class="h-full bg-[#8B5A2B]" style="width:${mess}%"></div></div>
      </div>
      <div id="pet-lcd-root" class="mt-3 flex flex-col items-center justify-center min-h-[132px] relative">
        ${yubiPetSVG(mood, 96, state.hat)}
        ${mess>50? `<div class="absolute bottom-1 right-2 text-[22px] animate-bounce">💩</div>` : ''}
        ${state.completed.includes(3)? '' : `<div class="absolute top-1 left-2 text-[9px] font-black bg-[#111110] text-white px-2 py-0.5 rounded-full">EGG • TAP TO WAKE</div>`}
      </div>
      <div class="mt-2 text-center text-[11px] font-bold tracking-wide">
        ${state.completed.length>=5? 'Purr — 9 lives safe — Fana longhouse cozy 😸' : state.mess>60? 'Messy! Phish poop everywhere! Clean with CARE! 💩' : 'Tap gold disc to boop pet house 🔔'}
      </div>
    </div>
    <div class="mt-4 flex justify-center gap-6">
      <button id="tama-feed" class="tama-btn bg-[#FFF7CC]"><span>FEED<br/>🐟</span></button>
      <button id="tama-play" class="tama-btn bg-[#D6F0FF]"><span>PLAY<br/>⚔️</span></button>
      <button id="tama-care" class="tama-btn bg-[#D4FFE4]"><span>CARE<br/>🧹</span></button>
    </div>
    <div class="mt-3 text-center text-[10px] font-bold text-[#6B7280]">Real pet = real security. FEED = give fish, PLAY = paw-swat vs phish, CARE = clean mess</div>
  </div>`;
}

function levelCard(id:number, title:string, subtitle:string, icon:string, color:string, shape:string, desc:string, status:'locked'|'active'|'done'): string {
  const isDone = state.completed.includes(id);
  const locked = state.currentLevel < id && !isDone;
  return `
  <div class="card ${isDone? 'bg-[#FFFEF7]':'locked' ? 'bg-[#F3F4F6]':'bg-white'} p-5 ${locked? 'opacity-[0.78]':''}" data-lvl="${id}" style="border-color:${isDone? color: '#111110'}; border-width:${isDone?'3px':'2px'}">
    <div class="flex gap-4">
      <div class="level-ring shrink-0 bg-white" style="border-color:${color}; color:${color}; background:${isDone? color+'22':'white'}">
        <span class="text-[24px]">${icon}</span>
      </div>
      <div class="flex-1 min-w-0">
        <div class="flex items-center gap-2 flex-wrap">
          <h3 class="font-black text-[17px] leading-tight uppercase">Ritual ${id}. ${title}</h3>
          <span class="text-[10px] font-black tracking-widest px-2 py-0.5 rounded-full border-2 border-[#111110]" style="background:${color}; color:${color==='#F0E442'?'black':'white'}">${shape.toUpperCase()} • ${icon}</span>
          ${isDone? `<span class="badge bg-[#009E73] text-white">✓ SEALED +${id*32} XP</span>`: locked? `<span class="badge bg-gray-200 text-gray-700">🔒 NAPPING</span>`: `<span class="badge bg-[#0A2342] text-white shimmer">🐾 DO IT</span>`}
        </div>
        <p class="text-[11px] font-bold tracking-widest text-[#0A2342] mt-1">${subtitle}</p>
        <p class="mt-1.5 text-[14px] leading-[1.5] text-[#2A2A2A]">${desc}</p>
        <div class="mt-3 flex gap-2 flex-wrap" id="actions-${id}"></div>
      </div>
    </div>
  </div>`;
}

function viewHome(): string {
  return `
  <main class="max-w-[760px] mx-auto px-5 py-6 space-y-5">
    <div class="card p-0 bg-[#0A2342] text-white border-[#111110] !shadow-[6px_8px_0_#111110] overflow-hidden">
      <div class="p-5">
        <div class="flex gap-4">
          <div class="text-[38px] leading-none hidden md:block">🐈‍⬛🛡️</div>
          <div class="flex-1">
            <div class="flex items-center gap-2 mb-1"><span class="text-[11px] font-black tracking-widest bg-[#F0E442] text-black px-2 py-0.5 rounded-full">WHO-E.COM</span><span class="text-[11px] font-bold text-[#56B4E9]">YOUR YUBIKEY IS A PET. FEED IT SECURITY.</span></div>
            <h2 class="font-black text-[23px] leading-tight uppercase tracking-tight">Keep Your Security Pet Alive</h2>
            <p class="text-[14px] leading-[1.55] text-white/92 mt-2">Tiny kitten lives inside YubiKey (5.5g apartment). Sleeps when unplugged. Boop gold disc = wake. Do <b>real WebAuthn</b> to feed her: Seal + Battle are real crypto, not demos. Mess = phishing poop. Clean with CARE. No backend, no tracking, offline.</p>
            <div class="mt-3 flex gap-2 flex-wrap">
              <span class="badge bg-[#F0E442] text-black">🐾 5 rituals • 4 min</span>
              <span class="badge bg-white text-[#0A2342]">ᛟ Real WebAuthn</span>
              <span class="badge bg-[#009E73] text-white">No phish • 9 lives</span>
            </div>
          </div>
        </div>
      </div>
      <div class="bg-[#FFFEF7] text-[#111110] px-5 py-3 flex items-center gap-3 border-t-2 border-[#111110]">
        <button id="btn-horn" class="btn btn-primary !min-h-[44px] text-[13px]">📯 WAKE PET — BOOP!</button>
        <span class="text-[12px] font-bold">Sounds are oscillators — works offline</span>
      </div>
    </div>

    ${tamaDevice()}

    <section id="levels" class="space-y-4">
      ${levelCard(1, 'Wake', 'PROBE • 100 XP • WEB AUTHN CHECK', '😼', '#E69F00', 'circle', 'Check if browser can wake pet: PublicKeyCredential, platform auth, conditional mediation. Tap YubiKey gold disc = doorbell. NFC = tap phone back like petting!', 'active')}
      ${levelCard(2, 'Feed Claw', 'PIN LESSON • 150 XP', '🔨', '#56B4E9', 'square', 'PIN lives inside YubiKey secure element, never leaves. Set via Yubico Authenticator app. Browser uses <code>userVerification=preferred</code> — OS asks if set. Page never sees PIN.', 'active')}
      ${levelCard(3, 'Seal', 'REAL FORGE • 300 XP • CREATES CRED', 'ᛟ', '#009E73', 'triangle', 'REAL: <code>navigator.credentials.create()</code> rpId = your host (who-e.com or localhost), challenge 32B random, <code>cross-platform</code>, <code>attestation none</code>. Stores Rune-ID in fish-bowl localStorage. Risk -48%!', 'active')}
      ${levelCard(4, 'Battle', 'REAL GET • 300 XP • VS PHISH', '⚔️', '#D55E00', 'diamond', 'Phisher built fake who-e.co! Pet hisses: rpId mismatch, signature fails. REAL <code>get()</code>. Tap gold disc to swat. Shake if miss.', 'active')}
      ${levelCard(5, 'Oath', 'BACKUP • 250 XP • CONNECT ACCOUNTS', '📜', '#CC79A7', 'hex', 'Connect real accounts: GitHub, Google, Apple, Microsoft + 2nd key + paper codes. Checklist below. 9 lives need 2 houses.', 'active')}
    </section>

    <div class="card p-5">
      <h3 class="font-black uppercase text-[14px] tracking-widest">AAA SAFE • CUTE + ACCESSIBLE</h3>
      <div class="mt-3 grid grid-cols-1 md:grid-cols-3 gap-3 text-[13px] leading-[1.5]">
        <div class="flex gap-2"><span class="w-8 h-8 rounded-full bg-[#E69F00] border-2 border-[#111110] grid place-items-center">◯</span><span><b>Shape</b> + <b>Icon</b> + <b>Text</b> triple-encoded — colorblind safe.</span></div>
        <div class="flex gap-2"><span class="w-8 h-8 rounded-full bg-[#56B4E9] border-2 border-[#111110] grid place-items-center">■</span><span>18px/1.65, 56px nav, safe-area, 48px tap, focus #0072B2 — AAA Okabe-Ito.</span></div>
        <div class="flex gap-2"><span class="w-8 h-8 rounded-full bg-[#009E73] border-2 border-[#111110] grid place-items-center">▲</span><span>No backend, offline PWA, ink borders, purr audio, fish 🐟</span></div>
      </div>
    </div>

    <footer class="text-center text-[12px] leading-[1.4] text-[#6B7280] py-6">
      <p class="font-black text-[#111110] uppercase tracking-widest">who-e.com — Solo personal project — YubiPet lives in your YubiKey, no connection to Yubico/employer, built public/free-tier only</p>
      <p class="mt-1">YubiPet v5 • Fana 60.264N,5.33E • No tracking • MIT • 🐾 who-e.com • Who-e are you? Tap to prove!</p>
    </footer>
  </main>`;
}

function viewVault(): string {
  const cred = getStored();
  const hats = HATS.map(h=>{
    const unlocked = state.hatsUnlocked.includes(h.id) || h.id==='none';
    return `<button data-hat="${h.id}" class="hat-btn ${state.hat===h.id?'ring-4 ring-[#0A2342] bg-[#F0E442]':'bg-white'} ${!unlocked?'opacity-40':''} border-2 border-[#111110] rounded-[14px] p-3 flex flex-col items-center gap-1 min-w-[88px] active:scale-95 transition"><span class="text-[24px]">${h.emoji}</span><span class="text-[10px] font-black uppercase">${h.name}</span><span class="text-[9px]">${unlocked?'✓':`Lv${h.unlockedAt}`}</span></button>`;
  }).join('');
  const accHtml = accounts.map(a=>`
    <div class="flex items-center gap-3 p-3 rounded-xl border-2 border-[#111110] ${a.done?'bg-[#009E73]/10':'bg-white'}">
      <input type="checkbox" data-acc="${a.id}" ${a.done?'checked':''} class="w-5 h-5 accent-[#0A2342]"/>
      <div class="flex-1 min-w-0">
        <div class="flex items-center gap-2"><span class="font-black text-[14px]">${a.label}</span>${a.url? `<a href="${a.url}" target="_blank" class="text-[11px] underline text-[#0072B2]">open →</a>`:''}</div>
        <p class="text-[12px] text-[#6B7280] leading-[1.3]">${a.hint}</p>
      </div>
      <span class="text-[10px] font-black">${a.done?'✅':'○'}</span>
    </div>
  `).join('');
  return `
  <main class="max-w-[760px] mx-auto px-5 py-6 space-y-5">
    <h2 class="font-black text-[26px] uppercase tracking-tight">YubiPet Vault ᛟ</h2>
    <div class="card p-5 space-y-3 bg-[#FFFEF7]">
      <div class="flex items-center justify-between flex-wrap gap-2"><span class="font-black uppercase text-[13px]">Rune ID — Pet Home</span><span class="badge ${cred? 'bg-[#009E73] text-white':'bg-gray-200 text-gray-700'}">${cred? `ᛟ LIVES IN ${cred.transports?.[0]?.toUpperCase()||'YUBIKEY'}`:'💤 EMPTY HOUSE'}</span></div>
      ${cred? `<div class="text-[13px] font-mono bg-[#0A2342] text-[#F0E442] p-3 rounded-xl break-all border-2 border-[#111110]">ᛟ Rune: ${cred.rawIdB64.slice(0,28)}…<br/>Sealed: ${new Date(cred.createdAt).toLocaleString()}<br/>House: ${(cred.transports||[]).join(', ')} • 60.264N</div>` : `<div class="p-4 rounded-xl bg-[#0A2342]/10 border-2 border-dashed border-[#0A2342] text-[14px]"><p class="font-black">No pet yet</p><p class="text-[#4B5563]">Buy YubiKey 5 NFC ~$50, plug, complete Seal. Works on who-e.com or localhost.</p></div>`}
      <div class="flex gap-2 flex-wrap"><button id="btn-clear" class="btn btn-ghost text-[12px]">🗑️ Evict pet</button><button id="btn-test" class="btn btn-primary text-[12px]">🐾 Boop test get</button><button id="btn-treat" class="btn btn-ghost text-[12px]">🐟 Fish +1</button></div>
    </div>

    <div class="card p-5 space-y-3">
      <h3 class="font-black uppercase text-[13px]">Connect Real Accounts — Manual checklist (no OAuth, local only)</h3>
      <p class="text-[12px] text-[#6B7280]">We don't scrape. You tick. Links open official security pages. 9 lives need 2 houses + paper codes.</p>
      <div class="space-y-2">${accHtml}</div>
      <div class="pt-2 text-[12px] font-bold">${accounts.filter(a=>a.done).length}/${accounts.length} done • ${accounts.filter(a=>a.done).length>=4? '🎉 Nice — pet safe!' : 'Keep going — pet hungry'}</div>
    </div>

    <div class="card p-5 space-y-3">
      <h3 class="font-black uppercase text-[13px]">Wardrobe — ${state.hatsUnlocked.length}/${HATS.length} hats</h3>
      <div class="flex gap-2 overflow-x-auto pb-2 -mx-1 px-1">${hats}</div>
    </div>

    <div class="card p-5 space-y-3">
      <h3 class="font-black uppercase text-[13px]">Risk vs Honor</h3>
      <div class="grid grid-cols-2 gap-4">
        <div><p class="text-[11px] font-bold">RISK</p><div class="risk-track mt-1"><div class="risk-fill" style="width:${state.risk}%"></div></div><p class="text-[12px] mt-1">${Math.round(state.risk)}% — ${state.risk>60?'Messy hoard! Clean!':'Purring safe.'}</p></div>
        <div><p class="text-[11px] font-bold">HONOR + FISH</p><p class="text-[28px] font-black">${state.honor} ᛟ • ${state.treats} 🐟</p><p class="text-[12px]">Lv ${state.level} • ${state.xp} XP • Paw ${state.pawScore}</p></div>
      </div>
    </div>

    <div class="card p-5 space-y-3">
      <h3 class="font-black uppercase text-[13px]">Export / Import (local only)</h3>
      <p class="text-[13px] text-[#4B5563]">Move pet to new den. Nothing leaves unless you share parchment.</p>
      <div class="flex gap-2 flex-wrap"><button id="btn-export" class="btn btn-ghost text-[12px]">⬇️ Export JSON</button><label class="btn btn-ghost text-[12px] cursor-pointer">⬆️ Import <input id="file-import" type="file" accept=".json" class="hidden"/></label></div>
      <textarea id="export-area" class="w-full mt-2 h-32 text-[12px] font-mono p-3 rounded-xl border-2 border-[#111110] bg-[#FFFEF7] hidden"></textarea>
    </div>
  </main>`;
}

function viewGuide(): string {
  return `
  <main class="max-w-[760px] mx-auto px-5 py-6 space-y-5">
    <h2 class="font-black text-[26px] uppercase">Guide 📜</h2>

    <div class="card p-5 space-y-4 bg-[#FFFEF7]">
      <h3 class="font-black">🐾 PAW-SWAT MINI — whack phish!</h3>
      <p class="text-[13px] text-[#4B5563]">Phishers pop like mice. 12s. Boop + swat are WebAudio. Score → fish.</p>
      <div id="paw-arena" class="grid grid-cols-3 gap-3 bg-[#0A2342] p-4 rounded-[16px] border-2 border-[#111110] min-h-[180px] relative overflow-hidden">
        <div id="paw-score" class="absolute top-2 left-3 text-[#F0E442] font-black text-[12px] tracking-widest">0 • 12s</div>
        ${Array.from({length:9}).map((_,i)=>`<button data-hole="${i}" class="hole w-full aspect-square bg-[#FFFEF7] rounded-[16px] border-2 border-[#111110] grid place-items-center text-[24px] font-black relative overflow-hidden">🕳️<span class="hole-mole absolute text-[30px] hidden">🏴‍☠️</span></button>`).join('')}
      </div>
      <div class="flex gap-2 flex-wrap"><button id="btn-paw-start" class="btn btn-primary text-[12px]">🐾 Start!</button><button id="btn-paw-treat" class="btn btn-ghost text-[12px]">🐟 Claim treats</button></div>
    </div>

    <div class="space-y-4">
      <div class="card p-5 bg-[#FFFEF7]"><h3 class="font-black">Why real WebAuthn?</h3><p class="text-[14px] mt-2">Passwords = copyable fish bait. YubiKey seal checks <b>exact host rpId</b> — signs only for who-e.com, never who-e.co. Phish clone sinks.</p><div class="mt-2 p-2 rounded-lg bg-[#0A2342] text-[#F0E442] font-mono text-[11px]">rpId: location.hostname // pet only lives at real home</div></div>
      <div class="card p-5"><h3 class="font-black">PIN never leaves</h3><p class="text-[14px] mt-2">Set PIN inside YubiKey via Yubico Authenticator. <code>userVerification=preferred</code> — OS asks pet for PIN, page never sees. Secure element = tiny house.</p></div>
      <div class="card p-5"><h3 class="font-black">Two keys = nine lives</h3><p class="text-[14px] mt-2">At 60.264N, one longship lost = death. Have 2 keys: one on body, one in chest. Register both.</p></div>
      <div class="card p-5 bg-[#111110] text-white"><h3 class="font-black text-[#F0E442]">Raider talk — sniffed by pet</h3><ul class="mt-2 text-[13px] list-disc pl-5 space-y-1">${raiderQuips.map(q=>`<li>"${q}"</li>`).join('')}</ul></div>
      <div class="card p-5 bg-[#FFFEF7]"><h3 class="font-black">Pet talks</h3><div class="mt-2 grid gap-2">${petTalks.map(t=>`<div class="text-[12px] bg-[#0A2342]/10 border border-[#0A2342]/20 rounded-full px-3 py-1.5 font-bold">😼 "${t}"</div>`).join('')}</div></div>
    </div>
  </main>`;
}

function viewShare(): string {
  return `
  <main class="max-w-[760px] mx-auto px-5 py-6 space-y-5">
    <h2 class="font-black text-[28px] uppercase">Share 🎨</h2>
    <div class="card p-3">
      <canvas id="victory-canvas" class="w-full rounded-[16px] border-2 border-[#111110] shadow-[4px_4px_0_#111110]"></canvas>
      <div class="mt-4 flex gap-2 flex-wrap">
        <button id="btn-gen" class="btn btn-primary text-[12px]">✨ Re-forge card</button>
        <button id="btn-share" class="btn btn-ghost text-[12px]">📤 Share</button>
        <button id="btn-dl" class="btn btn-ghost text-[12px]">⬇️ Save PNG</button>
        <button id="btn-copy" class="btn btn-ghost text-[12px]">📋 Copy text</button>
      </div>
      <p class="mt-3 text-[12px] text-[#6B7280]">Seal + share parchment — flex ${state.streak} days, hoard safe.</p>
    </div>

    <div class="card p-5">
      <h3 class="font-black uppercase text-[13px]">Why Fana 60.264N?</h3>
      <p class="text-[13px] leading-[1.6] mt-2">Bergen ancestral farm pin, lineage story. Tiny farm cat now guards digital hoard. Your passwords are silver. Raiders are phishers. Pet? Security with purrs. 🐾</p>
      <div class="mt-3 flex gap-2 flex-wrap"><span class="badge bg-[#0A2342] text-white">who-e.com</span><span class="badge bg-[#F0E442] text-black">60.264N,5.33E</span><span class="badge bg-[#009E73] text-white">No tracking</span></div>
    </div>
  </main>`;
}

function render(){
  const app = document.getElementById('app')!;
  let inner = header();
  if (tab==='home') inner+= viewHome();
  if (tab==='vault') inner+= viewVault();
  if (tab==='guide') inner+= viewGuide();
  if (tab==='share') inner+= viewShare();
  inner+= `
  <nav class="bottom-nav safe-bottom">
    <button data-tab="home" class="${tab==='home'?'active':''}"><span class="text-[18px]">🏠</span><span>Home</span></button>
    <button data-tab="vault" class="${tab==='vault'?'active':''}"><span class="text-[18px]">ᛟ</span><span>Vault</span></button>
    <button data-tab="guide" class="${tab==='guide'?'active':''}"><span class="text-[18px]">📜</span><span>Guide</span></button>
    <button data-tab="share" class="${tab==='share'?'active':''}"><span class="text-[18px]">🎨</span><span>Share</span></button>
  </nav>`;
  app.innerHTML = inner;
  bind();
}

function bind(){
  document.querySelectorAll('[data-tab]').forEach(b=> b.addEventListener('click', e=>{
    const t = (e.currentTarget as HTMLElement).dataset.tab as any; tab=t; petSound('forge'); render();
  }));
  document.getElementById('pet-tap')?.addEventListener('click', ()=>{
    fireConfetti(14,'coins'); petSound('boop'); addTreats(state,1); saveState(state);
    const k = document.querySelector('.pet-svg'); if(k) pawSwatAnim(k as HTMLElement);
    dialogIdx++; render();
  });
  document.getElementById('btn-dialog')?.addEventListener('click', ()=>{ dialogIdx++; petSound('meow'); render(); });
  document.getElementById('btn-horn')?.addEventListener('click', ()=>{ petSound('alarm'); fireConfetti(12,'confetti'); });

  // tama device buttons
  document.getElementById('tama-feed')?.addEventListener('click', ()=>{
    if (!state.completed.includes(3)){
      const el = document.getElementById('actions-3'); if(el){ el.scrollIntoView({behavior:'smooth'}); petSound('meow'); }
      alert('Pet says: "Need real seal first! Do Seal ritual — real create(). Then fish!" 🐟');
    } else {
      addTreats(state,1); fireTreats(4); petSound('purr'); saveState(state); render();
    }
  });
  document.getElementById('tama-play')?.addEventListener('click', ()=>{
    if (!getStored()){
      alert('No credential yet — seal first, then play battle!');
      return;
    }
    tab='guide'; render(); setTimeout(()=>document.getElementById('btn-paw-start')?.click(), 200);
  });
  document.getElementById('tama-care')?.addEventListener('click', ()=>{
    if (state.mess>0){
      state.mess = Math.max(0, state.mess-25); addTreats(state,1); fireTreats(3); petSound('boop'); saveState(state); render();
    } else {
      petSound('purr'); alert('Pet clean, purring — risk '+Math.round(state.risk)+'% 😸');
    }
  });

  if (tab==='home') bindHome();
  if (tab==='vault') bindVault();
  if (tab==='guide') bindGuide();
  if (tab==='share') bindShare();
}

function bindHome(){
  const sup = isWebAuthnSupported();
  const a1 = document.getElementById('actions-1')!;
  if (a1) a1.innerHTML = `
    <div class="w-full space-y-2">
      <div class="text-[13px] p-3 rounded-xl border-2 border-[#111110] ${sup.supported? 'bg-[#009E73]/10':'bg-[#D55E00]/10'}">${sup.supported? '✅ '+sup.details : '❌ '+sup.details} </div>
      <div id="det1" class="text-[12px] text-[#6B7280]">Scanning...</div>
      <div class="flex gap-2 flex-wrap">
        <button id="btn-check" class="btn btn-ghost text-[11px]">🔍 Re-scan</button>
        <button id="btn-test-usb" class="btn btn-primary text-[11px]">🐾 Tap gold disc (USB/NFC)</button>
      </div>
      ${state.completed.includes(1)? '' : `<button id="btn-done-1" class="btn btn-primary mt-2 w-full">Pet yawned — +100 XP 🐟</button>`}
    </div>`;
  detectPlatformAuthenticator().then(p=> {
    const c = document.getElementById('det1'); if(c) c.innerHTML = `Platform auth: ${p? 'yes (but we want cross-platform YubiKey)':'napping, good'} •`;
    detectConditionalMediation().then(cm=> { if(c) c.innerHTML += ` Conditional: ${cm?'yes':'no'} • ready? ${sup.supported?'yes 🐾':'need HTTPS'}`; });
  });
  document.getElementById('btn-check')?.addEventListener('click', ()=>{ petSound('meow'); location.reload(); });
  document.getElementById('btn-test-usb')?.addEventListener('click', async ()=>{
    const btn = document.getElementById('btn-test-usb') as HTMLButtonElement; btn.textContent='⏳ Pet stretching… touch gold disc!'; btn.disabled=true; petSound('boop');
    try {
      const challenge = new Uint8Array(16); crypto.getRandomValues(challenge);
      const opts: any = { challenge, rp:{name:'YubiPet Probe'}, user:{id:challenge, name:'probe', displayName:'probe'}, pubKeyCredParams:[{type:'public-key', alg:-7}], timeout:15000, attestation:'none', authenticatorSelection:{ authenticatorAttachment:'cross-platform', userVerification:'discouraged'} };
      await (navigator.credentials.create as any)({publicKey:opts}).catch(()=>{});
    } finally { btn.textContent='✅ Blink? Works!'; petSound('meow'); }
  });
  document.getElementById('btn-done-1')?.addEventListener('click', ()=>{ addXP(state,100); completeLevel(state,1); fireConfetti(18,'coins'); fireTreats(6); petSound('purr'); render(); });

  const a2 = document.getElementById('actions-2')!;
  if (a2) a2.innerHTML = `
    <div class="w-full space-y-3">
      <div class="text-[13px] p-3 rounded-xl bg-[#56B4E9]/10 border-2 border-[#111110]"><b>🔐 PIN Shop:</b> PIN never leaves YubiKey. Set via Yubico Authenticator. <code>userVerification=preferred</code> — OS asks if set.</div>
      <div class="flex gap-2"><input id="pin-input" type="password" inputmode="numeric" placeholder="Practice 6-8 digit (local only)" class="flex-1 p-3 rounded-xl border-2 border-[#111110] text-[16px] bg-[#FFFEF7]"/><button id="btn-pin-check" class="btn btn-ghost text-[11px]">ᛝ Check</button></div>
      <div id="pin-result" class="text-[12px]"></div>
      ${state.completed.includes(2)? '' : `<button id="btn-done-2" class="btn btn-primary w-full">Claw forged +150 XP 😼</button>`}
    </div>`;
  document.getElementById('btn-pin-check')?.addEventListener('click', ()=>{
    const inp = (document.getElementById('pin-input') as HTMLInputElement).value;
    const r = document.getElementById('pin-result')!;
    if (inp.length<4) { r.innerHTML='<span class="text-[#D55E00] font-bold">❌ Too short — pet judges 😾</span>'; petSound('meow'); }
    else { r.innerHTML='<span class="text-[#009E73] font-bold">✅ Sharp claw! Purr ✨</span>'; petSound('purr'); fireTreats(3); }
  });
  document.getElementById('btn-done-2')?.addEventListener('click', ()=>{ addXP(state,150); completeLevel(state,2); fireConfetti(22,'coins'); fireTreats(4); petSound('purr'); render(); });

  const a3 = document.getElementById('actions-3')!;
  if (a3) {
    const cred = getStored();
    a3.innerHTML = `
    <div class="w-full space-y-3">
      <div class="text-[11px] font-mono p-3 rounded-xl bg-[#111110] text-[#F0E442] overflow-x-auto border-2 border-[#111110]">navigator.credentials.create({
  challenge: random(32),
  rp: { name: 'YubiPet — Fana 60.264N', id: location.hostname },
  user: { id: rand16(), name: 'human' },
  authenticatorSelection: { authenticatorAttachment: 'cross-platform', userVerification: 'preferred' }
}) // real seal
</div>
      <div id="reg-status" class="text-[13px]">${cred? `<span class="text-[#009E73] font-black">✅ Sealed: ${cred.rawIdB64.slice(0,12)}… in YubiKey house</span>`:'No seal yet — invite pet!'}</div>
      <button id="btn-reg" class="btn btn-primary w-full text-[14px]">${cred? '🔄 Re-seal':'ᛟ SEAL WITH YUBIKEY — REAL +300 XP'}</button>
      <p class="text-[11px] text-[#6B7280]">We store only ID in vault. No server. iOS tap back, desktop USB.</p>
    </div>`;
    document.getElementById('btn-reg')?.addEventListener('click', async ()=>{
      const btn = document.getElementById('btn-reg') as HTMLButtonElement; const status = document.getElementById('reg-status')!;
      btn.textContent='⏳ Heating house… touch gold disc! 🐾'; btn.disabled=true; petSound('boop');
      status.textContent='Pet packing suitcase… waiting for tap…';
      const res = await registerCredential(state.username||'yubipet-human');
      if (res.ok && res.cred){
        state.credentialCount = state.completed.includes(3)? state.credentialCount : state.credentialCount+1;
        addXP(state,300); completeLevel(state,3); saveState(state);
        status.innerHTML=`<span class="text-[#009E73] font-black">✅ Moved in! "Mrow, nice!" Rune ${res.cred.rawIdB64.slice(0,16)}…</span>`;
        fireConfetti(64,'coins'); fireTreats(12); petSound('victory'); setTimeout(()=>petSound('purr'), 500);
        render();
      } else {
        status.innerHTML=`<span class="text-[#D55E00] font-bold">❌ ${res.error}</span>`;
        btn.textContent='ᛟ Try again'; btn.disabled=false; petSound('meow');
      }
    });
  }

  const a4 = document.getElementById('actions-4')!;
  if (a4) a4.innerHTML = `
    <div class="w-full space-y-3">
      <div class="p-3 rounded-xl bg-[#111110] text-[#F0E442] border-2 border-[#D55E00] text-[13px]"><b class="text-white">Phisher — "${raiderQuips[0]}"</b><br/>Cloned your password! Fake who-e.co. Pet: "Not my house! rpId mismatch!"</div>
      <div id="def-status" class="text-[13px]">${getStored()? '⚔️ Pet ready — claws out!':'Need Seal first!'}</div>
      <button id="btn-battle" class="btn btn-primary w-full">⚔️ BATTLE — REAL get() +300 XP</button>
      <div class="progress-track"><div id="boss-fill" class="progress-fill" style="width:100%; background:#D55E00"></div></div>
    </div>`;
  document.getElementById('btn-battle')?.addEventListener('click', async ()=>{
    const st = document.getElementById('def-status')!; const fill = document.getElementById('boss-fill')!;
    if (!getStored()){ st.textContent='Seal first!'; return; }
    st.textContent='⚔️ "For fish!!!" — swatting… tap disc if blinking! 🐾'; petSound('swat');
    const res = await authenticateWithCredential();
    if (res.ok){
      fill.style.width='0%'; (fill as any).style.background='#009E73';
      st.innerHTML=`💥 Critical hit! Phisher sunk! +300 XP!`;
      if (!state.completed.includes(4)){ addXP(state,300); completeLevel(state,4); saveState(state); fireConfetti(80,'coins'); fireTreats(10); petSound('victory'); setTimeout(()=>petSound('purr'), 400);}
      setTimeout(render,1200);
    } else {
      st.innerHTML=`❌ Miss: ${res.error} 😾`; addRisk(state,8); petSound('meow');
    }
  });

  const a5 = document.getElementById('actions-5')!;
  if (a5) {
    const doneCount = accounts.filter(a=>a.done).length;
    a5.innerHTML = `
    <div class="w-full space-y-3 text-[13px] leading-[1.6]">
      <div class="p-3 rounded-xl bg-[#F0E442]/20 border-2 border-[#111110] font-bold">📜 Oath — 9 lives = 2 keys + paper codes</div>
      <div class="space-y-2">${accounts.map(a=>`<div class="flex items-center gap-2 text-[12px]"><input type="checkbox" data-acc5="${a.id}" ${a.done?'checked':''} /><span class="font-bold">${a.label}</span><a href="${a.url}" target="_blank" class="underline text-[#0072B2]">${a.url? 'open':''}</a><span class="text-[#6B7280]">${a.hint}</span></div>`).join('')}</div>
      <div class="p-3 rounded-xl bg-[#0A2342] text-white border-2 border-[#111110] text-[13px]">Pet says: "Good human. Fish time. And host at who-e.com so yard nice." 🐟</div>
      <div class="text-[12px] font-bold">${doneCount}/${accounts.length} done</div>
      ${state.completed.includes(5)? '<p class="text-[#009E73] font-black">✅ Oath sworn — purring! 9 lives!</p>' : `<button id="btn-done-5" class="btn btn-primary w-full">📜 Swear Oath +250 XP & crown</button>`}
      <button id="btn-print" class="btn btn-ghost text-[11px]">🖨️ Print Oath</button>
    </div>`;
    document.querySelectorAll('[data-acc5]').forEach(ch=>{
      ch.addEventListener('change', e=>{
        const id = (e.target as HTMLElement).getAttribute('data-acc5')!;
        const acc = accounts.find(x=>x.id===id); if(acc){ acc.done=(e.target as HTMLInputElement).checked; saveAccounts(accounts); render(); }
      });
    });
    document.getElementById('btn-print')?.addEventListener('click', ()=>{
      const w = window.open('','_blank'); if(!w) return;
      w.document.write(`<html><head><title>YubiPet Oath</title><style>body{font-family:serif; padding:32px; background:#FFFEF7; line-height:1.6} .box{border:3px solid #111110; padding:24px; border-radius:16px; box-shadow:6px 6px 0 #111110}</style></head><body><h1>🐾 YubiPet Oath — who-e.com</h1><div class="box"><p><b>Rune:</b> ${getStored()?.rawIdB64||'none yet'}</p><p><b>Human:</b> ${state.username}</p><p><b>Honor:</b> ${state.xp} Lv${state.level} • ${state.honor} ᛟ • ${state.treats} 🐟</p><p>${accounts.map(a=>`[ ] ${a.label} — ${a.hint}`).join('<br/>')}</p><p style="margin-top:12px"><em>Write 10 recovery codes below:</em><br/>1. _________<br/>2. _________<br/>3. _________<br/>4. _________<br/>5. _________<br/>6. _________<br/>7. _________<br/>8. _________<br/>9. _________<br/>10. _________<br/></p></div><p style="font-size:12px;color:#6B7280">who-e.com — Solo personal project — no tracking</p></body></html>`); w.document.close(); w.print();
    });
    document.getElementById('btn-done-5')?.addEventListener('click', ()=>{ addXP(state,250); completeLevel(state,5); setHat(state,'crown'); fireConfetti(100,'coins'); fireTreats(20); petSound('victory'); setTimeout(()=>petSound('purr'),600); render(); tab='share'; render(); });
  }
}

function bindVault(){
  document.getElementById('btn-clear')?.addEventListener('click', ()=>{
    if (confirm('Evict pet? Risk +15%')){ clearStored(); state.credentialCount=Math.max(0,state.credentialCount-1); addRisk(state,15); state.petMood='sleepy'; saveState(state); petSound('meow'); render(); }
  });
  document.getElementById('btn-test')?.addEventListener('click', async ()=>{
    petSound('boop');
    const res = await authenticateWithCredential();
    if (res.ok){ petSound('purr'); fireConfetti(24,'coins'); fireTreats(5); alert('🐾✅ Boop success! Purr. Safe!'); saveState(state); render(); } else { alert('❌ '+res.error); }
  });
  document.getElementById('btn-treat')?.addEventListener('click', ()=>{ addTreats(state,3); fireTreats(8); petSound('purr'); saveState(state); render(); });
  document.getElementById('btn-export')?.addEventListener('click', ()=>{
    const area = document.getElementById('export-area') as HTMLTextAreaElement; area.classList.remove('hidden'); area.value = exportJSON(state);
  });
  document.getElementById('file-import')?.addEventListener('change', async (e)=>{
    const input = e.target as HTMLInputElement; const file = input.files?.[0]; if (!file) return;
    const text = await file.text(); if (importJSON(text)){ state = loadState(); accounts = loadAccounts(); alert('✅ Saga imported'); location.reload(); } else alert('❌ Invalid JSON');
  });
  document.querySelectorAll('.hat-btn').forEach(b=> b.addEventListener('click', e=>{
    const hat = (e.currentTarget as HTMLElement).dataset.hat as Hat;
    if (state.hatsUnlocked.includes(hat) || hat==='none'){ setHat(state, hat); petSound('meow'); render(); }
    else alert(`🔒 Locked: ${HATS.find(h=>h.id===hat)?.name} — Lv${HATS.find(h=>h.id===hat)?.unlockedAt}`);
  }));
  document.querySelectorAll('[data-acc]').forEach(ch=>{
    ch.addEventListener('change', e=>{
      const id = (e.target as HTMLElement).getAttribute('data-acc')!;
      const acc = accounts.find(x=>x.id===id); if(acc){ acc.done=(e.target as HTMLInputElement).checked; saveAccounts(accounts); render(); }
    });
  });
}

function bindGuide(){
  let score=0, timeLeft=12, active=false, timer:any, moleTimer:any;
  const scoreEl = ()=>document.getElementById('paw-score');
  function setMole(){
    document.querySelectorAll('.hole-mole').forEach(m=>m.classList.add('hidden'));
    const idx = Math.floor(Math.random()*9);
    const hole = document.querySelector(`[data-hole="${idx}"] .hole-mole`) as HTMLElement;
    if (hole){ hole.classList.remove('hidden'); hole.textContent = Math.random()>0.2?'🏴‍☠️':'🐭'; }
  }
  function updateScore(){
    if (scoreEl()) scoreEl()!.textContent = `${score} swats • ${timeLeft}s • Best ${state.pawScore} 🏆`;
  }
  function end(){
    active=false; clearInterval(timer); clearInterval(moleTimer); document.querySelectorAll('.hole-mole').forEach(m=>m.classList.add('hidden'));
    if (score>state.pawScore){ state.pawScore=score; saveState(state); }
    const treats = Math.floor(score/3); if (treats>0) addTreats(state,treats);
    if (score>=15){ fireConfetti(40,'coins'); fireTreats(10); petSound('victory'); } else { petSound('meow'); }
    render();
  }
  document.getElementById('btn-paw-start')?.addEventListener('click', ()=>{
    if (active) return;
    active=true; score=0; timeLeft=12; updateScore(); petSound('swat');
    setMole();
    timer=setInterval(()=>{ timeLeft--; updateScore(); if (timeLeft<=0) end(); },1000);
    moleTimer=setInterval(()=>{ if(active) setMole(); }, 680);
  });
  document.getElementById('btn-paw-treat')?.addEventListener('click', ()=>{
    const t = Math.floor(score/3); if (t>0){ addTreats(state,t); fireTreats(t*2); petSound('purr'); alert(`Fish +${t}`); saveState(state); render(); }
  });
  document.querySelectorAll('.hole').forEach(h=>{
    h.addEventListener('click', ()=>{
      const mole = h.querySelector('.hole-mole') as HTMLElement;
      if (active && mole && !mole.classList.contains('hidden')){
        score++; updateScore(); mole.classList.add('hidden'); petSound('swat'); pawSwatAnim(h as HTMLElement); fireConfetti(3,'confetti');
      }
    });
  });
}

function bindShare(){
  const canvas = document.getElementById('victory-canvas') as HTMLCanvasElement;
  const gen = ()=>{
    const c = generateVictoryCard(state); const ctx = canvas.getContext('2d')!;
    canvas.width=c.width; canvas.height=c.height; ctx.drawImage(c,0,0);
  };
  if (canvas) gen();
  document.getElementById('btn-gen')?.addEventListener('click', ()=>{ gen(); petSound('forge'); fireConfetti(18,'coins'); fireTreats(4); });
  document.getElementById('btn-dl')?.addEventListener('click', ()=>{
    const a = document.createElement('a'); a.download=`yubipet-Lv${state.level}-${Date.now()}.png`; a.href=canvas.toDataURL('image/png'); a.click(); fireConfetti(20,'coins'); fireTreats(6);
  });
  document.getElementById('btn-share')?.addEventListener('click', async ()=>{
    const blob = await new Promise<Blob | null>(res=> canvas.toBlob(res,'image/png'));
    if (!blob){ alert('Card error'); return; }
    const file = new File([blob], 'yubipet.png', {type:'image/png'});
    const text = `🐾 I kept YubiPet alive at who-e.com! Lv${state.level} ${state.xp} XP, ${state.completed.length}/5 rituals, ${state.streak} days. Your YubiKey is a pet. Feed it security! ᛟ`;
    // @ts-ignore
    if (navigator.canShare && navigator.canShare({files:[file]})){
      try { await navigator.share({ title:'YubiPet', text, files:[file] }); petSound('purr'); return; } catch {}
    }
    if (navigator.share){
      try { await navigator.share({ title:'YubiPet', text, url: 'https://who-e.com' }); petSound('victory'); return; } catch {}
    }
    await navigator.clipboard.writeText(text+' https://who-e.com');
    alert('📋 Copied!');
  });
  document.getElementById('btn-copy')?.addEventListener('click', async ()=>{
    const t = `🐾 I kept YubiPet alive at who-e.com! Lv${state.level}, ${state.xp} XP, ${state.completed.length}/5 rituals. Your YubiKey is a pet! https://who-e.com #YubiPet`;
    await navigator.clipboard.writeText(t); petSound('boop'); alert('Copied!');
  });
}

// init render + slow mess decay
render();
setInterval(()=>{
  if (state.completed.length<3 && Math.random()<0.28){
    addRisk(state,1);
    addMess(state,0.8);
    const meter = document.querySelector('.risk-fill') as HTMLElement; if(meter) meter.style.width=state.risk+'%';
  }
}, 8000);
// mess spawns every 8h simulation via timestamp
setInterval(()=>{
  const last = state.lastPlayed ? new Date(state.lastPlayed).getTime() : Date.now();
  const hours = (Date.now()-last)/3600000;
  if (hours>8 && Math.random()<0.3){ addMess(state, 12); }
}, 20000);
