# Banco C5 — promemoria TikTok/YouTube (06/10/2026)
`banco_ui_c5.mjs`: admin.html VERO + CSP vera di `sito/_headers` + Supabase FINTO (nessuna chiamata al vero).
Lancio (Linux/cloud, Playwright): `ADMIN=<…>/sito/admin.html HEADERS=<…>/sito/_headers node banco_ui_c5.mjs` con `big.jpg`/`min.jpg` (da `../../c1/banco/`) nella cartella.
Prova: lettura (1 chiamata), disegno in calendario e Lista, modulo (payload, ora di Roma, rifiuti), scheda (Fatto a mano, Sposta, Annulla), trascinamento, errori di lettura/salvataggio, telefono 390.
Risultato 06/10: 37 ok / 0 NO. La prova del DATABASE vero (sveglia pg_cron → task_queue) è in STATO «06/10 sera — C5».
