/* ===========================================================================
   Blocco 43 — lo strato comune delle grafiche dei campioni (A, C, D, scuderia, storia).
   - legge UN oggetto dati: `dati/<caso>.json` (?dati=<caso>); in pipeline lo dara' la vista del titolo
     (campione_matematico) con gli stessi campi. Niente Supabase da qui.
   - mette ogni figura nel suo riquadro a misure fisse (mai un'immagine libera)
   - rimpicciolisce le parole finche' entrano (un nome non si taglia mai)
   - alla fine scrive window.__CONTROLLO (il controllo coi rettangoli) e window.__PRONTA
   Regola di casa: un dato che manca NON si stampa (niente 0, niente nome vuoto) e la pagina lo dice.
   =========================================================================== */
(function (glob) {
  "use strict";
  var RADICE = "../../";                          // da pipeline post gara/grafiche/ alla radice (come dhn-dati.js)
  var LOGHI = RADICE + "dhn_telemetry/overlay/loghi/";
  var BRAND = RADICE + "brand/loghi%20senza%20sfondo/DHN%20CHAMPIONSHIP%20LOGO%20BIANCO-Photoroom.png";
  var CATEG = RADICE + "pipeline%20post%20gara/grafiche/categoria/categoria_";

  function param(n, rip) { var v = new URLSearchParams(location.search).get(n); return (v === null || v === "") ? rip : v; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function avviso(t) { var d = document.createElement("div"); d.className = "avviso dhn-avviso"; d.textContent = t; document.body.appendChild(d); }

  /* CAMPIONI AUTOMATICI (05/12/2026): con ?storico_id=N i dati arrivano da grafica_campione(N) (migrazione 75), con gli
     stessi campi dei file fatti a mano; le figure da campione/figure/<discord_id>/ (figure_campioni.py, tre pose per pilota)
     o, per chi non ha i render, dalla figura intera del sito (bucket ritratti). Nessun campione = ERRORE: niente PNG. */
  var SB_URL = "https://afzgermmvjuukojxrhet.supabase.co";
  var SB_KEY = "sb_publishable_sA_339mSUA_HI5bUAivhzw_dBv2WZ33";   // la stessa di dhn-dati.js e del sito
  var FIG = "campione/figure/";
  var RIPIEGO = SB_URL + "/storage/v1/object/public/ritratti/";
  var CASCO_RIPIEGO = { larghezza_px: 0, cima_frazione: 0.02, ripiego: true };   // la figura del sito: casco non misurato
  async function indiceFigure() {
    var r = await fetch(FIG + "_indice.json", { cache: "no-store" });
    if (!r.ok) throw new Error(FIG + "_indice.json -> HTTP " + r.status + " (rifare figure_campioni.py)");
    return r.json();
  }
  function posa(ind, id, slot) {
    var v = ind[id];
    if (v && !v.ripiego_sito && v[slot]) return { src: FIG + id + "/" + slot + ".png", misura: v[slot] };
    return { src: RIPIEGO + id + "/intera.png", misura: null, ripiego: true };
  }
  async function datiDalDatabase(sid, tipo) {
    var r = await fetch(SB_URL + "/rest/v1/rpc/grafica_campione", { method: "POST",
      headers: { apikey: SB_KEY, Authorization: "Bearer " + SB_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ p_storico_id: Number(sid) }) });
    if (!r.ok) throw new Error("grafica_campione -> HTTP " + r.status);
    var g = await r.json();
    if (g.errore) throw new Error(g.errore);
    var d = g[tipo];
    if (!d) throw new Error("nessun campione " + (tipo === "pilota" ? "piloti" : "scuderie") + " deciso in questa categoria");
    if (d.provvisorio) throw new Error("il titolo dipende da risultati provvisori: si aspetta l'Ufficializza");
    var ind = await indiceFigure();
    if (tipo === "pilota") {
      var a = posa(ind, d.discord_id, "A_post"), b = posa(ind, d.discord_id, "A_storia"), c = posa(ind, d.discord_id, "C_post");
      d.figure = { eroe: a.src, pose: { A_post: a.src, A_storia: b.src, C_post: c.src } };
    } else {
      (d.piloti || []).forEach(function (p) {
        var f = posa(ind, p.discord_id, "scuderia");
        p.figura = f.src; p.casco = p.discord_id;
        p.casco_misura = f.misura && f.misura.casco ? f.misura.casco : CASCO_RIPIEGO;
      });
    }
    return d;
  }
  async function dati(ripiego) {
    var sid = param("storico_id", null);
    if (sid) return datiDalDatabase(sid, /^scuderia/.test(ripiego) ? "scuderia" : "pilota");
    var caso = param("dati", ripiego);
    var r = await fetch("dati/" + caso + ".json", { cache: "no-store" });
    if (!r.ok) throw new Error("dati/" + caso + ".json -> HTTP " + r.status);
    return r.json();
  }
  /* un numero «c'e'» solo se e' un numero vero e maggiore di zero: 0, null, "" non si stampano */
  function ce(v) { return typeof v === "number" && isFinite(v) && v > 0; }

  async function fontPronti() {
    if (!document.fonts) return;
    var voci = ["900 100px 'Saira Larga'", "900 100px 'Saira Condensed'", "700 100px 'Saira Condensed'",
                "600 30px 'Chakra Petch'", "700 30px 'Chakra Petch'", "600 30px 'Titillium Web'", "700 30px 'Titillium Web'"];
    await Promise.all(voci.map(function (v) { return document.fonts.load(v).catch(function (e) { console.error("carattere " + v + ": " + e.message); }); }));
    await document.fonts.ready;
  }

  /* la parola entra nella larghezza data: si misura a 100 px e si scala (max = corpo massimo) */
  function entra(el, larga, max, min) {
    var sp = el.firstElementChild || el;
    el.style.fontSize = "100px";
    var w = sp.getBoundingClientRect().width;
    if (!w) throw new Error("misura a zero su «" + el.textContent + "» (carattere non caricato?)");
    var f = Math.min(max, 100 * larga / w);
    if (min) f = Math.max(min, f);
    el.style.fontSize = f + "px";
    return f;
  }

  /* una figura nel suo riquadro. `o`: {src, cx, top, alto, taglio(y assoluta dove il riquadro finisce), classi}
     Il riquadro e' largo quanto la figura a quell'altezza (+ margine), alto fino al taglio. L'immagine e' gia'
     ritagliata sul contorno (banco/estrai_figure.py): la sua scatola E' la figura. */
  function figura(tela, o) {
    return new Promise(function (ok) {
      var im = new Image();
      im.onload = function () {
        var h = o.alto, w = h * im.naturalWidth / im.naturalHeight, m = o.margine == null ? 44 : o.margine;   /* 44 px: il bagliore della figura non deve finire tagliato dal riquadro */
        var giu = Math.min(o.taglio || (o.top + h), o.top + h);
        var box = document.createElement("div");
        box.className = "riquadro " + (o.classi || "");
        box.dataset.nome = o.nome || o.src;
        box.dataset.taglioVoluto = (giu < o.top + h - 1) ? "1" : "0";
        box.style.cssText = "left:" + (o.cx - w / 2 - m) + "px;top:" + (o.top - m) + "px;width:" + (w + 2 * m) + "px;height:" + (giu - o.top + m + (giu < o.top + h - 1 ? 0 : m)) + "px;" + (o.z != null ? "z-index:" + o.z + ";" : "");
        im.style.cssText = "left:" + m + "px;top:" + m + "px;width:" + w + "px;height:" + h + "px;";
        /* la maschera del riquadro (giro 2): «basso» = sfuma da `da` ad `a` dell'altezza; «ovale» = bordi morbidi tutt'attorno
           (per i render tagliati dal loro fotogramma, come il ritratto del sito). Il controllo la rilegge da data-maschera. */
        var mk = o.maschera || (/(^|\s)sfuma(\s|$)/.test(o.classi || "") ? { tipo: "basso", da: .58, a: .96 } : null);
        if (mk) {
          box.dataset.maschera = JSON.stringify(mk);
          var g = mk.tipo === "ovale"
            ? "radial-gradient(ellipse 50% 50% at 50% " + (mk.cy || 50) + "%, #000 " + Math.round(mk.nucleo * 100) + "%, transparent 100%)"
            : "linear-gradient(180deg, #000 0%, #000 " + Math.round(mk.da * 100) + "%, transparent " + Math.round(mk.a * 100) + "%)";
          box.style.webkitMaskImage = g; box.style.maskImage = g;
        }
        im.alt = "";
        box.appendChild(im);
        (o.dentro || tela).appendChild(box);
        ok(box);
      };
      im.onerror = function () {
        avviso("FIGURA NON ARRIVATA: " + o.src + " (il riquadro resta vuoto: e' il difetto, non un ripiego)");
        console.error("figura non arrivata: " + o.src); ok(null);
      };
      im.src = o.src;
    });
  }

  /* la linea del battito: il battito (svg del marchio) a sinistra della parola, poi il filo fino al bordo */
  function ecg(tela, o) {
    var d = document.createElement("div");
    d.className = "ecg";
    d.style.cssText = "left:" + o.x0 + "px;width:" + (o.x1 - o.x0) + "px;top:" + o.y + "px;";
    /* dhn-ecg-liscia.svg (791x152): la coda piatta a destra sta al 58 % dell'altezza, il tuffo in basso arriva al 97 %.
       Si allinea la CODA al filo, cosi' la linea e' una sola. */
    var lb = o.larghezzaBattito || 300, hb = o.altezzaBattito || Math.round(lb * 152 / 791);
    d.innerHTML = '<i class="batt" style="width:' + lb + 'px;height:' + hb + 'px;bottom:auto;top:' + (1.5 - 0.58 * hb) + 'px"></i>' +
      '<i class="filo" style="left:' + (lb - 3) + 'px"></i>';
    tela.appendChild(d);
    return d;
  }

  /* ── IL CONTROLLO COI RETTANGOLI ──
     1. ogni riquadro: dentro la tela; la figura dentro il riquadro (testa e lati; il basso solo se il taglio e' voluto);
        immagine arrivata (naturalWidth > 0)
     2. ogni testo marcato .t: non vuoto, non «0», niente null/undefined/NaN, dentro la tela, non piu' largo del suo box
     3. elenco dei testi con le loro scatole, per il resoconto */
  function controllo(tela) {
    var T = tela.getBoundingClientRect(), esito = { ok: true, problemi: [], figure: [], testi: [] };
    function male(t) { esito.ok = false; esito.problemi.push(t); }
    var toll = 1.5;
    [].forEach.call(tela.querySelectorAll(".riquadro"), function (b) {
      var R = b.getBoundingClientRect(), im = b.querySelector("img"), I = im ? im.getBoundingClientRect() : null;
      var nome = b.dataset.nome;
      var riga = { nome: nome, riquadro: [Math.round(R.left - T.left), Math.round(R.top - T.top), Math.round(R.width), Math.round(R.height)] };
      if (!im || !im.naturalWidth) male("figura " + nome + ": immagine non arrivata");
      if (R.width < 2 || R.height < 2) male("figura " + nome + ": riquadro a zero");
      if (I) {
        riga.figura = [Math.round(I.left - T.left), Math.round(I.top - T.top), Math.round(I.width), Math.round(I.height)];
        if (I.left < R.left - toll || I.right > R.right + toll) male("figura " + nome + ": esce dai lati del riquadro");
        if (I.top < R.top - toll) male("figura " + nome + ": la testa esce dal riquadro");
        if (I.bottom > R.bottom + toll && b.dataset.taglioVoluto !== "1") male("figura " + nome + ": tagliata in basso senza volerlo");
        riga.taglio_in_basso = b.dataset.taglioVoluto === "1";
        /* la parte di figura che si vede dentro la tela */
        var visL = Math.max(I.left, R.left, T.left), visR = Math.min(I.right, R.right, T.right);
        var visT = Math.max(I.top, R.top, T.top), visB = Math.min(I.bottom, R.bottom, T.bottom);
        riga.visibile_pct = Math.round(100 * Math.max(0, visR - visL) * Math.max(0, visB - visT) / (I.width * I.height));
        if (riga.visibile_pct < 25) male("figura " + nome + ": se ne vede meno di un quarto (" + riga.visibile_pct + " %)");
      }
      esito.figure.push(riga);
    });
    [].forEach.call(tela.querySelectorAll(".t"), function (el) {
      var testo = (el.textContent || "").trim(), R = el.getBoundingClientRect();
      var riga = { testo: testo, scatola: [Math.round(R.left - T.left), Math.round(R.top - T.top), Math.round(R.width), Math.round(R.height)] };
      if (!testo) male("testo vuoto in " + (el.className || el.tagName));
      if (/^0+$/.test(testo) || /(^|\s)0(\s|$)/.test(testo)) male("uno 0 a schermo: «" + testo + "»");
      if (/undefined|null|NaN|\?\?/.test(testo)) male("testo rotto: «" + testo + "»");
      if (R.width > 0 && (R.left < T.left - toll || R.right > T.right + toll || R.top < T.top - toll || R.bottom > T.bottom + toll))
        male("testo fuori tela: «" + testo + "»");
      if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflow === "hidden") male("testo che non entra: «" + testo + "»");
      esito.testi.push(riga);
    });
    [].forEach.call(document.querySelectorAll(".avviso"), function (a) { male("avviso in pagina: " + a.textContent); });

    /* ── giro 2 (critica Fable del 26/11): tre controlli in piu' ──
       4. CORPO MINIMO: nessun testo sotto 30 px sulla tela da 1080 (al telefono 30 px diventano ~11: sotto non si legge)
       5. DUE SCRITTE NON SI TOCCANO: si confronta l'INCHIOSTRO (misurato col canvas: ascendente e discendente veri del
          testo), non la scatola della riga, che con line-height .86 si sovrappone sempre
       6. NESSUNA SCRITTA SOPRA UNA FIGURA: dove c'e' un testo, la figura (alfa x sfumatura del riquadro x opacita') deve
          essere meno di meta' visibile; giro 1: la scritta della tuta «Y2PIER_ 2» toccava MERCEDES ed era passata verde */
    var scala = T.width / 1080, minimo = 30 * scala;
    var cammina = document.createTreeWalker(tela, NodeFilter.SHOW_TEXT, null);
    for (var nodo = cammina.nextNode(); nodo; nodo = cammina.nextNode()) {
      if (!nodo.textContent.trim()) continue;
      var pe = nodo.parentElement, cs = getComputedStyle(pe);
      if (cs.display === "none" || cs.visibility === "hidden" || pe.closest(".avviso")) continue;
      if (parseFloat(cs.fontSize) < minimo - 0.01) male("testo sotto 30 px (" + Math.round(parseFloat(cs.fontSize) / scala) + " px): «" + nodo.textContent.trim() + "»");
    }
    var cv = document.createElement("canvas").getContext("2d");
    function inchiostro(el) {
      var out = [], w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
      for (var n = w.nextNode(); n; n = w.nextNode()) {
        var tx = n.textContent; if (!tx.trim()) continue;
        var cs = getComputedStyle(n.parentElement);
        if (cs.textTransform === "uppercase") tx = tx.toUpperCase();
        cv.font = cs.fontStyle + " " + cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily;
        try { cv.fontStretch = parseFloat(cs.fontStretch) >= 124 ? "expanded" : "normal"; } catch (e) { /* canvas senza fontStretch: si misura a larghezza normale */ }
        var m = cv.measureText(tx.trim()), r = document.createRange(); r.selectNodeContents(n);
        [].forEach.call(r.getClientRects(), function (q) {
          if (q.width < 1) return;
          var base = q.top + m.fontBoundingBoxAscent;
          out.push({ l: q.left + 1, r: q.right - 1, t: base - m.actualBoundingBoxAscent, b: base + m.actualBoundingBoxDescent });
        });
      }
      return out;
    }
    var marcati = [].slice.call(tela.querySelectorAll(".t")).map(function (el) { return { el: el, ink: inchiostro(el), testo: (el.textContent || "").trim() }; });
    for (var i = 0; i < marcati.length; i++) for (var j = i + 1; j < marcati.length; j++) {
      var A = marcati[i], B = marcati[j];
      if (A.el.contains(B.el) || B.el.contains(A.el)) continue;
      var tocca = A.ink.some(function (a) { return B.ink.some(function (b) { return a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b; }); });
      if (tocca) male("due scritte si toccano: «" + A.testo + "» e «" + B.testo + "»");
    }
    var figure = [].slice.call(tela.querySelectorAll(".riquadro")).map(function (b) {
      var im = b.querySelector("img"); if (!im || !im.naturalWidth) return null;
      var c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight;
      var x = c.getContext("2d"); x.drawImage(im, 0, 0);
      var dati; try { dati = x.getImageData(0, 0, c.width, c.height).data; } catch (e) { male("figura " + b.dataset.nome + ": non si puo' leggere l'alfa (" + e.message + ")"); return null; }
      return { b: b, im: im, d: dati, W: c.width, H: c.height, R: b.getBoundingClientRect(), I: im.getBoundingClientRect(),
               mk: b.dataset.maschera ? JSON.parse(b.dataset.maschera) : null, op: parseFloat(getComputedStyle(im).opacity) * parseFloat(getComputedStyle(b).opacity) };
    }).filter(Boolean);
    function copertura(px, py) {
      var mx = 0;
      figure.forEach(function (f) {
        if (px < f.I.left || px >= f.I.right || py < f.I.top || py >= f.I.bottom || px < f.R.left || px >= f.R.right || py < f.R.top || py >= f.R.bottom) return;
        var ix = Math.floor((px - f.I.left) * f.W / f.I.width), iy = Math.floor((py - f.I.top) * f.H / f.I.height);
        var a = f.d[(iy * f.W + ix) * 4 + 3] / 255, k = 1;
        if (f.mk && f.mk.tipo === "ovale") {
          var dx = (px - (f.R.left + f.R.width / 2)) / (f.R.width / 2), dy = (py - (f.R.top + f.R.height * (f.mk.cy || 50) / 100)) / (f.R.height / 2);
          var dd = Math.sqrt(dx * dx + dy * dy); k = dd <= f.mk.nucleo ? 1 : dd >= 1 ? 0 : 1 - (dd - f.mk.nucleo) / (1 - f.mk.nucleo);
        } else if (f.mk) { var rel = (py - f.R.top) / f.R.height; k = rel < f.mk.da ? 1 : rel > f.mk.a ? 0 : 1 - (rel - f.mk.da) / (f.mk.a - f.mk.da); }
        mx = Math.max(mx, a * k * f.op);
      });
      return mx;
    }
    marcati.forEach(function (m) {
      var tot = 0, sopra = 0;
      m.ink.forEach(function (q) {
        for (var y = q.t; y < q.b; y += 5 * scala) for (var x = q.l; x < q.r; x += 5 * scala) { tot++; if (copertura(x, y) > 0.5) sopra++; }
      });
      if (tot && sopra / tot > 0.06) male("scritta sopra una figura (" + Math.round(100 * sopra / tot) + " % dell'inchiostro): «" + m.testo + "»");
    });
    esito.controlli_giro2 = ["corpo >= 30 px", "scritte che non si toccano (inchiostro)", "scritte non sopra le figure"];
    return esito;
  }

  async function chiudi(tela) {
    await new Promise(function (ok) { requestAnimationFrame(function () { requestAnimationFrame(ok); }); });
    /* ⚠ SOLO PER IL BANCO (ROMPI=1 node banco/scatta.mjs ...): il mutante. Stampa uno 0 e sposta la prima figura fuori dal
       suo riquadro: il controllo DEVE diventare rosso, se no non prova niente. */
    if (glob.__ROMPI) {
      var z = document.createElement("div"); z.className = "t"; z.textContent = "0";
      z.style.cssText = "position:absolute;z-index:50;left:20px;top:20px;color:#fff;font:700 30px sans-serif"; tela.appendChild(z);
      var im = tela.querySelector(".riquadro img"); if (im) im.style.top = "-300px";
      /* giro 2: anche una scritta piccola (18 px) messa SOPRA la prima scritta della pagina */
      var primo = tela.querySelector(".t:not(.mutante)"), q = primo ? primo.getBoundingClientRect() : null, Tq = tela.getBoundingClientRect();
      var pic = document.createElement("div"); pic.className = "t mutante"; pic.textContent = "SCRITTA PICCOLA";
      pic.style.cssText = "position:absolute;z-index:50;color:#fff;font:700 18px sans-serif;white-space:nowrap;left:" +
        (q ? q.left - Tq.left + 4 : 200) + "px;top:" + (q ? q.top - Tq.top + q.height / 2 - 9 : 200) + "px";
      tela.appendChild(pic);
    }
    glob.__CONTROLLO = controllo(tela);
    glob.__PRONTA = true;
    /* il segnale di «finita» che aspetta posta.mjs (come gli altri template): un bottone di scarico */
    var bt = document.createElement("button"); bt.className = "dhn-scarica"; bt.textContent = "Scarica";
    bt.style.cssText = "position:fixed;right:12px;bottom:12px;z-index:99"; document.body.appendChild(bt);
  }
  function errore(e) { avviso("ERRORE: " + e.message); console.error(e); glob.__CONTROLLO = { ok: false, problemi: ["ERRORE: " + e.message] }; glob.__PRONTA = "errore"; }

  glob.CAMP = { RADICE: RADICE, LOGHI: LOGHI, BRAND: BRAND, CATEG: CATEG, param: param, esc: esc, avviso: avviso, dati: dati, ce: ce,
    fontPronti: fontPronti, entra: entra, figura: figura, ecg: ecg, controllo: controllo, chiudi: chiudi, errore: errore };
})(window);
