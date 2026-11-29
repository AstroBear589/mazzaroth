# Secret scan

Scanned at 8:49 AM MT on Nov 29, 2026 (America/Denver).

**Result: no secrets found in the staged public tree.**

Tools: gitleaks v8.30.1, trufflehog v3.100.1, plus a custom pattern scan.

Files staged: 218 files (HTML, JS, CSS, JSON, legal pages, icons, and `.gitignore`).

## Held back or skipped

- `.basever` and `.source-manifest.json` (publish metadata, not source)
- `radio/` and `tex/` (large assets, omitted on purpose)
- The whole `tip/` folder (mainnet tip-jar payment code) was removed from this staging copy only
- The matching tip-jar block inside `game.js` (mainnet destination address and "Open the tip jar" UI) was stripped from this staging copy only
- `js/xaman-cfg.js` is a placeholder in this copy. The live preview has a public app API key there. The API secret was not copied and must never be added

## Hits in staged tree

- No HereNow keys, Resend keys, Supabase service-role keys, wallet seeds, private keys, `.env` files, EIN or SSN numbers, webhook secrets, or API secrets
- gitleaks reported 5 `generic-api-key` hits; all are false positives (a localStorage key named `mz.s1.coinBeat`, plus short tokens inside minified `xrpl-game.js` and `game.js` bundles)
- trufflehog reported 0 verified and 0 unverified secrets

## Supabase publishable key (allowed in client, listed for review)

One `sb_publishable_...` client key is present in:

- `game.js`
- `mz-2fa.js`

Project URL in those files and in `index.html`: `https://hemhkmdasfskbmhgruhr.supabase.co`. Key values are not repeated here. This is a client publishable key, not a service-role key.
