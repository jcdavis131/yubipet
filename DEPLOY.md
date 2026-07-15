# Deploy YubiPet to who-e.com

**YubiPet — Your YubiKey is a Tamagotchi pet. Feed it security.**

Live: https://who-e.com — PWA offline, real WebAuthn, 4-min viral game.

> Solo personal project, no connection to Yubico/employer, built with public/free-tier only. MIT, localStorage only.

## Build
```bash
cd ~/workspace/yubipet
npm install
npm run build
# dist/ = static PWA, offline, requires HTTPS for WebAuthn except localhost
```

Build uses Vite. Fallback if npm registry down:
```
NODE_PATH=~/workspace/family-brain-os/node_modules ~/workspace/family-brain-os/node_modules/.bin/vite build
```

## Deploy Option A — Vercel (recommended, auto HTTPS)

1. `vercel --prod`
   - Project: who-e or yubipet
   - Framework: Vite
   - Build: npm run build
   - Output: dist

2. Dashboard → Settings → Domains → Add:
   - who-e.com
   - www.who-e.com
   - (optional legacy) slasso.com + www.slasso.com → same deployment

Vercel DNS is NS1.VERCEL-DNS.COM — auto-configures. Auto HTTPS required for `navigator.credentials.create()/get()`.

Verify: https://who-e.com loads title "YubiPet — Your Security Pet 🐾", theme #0A2342, 4 tabs HOME/VAULT/GUIDE/SHARE, pet device with FEED/PLAY/CARE.

## Deploy Option B — Cloudflare Pages

```bash
npx wrangler pages deploy dist --project-name=yubipet
# Add custom domain who-e.com in CF dashboard
```

## WebAuthn Note
Requires secure context: https://who-e.com prod or http://localhost dev. RP ID = location.hostname, RP Name = "YubiPet — Who-e.com", challenge 32B random, attestation none, residentKey discouraged.

## Brand — No Slasso Naming
- Name: YubiPet
- Tagline: Your YubiKey is a pet. Feed it security.
- Pet SVG: yubiPetSVG(mood,hat) with moods idle/happy/sleepy/judgmental/battle/purr/swat
- petTalks[] 14 sassy cute lines, HATS: viking, rain, bunad, yubi disc, crown
- Paw-swat mini, WebAudio boop/purr/meow/swat/victory, no files
- Victory card 1080x1350 parchment shareable

## Push new version
```bash
cd ~/workspace/yubipet
npm run build
git add -A && git commit -m "feat: YubiPet v1" && git push origin main
vercel --prod
```
