# YubiPet — Your YubiKey Tamagotchi — Specs v5.0.0

> Solo personal project, no connection to employer, built with public/free-tier only

## Title
**YubiPet — Keep Your Security Pet Alive 🐾**

Tagline: **"Your YubiKey is a pet. Feed it security."**

Domain target: **who-e.com** (primary), fallback **slasso.com**. WebAuthn works on any HTTPS host via `rpId = location.hostname`.

## Audience
- First-time YubiKey owners who bought it and never set it up
- Non-technical to techie: wants cute, not scary
- Wants to finally secure GitHub, Google, Apple, bank

## Core Fantasy
A tiny kitten lives inside your YubiKey. Sleeps when unplugged, wakes with a boop when you tap the gold disc. She is hungry for real security, not fake points. If you neglect security, she gets messy (💩 = phishing attempts), hungry, sad. You keep her alive by doing 5 real rituals that ARE real setup.

No Slasso naming anywhere.

## Tamagotchi Device (Keep Simple)
- Visual: Egg-shaped beige device chrome with LCD inside. LCD shows pixel chibi kitten (SVG, not bitmap). 3 physical buttons under LCD:
  - **A FEED 🐟** — give treat, also triggers real security action contextually
  - **B PLAY ⚔️** — paw-swat mini-game vs phishing
  - **C CARE 🧹** — clean mess, check health, heal
- Additional outer modern UI: header with wordmark "YUBIPET", 56px bottom tabs.
- Four meters on top of LCD:
  - Hunger 🐟: 0-100, rises 0.4/hr, drops when you do Seal (real create)
  - Happy 😻: 0-100, rises with Play success (real get), decays -0.6/hr if no auth 12h
  - Health 🛡️: 0-100, derived from PIN set? + backup done. Simplified: base 40 +20 if Seal done +20 if Battle done +20 if Oath done
  - Mess 💩: 0-100, spawns +15 every 8h as phishing simulation, clean with CARE
- No permadeath. 9 lives counter. Revive always possible. Pillage meter removed or renamed to "Risk". Keep simple: Risk 0-100 inverse health.
- Sounds: WebAudio oscillators only (no files) — boop 880Hz sine 0.18s, purr 45Hz+90Hz triangle + 18Hz LFO 1.4s, meow 400→650→380Hz sine, swat square 180→40Hz, alarm saw 140→90Hz 1.3s, forge sine 120→300→180 + sparkle 1200Hz.

## 5 Real Setup Rituals (Game Levels that ARE setup)

### 1. Wake
- Probe: isWebAuthnSupported (PublicKeyCredential + navigator.credentials), isUserVerifyingPlatformAuthenticatorAvailable, isConditionalMediationAvailable
- UI: Tap egg shakes, gold disc blinks prompt. Explain USB vs NFC tap phone back.
- XP: 100. Unlocks Feed.

### 2. Feed Claw
- Education: YubiKey PIN lives inside secure element, never leaves. Set via Yubico Authenticator desktop app. Browser uses `userVerification=preferred` — OS asks if set, else skips. Never store PIN in app.
- Practice field optional local-only length check (no submit)
- XP 150

### 3. Seal (REAL FORGE)
- Action: `navigator.credentials.create({ challenge: random 32B, rp: { name: "YubiPet — Fana Longhouse 60.264N", id: location.hostname }, user: {id: random16, name: username, displayName: "YubiPet's Human"}, pubKeyCredParams: [-7,-257], authenticatorSelection: {authenticatorAttachment: 'cross-platform', residentKey: 'discouraged', requireResidentKey:false, userVerification:'preferred'}, attestation:'none', timeout:60000, excludeCredentials: [existing] })`
- Store: rawId base64url + transports in localStorage key `yubipet_vault_v5`. Migrate from `slasso_vault_v4`, `viking_vault_cred_v3`, `yubiguard_cred`, `yubipet_vault_cred` etc.
- UI: Button "ᛟ SEAL WITH YUBIKEY — +300 XP". Status shows Rune ID first 28 chars.
- Confetti coins + fish treats, purr sound, risk -48%

### 4. Play Battle (REAL get)
- Scenario: Phisher built fake who-e.com clone "who-e.co". RpId check fails.
- Action: `navigator.credentials.get({ challenge: random 32B, rpId: location.hostname, allowCredentials: [{id: storedRawId, type:'public-key'}], userVerification:'preferred', timeout:60000 })`
- Shake screen on fail (+8 risk), confetti on success, progress boss bar 100→0
- XP 300

### 5. Oath — Connect to Real Accounts
- Checklist tracked locally in localStorage `yubipet_accounts_v5`, manual checkmarks (no OAuth):
  - [ ] GitHub: https://github.com/settings/security → Security keys → Add
  - [ ] Google: https://myaccount.google.com/signinoptions/two-step-verification → Security keys
  - [ ] Apple: https://appleid.apple.com → Sign-In & Security → Two-Factor → Security Keys
  - [ ] Microsoft: https://mysignins.microsoft.com/security-info → Add security key
  - [ ] 2nd YubiKey: buy second, register same places
  - [ ] Recovery codes: print 10 codes on paper, not screenshot
- Provide printable Oath page with Rune ID, date, honor, checklist empty lines.
- XP 250, unlocks crown hat, purr.

## Connecting to Accounts (Core Value)
- Tab Vault shows accounts checklist with external links, copyable commands (`gh auth login`).
- Manual tick saves local, no backend, no scraping.
- Explain why 2 keys: Fana longhouse at 60.264N loses one longship = death.

## Pet Talks — Cute Sassy Simple
No Slasso name. Pet is "Kitten" or "YubiPet". Talks like:
- "Mrow? You used hunter2 again? Nap time 😾"
- "Purr-otection enabled ✨"
- "That link smelled fishy 🎣"
- "*paw swat* Phisher deleted! Treat? 🐟"
- "Gold disc = doorbell 🔔 boop!"
- "Nine lives, two keys. You have one? Brave."
- "I'm not lazy, low-power mode... zZz"
Keep 12 lines, cute, not lore-heavy.

## Cutest Design Spec
- Palette: Okabe-Ito colorblind safe:
  - Sky #56B4E9, Blue #0072B2, Orange #E69F00, Yellow #F0E442, Green #009E73, Vermilion #D55E00, Pink #CC79A7
  - Fjord #0A2342 header, Parchment #FFFEF7 bg, Ink #111110 borders/text
- Typography: 18px/1.65 body, 10-11px font-black tracking-widest labels, ui-sans-system
- Shape triple-encoding: circle/square/triangle/diamond/hex + icon + text + pattern for each level, never color alone
- Ink borders 2-3px, shadows 4px 6px 0 ink and 6px 8px 0 ink, rounded 14-20px
- Bottom nav: 56px + safe-area, 4 tabs: Home (🏠 tamagotchi), Vault (ᛟ), Guide (📜), Share (🎨)
- Header sticky, backdrop blur, progress honor + risk bars
- No external images, all-owned SVG kitty moods: idle, happy, sleepy, judgmental, battle, purr, swat, thinking, alert, celebrate, jarl, sleep. Kitty size 64-72.
- Hats unlockable: none 🐱, viking 🪖 Lv1, rain ☔ Lv2, bunad 🥾 Lv3, yubi ᛟ Lv4, crown 👑 Lv5. HatsUnlocked array.
- Treats counter 🐟, Honor ᛟ, XP, Level 1-50 (120 XP per level)
- Confetti: coins (ᛟ gold disc) + treat emojis fallback
- PWA: manifest name "YubiPet — Keep Your Security Pet Alive", short_name "YubiPet", theme #0A2342, bg #FFFEF7, icons /icons/*.png/svg, display standalone, orientation portrait, start_url "/"
- Service worker: `yubipet-v5-nine-lives` cache

## Persistence
- State key: `yubipet_state_v5`
- Vault key: `yubipet_vault_v5`
- Accounts key: `yubipet_accounts_v5`
- Migrate from: `slasso_state_v4`, `slasso_vault_v4`, `viking_vault_state_v3`, `viking_vault_cred_v3`, `yubiguard_state_v2`, `yubiguard_cred`
- defaultState: xp0 level1 streak0 lastPlayed null completed [] currentLevel1 credentialCount0 username yubipet-human risk82 honor0 hat none hatsUnlocked [none,viking] treats0 mood sleepy pawScore0
- Functions: loadState, saveState, addXP (honor+=floor(amount/2), treats+=floor(amount/15), risk-=amount*0.62), addRisk, completeLevel, setHat, addTreats, exportJSON (includes state, cred, accounts, at ISO, home 60.264N), importJSON

## Security
- No backend, no tracking
- Challenge random 32B each time, stored transiently
- attestation none, residentKey discouraged
- RP ID = location.hostname (works localhost + who-e.com + slasso.com)
- RP name = "YubiPet — Fana Longhouse 60.264N"
- Only credentialId stored, never private key

## Tabs
- Home: tamagotchi device central + 5 level cards + AAA safe block
- Vault: Rune ID, test auth, evict, give treat, hats wardrobe, Risk vs Honor, export/import
- Guide: paw-swat mini-game 3x3 holes 12s timer, sagas 4 cards explaining why phish fails rpId, PIN never leaves, 2 keys, GitHub ritual
- Share: victory canvas 1080x1350 parchment, fjord gradient sky, stars, mountains, longship, kitty, honor/treats/risk, 5 raids icons, share via Web Share API

## Victory Card
Canvas 1080x1350, parchment, fjord sky gradient #0A2342→#56B4E9→#FFFEF7, yellow stars, mountains, sea #1A5A8A, longship SVG, kitten 80px, text "YUBIPET", sub "who-e.com — Keep Your Security Pet Alive ᛟ 60.264N FANA", stats LVL, XP, Honor, Winters, Treats, Risk bar, 5 raid cards with shape+icon+color, quote "Mrow? Feed me security." + footer solo project, no tracking, MIT

## Viral
Share text: "🐾 I kept my YubiPet alive! LvX Jarl Y weeks at Fana 60.264N, sealed with YubiKey. Keep yours alive @ who-e.com #YubiPet #WebAuthn"

## Build
- Vite + TS, no framework (vanilla TS) or minimal
- `npm run build` → dist/ static
- Fallback binary: ~/workspace/family-brain-os/node_modules/.bin/vite
- `dist/index.html` ~6kB + asset ~80kB gz ~24kB

## Deployment
- Primary: who-e.com (currently Vector Hoops, move that to hoops.dumbmodel.com)
- Fallback: slasso.com (currently 404 after old project removal, free)
- Both on Vercel: Framework Vite, build npm run build, output dist, auto HTTPS required for WebAuthn
- DNS: Vercel DNS NS1.VERCEL-DNS.COM — auto
- Alternative: Cloudflare Pages wrangler pages deploy dist

## Non-goals
- No Slasso naming, wordmark, slassoTalks, slassoWordmark, slassoSVG, slasso_vault strings in UI (migration code may reference old keys internally but no visible branding)
- No complex backend
- No permadeath, no paywall

## Footer Disclaimer (every page)
"Solo personal project, no connection to employer, built with public/free-tier only" + "who-e.com — YubiPet lives in your YubiKey — No tracking • MIT • 🐾"

## File Structure
- public/manifest.json, service-worker.js, icons/
- src/sprite.ts — yubiPetSVG / kittySVG, HATS, petTalks, confetti, raiders, paw anim
- src/game.ts — GameState, yubipet_state_v5
- src/webauthn.ts — yubipet_vault_v5, isWebAuthnSupported, register, authenticate, petTalks removed slasso ref
- src/main.ts — header + Home/Vault/Guide/Share + tamagotchi device + bindings
- index.html — title YubiPet — Your YubiKey Tamagotchi 🐾
- SPECS.md — this file
- README.md — story YubiPet, no slasso
- DEPLOY.md — who-e.com steps

## Acceptance
- Build succeeds
- All slasso strings removed from visible UI (grep -i slasso src/* returns 0 except migration legacy array)
- WebAuthn real create/get works on localhost and who-e.com
- PWA offline
- Tabs work 56px safe-area
- Push to GitHub main
