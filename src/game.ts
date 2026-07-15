// YubiPet — Tamagotchi YubiKey setup — game state, simple cute
import type { Hat } from './sprite';

export interface GameState {
  xp: number;
  level: number; // 1-50
  streak: number; // winters/days
  lastPlayed: string | null;
  completed: number[]; // 1-5
  currentLevel: number;
  credentialCount: number;
  username: string;
  risk: number; // 0-100 inverse health
  honor: number;
  hat: Hat;
  hatsUnlocked: Hat[];
  treats: number; // fish
  petMood: 'sleepy'|'idle'|'happy'|'judgmental'|'battle'|'purr'|'swat'|'thinking';
  pawScore: number;
  mess: number; // 0-100 poop/phish
}

export interface AccountItem {
  id: string;
  label: string;
  url: string;
  done: boolean;
  hint: string;
}

const STORAGE_KEY = 'yubipet_state_v5';
const ACCOUNTS_KEY = 'yubipet_accounts_v5';
const LEGACY_STATE_KEYS = ['slasso_state_v4','viking_vault_state_v3','yubiguard_state_v2','yubiguard_state'];

function todayStr(): string { return new Date().toISOString().slice(0,10); }

export function defaultState(): GameState {
  return {
    xp:0, level:1, streak:0, lastPlayed:null, completed:[], currentLevel:1,
    credentialCount:0, username:'human',
    risk:82, honor:0,
    hat:'none', hatsUnlocked:['none','viking'],
    treats:0, petMood:'sleepy', pawScore:0, mess:18
  };
}

export function defaultAccounts(): AccountItem[] {
  return [
    { id:'github', label:'GitHub', url:'https://github.com/settings/security', done:false, hint:'Settings → Password & auth → Security keys → Add' },
    { id:'google', label:'Google', url:'https://myaccount.google.com/signinoptions/two-step-verification', done:false, hint:'2-Step → Security keys → Add security key' },
    { id:'apple', label:'Apple ID', url:'https://appleid.apple.com', done:false, hint:'Sign-In & Security → Two-Factor → Security Keys' },
    { id:'microsoft', label:'Microsoft', url:'https://mysignins.microsoft.com/security-info', done:false, hint:'Add sign-in method → Security key' },
    { id:'second', label:'2nd YubiKey (buddy)', url:'', done:false, hint:'Buy 2nd key — 9 lives need 2 houses' },
    { id:'codes', label:'Paper recovery codes', url:'', done:false, hint:'Print 10 codes, store in safe — not screenshot' },
  ];
}

export function loadAccounts(): AccountItem[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return defaultAccounts();
    const parsed = JSON.parse(raw);
    const defaults = defaultAccounts();
    // merge to keep urls/hints fresh
    return defaults.map(d=> {
      const found = parsed.find((p:any)=>p.id===d.id);
      return found ? {...d, done: !!found.done} : d;
    });
  } catch { return defaultAccounts(); }
}
export function saveAccounts(a: AccountItem[]){ localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(a)); }

export function loadState(): GameState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      for (const k of LEGACY_STATE_KEYS){
        const legacy = localStorage.getItem(k);
        if (legacy){
          try{
            const p = JSON.parse(legacy);
            const base = defaultState();
            return {
              ...base,
              xp: p.xp||0, level: p.level||1, streak:p.streak||0,
              completed: p.completed||[], currentLevel: p.currentLevel||1,
              risk: Math.max(8, 82 - (p.completed?.length||0)*17),
              honor: p.honor||p.xp||0,
              hat: (p.hat || 'none') as Hat,
              treats: p.treats||0,
              hatsUnlocked: (p.hatsUnlocked||['none','viking']).filter((h:string)=>['none','viking','rain','bunad','yubi','crown'].includes(h)) as any,
              pawScore: p.pawSwatScore||p.pawScore||0,
              mess: p.mess||18
            };
          }catch{}
        }
      }
      return defaultState();
    }
    const parsed = JSON.parse(raw);
    return { ...defaultState(), ...parsed };
  } catch { return defaultState(); }
}

export function saveState(s: GameState){ localStorage.setItem(STORAGE_KEY, JSON.stringify(s)); }

export function addXP(state: GameState, amount: number): {leveled: boolean, prevLevel:number} {
  const prev = state.level;
  state.xp += amount;
  state.honor += Math.floor(amount/2);
  state.treats += Math.floor(amount/15);
  state.risk = Math.max(0, state.risk - amount*0.62);
  state.mess = Math.max(0, state.mess - amount*0.1);
  state.level = Math.min(50, Math.floor(state.xp / 120) + 1);
  const unlockMap: Record<number, Hat> = {2:'rain',3:'bunad',4:'yubi',5:'crown'};
  const maybeHat = unlockMap[state.level];
  if (maybeHat && !state.hatsUnlocked.includes(maybeHat)){
    state.hatsUnlocked.push(maybeHat);
    state.hat = maybeHat;
  }
  saveState(state);
  return { leveled: state.level > prev, prevLevel: prev };
}

export function addRisk(state:GameState, amount:number){
  state.risk = Math.min(100, Math.max(0, state.risk + amount));
  saveState(state);
}
export function addMess(state:GameState, amount:number){
  state.mess = Math.min(100, Math.max(0, state.mess + amount));
  saveState(state);
}

export function completeLevel(state: GameState, lvl: number){
  if (!state.completed.includes(lvl)) state.completed.push(lvl);
  state.currentLevel = Math.min(5, Math.max(state.currentLevel, lvl+1));
  const today = todayStr();
  if (state.lastPlayed !== today){
    if (state.lastPlayed){
      const yesterday = new Date(); yesterday.setDate(yesterday.getDate()-1);
      const yStr = yesterday.toISOString().slice(0,10);
      if (state.lastPlayed === yStr) state.streak +=1;
      else if (state.lastPlayed !== today) state.streak = state.streak || 1;
    } else {
      state.streak =1;
    }
    state.lastPlayed = today;
  }
  state.risk = Math.max(0, state.risk - 20);
  state.mess = Math.max(0, state.mess - 18);
  if (lvl>=3) state.petMood='happy';
  if (lvl>=4) state.petMood='battle';
  if (lvl>=5) state.petMood='purr';
  if (lvl>=2 && !state.hatsUnlocked.includes('rain')) state.hatsUnlocked.push('rain');
  if (lvl>=3 && !state.hatsUnlocked.includes('bunad')) state.hatsUnlocked.push('bunad');
  if (lvl>=4 && !state.hatsUnlocked.includes('yubi')) state.hatsUnlocked.push('yubi');
  if (lvl>=5 && !state.hatsUnlocked.includes('crown')) {state.hatsUnlocked.push('crown'); state.hat='crown';}
  saveState(state);
}

export function setHat(state: GameState, hat: Hat){
  if (state.hatsUnlocked.includes(hat) || hat==='none'){
    state.hat=hat; saveState(state);
  }
}

export function addTreats(state: GameState, n=1){ state.treats+=n; if(state.treats%7===0) state.petMood='purr'; saveState(state); }

export function exportJSON(state: GameState): string {
  const cred = localStorage.getItem('yubipet_vault_v5') || '';
  const accounts = localStorage.getItem(ACCOUNTS_KEY) || '[]';
  return JSON.stringify({
    state, cred, accounts: JSON.parse(accounts),
    at: new Date().toISOString(),
    home:"YubiPet from Fana Longhouse 60.264N,5.33E — lives in your YubiKey — who-e.com"
  }, null, 2);
}
export function importJSON(json: string): boolean {
  try {
    const parsed = JSON.parse(json);
    if (parsed.state) localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed.state));
    if (parsed.cred) localStorage.setItem('yubipet_vault_v5', typeof parsed.cred === 'string' ? parsed.cred : JSON.stringify(parsed.cred));
    if (parsed.accounts) localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(parsed.accounts));
    return true;
  } catch { return false; }
}

// WebAudio — boop/purr/meow/swat/alarm/forge/victory — no files
let audioCtx: AudioContext | null=null;
function ctx(){
  // @ts-ignore
  audioCtx = audioCtx || new (window.AudioContext || (window as any).webkitAudioContext)();
  return audioCtx;
}
export function petSound(type:'victory'|'alarm'|'forge'|'purr'|'meow'|'boop'|'swat'= 'alarm'){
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
      });
      return;
    }
    if (type==='meow'){
      const o=c.createOscillator(); const g=c.createGain(); o.connect(g); g.connect(c.destination);
      o.type='sine'; o.frequency.setValueAtTime(400,c.currentTime); o.frequency.linearRampToValueAtTime(650,c.currentTime+0.12); o.frequency.linearRampToValueAtTime(380,c.currentTime+0.32);
      g.gain.setValueAtTime(0.34,c.currentTime); g.gain.exponentialRampToValueAtTime(0.01,c.currentTime+0.45);
      o.start(); o.stop(c.currentTime+0.45);
      return;
    }
    if (type==='boop'){
      const o=c.createOscillator(); const g=c.createGain(); o.connect(g); g.connect(c.destination);
      o.type='sine'; o.frequency.setValueAtTime(880,c.currentTime); g.gain.setValueAtTime(0.2,c.currentTime); g.gain.exponentialRampToValueAtTime(0.001,c.currentTime+0.18);
      o.start(); o.stop(c.currentTime+0.18);
      return;
    }
    if (type==='swat'){
      const o=c.createOscillator(); const g=c.createGain(); o.connect(g); g.connect(c.destination);
      o.type='square'; o.frequency.setValueAtTime(180,c.currentTime); o.frequency.exponentialRampToValueAtTime(40,c.currentTime+0.12);
      g.gain.setValueAtTime(0.32,c.currentTime); g.gain.exponentialRampToValueAtTime(0.001,c.currentTime+0.16);
      o.start(); o.stop(c.currentTime+0.16);
      return;
    }
    const o = c.createOscillator(); const g = c.createGain(); o.connect(g); g.connect(c.destination);
    if (type==='victory'){
      o.type='triangle'; o.frequency.setValueAtTime(220, c.currentTime); o.frequency.exponentialRampToValueAtTime(440, c.currentTime+0.6);
      g.gain.setValueAtTime(0.3, c.currentTime); g.gain.exponentialRampToValueAtTime(0.01, c.currentTime+0.9);
      o.start(); o.stop(c.currentTime+0.9);
      setTimeout(()=>{
        const o2 = ctx()!.createOscillator(); const g2=ctx()!.createGain(); o2.connect(g2); g2.connect(ctx()!.destination);
        o2.type='sawtooth'; o2.frequency.setValueAtTime(330, ctx()!.currentTime); o2.frequency.linearRampToValueAtTime(660, ctx()!.currentTime+0.4);
        g2.gain.setValueAtTime(0.25, ctx()!.currentTime); g2.gain.exponentialRampToValueAtTime(0.01, ctx()!.currentTime+0.6);
        o2.start(); o2.stop(ctx()!.currentTime+0.6);
      },180);
    } else if (type==='forge'){
      o.type='sine'; o.frequency.setValueAtTime(120, c.currentTime); o.frequency.linearRampToValueAtTime(300, c.currentTime+0.15); o.frequency.linearRampToValueAtTime(180, c.currentTime+0.35);
      g.gain.setValueAtTime(0.4, c.currentTime); g.gain.exponentialRampToValueAtTime(0.01, c.currentTime+0.5);
      o.start(); o.stop(c.currentTime+0.5);
      setTimeout(()=>{
        const o2=ctx()!.createOscillator(); const g2=ctx()!.createGain(); o2.connect(g2); g2.connect(ctx()!.destination);
        o2.frequency.setValueAtTime(1200, ctx()!.currentTime); g2.gain.setValueAtTime(0.5, ctx()!.currentTime); g2.gain.exponentialRampToValueAtTime(0.01, ctx()!.currentTime+0.12); o2.start(); o2.stop(ctx()!.currentTime+0.12);
      },120);
    } else {
      o.type='sawtooth'; o.frequency.setValueAtTime(140, c.currentTime); o.frequency.linearRampToValueAtTime(90, c.currentTime+1.2);
      g.gain.setValueAtTime(0.35, c.currentTime); g.gain.exponentialRampToValueAtTime(0.01, c.currentTime+1.3);
      o.start(); o.stop(c.currentTime+1.3);
    }
  }catch{}
}

// Victory parchment 1080x1350 — YubiPet
export function generateVictoryCard(state: GameState): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 1080; c.height = 1350;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle='#FFFEF7'; ctx.fillRect(0,0,c.width,c.height);
  const sky = ctx.createLinearGradient(0,0,0,420);
  sky.addColorStop(0,'#0A2342'); sky.addColorStop(0.2,'#1A4A70'); sky.addColorStop(0.45,'#56B4E9'); sky.addColorStop(0.8,'#D6EAF2'); sky.addColorStop(1,'#FFFEF7');
  ctx.fillStyle=sky; ctx.fillRect(0,0,c.width,420);
  ctx.fillStyle='#F0E442';
  for(let i=0;i<22;i++){ const x= (i*137)%1080; const y= (i*67)%280; ctx.beginPath(); ctx.arc(x,y, (i%3)+1,0,Math.PI*2); ctx.fill(); }
  ctx.fillStyle='#0F2A3C';
  ctx.beginPath(); ctx.moveTo(0,360); ctx.lineTo(140,220); ctx.lineTo(300,300); ctx.lineTo(480,190); ctx.lineTo(620,260); ctx.lineTo(780,180); ctx.lineTo(920,250); ctx.lineTo(1080,210); ctx.lineTo(1080,420); ctx.lineTo(0,420); ctx.closePath(); ctx.fill();
  ctx.fillStyle='#162F45'; ctx.beginPath(); ctx.moveTo(0,380); ctx.lineTo(200,260); ctx.lineTo(360,320); ctx.lineTo(540,230); ctx.lineTo(720,300); ctx.lineTo(900,230); ctx.lineTo(1080,300); ctx.lineTo(1080,420); ctx.lineTo(0,420); ctx.closePath(); ctx.fill();
  ctx.fillStyle='#1A5A8A'; ctx.fillRect(0,390,c.width,80);
  ctx.fillStyle='#8B5A2B'; ctx.strokeStyle='#111110'; ctx.lineWidth=4;
  ctx.beginPath(); ctx.moveTo(240,430); ctx.quadraticCurveTo(540,470,840,430); ctx.quadraticCurveTo(800,410,700,415); ctx.quadraticCurveTo(540,430,340,415); ctx.quadraticCurveTo(280,412,240,430); ctx.fill(); ctx.stroke();
  ctx.fillStyle='#D55E00'; ctx.beginPath(); ctx.moveTo(520,350); ctx.lineTo(525,430); ctx.lineTo(555,430); ctx.lineTo(560,360); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.font='80px serif'; ctx.fillText('🐈‍⬛', 460, 430);

  ctx.fillStyle='rgba(0,0,0,0.12)'; ctx.beginPath(); roundRect(ctx, 60, 492, 960, 820, 28, true);
  ctx.fillStyle='#FFFEF7'; ctx.strokeStyle='#111110'; ctx.lineWidth=3;
  ctx.shadowColor='rgba(0,0,0,0.12)'; ctx.shadowBlur=30; ctx.shadowOffsetY=16;
  roundRect(ctx, 48, 480, 984, 820, 28, true, true);
  ctx.shadowColor='transparent'; ctx.stroke();

  ctx.fillStyle='#111110'; ctx.fillRect(48,480,984,6);
  ctx.fillStyle='#E69F00'; ctx.fillRect(48,486,240,8);
  ctx.fillStyle='#56B4E9'; ctx.fillRect(288,486,240,8);
  ctx.fillStyle='#009E73'; ctx.fillRect(528,486,240,8);
  ctx.fillStyle='#D55E00'; ctx.fillRect(768,486,264,8);

  ctx.fillStyle='#111110'; ctx.font='bold 62px ui-sans-serif'; ctx.fillText('YUBIPET', 96, 568);
  ctx.font='bold 26px monospace'; ctx.fillStyle='#0A2342'; ctx.fillText('WHO-E.COM — KEEP YOUR PET ALIVE ᛟ  60.264N FANA', 96, 603);
  ctx.fillStyle='#111110'; ctx.font='26px ui-sans-serif'; ctx.fillText('Your YubiKey is a pet. Feed it security. 🐾🛡️', 96, 640);

  ctx.fillStyle='#0A2342'; ctx.beginPath(); ctx.arc(900, 580, 56,0,Math.PI*2); ctx.fill(); ctx.strokeStyle='#111110'; ctx.lineWidth=3; ctx.stroke();
  ctx.font='54px serif'; ctx.fillStyle='#F0E442'; ctx.fillText('ᛟ', 880, 600);
  ctx.font='bold 12px ui-sans-serif'; ctx.fillStyle='#FFFEF7'; ctx.fillText('YUBI', 882, 618);

  ctx.fillStyle='#111110'; ctx.font='bold 56px ui-sans-serif'; ctx.fillText(`LVL ${state.level}`, 96, 704);
  ctx.font='30px ui-sans-serif'; ctx.fillStyle='#333'; ctx.fillText(`${state.xp} XP • ${state.streak} ❄️ • ${state.honor} ᛟ • ${state.treats} 🐟`, 96, 748);

  ctx.fillStyle='#111110'; ctx.font='bold 19px ui-sans-serif'; ctx.fillText('RISK METER — LOWER IS SAFER',96,782);
  ctx.fillStyle='#FFE0D0'; ctx.strokeStyle='#111110'; ctx.lineWidth=2; roundRect(ctx,96,792,888,22,11,true,false); ctx.fill(); ctx.stroke();
  ctx.fillStyle= state.risk<15? '#009E73' : state.risk<50?'#E69F00':'#D55E00';
  roundRect(ctx,96,792, Math.max(10,888*state.risk/100),22,11,true,false); ctx.fill();

  const raids = [
    {name:'Wake', icon:'😼', color:'#E69F00', shape:'circle'},
    {name:'Feed Claw', icon:'🔨', color:'#56B4E9', shape:'square'},
    {name:'Seal', icon:'ᛟ', color:'#009E73', shape:'triangle'},
    {name:'Battle', icon:'⚔️', color:'#D55E00', shape:'diamond'},
    {name:'Oath', icon:'📜', color:'#CC79A7', shape:'hex'},
  ];
  let y=846;
  ctx.fillStyle='#111110'; ctx.font='bold 21px ui-sans-serif'; ctx.fillText('5 RITUALS — KEEP PET ALIVE',96,y); y+=16;
  for (let i=0;i<raids.length;i++){
    const r=raids[i];
    const done=state.completed.includes(i+1);
    const x=96 + (i%3)*310;
    const yy = y + Math.floor(i/3)*150;
    ctx.fillStyle = done?'#FFFEF7':'#F3F4F6';
    ctx.strokeStyle = done? r.color:'#D1D5DB'; ctx.lineWidth= done?3:2;
    roundRect(ctx, x, yy+12, 280, 112, 16, true, false); ctx.stroke(); ctx.fill(); ctx.stroke();
    ctx.fillStyle= done? r.color:'#9CA3AF'; ctx.font='30px ui-sans-serif'; ctx.fillText(r.icon, x+18, yy+56);
    drawShape(ctx, x+62, yy+44, 20, r.shape, r.color, done);
    ctx.fillStyle= done?'#111110':'#6B7280'; ctx.font=`${done?'bold':''} 17px ui-sans-serif`; ctx.fillText(r.name, x+18, yy+86);
    ctx.fillStyle= done?'#009E73':'#9CA3AF'; ctx.font='15px ui-sans-serif'; ctx.fillText(done?'✓ SEALED':'○ SLEEPING', x+140, yy+88);
  }

  ctx.fillStyle='#0A2342'; ctx.font='italic 20px serif'; ctx.fillText(`"Mrow? Feed me security, not passwords." — YubiPet, 60.264N`,96,1238);
  ctx.fillStyle='#111110'; ctx.font='bold 18px ui-sans-serif'; ctx.fillText('who-e.com — Solo personal project — no tracking — MIT',96,1266);
  ctx.font='14px ui-sans-serif'; ctx.fillStyle='#6B7280'; ctx.fillText('Fana longhouse 60.264N,5.33E • PWA offline • YubiKey tamagotchi',96,1290);
  return c;
}

function roundRect(ctx:CanvasRenderingContext2D, x:number,y:number,w:number,h:number,r:number, fill=true){
  ctx.beginPath();
  ctx.moveTo(x+r, y); ctx.lineTo(x+w-r, y); ctx.quadraticCurveTo(x+w, y, x+w, y+r);
  ctx.lineTo(x+w, y+h-r); ctx.quadraticCurveTo(x+w, y+h, x+w-r, y+h);
  ctx.lineTo(x+r, y+h); ctx.quadraticCurveTo(x, y+h, x, y+h-r);
  ctx.lineTo(x, y+r); ctx.quadraticCurveTo(x, y, x+r, y); ctx.closePath();
  if (fill) ctx.fill();
}
function drawShape(ctx:CanvasRenderingContext2D, cx:number, cy:number, s:number, shape:string, color:string, done:boolean){
  ctx.fillStyle = done ? color : '#D1D5DB'; ctx.beginPath();
  if (shape==='circle'){ ctx.arc(cx, cy, s/2, 0, Math.PI*2); }
  else if (shape==='square'){ ctx.rect(cx-s/2, cy-s/2, s, s); }
  else if (shape==='triangle'){ ctx.moveTo(cx, cy-s/2); ctx.lineTo(cx-s/2, cy+s/2); ctx.lineTo(cx+s/2, cy+s/2); ctx.closePath(); }
  else if (shape==='diamond'){ ctx.moveTo(cx, cy-s/2); ctx.lineTo(cx+s/2, cy); ctx.lineTo(cx, cy+s/2); ctx.lineTo(cx-s/2, cy); ctx.closePath(); }
  else { for(let i=0;i<6;i++){ const a = Math.PI/3*i; const x=cx+s/2*Math.cos(a); const y=cy+s/2*Math.sin(a); if(i==0) ctx.moveTo(x,y); else ctx.lineTo(x,y);} ctx.closePath(); }
  ctx.fill();
}
