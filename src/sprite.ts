// YubiPet sprites — kitty SVG moods, hats, confetti, wordmark
// Solo personal project, YubiPet only — fresh brand
export type Mood = 'idle'|'happy'|'sleepy'|'judgmental'|'battle'|'purr'|'swat'|'ghost'|'thinking'|'alert'|'celebrate';
export type Hat = 'none'|'viking'|'rain'|'bunad'|'yubi'|'crown';

export interface HatConfig { id:Hat; name:string; emoji:string; desc:string; unlockedAt:number }
export const HATS: HatConfig[] = [
  { id:'none', name:'Bare', emoji:'🐱', desc:'Just kitty, cozy', unlockedAt:0 },
  { id:'viking', name:'Jarl Helm', emoji:'🪖', desc:'Tiny Fana helm +5 honor', unlockedAt:1 },
  { id:'rain', name:'Bergen Rain', emoji:'☔', desc:'Rain hat — Bergen always', unlockedAt:2 },
  { id:'bunad', name:'Bunad Cozy', emoji:'🧣', desc:'Warm bunad scrap', unlockedAt:3 },
  { id:'yubi', name:'Gold Disc', emoji:'ᛟ', desc:'Wear your YubiKey home', unlockedAt:4 },
  { id:'crown', name:'Nine Lives', emoji:'👑', desc:'Crown — kept 9 winters', unlockedAt:5 },
];

export const petTalks: string[] = [
  "Mrow? hunter2 again? Nap time 😾",
  "Purr-otection enabled ✨ real WebAuthn inside",
  "Gold disc = doorbell 🔔 boop when blinks!",
  "That phishing link smelled from Fana 🎣 *swat*",
  "Check `ykman fido info` for PIN retries — Web API can't read it!",
  "YK5 = 25 resident keys, Bio = 100. Non-resident unlimited. I track locally 💾",
  "who-e.com rpId = hostname, so evil-login.com can't use my cred Trick explained!",
  "Yubico says numeric-only PIN — clients only require alphanumeric 🧠",
  "3 wrong PIN → reinsert. 8 → blocked → `ykman fido reset` wipes ALL! Check catalog first ⚠️",
  "Attestation none = privacy. Direct = see my AAGUID model. We use none here 🛡️",
  "Feed me GitHub, not passwords 🐙",
  "Nine lives, two keys. You have second key? Brave hooman 👑",
  "Paper recovery codes, not screenshot — Yubico says paper 📄",
  "alwaysUv True overrides RP UV discouraged — FIPS wants it always 🔒"
];

export function yubiPetSVG(mood: Mood='idle', size=72, hat: Hat='none'): string {
  const isHappy = ['happy','celebrate','purr'].includes(mood);
  const isAlert = ['alert','battle','swat'].includes(mood);
  const isSleep = mood==='sleepy' || mood==='ghost';
  const isJudge = mood==='judgmental' || mood==='thinking';
  const isGhost = mood==='ghost';

  const ghostFilter = isGhost ? `opacity="0.72" filter="saturate(0.2)"` : '';

  const eyes = isHappy ? `
    <path d="M18 26 Q22 21 26 26" stroke="#111110" stroke-width="2.5" fill="none" stroke-linecap="round"/>
    <path d="M38 26 Q42 21 46 26" stroke="#111110" stroke-width="2.5" fill="none" stroke-linecap="round"/>
  ` : isAlert ? `
    <ellipse cx="23" cy="26.5" rx="6.2" ry="7.2" fill="white" stroke="#111110" stroke-width="1.8"/><circle cx="23" cy="28.5" r="3.4" fill="#111110"/><circle cx="24.7" cy="26" r="1.2" fill="white"/>
    <ellipse cx="41" cy="26.5" rx="6.2" ry="7.2" fill="white" stroke="#111110" stroke-width="1.8"/><circle cx="41" cy="28.5" r="3.4" fill="#111110"/><circle cx="42.7" cy="26" r="1.2" fill="white"/>
  ` : isSleep ? `
    <path d="M19 27.5 Q23 29.5 27 27.5" stroke="#111110" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M37 27.5 Q41 29.5 45 27.5" stroke="#111110" stroke-width="2" fill="none" stroke-linecap="round"/>
    <text x="47" y="17" font-size="7.5" font-weight="900" fill="#111110">Zzz</text>
  ` : isJudge ? `
    <circle cx="23" cy="27.5" r="5.5" fill="white" stroke="#111110" stroke-width="1.6"/><circle cx="23" cy="28.5" r="2.3" fill="#111110"/>
    <circle cx="41" cy="30.5" r="5.5" fill="white" stroke="#111110" stroke-width="1.6"/><circle cx="42" cy="31.5" r="2.3" fill="#111110"/>
  ` : `
    <circle cx="23" cy="27" r="5.4" fill="white" stroke="#111110" stroke-width="1.5"/><circle cx="23" cy="28.2" r="2.2" fill="#111110"/><circle cx="24.5" cy="26.5" r="0.9" fill="white"/>
    <circle cx="41" cy="27" r="5.4" fill="white" stroke="#111110" stroke-width="1.5"/><circle cx="41" cy="28.2" r="2.2" fill="#111110"/><circle cx="42.5" cy="26.5" r="0.9" fill="white"/>
  `;

  const mouth = isHappy ? `<path d="M27 36 Q32 41 37 36" stroke="#111110" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M29 39 Q32 42 35 39" fill="#D55E00"/>`
    : isAlert ? `<path d="M26 36 L38 36 L32 41 Z" fill="white" stroke="#111110" stroke-width="1.2"/><path d="M28 36 L32 39 L36 36" fill="#111110"/>`
    : isJudge ? `<path d="M26 37 Q32 35 38 37" stroke="#111110" stroke-width="1.8" fill="none"/><circle cx="32" cy="41" r="1" fill="#111110"/>`
    : isGhost ? `<path d="M27 38 Q32 36 37 38" stroke="#111110" stroke-width="1.2" fill="none" stroke-linecap="round" opacity="0.6"/>`
    : `<path d="M27 36 Q32 38 37 36" stroke="#111110" stroke-width="1.5" fill="none" stroke-linecap="round"/>`;

  let hatSVG = '';
  if (hat==='viking' || (hat==='none' && (mood==='battle' || mood==='celebrate'))){
    hatSVG = `<g><path d="M14 18 Q32 4 50 18 Q48 24 46 22 Q32 12 18 22 Q16 24 14 18 Z" fill="#8B7355" stroke="#111110" stroke-width="2.2" stroke-linejoin="round"/><path d="M14 16 Q8 10 4 14 Q6 18 12 19" fill="#FFFEF7" stroke="#111110" stroke-width="1.8"/><path d="M50 16 Q56 10 60 14 Q58 18 52 19" fill="#FFFEF7" stroke="#111110" stroke-width="1.8"/></g>`;
  } else if (hat==='rain'){
    hatSVG = `<g><ellipse cx="32" cy="16" rx="20" ry="6" fill="#56B4E9" stroke="#111110" stroke-width="2"/><path d="M18 15 Q32 2 46 15" fill="#56B4E9" stroke="#111110" stroke-width="2"/><g stroke="#56B4E9" stroke-width="1.2" opacity="0.7"><path d="M20 19 L18 24"/><path d="M32 19 L30 24"/><path d="M44 19 L42 24"/></g></g>`;
  } else if (hat==='bunad'){
    hatSVG = `<g><path d="M16 18 Q32 6 48 18 L46 14 Q32 2 18 14 Z" fill="#A33A00" stroke="#111110" stroke-width="2"/><circle cx="32" cy="9" r="3" fill="#F0E442" stroke="#111110" stroke-width="1.2"/></g>`;
  } else if (hat==='yubi'){
    hatSVG = `<g><rect x="24" y="6" width="16" height="12" rx="3" fill="#111110"/><rect x="26" y="8" width="12" height="8" rx="2" fill="#F0E442"/><text x="28" y="13.5" font-size="5" font-weight="900" fill="#111110">ᛟ</text></g>`;
  } else if (hat==='crown'){
    hatSVG = `<g><path d="M12 18 L14 8 L22 14 L32 6 L42 14 L50 8 L52 18 Z" fill="#F0E442" stroke="#111110" stroke-width="1.8"/><circle cx="14" cy="8" r="2" fill="#FFFEF7" stroke="#111110" stroke-width="1"/><circle cx="32" cy="6" r="2.5" fill="#FFFEF7" stroke="#111110" stroke-width="1"/><circle cx="50" cy="8" r="2" fill="#FFFEF7" stroke="#111110" stroke-width="1"/></g>`;
  }

  const cape = isGhost ? '' : `<path d="M14 36 Q32 46 50 36 Q52 50 32 54 Q12 50 14 36 Z" fill="#0A2342" stroke="#111110" stroke-width="1.8" opacity="0.95"/>`;
  const toy = isGhost ? '' : `<g transform="translate(52 28) rotate(${isAlert?'-28':'-12'})"><rect x="0" y="0" width="5" height="22" rx="2" fill="#111110"/><rect x="-3" y="-2" width="11" height="5" rx="1.5" fill="#F0E442" stroke="#111110" stroke-width="1.2"/><rect x="0.5" y="3" width="4" height="18" rx="1" fill="#56B4E9"/><text x="1" y="13" font-size="3.2" font-weight="900" fill="#111110">ᛟ</text></g>`;
  const whiskers = `<g stroke="#111110" stroke-width="1" opacity="${isGhost?0.28:0.58}"><path d="M8 32 L16 33"/><path d="M8 36 L16 35.5"/><path d="M48 33 L56 32"/><path d="M48 35.5 L56 36"/></g>`;
  const ghostAura = isGhost ? `<g opacity="0.22"><path d="M8 46 Q32 52 56 46 Q52 58 32 60 Q12 58 8 46 Z" fill="#56B4E9" stroke="#56B4E9" stroke-width="1" stroke-dasharray="3 2"/></g><text x="46" y="14" font-size="10">👻</text>` : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64" class="pet-svg pet-${mood}" role="img" aria-label="YubiPet kitty ${mood}" ${ghostFilter}>
  <defs><radialGradient id="fur${size}" cx="50%" cy="40%"><stop offset="0%" stop-color="#FFFBEB"/><stop offset="100%" stop-color="#E8C77A"/></radialGradient></defs>
  <ellipse cx="32" cy="58.5" rx="18" ry="3" fill="#111110" opacity="${isGhost?0.06:0.15}"/>
  <path d="M12 20 L6 8 L22 16 Z" fill="#E8C77A" stroke="#111110" stroke-width="1.8" stroke-linejoin="round" opacity="${isGhost?0.6:1}"/>
  <path d="M52 20 L58 8 L42 16 Z" fill="#E8C77A" stroke="#111110" stroke-width="1.8" stroke-linejoin="round" opacity="${isGhost?0.6:1}"/>
  <path d="M12 20 L8 12 L18 18 Z" fill="#CC79A7" opacity="${isGhost?0.4:0.9}"/>
  ${cape}
  <circle cx="32" cy="32" r="19" fill="url(#fur${size})" stroke="#111110" stroke-width="2.3" opacity="${isGhost?0.62:1}"/>
  <path d="M14 35 Q32 28 50 35 Q50 48 32 51 Q14 48 14 35 Z" fill="#FFFEF7" stroke="#111110" stroke-width="1.5" opacity="${isGhost?0.66:0.96}"/>
  ${hatSVG}
  ${eyes}
  ${whiskers}
  ${mouth}
  ${(isHappy && !isGhost) ? `<g opacity="0.55"><ellipse cx="16" cy="35" rx="3" ry="2" fill="#CC79A7"/><ellipse cx="48" cy="35" rx="3" ry="2" fill="#CC79A7"/></g>` : ''}
  ${toy}
  ${ghostAura}
</svg>`;
}

export const kittySVG = yubiPetSVG;

export function yubipetWordmark(w=112): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${w*0.36}" viewBox="0 0 140 50" role="img" aria-label="YubiPet"><text x="0" y="32" font-family="ui-sans-serif, system-ui, sans-serif" font-weight="900" font-size="28" letter-spacing="-0.04em" fill="#0A2342">YUBI<tspan fill="#D55E00">PET</tspan></text><text x="0" y="44" font-family="ui-monospace, monospace" font-weight="800" font-size="8.5" letter-spacing="0.12em" fill="#6B7280">WHO-E.COM • 60.264N FANA</text></svg>`;
}

export function longshipSVG(size=64, mood:'calm'|'raiding'='calm'): string {
  const flame = mood==='raiding' ? `<path d="M78 20 Q80 10 84 20 Q86 12 88 20 Q86 22 80 22 Z" fill="#E69F00" stroke="#111110" stroke-width="1"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 96 40" role="img" aria-label="longship"><g><path d="M6 28 Q48 34 90 28 Q84 18 72 20 Q48 24 24 20 Q12 18 6 28 Z" fill="#8B5A2B" stroke="#111110" stroke-width="2"/><path d="M6 28 Q8 12 14 14" fill="none" stroke="#111110" stroke-width="3" stroke-linecap="round"/><path d="M90 28 Q88 12 82 14" fill="none" stroke="#111110" stroke-width="3" stroke-linecap="round"/><rect x="30" y="8" width="3" height="18" fill="#111110"/><rect x="60" y="8" width="3" height="18" fill="#111110"/><path d="M33 10 Q48 14 63 10 Q60 18 48 20 Q36 18 33 10 Z" fill="#D55E00" stroke="#111110" stroke-width="1.6"/>${flame}</g></svg>`;
}

export function raiderSVG(size=48, variant=0): string {
  const hats=['#A33A00','#8B5A2B','#5A3E36']; const hat=hats[variant%3];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 48 48"><circle cx="24" cy="20" r="11" fill="#F5D6A0" stroke="#111110" stroke-width="1.8"/><path d="M12 16 Q24 6 36 16 L34 20 Q24 12 14 20 Z" fill="${hat}" stroke="#111110" stroke-width="1.5"/><circle cx="19" cy="20" r="2" fill="#111110"/><circle cx="29" cy="20" r="2" fill="#111110"/><path d="M18 26 Q24 30 30 26" stroke="#111110" stroke-width="1.5" fill="none" stroke-linecap="round"/><path d="M14 30 L34 30 L32 42 L16 42 Z" fill="#56B4E9" stroke="#111110" stroke-width="1.5"/></svg>`;
}

function ensureStyles(){
  if (document.getElementById('yubipet-keyframes')) return;
  const s=document.createElement('style');
  s.id='yubipet-keyframes';
  s.textContent=`
    .confetti-piece{position:fixed;width:12px;height:12px;pointer-events:none;z-index:9999;border-radius:2px;animation:confettiFall 1300ms cubic-bezier(.25,.46,.45,.94) forwards}
    .confetti-coin{position:fixed;width:18px;height:18px;border-radius:50%;background:radial-gradient(#F0E442,#E69F00);border:1.5px solid #111110;box-shadow:1px 1px 0 #111110;pointer-events:none;z-index:9999;display:grid;place-items:center;font-size:11px;font-weight:900;animation:coinFall 1400ms cubic-bezier(.25,.46,.45,.94) forwards}
    .treat{position:fixed;width:24px;height:24px;pointer-events:none;z-index:9999;animation:treatFall 900ms cubic-bezier(.2,.8,.5,1) forwards}
    @keyframes confettiFall{0%{transform:translate3d(var(--x,0),-20vh,0) rotate(0deg);opacity:1}100%{transform:translate3d(calc(var(--x,0) + var(--dx,0)),110vh,0) rotate(720deg);opacity:0}}
    @keyframes coinFall{0%{transform:translate3d(var(--x,0),-10vh,0) rotateY(0) scale(0);opacity:1}20%{transform:translate3d(var(--x,0),20vh,0) rotateY(180deg) scale(1.2)}100%{transform:translate3d(calc(var(--x,0) + var(--dx,0)),110vh,0) rotateY(720deg) scale(0.9);opacity:0}}
    @keyframes treatFall{0%{transform:translate3d(var(--x,0),-10vh,0) scale(0.4) rotate(-20deg);opacity:0}20%{opacity:1}100%{transform:translate3d(calc(var(--x,0) + var(--dx,0)),80vh,0) scale(1.2) rotate(360deg);opacity:0}}
  `;
  document.head.appendChild(s);
}
export function fireConfetti(count=42, mode:'coins'|'confetti'='confetti'){
  ensureStyles();
  const colors=['#E69F00','#56B4E9','#009E73','#F0E442','#0072B2','#D55E00','#CC79A7'];
  for(let i=0;i<count;i++){
    const isCoin=mode==='coins' && i%2===0;
    const el=document.createElement('div');
    el.className=isCoin?'confetti-coin':'confetti-piece';
    const left=Math.random()*100; const delay=Math.random()*240; const dx=(Math.random()-0.5)*180;
    el.style.left=left+'vw';
    if(!isCoin) el.style.background=colors[i%colors.length]; else el.textContent='ᛟ';
    el.style.setProperty('--x','0px'); el.style.setProperty('--dx',dx+'px'); el.style.animationDelay=delay+'ms';
    document.body.appendChild(el); setTimeout(()=>el.remove(),1800+delay);
  }
}
export function fireTreats(count=10){
  ensureStyles();
  const emojis=['🐟','🐟','✨','🐟','💛','🐾'];
  for(let i=0;i<count;i++){
    const el=document.createElement('div'); el.className='treat'; el.textContent=emojis[i%emojis.length];
    el.style.left=(42+Math.random()*16)+'vw'; el.style.fontSize=(18+Math.random()*14)+'px';
    const dx=(Math.random()-0.5)*220; el.style.setProperty('--x','0px'); el.style.setProperty('--dx',dx+'px'); el.style.animationDelay=(Math.random()*200)+'ms';
    document.body.appendChild(el); setTimeout(()=>el.remove(),1200);
  }
}
export function pawSwatAnim(el:HTMLElement){
  ensureStyles();
  el.animate([{transform:'rotate(0)'},{transform:'rotate(-26deg) scale(1.12)'},{transform:'rotate(0)'}],{duration:280,easing:'ease-out'});
}
