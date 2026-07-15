// YubiPet game state — YubiKey Tamagotchi per Yubico docs
// Solo personal project — no Yubico/employer connection, public free-tier only
import type { Hat } from './sprite';

export type Mood = 'idle'|'happy'|'sleepy'|'judgmental'|'battle'|'purr'|'swat'|'ghost'|'thinking';

export interface GameState {
  xp: number;
  level: number; // 1-50
  honor: number;
  streak: number; // winters/days
  lastPlayed: string | null; // YYYY-MM-DD
  lastSeenAt: number; // timestamp ms
  lastBattleAt: number | null;
  completed: number[]; // 1-5 rituals
  currentLevel: number;
  credentialCount: number; // cached vault length
  username: string;
  risk: number; // 0-100 lower safer
  hat: Hat;
  hatsUnlocked: Hat[];
  treats: number;
  petMood: Mood;
  pawScore: number; // swat game highscore
  hunger: number; // 0-100 (needs seal)
  happy: number; // 0-100 (needs battle)
  health: number; // 0-100 (PIN+backup+creds)
  mess: number; // 0-100 poop/phish (38% every 8h)
  lives: number; // 9 lives revive
  ghost: boolean; // neglected -> ghost stage 99
}

export interface AccountItem {
  id: string;
  label: string;
  url: string;
  done: boolean;
  hint: string;
  icon: string;
  category: 'core'|'cloud'|'password'|'extra';
}

const STATE_KEY = 'yubipet_state_v1';
const ACCOUNTS_KEY = 'yubipet_accounts_v1';
const LAST_SEEN_KEY = 'yubipet_last_seen_v1';
const LEGACY_STATE_KEYS = ['yubipet_state_v5','yubipet_state_v4','viking_vault_state_v3','yubiguard_state_v2','yubiguard_state'];

function todayStr(): string { return new Date().toISOString().slice(0,10); }

export function defaultAccounts(): AccountItem[] {
  return [
    { id:'github', label:'GitHub', url:'https://github.com/settings/security', done:false, hint:'Password & auth → Security keys → Add', icon:'🐙', category:'core' },
    { id:'google', label:'Google', url:'https://myaccount.google.com/signinoptions/two-step-verification', done:false, hint:'2-Step → Security keys → Add security key', icon:'🔍', category:'core' },
    { id:'apple', label:'Apple ID', url:'https://appleid.apple.com/', done:false, hint:'Sign-In & Security → Two-Factor → Security Keys', icon:'🍎', category:'core' },
    { id:'microsoft', label:'Microsoft', url:'https://mysignins.microsoft.com/security-info', done:false, hint:'Add method → Security key', icon:'🪟', category:'core' },
    { id:'cloudflare', label:'Cloudflare', url:'https://dash.cloudflare.com/profile/authentication', done:false, hint:'Two-Factor → Add Security Key', icon:'☁️', category:'cloud' },
    { id:'aws', label:'AWS IAM', url:'https://console.aws.amazon.com/iam/home#/security_credentials', done:false, hint:'MFA → Assign MFA → Security key', icon:'📦', category:'cloud' },
    { id:'1password', label:'1Password', url:'https://start.1password.com/signin?#add-mfa', done:false, hint:'My Profile → More Actions → Manage 2FA → Add security key', icon:'🔐', category:'password' },
    { id:'dashlane', label:'Dashlane', url:'https://www.dashlane.com/', done:false, hint:'Settings → Security → 2FA → Security key', icon:'🦡', category:'password' },
    { id:'fastmail', label:'Fastmail', url:'https://app.fastmail.com/settings/security/two_factor/', done:false, hint:'Security → Two-Factor → Add security key', icon:'✉️', category:'extra' },
    { id:'second', label:'2nd YubiKey', url:'', done:false, hint:'Buy buddy key — 9 lives need 2 houses (5.5g each)', icon:'🔑', category:'extra' },
    { id:'codes', label:'Paper recovery codes', url:'', done:false, hint:'Print 10 codes, safe — not screenshot! Yubico says paper.', icon:'📄', category:'extra' },
  ];
}

export function defaultState(): GameState {
  return {
    xp:0, level:1, honor:0, streak:0, lastPlayed:null,
    lastSeenAt: Date.now(),
    lastBattleAt: null,
    completed:[], currentLevel:1, credentialCount:0, username:'human',
    risk:84, hat:'none', hatsUnlocked:['none','viking'],
    treats:3, petMood:'sleepy', pawScore:0,
    hunger:62, happy:54, health:46, mess:18, lives:9, ghost:false
  };
}

export function loadAccounts(): AccountItem[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return defaultAccounts();
    const parsed = JSON.parse(raw) as AccountItem[];
    const defaults = defaultAccounts();
    // merge to keep fresh urls/hints but preserve done
    return defaults.map(d=>{
      const found = parsed.find(p=>p.id===d.id);
      return found ? { ...d, done: !!found.done } : d;
    });
  } catch { return defaultAccounts(); }
}
export function saveAccounts(a: AccountItem[]) { localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(a)); }
export function setAccountDone(id:string, done:boolean) {
  const acc = loadAccounts();
  const idx = acc.findIndex(x=>x.id===id);
  if (idx>=0) { acc[idx].done = done; saveAccounts(acc); }
  return acc;
}

function applyDecay(s: GameState) {
  // per spec: Hunger +0.4/hr, Happy -0.6/hr if no get in 12h, Mess spawn ~8h 38%
  const now = Date.now();
  const hoursSince = Math.max(0, (now - (s.lastSeenAt || now)) / (1000*60*60));
  if (hoursSince >= 0.2) {
    // hunger rises when no seal (needs real create)
    s.hunger = Math.min(100, s.hunger + hoursSince*0.4);
    // happy decays if no battle in 12h
    const hoursSinceBattle = s.lastBattleAt ? (now - s.lastBattleAt)/(1000*60*60) : 999;
    if (hoursSinceBattle > 12) s.happy = Math.max(0, s.happy - hoursSince*0.6);
    // mess spawn every 8h 38% chance — per hour roughly 38/8=4.75% -> approximate
    const intervals = Math.floor(hoursSince / 8);
    for (let i=0;i<intervals;i++) {
      if (Math.random() < 0.38) s.mess = Math.min(100, s.mess + 16 + Math.random()*14);
    }
    // ghost if neglected long
    if (s.hunger>90 && s.happy<15 && s.mess>70) s.ghost=true;
    if (s.ghost && s.lives<=0) { /* stays ghost */ }
    // risk climbs slowly if neglected
    s.risk = Math.min(100, s.risk + hoursSince*0.22);
    // health based on mess/hunger
    s.health = Math.max(0, Math.min(100, 100 - (s.hunger*0.32 + s.mess*0.44 + s.risk*0.18)/1.5));
    // pet mood derived
    if (s.ghost) s.petMood='ghost';
    else if (s.mess>=60 || s.health<28) s.petMood='judgmental';
    else if (s.happy>78) s.petMood='happy';
    else if (s.hunger<20 && s.happy>60) s.petMood='purr';
    else if (s.hunger>70) s.petMood='sleepy';
    else s.petMood='idle';
  }
  s.lastSeenAt = now;
  s.credentialCount = (()=>{ try{ const v = localStorage.getItem('yubipet_vault_v1'); if(!v) return 0; const arr=JSON.parse(v); return Array.isArray(arr)?arr.length:(arr?.rawIdB64?1:0);}catch{return 0;}})();
}

export function loadState(): GameState {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    let s: GameState;
    if (!raw) {
      // try legacy migration silent (allowed per spec)
      for (const k of LEGACY_STATE_KEYS) {
        const legacy = localStorage.getItem(k);
        if (legacy) {
          try {
            const p = JSON.parse(legacy);
            const base = defaultState();
            s = {
              ...base,
              xp: p.xp||0, level: p.level||1, honor: p.honor||p.xp||0, streak: p.streak||0,
              completed: p.completed||[], currentLevel: p.currentLevel||1,
              risk: Math.max(8, 84 - (p.completed?.length||0)*18),
              hat: (p.hat||'none') as Hat,
              hatsUnlocked: (p.hatsUnlocked||['none','viking']).filter((h:string)=>['none','viking','rain','bunad','yubi','crown'].includes(h)) as any,
              treats: p.treats||3, pawScore: p.pawScore||p.pawSwatScore||0,
              hunger: p.hunger??62, happy: p.happy??54, health: p.health??46, mess: p.mess??18,
              lives: p.lives??9, ghost: !!p.ghost
            };
            saveState(s);
            applyDecay(s);
            saveState(s);
            return s;
          } catch {}
        }
      }
      s = defaultState();
      saveState(s);
      return s;
    }
    const parsed = JSON.parse(raw);
    s = { ...defaultState(), ...parsed };
    applyDecay(s);
    saveState(s);
    try { localStorage.setItem(LAST_SEEN_KEY, String(Date.now())); } catch {}
    return s;
  } catch {
    return defaultState();
  }
}

export function saveState(s: GameState) {
  s.lastSeenAt = Date.now();
  localStorage.setItem(STATE_KEY, JSON.stringify(s));
  try { localStorage.setItem(LAST_SEEN_KEY, String(Date.now())); } catch {}
}

export function addXP(state: GameState, amount: number): { leveled:boolean, prevLevel:number } {
  const prev = state.level;
  state.xp += amount;
  state.honor += Math.floor(amount*0.6);
  state.treats += Math.floor(amount/18);
  state.risk = Math.max(0, state.risk - amount*0.55);
  state.mess = Math.max(0, state.mess - amount*0.08);
  state.hunger = Math.max(0, state.hunger - amount*0.12);
  state.happy = Math.min(100, state.happy + amount*0.10);
  state.health = Math.min(100, state.health + amount*0.06);
  state.level = Math.min(50, Math.floor(state.xp/120)+1);
  const unlockMap: Record<number,Hat> = {2:'rain',3:'bunad',4:'yubi',5:'crown'};
  const maybe = unlockMap[state.level];
  if (maybe && !state.hatsUnlocked.includes(maybe)) {
    state.hatsUnlocked.push(maybe);
    state.hat = maybe;
  }
  saveState(state);
  return { leveled: state.level>prev, prevLevel: prev };
}

export function completeLevel(state: GameState, lvl:number) {
  if (!state.completed.includes(lvl)) state.completed.push(lvl);
  state.currentLevel = Math.min(5, Math.max(state.currentLevel, lvl+1));
  const today = todayStr();
  if (state.lastPlayed !== today) {
    if (state.lastPlayed) {
      const y = new Date(); y.setDate(y.getDate()-1);
      const yStr = y.toISOString().slice(0,10);
      if (state.lastPlayed===yStr) state.streak+=1;
      else if (state.lastPlayed!==today) state.streak = state.streak || 1;
    } else state.streak=1;
    state.lastPlayed = today;
  }
  state.risk = Math.max(0, state.risk-22);
  state.mess = Math.max(0, state.mess-20);
  state.hunger = Math.max(0, state.hunger-18);
  state.happy = Math.min(100, state.happy+16);
  state.health = Math.min(100, state.health+18);
  if (lvl>=3) state.petMood='happy';
  if (lvl>=4) { state.petMood='battle'; state.lastBattleAt=Date.now(); }
  if (lvl>=5) { state.petMood='purr'; state.lives=9; state.ghost=false; }
  if (lvl>=2 && !state.hatsUnlocked.includes('rain')) state.hatsUnlocked.push('rain');
  if (lvl>=3 && !state.hatsUnlocked.includes('bunad')) state.hatsUnlocked.push('bunad');
  if (lvl>=4 && !state.hatsUnlocked.includes('yubi')) state.hatsUnlocked.push('yubi');
  if (lvl>=5 && !state.hatsUnlocked.includes('crown')) { state.hatsUnlocked.push('crown'); state.hat='crown'; }
  saveState(state);
}

export function setHat(state: GameState, hat: Hat) {
  if (state.hatsUnlocked.includes(hat) || hat==='none') { state.hat=hat; saveState(state); }
}
export function addTreats(state: GameState, n=1) { state.treats+=n; if(state.treats%5===0) state.petMood='purr'; saveState(state); }
export function feedPet(state: GameState) {
  state.hunger = Math.max(0, state.hunger-22);
  state.treats = Math.max(0, state.treats-1);
  state.happy = Math.min(100, state.happy+6);
  saveState(state);
}
export function cleanMess(state: GameState) {
  state.mess = Math.max(0, state.mess-42);
  state.health = Math.min(100, state.health+10);
  state.happy = Math.min(100, state.happy+8);
  if (state.mess<15) state.ghost=false;
  saveState(state);
}
export function battleWon(state: GameState) {
  state.happy = Math.min(100, state.happy+18);
  state.lastBattleAt = Date.now();
  state.treats +=2;
  saveState(state);
}
export function revive(state: GameState) {
  if (state.lives>0) {
    state.lives-=1;
    state.ghost=false;
    state.health=72; state.hunger=36; state.mess=8; state.happy=66;
    state.petMood='purr';
    saveState(state);
    return true;
  }
  return false;
}

export function exportJSON(state: GameState): string {
  const vault = localStorage.getItem('yubipet_vault_v1') || '[]';
  const accounts = localStorage.getItem(ACCOUNTS_KEY) || '[]';
  return JSON.stringify({
    state, vault: JSON.parse(vault), accounts: JSON.parse(accounts),
    at: new Date().toISOString(),
    home: 'YubiPet from Fana Longhouse 60.264N,5.33E — who-e.com — Solo personal project, no tracking',
    docs: ['https://developers.yubico.com/WebAuthn/','https://support.yubico.com/hc/en-us/articles/360016615919','https://docs.yubico.com/']
  }, null, 2);
}
export function importJSON(json:string): boolean {
  try {
    const parsed = JSON.parse(json);
    if (parsed.state) localStorage.setItem(STATE_KEY, JSON.stringify(parsed.state));
    if (parsed.vault) localStorage.setItem('yubipet_vault_v1', JSON.stringify(parsed.vault));
    if (parsed.accounts) localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(parsed.accounts));
    return true;
  } catch { return false; }
}

// WebAudio — no files, per design bar
let audioCtx: AudioContext | null=null;
function ctx(){
  // @ts-ignore
  audioCtx = audioCtx || new (window.AudioContext || (window as any).webkitAudioContext)();
  return audioCtx;
}
export function petSound(type:'victory'|'alarm'|'forge'|'purr'|'meow'|'boop'|'swat'|'horn'='boop'){
  try{
    const c = ctx(); if (!c) return;
    if (type==='purr'){
      [45,90].forEach((f,i)=>{
        const o=c.createOscillator(); const g=c.createGain(); const lfo=c.createOscillator(); const lfoG=c.createGain();
        o.type='triangle'; o.frequency.setValueAtTime(f,c.currentTime);
        lfo.frequency.setValueAtTime(18,c.currentTime); lfoG.gain.setValueAtTime(6,c.currentTime);
        lfo.connect(lfoG); lfoG.connect(o.frequency);
        g.gain.setValueAtTime(i===0?0.18:0.08,c.currentTime); g.gain.exponentialRampToValueAtTime(0.001,c.currentTime+1.4);
        o.connect(g); g.connect(c.destination); lfo.start(); o.start(); o.stop(c.currentTime+1.4); lfo.stop(c.currentTime+1.4);
      }); return;
    }
    if (type==='meow'){
      const o=c.createOscillator(); const g=c.createGain(); o.connect(g); g.connect(c.destination);
      o.type='sine'; o.frequency.setValueAtTime(400,c.currentTime); o.frequency.linearRampToValueAtTime(650,c.currentTime+0.12); o.frequency.linearRampToValueAtTime(380,c.currentTime+0.32);
      g.gain.setValueAtTime(0.34,c.currentTime); g.gain.exponentialRampToValueAtTime(0.01,c.currentTime+0.45);
      o.start(); o.stop(c.currentTime+0.45); return;
    }
    if (type==='boop'){
      const o=c.createOscillator(); const g=c.createGain(); o.connect(g); g.connect(c.destination);
      o.type='sine'; o.frequency.setValueAtTime(880,c.currentTime); g.gain.setValueAtTime(0.22,c.currentTime); g.gain.exponentialRampToValueAtTime(0.001,c.currentTime+0.18);
      o.start(); o.stop(c.currentTime+0.18); return;
    }
    if (type==='swat'){
      const o=c.createOscillator(); const g=c.createGain(); o.connect(g); g.connect(c.destination);
      o.type='square'; o.frequency.setValueAtTime(180,c.currentTime); o.frequency.exponentialRampToValueAtTime(40,c.currentTime+0.12);
      g.gain.setValueAtTime(0.32,c.currentTime); g.gain.exponentialRampToValueAtTime(0.001,c.currentTime+0.16);
      o.start(); o.stop(c.currentTime+0.16); return;
    }
    if (type==='horn'){
      // user hates fart-like horn — disabled unless explicit fart requested
      // play gentle boop instead
      const o=c.createOscillator(); const g=c.createGain(); o.connect(g); g.connect(c.destination);
      o.type='sine'; o.frequency.setValueAtTime(520,c.currentTime); o.frequency.linearRampToValueAtTime(680,c.currentTime+0.12);
      g.gain.setValueAtTime(0.18,c.currentTime); g.gain.exponentialRampToValueAtTime(0.001,c.currentTime+0.22);
      o.start(); o.stop(c.currentTime+0.22); return;
    }
    if ((type as any)==='fart'){
      // only for explicit fart noise request
      const o=c.createOscillator(); const g=c.createGain(); o.connect(g); g.connect(c.destination);
      o.type='sawtooth'; o.frequency.setValueAtTime(120,c.currentTime); o.frequency.linearRampToValueAtTime(200,c.currentTime+0.12); o.frequency.linearRampToValueAtTime(90,c.currentTime+0.6);
      g.gain.setValueAtTime(0.28,c.currentTime); g.gain.exponentialRampToValueAtTime(0.001,c.currentTime+0.7);
      o.start(); o.stop(c.currentTime+0.7); return;
    }
    const o=c.createOscillator(); const g=c.createGain(); o.connect(g); g.connect(c.destination);
    if (type==='victory'){
      o.type='triangle'; o.frequency.setValueAtTime(220,c.currentTime); o.frequency.exponentialRampToValueAtTime(440,c.currentTime+0.6);
      g.gain.setValueAtTime(0.3,c.currentTime); g.gain.exponentialRampToValueAtTime(0.01,c.currentTime+0.9);
      o.start(); o.stop(c.currentTime+0.9);
      setTimeout(()=>{
        const o2=ctx()!.createOscillator(); const g2=ctx()!.createGain(); o2.connect(g2); g2.connect(ctx()!.destination);
        o2.type='sine'; o2.frequency.setValueAtTime(330,ctx()!.currentTime); o2.frequency.linearRampToValueAtTime(660,ctx()!.currentTime+0.4);
        g2.gain.setValueAtTime(0.25,ctx()!.currentTime); g2.gain.exponentialRampToValueAtTime(0.01,ctx()!.currentTime+0.6);
        o2.start(); o2.stop(ctx()!.currentTime+0.6);
      },180);
    } else if (type==='forge'){
      o.type='sine'; o.frequency.setValueAtTime(120,c.currentTime); o.frequency.linearRampToValueAtTime(300,c.currentTime+0.15); o.frequency.linearRampToValueAtTime(180,c.currentTime+0.35);
      g.gain.setValueAtTime(0.4,c.currentTime); g.gain.exponentialRampToValueAtTime(0.01,c.currentTime+0.5);
      o.start(); o.stop(c.currentTime+0.5);
      setTimeout(()=>{
        const o2=ctx()!.createOscillator(); const g2=ctx()!.createGain(); o2.connect(g2); g2.connect(ctx()!.destination);
        o2.frequency.setValueAtTime(1200,ctx()!.currentTime); g2.gain.setValueAtTime(0.5,ctx()!.currentTime); g2.gain.exponentialRampToValueAtTime(0.01,ctx()!.currentTime+0.12); o2.start(); o2.stop(ctx()!.currentTime+0.12);
      },120);
    } else {
      o.type='sawtooth'; o.frequency.setValueAtTime(140,c.currentTime); o.frequency.linearRampToValueAtTime(90,c.currentTime+1.2);
      g.gain.setValueAtTime(0.35,c.currentTime); g.gain.exponentialRampToValueAtTime(0.01,c.currentTime+1.3);
      o.start(); o.stop(c.currentTime+1.3);
    }
  }catch{}
}
export const raidHorn = () => petSound('boop'); // horn=fart disabled per user, use boop

// Victory parchment 1080x1350
export function generateVictoryCard(state: GameState): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width=1080; c.height=1350;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle='#FFFEF7'; ctx.fillRect(0,0,c.width,c.height);
  const sky = ctx.createLinearGradient(0,0,0,420);
  sky.addColorStop(0,'#0A2342'); sky.addColorStop(0.2,'#1A4A70'); sky.addColorStop(0.45,'#56B4E9'); sky.addColorStop(0.8,'#D6EAF2'); sky.addColorStop(1,'#FFFEF7');
  ctx.fillStyle=sky; ctx.fillRect(0,0,c.width,420);
  ctx.fillStyle='#F0E442';
  for(let i=0;i<28;i++){ const x=(i*137)%1080; const y=(i*67)%300; ctx.beginPath(); ctx.arc(x,y,(i%3)+1.2,0,Math.PI*2); ctx.fill(); }
  ctx.fillStyle='#0F2A3C'; ctx.beginPath();
  ctx.moveTo(0,360); ctx.lineTo(140,210); ctx.lineTo(300,290); ctx.lineTo(480,180); ctx.lineTo(620,250); ctx.lineTo(780,170); ctx.lineTo(920,240); ctx.lineTo(1080,200); ctx.lineTo(1080,420); ctx.lineTo(0,420); ctx.closePath(); ctx.fill();
  ctx.fillStyle='#162F45'; ctx.beginPath();
  ctx.moveTo(0,390); ctx.lineTo(200,250); ctx.lineTo(360,310); ctx.lineTo(540,220); ctx.lineTo(720,290); ctx.lineTo(900,220); ctx.lineTo(1080,290); ctx.lineTo(1080,420); ctx.lineTo(0,420); ctx.closePath(); ctx.fill();
  ctx.fillStyle='#1A5A8A'; ctx.fillRect(0,395,c.width,80);
  ctx.fillStyle='#8B5A2B'; ctx.strokeStyle='#111110'; ctx.lineWidth=4;
  ctx.beginPath(); ctx.moveTo(240,430); ctx.quadraticCurveTo(540,470,840,430); ctx.quadraticCurveTo(800,410,700,415); ctx.quadraticCurveTo(540,430,340,415); ctx.quadraticCurveTo(280,412,240,430); ctx.fill(); ctx.stroke();
  ctx.fillStyle='#D55E00'; ctx.beginPath(); ctx.moveTo(520,350); ctx.lineTo(525,430); ctx.lineTo(555,430); ctx.lineTo(560,360); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.font='80px serif'; ctx.fillText('🐈‍⬛',460,430);

  ctx.fillStyle='rgba(0,0,0,0.12)'; ctx.beginPath(); roundRect(ctx,60,492,960,820,28,true); ctx.fill();
  ctx.fillStyle='#FFFEF7'; ctx.strokeStyle='#111110'; ctx.lineWidth=3;
  ctx.shadowColor='rgba(0,0,0,0.12)'; ctx.shadowBlur=30; ctx.shadowOffsetY=16;
  roundRect(ctx,48,480,984,820,28,true,true); ctx.shadowColor='transparent'; ctx.stroke();

  ctx.fillStyle='#111110'; ctx.fillRect(48,480,984,6);
  ctx.fillStyle='#E69F00'; ctx.fillRect(48,486,240,8);
  ctx.fillStyle='#56B4E9'; ctx.fillRect(288,486,240,8);
  ctx.fillStyle='#009E73'; ctx.fillRect(528,486,240,8);
  ctx.fillStyle='#D55E00'; ctx.fillRect(768,486,264,8);

  ctx.fillStyle='#111110'; ctx.font='bold 62px ui-sans-serif'; ctx.fillText('YUBIPET',96,568);
  ctx.font='bold 24px monospace'; ctx.fillStyle='#0A2342'; ctx.fillText('WHO-E.COM — KEEP YOUR SECURITY PET ALIVE ᛟ  60.264N FANA',96,603);
  ctx.fillStyle='#111110'; ctx.font='25px ui-sans-serif'; ctx.fillText('Your YubiKey is a pet. Feed it security. 🐾🛡️',96,640);

  ctx.fillStyle='#0A2342'; ctx.beginPath(); ctx.arc(900,580,54,0,Math.PI*2); ctx.fill(); ctx.strokeStyle='#111110'; ctx.lineWidth=3; ctx.stroke();
  ctx.font='52px serif'; ctx.fillStyle='#F0E442'; ctx.fillText('ᛟ',880,598);
  ctx.font='bold 11px ui-sans-serif'; ctx.fillStyle='#FFFEF7'; ctx.fillText('YUBI',882,614);

  ctx.fillStyle='#111110'; ctx.font='bold 52px ui-sans-serif'; ctx.fillText(`LVL ${state.level}`,96,704);
  ctx.font='28px ui-sans-serif'; ctx.fillStyle='#333'; ctx.fillText(`${state.xp} XP • ${state.streak} ❄️ winters • ${state.honor} ᛟ honor • ${state.treats} 🐟`,96,746);

  ctx.fillStyle='#111110'; ctx.font='bold 18px ui-sans-serif'; ctx.fillText('RISK METER — LOWER IS SAFER',96,778);
  ctx.fillStyle='#FFE0D0'; ctx.strokeStyle='#111110'; ctx.lineWidth=2; roundRect(ctx,96,788,888,22,11,true,false); ctx.fill(); ctx.stroke();
  ctx.fillStyle=state.risk<15?'#009E73':state.risk<50?'#E69F00':'#D55E00';
  roundRect(ctx,96,788,Math.max(10,888*state.risk/100),22,11,true,false); ctx.fill();

  const raids=[
    {name:'Wake',icon:'😼',color:'#E69F00',shape:'circle'},
    {name:'Feed Claw',icon:'🔨',color:'#56B4E9',shape:'square'},
    {name:'Seal Hoard',icon:'ᛟ',color:'#009E73',shape:'triangle'},
    {name:'Battle',icon:'⚔️',color:'#D55E00',shape:'diamond'},
    {name:'Oath',icon:'📜',color:'#CC79A7',shape:'hex'},
  ];
  let y=836;
  ctx.fillStyle='#111110'; ctx.font='bold 20px ui-sans-serif'; ctx.fillText('5 RITUALS — REAL WEBAUTHN PER YUBICO',96,y); y+=16;
  for(let i=0;i<raids.length;i++){
    const r=raids[i]; const done=state.completed.includes(i+1);
    const x=96+(i%3)*308; const yy=y+Math.floor(i/3)*148;
    ctx.fillStyle=done?'#FFFEF7':'#F3F4F6';
    ctx.strokeStyle=done?r.color:'#D1D5DB'; ctx.lineWidth=done?3:2;
    roundRect(ctx,x,yy+12,280,110,16,true,false); ctx.stroke(); ctx.fill(); ctx.fill();
    ctx.fillStyle=done?r.color:'#9CA3AF'; ctx.font='30px ui-sans-serif'; ctx.fillText(r.icon,x+16,yy+52);
    drawShape(ctx,x+60,yy+40,20,r.shape,r.color,done);
    ctx.fillStyle=done?'#111110':'#6B7280'; ctx.font=`${done?'bold':''} 16px ui-sans-serif`; ctx.fillText(r.name,x+16,yy+84);
    ctx.fillStyle=done?'#009E73':'#9CA3AF'; ctx.font='14px ui-sans-serif'; ctx.fillText(done?'✓ SEALED':'○ NAPPING',x+140,yy+86);
  }
  ctx.fillStyle='#0A2342'; ctx.font='italic 19px serif'; ctx.fillText(`"Mrow? Feed me security, not passwords." — YubiPet, 60.264N`,96,1236);
  ctx.fillStyle='#111110'; ctx.font='bold 16px ui-sans-serif'; ctx.fillText('who-e.com — Solo personal project — no tracking — MIT — Yubico docs: developers.yubico.com',96,1262);
  ctx.font='13px ui-sans-serif'; ctx.fillStyle='#6B7280'; ctx.fillText('Fana longhouse 60.264N,5.33E • PWA offline • YubiKey tamagotchi • PIN: numeric-only best practice',96,1284);
  return c;
}
function roundRect(ctx:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,r:number,fill=true,stroke=false){
  ctx.beginPath(); ctx.moveTo(x+r,y); ctx.lineTo(x+w-r,y); ctx.quadraticCurveTo(x+w,y,x+w,y+r); ctx.lineTo(x+w,y+h-r); ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h); ctx.lineTo(x+r,y+h); ctx.quadraticCurveTo(x,y+h,x,y+h-r); ctx.lineTo(x,y+r); ctx.quadraticCurveTo(x,y,x+r,y); ctx.closePath(); if(fill) ctx.fill(); if(stroke) ctx.stroke();
}
function drawShape(ctx:CanvasRenderingContext2D,cx:number,cy:number,s:number,shape:string,color:string,done:boolean){
  ctx.fillStyle=done?color:'#D1D5DB'; ctx.beginPath();
  if(shape==='circle') ctx.arc(cx,cy,s/2,0,Math.PI*2);
  else if(shape==='square') ctx.rect(cx-s/2,cy-s/2,s,s);
  else if(shape==='triangle'){ ctx.moveTo(cx,cy-s/2); ctx.lineTo(cx-s/2,cy+s/2); ctx.lineTo(cx+s/2,cy+s/2); ctx.closePath(); }
  else if(shape==='diamond'){ ctx.moveTo(cx,cy-s/2); ctx.lineTo(cx+s/2,cy); ctx.lineTo(cx,cy+s/2); ctx.lineTo(cx-s/2,cy); ctx.closePath(); }
  else { for(let i=0;i<6;i++){ const a=Math.PI/3*i; const x=cx+s/2*Math.cos(a); const y=cy+s/2*Math.sin(a); if(i===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);} ctx.closePath(); }
  ctx.fill();
}
