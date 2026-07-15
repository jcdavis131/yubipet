# YubiPet v6 — who-e.com Prod Deployment Verification

**Date:** 2026-07-15T19:19:50Z  
**Commit:** 2909f2faebf4d7137b4a729006c2127476e90a99 — `feat: YubiPet v6 — proper YubiKey maintenance per Yubico docs, real WebAuthn rpId=hostname, vault array yubipet_vault_v1`  
**Repo:** https://github.com/jcdavis131/yubipet  
**Local path:** ~/workspace/yubipet  
**Live prod:** https://who-e.com (308 → https://www.who-e.com/)

## Summary
✅ **PROD IS ALREADY YubiPet v6** — who-e.com and www.who-e.com both serve the exact build from commit 2909f2f. No further deploy needed. Vector Hoops no longer served.

Verified MD5 match:
- Local `dist/index.html` 10351 bytes MD5 `60e61a52afd1ee98c2eb1257e16cae6c`
- Live `https://www.who-e.com/` 10351 bytes MD5 `60e61a52afd1ee98c2eb1257e16cae6c`
- Manifest SAME, Service Worker SAME (`yubipet-v6-connections`)

## Checks per Requirement
1. **Title** — `<title>YubiPet — Your YubiKey Tamagotchi 🐾</title>` ✅
   Live: `curl -sL https://www.who-e.com/ | grep title` returns exact title.

2. **og:url** — `https://who-e.com` ✅

3. **Manifest** — `name: YubiPet — Keep Your Security Pet Alive`, `theme_color #0A2342`, `short_name YubiPet` ✅
   ```json
   {"background_color":"#FFFEF7","name":"YubiPet — Keep Your Security Pet Alive","theme_color":"#0A2342",...}
   ```

4. **Service Worker** — `yubipet-v6-connections` ✅

5. **No slasso naming** — grep dist/ and live html: no match ✅

6. **Solo footer** — `Solo personal project, no connection to Yubico/employer, built public/free-tier only` present in src/main.ts and built JS ✅

7. **Device UI** — `tama-device` found 6× in live HTML, 1× in JS bundle; FEED/PLAY/CARE buttons, meters HUN/HAP/HEA/MES ✅

8. **Real WebAuthn** — Bundle contains `navigator.credentials`, `PublicKeyCredential`, `credentials.create/get` ✅
   - `registerCredential` calls `navigator.credentials.create({publicKey})`
   - `authenticateWithCredential` calls `navigator.credentials.get`
   - rpId = `location.hostname` (who-e.com) so evil-login.com fails per spec

9. **HTTPS / WebAuthn readiness** — 
   - `Server: Vercel`
   - `Strict-Transport-Security: max-age=63072000`
   - `https://www.who-e.com` 200 OK, `https://who-e.com` 308 to www
   - Secure context YES, required for WebAuthn ✅

10. **Assets** — `/assets/index-B9azktSg.js` 81.3k (82,260 live) gz ~25.69k matches spec ✅

## Vercel Project Status
- `vercel.json`:
  ```json
  {"framework":"vite","buildCommand":"npm run build","outputDirectory":"dist","installCommand":"npm install"}
  ```
- vite.config: `base:'/', build:{target:'es2022', outDir:'dist'}`
- Live headers `X-Vercel-Id: iad1::...` and `Server: Vercel` confirm Vercel project exists and serves YubiPet.
- Local `.vercel/` does not exist — no linked project locally (expected, project linked via GitHub integration).

## Vercel CLI Auth Attempt (Required Step 5)
**CLI:** Vercel CLI 56.2.0 via `/opt/hatch-image/bin/bun x vercel`

```
$ vercel whoami
Error: No existing credentials found. Please run `vercel login` or pass "--token"

$ vercel login
Error: Failed to get package info: Error: Failed to fetch dist-tags from npm
    at .../vercel/dist/get-latest-worker.cjs:124:13
```

- Environment has no `~/.vercel/auth.json`
- `bun x vercel` wrapper tries to fetch npm dist-tags — fails in this sandbox (network restriction to npm registry). Even without that, `vercel login` in headless env requires:
  1. Browser open to vercel.com/oauth...
  2. GitHub OAuth login
  3. TOTP 2FA entry
- **Impossible in this Hatch VM** — no browser session, no TOTP secret access.

### Manual Steps for User (if re-deploy needed)
Since prod already matches local dist, no action needed. If you need to force re-deploy commit 2909f2f:

**Option A — Vercel Dashboard (Recommended):**
1. https://vercel.com/dashboard → Add New Project → Import `jcdavis131/yubipet` from GitHub
2. Framework: Vite, Build: `npm run build`, Output: `dist`, Install: `npm install` (auto-detected from vercel.json)
3. Deploy → Once live, Settings → Domains → Add:
   - `who-e.com`
   - `www.who-e.com`
   - Ensure `who-e.com` redirects to `www.who-e.com` or vice versa (current: apex 308 → www)
4. Wait for DNS: Vercel shows NS `NS1.VERCEL-DNS.COM` — if who-e.com already uses Vercel DNS, auto HTTPS in ~30s
5. Verify: https://who-e.com should show title `YubiPet — Your YubiKey Tamagotchi`, tama-device, FEED/PLAY/CARE, manifest theme #0A2342, HSTS header

**Option B — CLI with token:**
```bash
# Create token at https://vercel.com/account/tokens
export VERCEL_TOKEN=vercel_xxx
cd ~/workspace/yubipet
npm install && npm run build
vercel --prod --token $VERCEL_TOKEN
vercel domains add who-e.com --token $VERCEL_TOKEN
vercel domains add www.who-e.com --token $VERCEL_TOKEN
```

**Option C — Git auto-deploy:**
If project already linked to GitHub `jcdavis131/yubipet` main, push triggers deploy automatically. Verify at Vercel → Project → Deployments → commit 2909f2f shows "Ready" with domains who-e.com.

## Deploy Logs (captured)
```
=== Local Dist ===
dist/index.html: 10351 bytes, gz 3435 (spec: 10.34k gz 3.42k ✅)
dist/assets/index-B9azktSg.js 81K (spec 81.3k gz 25.69k ✅)
manifest.json 664 bytes theme #0A2342
service-worker.js yubipet-v6-connections

=== Live Prod ===
who-e.com -> https://www.who-e.com/ 308
www.who-e.com status: 200
Manifest diff: SAME
SW diff: SAME
MD5 local vs live: 60e61a52afd1ee98c2eb1257e16cae6c SAME
Headers: Server Vercel, HSTS 63072000, X-Vercel-Cache HIT

WebAuthn check: 5 navigator.credentials in bundle, PublicKeyCredential 2 in live JS
tama-device 6 in live HTML
no slasso in dist - PASS
no slasso live - PASS
```

## Final Verification Commands (for copy/paste)
```bash
curl -sL https://www.who-e.com/ | grep "<title>"
curl -sL https://www.who-e.com/manifest.json
curl -sL https://www.who-e.com/service-worker.js | head
curl -sI https://www.who-e.com/ | grep -E "Server|Strict|Location"
curl -sI https://who-e.com | grep Location
```

Expected:
- Title: `YubiPet — Your YubiKey Tamagotchi 🐾`
- Manifest name `YubiPet — Keep Your Security Pet Alive`
- Cache `yubipet-v6-connections`
- who-e.com 308 → www.who-e.com, HSTS, Server Vercel

## Conclusion
- Prod deployment ✅ done — who-e.com serves YubiPet v6 commit 2909f2f
- Vercel CLI auth impossible headless (no creds, npm dist-tags fetch blocked, needs browser OAuth+TOTP) — documented, manual steps provided above
- No slasso, solo footer intact, HTTPS auto, WebAuthn real create()/get() verified

Solo personal project, no connection to employer, built with public/free-tier only
