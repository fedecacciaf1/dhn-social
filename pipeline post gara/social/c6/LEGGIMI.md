# C6 — Carosello MISTO (17/10/2026)

**Richiesta di Fede:** un carosello poteva essere solo di UNA gara o solo delle sue foto. Deve poter mescolare ÉLITE, ROOKIE e le sue foto.

## Cosa cambia
- **Pannello** (`sito/admin/moduli/social.js`, md5 6aa8bec3): UNA scelta per tutto il pannello (`SOCIAL.scelta = [{g,f}]`). Il pulsante «☐ Carosello (anche misto)» sta nel vassoio per OGNI gara (prima solo per «Le mie foto»); cambiando gara dal menu la scelta resta. Anche in Libreria la scelta passa da una gara all'altra. Compositore con intestazione «Misto», miniature con la fonte di ognuna; Coda e Riconferma leggono la gara di ogni immagine.
- **Funzione `social` v11** (`c6/funzione/logica.ts`, md5 dac96dc5; index.ts md5 1ab4265a (inUso anche per i caroselli misti); foto/auto/reel identici alla v10): accetta `voci:[{gara_id,file,versione}]`. Senza `voci` (o con `voci` tutte della stessa gara) la richiesta e la riga sul database sono IDENTICHE a prima. Solo se le gare sono più d'una, ogni immagine della riga porta `gara`, `versione`, `impronta`; la sveglia e la Riconferma ricontrollano gara per gara (dati cambiati in UNA gara → il post si ferma e avvisa).
- **Database:** nessuna migrazione (`post_social.immagini` è jsonb). `gara_id` della riga = gara della prima immagine.

## Ordine di messa in linea (importante)
1. Prima la FUNZIONE v11 (è compatibile all'indietro: i post di sempre non cambiano).
2. Poi il sito con `PUBBLICA_SITO.bat`.
Se il sito esce PRIMA della funzione, i caroselli di una sola gara funzionano come sempre, quelli misti danno errore «gara non valida» (il pannello lo spiega).

## Banchi (tutti eseguibili da qui)
- `banco/banco_misto.mjs` — logica v11: **21 ok / 0 NO**; contro la v10 diventa rosso (19 NO).
  `node --experimental-strip-types banco_misto.mjs`
- `banco/regressione/` — i banchi di prima contro la v11: FASE4 35/0 · FASE5 46/0 · foto logica 16/0 · foto funzione 42/0 · automatiche 65/0 · reel 41/0.
- `banco/banco_ui_misto.mjs` — admin.html VERO + CSP VERA + Supabase finto (Playwright, nel container): **24 ok / 0 NO** (PC e telefono). Contro il social.js di prima si ferma subito (nessun pulsante carosello sulle grafiche di una gara).
  `ADMIN=…/sito/admin.html HEADERS=…/sito/_headers node banco_ui_misto.mjs`
- ⚠ Mai provato su Meta/Supabase veri: i banchi usano un Meta finto.
Backup: `sito/admin/moduli/_backup/social.PRIMA_CAROSELLO_MISTO_2026-10-17.js.bak`.
