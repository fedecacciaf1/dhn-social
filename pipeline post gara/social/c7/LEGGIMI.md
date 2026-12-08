# C7 — TikTok e YouTube DA SOLI dal pannello (20/10/2026, chat «Officina social e grafica»)

**Richiesta di Fede:** le clip escono su TikTok e YouTube comandate dal pannello, programmate, senza postarle a mano.
Per ora TikTok come **bozza** (decisione di Fede 20/10), poi «diretto».

## Cosa cambia
- **Funzione `social` v12** (`funzione/`): nuovo `video.ts` (TikTok via Zernio + YouTube col nostro progetto Google);
  `index.ts` smista le righe `formato = "video"` a video.ts e tutto il resto a reel.ts come prima;
  `logica.ts`: solo 3 righe (lo smistamento «reel» → «reel o video») + un commento.
  **reel.ts, foto.ts, auto.ts identici alla v11** (md5 e91b471c / e7f4a9d7 / f118ce4a).
  Segreti (messi da Fede il 20/10): ZERNIO_API_KEY, YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET, YOUTUBE_REFRESH_TOKEN.
- **Database** `migrazioni_s2/25_UP_social_video.sql` — APPLICATA il 20/10 da Fede (SQL Editor: il connettore la annullava
  per i DROP CONSTRAINT). post_social: formato 'video', piattaforme tiktok/youtube SOLO nelle righe video, colonne
  `opzioni` e `esiti`; clip_lista dice formato ed esiti; Salute: riga `video_social` (ramo in _salute_calcola_s2) + 2 voci nelle Scadenze.
- **Pannello** (`sito/`): `clip.js` = pulsante «🚀 TikTok + YouTube» (orizzontali: «🚀 YouTube») con anteprima del video,
  stato dei collegamenti, bozza/diretto, **spunta di consenso vera** (TikTok la chiede), titolo + visibilità YouTube,
  Programma / Pubblica adesso / Prova (superadmin); i pulsanti di prima restano come «a mano».
  `social.js` = Calendario e Coda riconoscono le righe video (etichetta VIDEO, TikTok/YouTube, link).

## Regole fatte codice
- una piattaforma uscita si salva subito in `esiti` e non si rifà; Zernio con Idempotency-Key = chiave-tiktok;
  YouTube: la sessione di caricamento si salva prima dei byte, il tentativo dopo chiede a Google a che punto è;
- guasto di passaggio → riprova da sola fra 15 minuti (anche «subito»), al massimo 3 volte, poi «errore» + avviso Discord;
- la bozza si riconosce dall'id «inbox» di TikTok, non da isDraft (misurato il 20/10).

## Banchi (dal container; `node` 22)
- `banco/banco_video.mjs` (funzione vera, Zernio/Google/GitHub/db finti): **53 ok / 0 NO**; `--rompi` (Zernio senza
  Idempotency-Key, YouTube che non riprende) → **2 NO** sulle prove dei doppioni: il banco misura davvero.
  ⚠ la prima versione del banco era verde anche con --rompi: provava il guasto PRIMA che il post nascesse. Rifatto.
- regressione v11 sulla v12 (c6/banco/regressione + banco_misto): 35/46/16/42/65/41/21 ok, 0 NO — identico alla v11.
- `banco/banco_ui_video.mjs` (admin.html VERO + CSP VERA, video vero R6): **18 ok / 0 NO**, PC e telefono;
  col clip.js di prima → rosso. Immagini: `banco/shotv/`.

## ⚠ Mai provato sul vero
Zernio e Google veri non sono mai stati chiamati DALLA FUNZIONE (solo dagli script del PC, 20/10). La prima prova vera:
una clip R6, TikTok bozza + YouTube «non in elenco», dal pannello.

## v13 (20/10 notte, dopo la prova vera di Fede — post_social 23-26) — rimisurata il 21/10
In linea come funzione `social` **versione 17** (deploy 20/10 23:41; i 6 file in linea hanno lo stesso md5 di `funzione/`).
- TikTok mandato ma non confermato entro 50 s → guasto di passaggio: resta in coda, il giro dopo rilegge lo stato su Zernio
  (non rimanda); «↻ controlla» nel pannello.
- verticale → link `youtube.com/shorts/<id>`; la stessa clip già uscita non riparte senza `di_nuovo` (YouTube i doppioni
  non li blocca); 409 Zernio in italiano; finestra YouTube su «non in elenco».
- Banchi 21/10: `banco_video` 69/0 (`--rompi` 2 NO), `banco_ui_video` 21/0 (clip.js v12 → 4 NO).
- ⚠ `sito/admin/moduli/clip.js` v13 = `sito/clip.js` qui (md5 cc53c1fc), da pubblicare con PUBBLICA_SITO.
- Ripiego: v11 = `../c6/funzione/`; v12 = `funzione/_backup/*PRIMA_DOPPIONI_TIKTOK*` + i file v11.
