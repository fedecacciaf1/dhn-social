# Banchi Q1-bis (06/10/2026) — grafiche sprint prima della gara

Si lanciano dalla cartella `../../q1/banco/` (usano `big.jpg` / `min.jpg` di lì),
con le rese fatte da `resa_gara.mjs` in una cartella `gare/`:

    node social/resa_gara.mjs --gara 216 --staging /tmp/r   (shootout ÉLITE R3)
    node social/resa_gara.mjs --gara 217 --staging /tmp/r   (sprint ÉLITE R3)
    node social/resa_gara.mjs --gara 223 --staging /tmp/r   (qualifica ROOKIE R3)
    cd social/q1/banco
    ADMIN=…/sito/admin.html HEADERS=…/sito/_headers RESE=/tmp/r/gare node ../../q1bis/banco/banco_ui_q1bis.mjs

Esito del 06/10 (container, Chromium 1194): **17 ok / 0 NO**; banco Q1 13/0 invariato.

Altre misure della stessa chat (non sono script qui, si rifanno così):
- database: `select … from v_grafica_sessione` prima/dopo `13_UP` → 167 sessioni
  non-shootout identiche, 8 shootout cambiate; `social_resa_di` 175/175 uguale a
  interruttore spento.
- controprova gara 219 vecchio vs nuovo codice: 20/21 JPEG identiche al pixel,
  la 10 SPRINT cambia solo nel sottotitolo (tolto «GRIGLIA INVERTITA»).
