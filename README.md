# YubiPet — Your YubiKey Tamagotchi 🐾

> Your YubiKey is a pet. Feed it security.

Tiny kitten lives inside your YubiKey (5.5g apartment). Sleeps when unplugged, wakes when you boop gold disc. Keep her alive by doing real security setup — not fake points.

Live: **https://who-e.com** — PWA offline, real WebAuthn, 4-min game.

> Solo personal project, no connection to Yubico/employer, built public/free-tier only — https://who-e.com

## Yubico docs — proper maintenance per Yubico

1. **Wake** (100 XP) — Probe WebAuthn support, platform auth, conditional mediation. Tap egg = shake.
2. **Feed Claw** (150) — PIN inside YubiKey never leaves. Set via Yubico Authenticator.
3. **Seal** (300) — REAL `create()` — RP `who-e.com` / `localhost`, challenge 32B random, cross-platform.
4. **Battle** (300) — Phisher fake who-e.co! REAL `get()` — rpId mismatch sinks him.
5. **Oath** (250) — Connect real accounts checklist: GitHub, Google, Apple, Microsoft, 2nd key, paper codes.

## Features

- Tamagotchi device: beige egg, LCD #C8D8B8, 3 buttons FEED 🐟 PLAY ⚔️ CARE 🧹, 4 meters, mess = 💩 phishing poop
- Pet SVG moods, hats unlock, paw-swat 3x3, WebAudio only no files
- Vault `yubipet_vault_v1` migrates old keys silently
- Guide: why YubiKey beats passwords, account linking with official links
- Victory card 1080x1350 parchment shareable, confetti fish treats

```bash
npm install
npm run dev
npm run build
```

Solo, no tracking, MIT.
