// YubiPet v9 — cute 3D chibi Scout customizable
// Solo personal project, no connection to Yubico/employer, free-tier only
import type { Mood, Hat } from './sprite';

export interface ScoutCustom {
  fur: string;        // main fur
  fur2: string;       // darker shade for depth
  fur3: string;       // highlight
  bandana: string;    // bandana color
  bandanaPat: 'solid'|'dot'|'stripe'|'check';
  eye: string;        // eye color
  blush: string;
  hat: Hat;
}

export const FURS: {id:string,name:string, c1:string,c2:string,c3:string}[] = [
  {id:'cream', name:'Cream Fluff', c1:'#F5E7C2', c2:'#E6D1A0', c3:'#FFF8E4'},
  {id:'snow', name:'Snow', c1:'#F2EEE6', c2:'#D8D3C6', c3:'#FFFFFF'},
  {id:'gray', name:'Fog Gray', c1:'#C8C5BD', c2:'#A8A5A0', c3:'#E8E5DD'},
  {id:'ginger', name:'Ginger', c1:'#FFC07A', c2:'#E69A4F', c3:'#FFE0B8'},
  {id:'charcoal', name:'Charcoal', c1:'#3A3937', c2:'#242322', c3:'#5E5C5A'},
  {id:'moss', name:'Moss', c1:'#A3AD8C', c2:'#7E8A6E', c3:'#C4CEB0'},
];

export const BANDANAS: {id:string,name:string,color:string,pat:ScoutCustom['bandanaPat']}[] = [
  {id:'none', name:'Bare', color:'transparent', pat:'solid'},
  {id:'sun', name:'Sun Yellow', color:'#F0E442', pat:'solid'},
  {id:'fjord', name:'Fjord Blue', color:'#56B4E9', pat:'solid'},
  {id:'rust', name:'Rust Orange', color:'#D55E00', pat:'solid'},
  {id:'berry', name:'Berry Pink', color:'#CC79A7', pat:'dot'},
  {id:'forest', name:'Forest', color:'#009E73', pat:'stripe'},
  {id:'scandi', name:'Scandi Check', color:'#E8DFC6', pat:'check'},
];

export const EYES: {id:string,name:string,color:string}[] = [
  {id:'ink', name:'Ink', color:'#111110'},
  {id:'forest', name:'Forest', color:'#2F4A3A'},
  {id:'ocean', name:'Ocean', color:'#2A4A6B'},
  {id:'amber', name:'Amber', color:'#8C4A0A'},
];

export function defaultCustom(): ScoutCustom {
  try{
    const raw = localStorage.getItem('yubipet_scout_custom_v1');
    if(raw){ return JSON.parse(raw) as ScoutCustom; }
  }catch{}
  return { fur:'#F5E7C2', fur2:'#E6D1A0', fur3:'#FFF8E4', bandana:'#F0E442', bandanaPat:'solid', eye:'#111110', blush:'#E8A9A0', hat:'none' };
}
export function saveCustom(c: ScoutCustom){ localStorage.setItem('yubipet_scout_custom_v1', JSON.stringify(c)); }

export function scout3DSVG(custom: ScoutCustom, mood: Mood='idle', size=88, hatOverride?: Hat){
  const hat = hatOverride ?? custom.hat;
  const isHappy = ['happy','celebrate','purr'].includes(mood);
  const isSleep = mood==='sleepy' || mood==='ghost';
  const isAlert = ['alert','battle','swat'].includes(mood);
  const isJudge = mood==='judgmental' || mood==='thinking';
  const isGhost = mood==='ghost';

  const bandana = custom.bandana;
  const fur = custom.fur;
  const fur2 = custom.fur2;
  const fur3 = custom.fur3;
  const eyeC = custom.eye;
  const blush = custom.blush;

  const eyeShape = isSleep ? `
    <path d="M24 42 Q30 44 36 42" stroke="${eyeC}" stroke-width="2.2" fill="none" stroke-linecap="round" opacity="0.9"/>
    <path d="M64 42 Q70 44 76 42" stroke="${eyeC}" stroke-width="2.2" fill="none" stroke-linecap="round" opacity="0.9"/>
  ` : isHappy ? `
    <path d="M26 40 Q30 36 34 40" stroke="${eyeC}" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <path d="M66 40 Q70 36 74 40" stroke="${eyeC}" stroke-width="2.4" fill="none" stroke-linecap="round"/>
  ` : isAlert ? `
    <g><ellipse cx="30" cy="40" rx="8" ry="9" fill="#FFFEF7" stroke="${eyeC}" stroke-width="1.8"/><circle cx="30" cy="42.5" r="4" fill="${eyeC}"/><circle cx="32" cy="38.5" r="1.4" fill="white"/></g>
    <g><ellipse cx="70" cy="40" rx="8" ry="9" fill="#FFFEF7" stroke="${eyeC}" stroke-width="1.8"/><circle cx="70" cy="42.5" r="4" fill="${eyeC}"/><circle cx="72" cy="38.5" r="1.4" fill="white"/></g>
  ` : `
    <g><ellipse cx="30" cy="41" rx="7" ry="8" fill="#FFFEF7" stroke="${eyeC}" stroke-width="1.5"/><ellipse cx="30" cy="42.5" rx="3.2" ry="3.8" fill="${eyeC}"/><circle cx="31.5" cy="39" r="1.2" fill="white"/></g>
    <g><ellipse cx="70" cy="41" rx="7" ry="8" fill="#FFFEF7" stroke="${eyeC}" stroke-width="1.5"/><ellipse cx="70" cy="42.5" rx="3.2" ry="3.8" fill="${eyeC}"/><circle cx="71.5" cy="39" r="1.2" fill="white"/></g>
  `;

  const mouth = isHappy ? `<path d="M42 58 Q50 66 58 58" stroke="${eyeC}" stroke-width="1.7" fill="none" stroke-linecap="round"/><path d="M45 60 Q50 64 55 60" fill="${blush}" opacity="0.8"/>`
    : isAlert ? `<path d="M42 58 L58 58 L50 64 Z" fill="#FFFEF7" stroke="${eyeC}" stroke-width="1.2"/>`
    : isSleep ? `<path d="M42 58 Q50 56 58 58" stroke="${eyeC}" stroke-width="1.2" fill="none" opacity="0.6"/>`
    : isJudge ? `<path d="M42 58 Q50 56 58 58" stroke="${eyeC}" stroke-width="1.6" fill="none"/><circle cx="50" cy="62" r="1" fill="${eyeC}"/>`
    : `<path d="M44 58 Q50 60 56 58" stroke="${eyeC}" stroke-width="1.5" fill="none" stroke-linecap="round"/>`;

  let hatSVG = '';
  if(hat==='viking'){
    hatSVG=`<g><path d="M16 22 Q50 2 84 22 Q82 28 80 26 Q50 12 20 26 Q18 28 16 22 Z" fill="#9A8A6A" stroke="#111" stroke-width="1.8"/><path d="M16 20 Q8 12 4 16 Q6 21 12 22" fill="#FFFEF7" stroke="#111" stroke-width="1.4"/><path d="M84 20 Q92 12 96 16 Q94 21 88 22" fill="#FFFEF7" stroke="#111" stroke-width="1.4"/></g>`;
  } else if(hat==='rain'){
    hatSVG=`<g><ellipse cx="50" cy="22" rx="26" ry="8" fill="#8ABEE0" stroke="#111" stroke-width="1.6"/><path d="M22 20 Q50 4 78 20" fill="#8ABEE0" stroke="#111" stroke-width="1.6"/></g>`;
  } else if(hat==='bunad'){
    hatSVG=`<g><path d="M20 22 Q50 8 80 22 L78 18 Q50 4 22 18 Z" fill="#B33A00" stroke="#111" stroke-width="1.6"/><circle cx="50" cy="12" r="3.5" fill="#F0E442" stroke="#111" stroke-width="1"/></g>`;
  } else if(hat==='yubi'){
    hatSVG=`<g><rect x="36" y="8" width="28" height="14" rx="5" fill="#111"/><rect x="38.5" y="10" width="23" height="10" rx="3" fill="#F0E442"/><text x="42" y="17.5" font-size="7" font-weight="900" fill="#111">ᛟ</text></g>`;
  } else if(hat==='crown'){
    hatSVG=`<g><path d="M18 22 L20 10 L32 16 L50 6 L68 16 L80 10 L82 22 Z" fill="#F0E442" stroke="#111" stroke-width="1.6"/><circle cx="20" cy="10" r="2.2" fill="#FFFEF7" stroke="#111" stroke-width="0.8"/><circle cx="50" cy="6" r="2.8" fill="#FFFEF7" stroke="#111" stroke-width="0.8"/><circle cx="80" cy="10" r="2.2" fill="#FFFEF7" stroke="#111" stroke-width="0.8"/></g>`;
  }

  const bandanaSVG = bandana==='transparent' ? '' : `
    <g>
      <path d="M32 62 Q50 70 68 62 L66 70 Q50 78 34 70 Z" fill="${bandana}" stroke="#111" stroke-width="1.3"/>
      ${custom.bandanaPat==='dot'?`<g fill="#111" opacity="0.18"><circle cx="40" cy="66" r="1.2"/><circle cx="50" cy="68" r="1.2"/><circle cx="60" cy="66" r="1.2"/></g>`:''}
      ${custom.bandanaPat==='stripe'?`<g stroke="#111" stroke-width="0.6" opacity="0.22"><path d="M38 64 L36 70"/><path d="M50 66 L50 73"/><path d="M62 64 L64 70"/></g>`:''}
      ${custom.bandanaPat==='check'?`<g stroke="#111" stroke-width="0.5" opacity="0.2"><path d="M36 66 L64 66"/><path d="M36 70 L64 70"/><path d="M44 62 L44 72"/><path d="M56 62 L56 72"/></g>`:''}
    </g>
  `;

  const ghostStyle = isGhost ? `opacity:0.58; filter:saturate(0.2) brightness(1.1)` : '';

  // 3D depth via back extrusion layer
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100" class="kitty3d mood-${mood}" style="${ghostStyle}" role="img" aria-label="YubiPet 3D ${mood}">
    <defs>
      <radialGradient id="furHi${size}" cx="40%" cy="32%"><stop offset="0%" stop-color="${fur3}"/><stop offset="100%" stop-color="${fur}"/></radialGradient>
      <radialGradient id="furShad${size}" cx="50%" cy="80%"><stop offset="0%" stop-color="${fur2}"/><stop offset="100%" stop-color="${fur}"/></radialGradient>
    </defs>
    <!-- shadow -->
    <ellipse cx="50" cy="92" rx="22" ry="5" fill="#000" opacity="0.16"/>
    <!-- tail 3D -->
    <g>
      <ellipse cx="18" cy="74" rx="10" ry="6" fill="${fur2}" stroke="#111" stroke-width="1.2"/>
      <ellipse cx="18" cy="72.5" rx="9" ry="5" fill="url(#furHi${size})" stroke="#111" stroke-width="1.2"/>
    </g>
    <!-- back paws depth -->
    <g opacity="0.95">
      <ellipse cx="34" cy="80" rx="7" ry="5.5" fill="${fur2}" stroke="#111" stroke-width="1.2"/>
      <ellipse cx="66" cy="80" rx="7" ry="5.5" fill="${fur2}" stroke="#111" stroke-width="1.2"/>
    </g>
    <!-- body 3D block -->
    <g>
      <path d="M28 58 Q50 50 72 58 Q76 74 50 84 Q24 74 28 58 Z" fill="${fur2}" stroke="#111" stroke-width="1.6" />
      <path d="M29 56.5 Q50 48.5 71 56.5 Q74.5 71.5 50 81.5 Q25.5 71.5 29 56.5 Z" fill="url(#furHi${size})" stroke="#111" stroke-width="1.6"/>
    </g>
    ${bandanaSVG}
    <!-- front paws -->
    <g>
      <ellipse cx="36" cy="78" rx="7" ry="5" fill="${fur}" stroke="#111" stroke-width="1.3"/>
      <ellipse cx="64" cy="78" rx="7" ry="5" fill="${fur}" stroke="#111" stroke-width="1.3"/>
    </g>
    <!-- head 3D -->
    <g>
      <!-- back extrusion for 3D depth -->
      <circle cx="52" cy="38" r="31" fill="${fur2}" stroke="#111" stroke-width="1.4"/>
      <circle cx="50" cy="36" r="31" fill="url(#furHi${size})" stroke="#111" stroke-width="1.6"/>
    </g>
    <!-- ears with 3D -->
    <g>
      <path d="M12 26 L6 8 L28 18 Z" fill="${fur2}" stroke="#111" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M10 24.5 L6 10 L26 18 Z" fill="${fur}" stroke="#111" stroke-width="1.3"/>
      <path d="M88 26 L94 8 L72 18 Z" fill="${fur2}" stroke="#111" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M90 24.5 L94 10 L74 18 Z" fill="${fur}" stroke="#111" stroke-width="1.3"/>
      <path d="M12 26 L10 16 L20 20 Z" fill="#FFB7C0" opacity="0.85"/>
      <path d="M88 26 L90 16 L80 20 Z" fill="#FFB7C0" opacity="0.85"/>
    </g>
    ${hatSVG}
    ${eyeShape}
    ${mouth}
    <!-- blush 3D -->
    <g opacity="${isHappy?0.85:0.45}">
      <ellipse cx="18" cy="52" rx="5" ry="3.2" fill="${blush}"/>
      <ellipse cx="82" cy="52" rx="5" ry="3.2" fill="${blush}"/>
    </g>
    <!-- highlight -->
    <circle cx="34" cy="28" r="2" fill="white" opacity="0.55"/>
    ${isGhost?`<text x="68" y="18" font-size="12">👻</text>`:''}
  </svg>`;
}

export function furCSS(){
  return `
  .kitty3d{animation:kittyBob 2.8s ease-in-out infinite; transform-origin:50% 86%}
  .kitty3d.mood-happy{animation:kittyHappy 0.9s ease-in-out infinite}
  .kitty3d.mood-sleepy{animation:kittySleep 3.2s ease-in-out infinite}
  .kitty3d.mood-battle{animation:kittyBattle 0.42s ease-in-out infinite}
  @keyframes kittyBob{0%{transform:translateY(0)}50%{transform:translateY(-2px)}100%{transform:translateY(0)}}
  @keyframes kittyHappy{0%{transform:translateY(0) scale(1)}30%{transform:translateY(-6px) scale(1.04)}60%{transform:translateY(1px) scale(0.98)}100%{transform:translateY(0) scale(1)}}
  @keyframes kittySleep{0%{transform:translateY(0) scaleY(1)}50%{transform:translateY(1px) scaleY(0.98)}100%{transform:translateY(0) scaleY(1)}}
  @keyframes kittyBattle{0%{transform:translateX(0) rotate(0)}25%{transform:translateX(-1.5px) rotate(-1.2deg)}75%{transform:translateX(1.5px) rotate(1.2deg)}100%{transform:translateX(0) rotate(0)}}
  .treat-pop{position:absolute;pointer-events:none;animation:treatPop 0.9s cubic-bezier(.2,.8,.3,1) forwards;font-size:14px}
  @keyframes treatPop{0%{transform:translate(-50%,-40%) scale(0.2);opacity:0}20%{opacity:1}100%{transform:translate(-50%,-120%) scale(1.2);opacity:0}}
  `;
}
