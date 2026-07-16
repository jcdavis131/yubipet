// YubiPet v10 — Hyper detailed ASCII pets for full TUI
// Solo personal project, no connection to employer, free-tier only
import type { Mood, Hat } from './sprite';
import type { ScoutCustom } from './scout3d';

export function hatAscii(hat: Hat): { line1: string, line2: string } {
  switch(hat){
    case 'viking': return { line1: "     _  _   _  _", line2: "   ( o)(o) (o)(o)  viking" };
    case 'rain': return { line1: "      .--\"\"\"--.", line2: "     /  rain  \\" };
    case 'bunad': return { line1: "      /\\___/\\", line2: "     |  bunad |" };
    case 'yubi': return { line1: "     ┌──────┐", line2: "     │ YUBI │" };
    case 'crown': return { line1: "      .W.W.W.", line2: "     /___\\/\\_\\" };
    default: return { line1: "", line2: "" };
  }
}

type Eyes = { l: string, r: string };

function eyesFor(mood: Mood, eyeChar: string): Eyes {
  if(['sleepy','ghost'].includes(mood)) return { l: '-', r: '-' };
  if(['happy','celebrate','purr'].includes(mood)) return { l: '^', r: '^' };
  if(['alert','battle','swat'].includes(mood)) return { l: 'O', r: 'O' };
  if(['judgmental','thinking'].includes(mood)) return { l: '•', r: ' -' };
  // default cute
  return { l: 'o', r: 'o' };
}

function bandanaLine(pat: string, colorName: string, width=13): string {
  if(colorName==='transparent') return "".padEnd(width,' ');
  if(pat==='dot') return "·:.·:.·:·:·".slice(0,width);
  if(pat==='stripe') return "━━╋━━╋━━╋━━".slice(0,width);
  if(pat==='check') return "▞▚▞▚▞▚▞▚▞▚".slice(0,width);
  return "━━━━━━━━━━━━━".slice(0,width);
}

// Hyper detailed ASCII — 17-19 lines tall, 38-42 wide, Scandi cute
export function asciiPetHTML(custom: ScoutCustom, mood: Mood, hat: Hat=custom.hat as Hat): string {
  const eye = eyesFor(mood, custom.eye);
  const band = bandanaLine(custom.bandanaPat, custom.bandana);
  const band2 = bandanaLine(custom.bandanaPat==='solid'?'dot':custom.bandanaPat, custom.bandana);
  const h = hatAscii(hat);
  const isHappy = ['happy','celebrate','purr'].includes(mood);
  const isSleep = ['sleepy','ghost'].includes(mood);
  const isBattle = ['battle','alert','swat'].includes(mood);
  const isJudge = mood==='judgmental';

  // color spans
  const furStyle = `color:${custom.fur2};`;
  const furLight = `color:${custom.fur}; text-shadow:0 0 0 ${custom.fur3}`;
  const eyeStyle = `color:${custom.eye}; font-weight:900;`;
  const bandStyle = `color:${custom.bandana==='transparent'?'var(--ink-dim)':custom.bandana}; background:rgba(0,0,0,0.08); font-weight:700; letter-spacing:0.05em;`;

  let art = '';

  if(isSleep){
    art = `
${h.line1.padEnd(40,' ')}
${h.line2.padEnd(40,' ')}
         ╱|、           ╱|、         zZ
       (  -  .)-.      (  -  .)-.
        |  o |   \\      |  o |   \\
        |     |    \\    |     |   \\
        /  ^  |  (⌣) \\  /  ^  | (⌣)\\
       |  |  |  |___| | |  |  | |___|
        \\_|  |_/     \\_/|_|  |_/    |
         U U       <span style="${bandStyle}">${band}</span>       U U
          \\|     <span style="${bandStyle}">${band2}</span>     |/
           |___.___.___.___|
           (___|___|___|___)
            \\_|_|_|_|_|_/
`.trim();
  } else if(isBattle){
    art = `
${h.line1.padEnd(40,' ')}
${h.line2.padEnd(40,' ')}
         ╱|╲   /\\  ╱|╲   /\\
        ( ${eye.l}  X )  ( ${eye.r}  X )  < ⚔️
         \\ =  /_\\/  =  /_\\/
         /  >  ( >< )  <  \\
        /  |    \\/\\/    |  \\
       |  /\\   <span style="${bandStyle}">${band}</span>   /\\  |
       |  | |  <span style="${bandStyle}">${band2}</span>  | |  |
        \\_| |___/\\__/\\___| |_/
           U U >⚔️< U U
            /___|___|___\\ 
`.trim();
  } else if(isHappy){
    art = `
${h.line1.padEnd(40,' ')}
${h.line2.padEnd(40,' ')}
          ╱|、     ╱|、   ✨
        (  ^ ^ ) (  ^ ^ )  ~
         \\  =  /   \\  =  /  ~
         /  ^  >---<  ^  \\  ~
        |  o  | <span style="${bandStyle}">${band}</span> |  o  |
        |  -  | <span style="${bandStyle}">${band2}</span> |  -  |
         \\___/  \\___/  \\___/  💛
          _| |_  _| |_  _| |_
         /_U_U_\\/_U_U_\\/_U_U_\\
`.trim();
  } else if(isJudge){
    art = `
${h.line1.padEnd(40,' ')}
${h.line2.padEnd(40,' ')}
         ╱|、           ╱|、
       (  ${eye.l}  ${eye.r} )     (  ${eye.l}  ${eye.r} )
        \\  ─  /       \\  ─  /
        |  .  |  ──┬─  |  .  |
        | --- | /  |  \\ | --- |
         \\___/ / <span style="${bandStyle}">${band}</span> \\ \\___/
          | | /  <span style="${bandStyle}">${band2}</span>  \\ | |
          |_|/____|__|____\\|_|
           U U    |  |    U U
            \\____|__|____/
`.trim();
  } else {
    // idle / default — hyper detailed loaf
    art = `
${h.line1.padEnd(40,' ')}
${h.line2.padEnd(40,' ')}
        ╱|、                   ╱|、
      (˚ˎ 。7    .--.       (˚ˎ 。7
       |  o |   / ${eye.l}  ${eye.r} \\      |  o |
       |  ^ |  |   ^   |     |  ^ |
       |  - |   \\  ‿  /      |  - |
        \\_|/───  \\___/  ───\\|_/
          |  |  <span style="${bandStyle}">${band}</span>  |  |
          |  |  <span style="${bandStyle}">${band2}</span>  |  |
          |__|___/\\_/\\___|__|
           U  U  U  U  U  U  U
           |__|__|__|__|__|__|
`.trim();
  }

  // wrap with colored spans
  // inject eye colors
  art = art.replaceAll(` ${eye.l} `, ` <span style="${eyeStyle}">${eye.l}</span> `).replaceAll(` ${eye.r} `, ` <span style="${eyeStyle}">${eye.r}</span> `)
           .replaceAll(`(${eye.l}`, `(<span style="${eyeStyle}">${eye.l}</span>`)
           .replaceAll(`${eye.r})`, `<span style="${eyeStyle}">${eye.r}</span>)`);

  return `<pre class="ascii-cat" style="${furStyle}">${art}</pre>`;
}

export function asciiMini(custom: ScoutCustom, mood: Mood, size=1): string {
  if(size===1) return ` /\\_/\\  ${custom.bandana!=='transparent'?'†':''} `;
  return asciiPetHTML(custom, mood, custom.hat as Hat);
}
