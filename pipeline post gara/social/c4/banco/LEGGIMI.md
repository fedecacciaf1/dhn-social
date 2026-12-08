# Banchi C4 — clip nel pannello (06/10/2026)

- `banco_reel.mjs` — la funzione `social` v10 (reel.ts dentro logica.ts), Meta / GitHub Pages / database FINTI.
  `node --experimental-strip-types banco_reel.mjs` → **41 ok / 0 NO** (06/10).
  Prova: rifiuti (clip tolta, non 9:16, video sparito, servito come html, didascalia vuota, TikTok, ora passata,
  prova da non superadmin), preparazione a T−15′ (contenitore REELS, niente pubblicato), uscita alle T col
  contenitore preparato, Facebook start → rupload(file_url) → finish, rifiuto vero in preparazione = errore + avviso,
  Riconferma, Instagram lento → riprova con contenitore tenuto, Facebook giù = parziale, PROVA senza pubblicare,
  «Pubblica ora», clip tolta dopo la programmazione, token scaduto, i post normali non passano dai Reel.
- Regressione con la v10: FASE4 35/0, FASE5 46/0 (cambiata UNA prova: «reel» non è più un formato sconosciuto →
  `video_lungo`; backup `banco_social_fase5.PRIMA_C4_2026-10-06.mjs.bak`), C2 logica 16/0, C2 funzione 42/0, C3 65/0.
- `banco_ui_c4.mjs` — admin.html VERO + CSP VERA + Supabase FINTO (Playwright, nel container):
  `ADMIN=…/sito/admin.html HEADERS=…/sito/_headers VIDEO=vert.mp4 node banco_ui_c4.mjs` → **48 ok / 0 NO** (06/10).
  Controprova: con la CSP di prima (senza github.io in media-src) il video è bloccato.
  ⚠ Il Chromium del banco non ha l'H.264: si misura che il video PARTE e che la CSP non lo blocca, non che si vede.
  Regressione: C5 37/0 col social.js nuovo.
