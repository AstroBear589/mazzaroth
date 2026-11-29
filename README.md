# The Mazzaroth (public client source)

This is the browser client for **The Mazzaroth**, a Testnet XRPL game by Astro Bear Star Cubs.

This is the public client source, which Xaman xApp review requires. It is not an official listing, and a sandboxed xApp is not an endorsement.

## Testnet only

- In-game balances are **TestXRP**. That is test money, not real XRP, and not a ticker called XRPT.
- Do not point this client at Mainnet for payments or trust lines.
- Real-money and casino features stay locked.

## What is in this folder

Client source only: HTML, JavaScript, CSS, JSON, and legal pages (`privacy.html`, `terms.html`, `risk.html`, and related docs). Large art, radio audio, and texture packs are not copied here. You can play the full preview with assets at:

https://hearty-cottage-5pt6.here.now/

The public app API key normally lives in `js/xaman-cfg.js`. In this copy that file is a placeholder. Put the public API key there if you run the xApp SDK locally. Never put the API secret in this repo or in any browser file.

## How to run

From this folder (or a fuller copy that also has `radio/`, `tex/`, and images):

```
python3 -m http.server 8080
```

Then open http://127.0.0.1:8080/ in a desktop browser.

To preview the in-wallet layout without the host app, add `?embed=xapp` to the URL. That hook only turns on the compact embedded path. It does not talk to a live wallet session. A real session needs an `xAppToken` from the host app.

## License

All rights reserved. See `LICENSE`. You may not copy, modify, or distribute this source except as needed to play or review the game.

## Security

See `SECRET-SCAN.md` for the last scan of this tree. No API secrets, wallet seeds, HereNow keys, Resend keys, or Supabase service-role keys should be present. If you add a backend later, keep the wallet API secret on the server only (the app is set to backend payload creation only).
