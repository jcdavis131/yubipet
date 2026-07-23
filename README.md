# YubiPet

A small browser game that treats your YubiKey like a virtual pet: you keep it alive by completing real security setup steps — actual WebAuthn calls, a PIN, a phishing-resistance demo, and account linking — not fake points.

Live at **https://who-e.com** — installable PWA, works offline, roughly a 4-minute playthrough.

> Solo personal project, no connection to Yubico/employer, built public/free-tier only — https://who-e.com

## Game stages

1. **Wake** (100 XP) — probes WebAuthn support, platform authenticator, conditional mediation.
2. **Feed** (150) — set a PIN via Yubico Authenticator; the PIN never leaves the key.
3. **Seal** (300) — a real `navigator.credentials.create()` call (RP `who-e.com` / `localhost`, 32-byte random challenge).
4. **Battle** (300) — phishing demo: a real `get()` against a lookalike domain fails on rpId mismatch.
5. **Oath** (250) — checklist for linking real accounts (GitHub, Google, Apple, Microsoft), registering a backup key, and saving recovery codes.

## Implementation notes

- Vanilla TypeScript + Vite; SVG pet with moods; WebAudio synthesis, no audio files; no tracking.
- Progress is stored locally (`yubipet_vault_v1`); older save formats migrate silently.
- Shareable victory card rendered client-side.

## Develop

```bash
npm install
npm run dev
npm run build
```

Status: weekend project. MIT license.
