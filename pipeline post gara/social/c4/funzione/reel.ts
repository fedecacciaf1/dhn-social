/* ============================================================================
   Edge Function `social` — i REEL (C4, 06/10/2026, PIANO_PANNELLO_ADMIN §9 «Clip nel pannello»).
   Una verticale mandata dal PC (dhn_telemetry/ponte_clip.py → repo dhn-video su GitHub
   Pages → tabella clip_social) esce come Reel su Instagram e/o sulla Pagina Facebook.

   Doc Meta lette il 06/10/2026 (Graph API v25.0):
   - Instagram: POST /{ig}/media media_type=REELS, video_url (pubblico: Meta lo scarica),
     caption, share_to_feed, thumb_offset (ms); poi status_code finché FINISHED; poi
     /{ig}/media_publish. Video: MP4/MOV, moov davanti, H.264/HEVC, AAC ≤48 kHz, 23–60 fps,
     3 s–15 min, ≤300 MB, 9:16 consigliato. Permessi: instagram_basic,
     instagram_content_publish, pages_read_engagement (già concessi il 27/09).
   - Pagina Facebook: POST /{page}/video_reels upload_phase=start → video_id;
     POST rupload.facebook.com/video-upload/v25.0/{video_id} con header «file_url»
     (file ospitato) e «Authorization: OAuth <token>»; POST /{page}/video_reels
     upload_phase=finish, video_state=PUBLISHED, description. 9:16, ≥540x960, 3–90 s,
     24–60 fps. Permessi: pages_show_list, pages_read_engagement, pages_manage_posts
     (già concessi). Tetto: 30 Reel via API in 24 h.

   Regole fatte codice (come per i post, logica.ts):
   - l'indirizzo del video NON arriva dal browser: si legge da clip_social (percorso) e
     si costruisce qui; la clip deve essere «online» e coi controlli Reel passati;
   - una `chiave` per clic, UNIQUE: il secondo invio restituisce il primo;
   - un Reel programmato alle T si PREPARA alle T−15′ (sveglia anticipata via
     prossimo_tentativo): il contenitore Instagram nasce e Meta elabora il video;
     la riga torna «in coda» per le T, e alle T si pubblica al minuto. Se la
     preparazione va male per un motivo vero (formato, permessi) si ferma SUBITO e
     avvisa: hai 15 minuti per rimediare;
   - il contenitore Instagram si salva appena nato: un nuovo tentativo non ne fa un altro;
   - PROVA (solo superadmin): fa nascere il contenitore e aspetta che Meta dica
     FINISHED, senza pubblicare. Misura che Meta accetta il video da GitHub Pages.
   ========================================================================== */
import {
  graph, ErroreMeta, spiegaErrore, passeggero, conLink, controllaDidascalia, leggiAccount,
  PIATTAFORME, MIN_ANTICIPO_MS, MAX_ANTICIPO_MS, type Dipendenze,
} from "./logica.ts";

export const BASE_VIDEO = "https://fedecacciaf1.github.io/dhn-video/";
export const RUPLOAD = "https://rupload.facebook.com/video-upload/v25.0";
export const PREPARA_MS = 15 * 60e3;          // il Reel si prepara 15 minuti prima
export const ATTESA_IG_MS = 70e3;             // quanto si aspetta Meta dentro una chiamata (la funzione ha 150 s in tutto)
export const RUPLOAD_MS = 45e3;               // Facebook scarica il file da GitHub dentro questa chiamata
export const MAX_BYTE = 300 * 1024 * 1024;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PERCORSO_OK = /^clip\/[\w.\-]+\/[\w.\-]+\.(mp4|jpg)$/;

export type DipReel = { clip: (id: number) => Promise<any> };
const adesso = (d: Dipendenze) => (d.ora ? d.ora() : Date.now());
const iso = (d: Dipendenze, ms?: number) => new Date(ms ?? adesso(d)).toISOString();
const attesa = (d: Dipendenze) => d.attendi || ((ms: number) => new Promise((r) => setTimeout(r, ms)));
const urlDi = (percorso: string) => BASE_VIDEO + percorso.split("/").map(encodeURIComponent).join("/");
const roma = (ms: number) => new Date(ms).toLocaleString("it-IT", { timeZone: "Europe/Rome", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/* ------------------------------------------------------------ la clip */
function clipUsabile(c: any): string | null {
  if (!c) return "clip non trovata";
  if (c.stato !== "online" || !c.percorso) return "la clip non è online (tolta dopo 14 giorni, o rimasta sul PC): rimandala con MANDA_CLIP_AL_PANNELLO.bat";
  if (!PERCORSO_OK.test(c.percorso)) return "percorso della clip non valido";
  if (!c.controlli?.reel_ok) return `questa clip non può diventare un Reel: ${(c.controlli?.problemi || ["controlli del ponte mancanti"]).join("; ")}`;
  return null;
}
async function videoRaggiungibile(d: Dipendenze, url: string) {
  try {
    const h = await d.fetch(url, { method: "HEAD" });
    const tipo = String(h.headers?.get?.("content-type") || "");
    const n = Number(h.headers?.get?.("content-length") || 0);
    if (!h.ok) return { errore: `il video non è raggiungibile su GitHub Pages (HTTP ${h.status})`, passeggero: h.status >= 500 || h.status === 404 };
    if (!/video\/mp4/i.test(tipo)) return { errore: `GitHub Pages non lo serve come video (${tipo || "tipo sconosciuto"})`, passeggero: false };
    if (n > MAX_BYTE) return { errore: `video di ${(n / 1048576).toFixed(0)} MB: Instagram ne accetta al massimo 300`, passeggero: false };
    return { ok: true };
  } catch (e: any) { return { errore: `video non raggiungibile: ${e?.message || e}`, passeggero: true }; }
}

/* ------------------------------------------------------------ Instagram */
async function aspettaVideo(d: Dipendenze, id: string, massimo = ATTESA_IG_MS) {
  const fine = adesso(d) + massimo; let s: any = { status_code: "IN_PROGRESS" };
  for (;;) {
    s = await graph(d, "GET", id, { fields: "status_code,status" });
    if (s.status_code === "ERROR" || s.status_code === "EXPIRED")
      // http 400: è un rifiuto VERO (formato, video illeggibile), non un errore di passaggio da riprovare
      throw new ErroreMeta(`Instagram non ha accettato il video (${s.status_code}): ${s.status || "nessun dettaglio"}`, null, null, false, 400);
    if (s.status_code !== "IN_PROGRESS" || adesso(d) >= fine) return s.status_code as string;
    await attesa(d)(3000);
  }
}
/* il contenitore: quello salvato se è ancora buono, se no uno nuovo (salvato subito) */
async function contenitoreIG(d: Dipendenze, igId: string, riga: any, url: string, salva: (c: string) => Promise<void>) {
  let c: string | null = riga.ig_container || null;
  if (c) {
    const s = await graph(d, "GET", c, { fields: "status_code" });
    if (s.status_code === "PUBLISHED") return { c, gia: true };
    if (!["FINISHED", "IN_PROGRESS"].includes(s.status_code)) c = null;   // EXPIRED (24 h) / ERROR → nuovo
  }
  if (!c) {
    const v = riga.immagini?.[0] || {};
    const r = await graph(d, "POST", `${igId}/media`, {
      media_type: "REELS", video_url: url, caption: conLink(riga.didascalia || "", "instagram", riga.link_sito !== false),
      share_to_feed: "true", ...(Number.isInteger(v.copertina_ms) ? { thumb_offset: v.copertina_ms } : {}),
    });
    c = String(r.id);
    await salva(c);
  }
  return { c, gia: false };
}
export async function pubblicaReelInstagram(d: Dipendenze, igId: string, riga: any, url: string, salva: (c: string) => Promise<void>) {
  const { c, gia } = await contenitoreIG(d, igId, riga, url, salva);
  if (gia) return { contenitore: c, gia_pubblicato: true };
  const st = await aspettaVideo(d, c);
  if (st === "PUBLISHED") return { contenitore: c, gia_pubblicato: true };
  if (st !== "FINISHED") throw new ErroreMeta(`Instagram sta ancora elaborando il video dopo ${ATTESA_IG_MS / 1000} s`, null, null, false, 503);
  const p = await graph(d, "POST", `${igId}/media_publish`, { creation_id: c });
  let permalink: string | null = null;
  try { permalink = (await graph(d, "GET", String(p.id), { fields: "permalink" })).permalink || null; } catch { /* il Reel c'è: il link si recupera */ }
  return { contenitore: c, media_id: String(p.id), permalink };
}

/* ------------------------------------------------------------ Pagina Facebook */
export async function pubblicaReelFacebook(d: Dipendenze, paginaId: string, url: string, descrizione: string) {
  const start = await graph(d, "POST", `${paginaId}/video_reels`, { upload_phase: "start" });
  const videoId = String(start.video_id || start.id || "");
  if (!videoId) throw new ErroreMeta("Facebook non ha aperto il caricamento del Reel (manca video_id)");
  let r: any;
  try { r = await d.fetch(`${RUPLOAD}/${videoId}`, { method: "POST", headers: { Authorization: `OAuth ${d.token || ""}`, file_url: url }, timeoutMs: RUPLOAD_MS }); }
  catch (e: any) { throw new ErroreMeta(`rete verso Facebook interrotta durante il caricamento (${e?.message || e})`); }
  let j: any = null; try { j = await r.json(); } catch { /* corpo non JSON */ }
  if (!r.ok || j?.error || j?.success === false) {
    const er = j?.error || {};
    throw new ErroreMeta(`Facebook non ha preso il video: ${er.message || er.description || "HTTP " + r.status}`, er.code ?? null, er.error_subcode ?? null, false, r.status);
  }
  await graph(d, "POST", `${paginaId}/video_reels`, { upload_phase: "finish", video_id: videoId, video_state: "PUBLISHED", description: descrizione });
  let permalink: string | null = null;
  try {
    const x = (await graph(d, "GET", videoId, { fields: "permalink_url" })).permalink_url || null;
    permalink = x ? (x.startsWith("http") ? x : `https://www.facebook.com${x}`) : null;
  } catch { /* elaborazione in corso: il link arriva dopo */ }
  return { post_id: videoId, permalink };
}

/* ------------------------------------------------------------ l'invio di UNA riga prenotata */
async function inviaReel(d: Dipendenze, riga: any, acc: any) {
  const url = riga.immagini?.[0]?.url;
  const campi: any = {}; const problemi: string[] = []; let incerto = false; let riusciti = 0; let tuttiPasseggeri = true;
  const piatt: string[] = riga.piattaforme || [];
  if (piatt.includes("instagram")) {
    try {
      const ig: any = await pubblicaReelInstagram(d, acc.account.ig_id, riga, url, (c) => d.db.aggiorna(riga.id, { ig_container: c }));
      Object.assign(campi, { ig_container: ig.contenitore, ig_media_id: ig.media_id || riga.ig_media_id || null, ig_permalink: ig.permalink || riga.ig_permalink || null });
      riusciti++;
    } catch (e: any) { problemi.push("Instagram: " + spiegaErrore(e)); if (e?.incerto) incerto = true; if (!passeggero(e)) tuttiPasseggeri = false; }
  }
  if (piatt.includes("facebook")) {
    try {
      const fb = await pubblicaReelFacebook(d, acc.account.pagina_id, url, conLink(riga.didascalia || "", "facebook", riga.link_sito !== false));
      Object.assign(campi, { fb_post_id: fb.post_id, fb_permalink: fb.permalink });
      riusciti++;
    } catch (e: any) { problemi.push("Facebook: " + spiegaErrore(e)); if (e?.incerto) incerto = true; if (!passeggero(e)) tuttiPasseggeri = false; }
  }
  campi.stato = riusciti === piatt.length ? "pubblicato" : incerto ? "incerto" : riusciti ? "parziale" : "errore";
  campi.errore = problemi.length ? problemi.join(" · ") : null;
  campi.aggiornato_il = iso(d);
  if (campi.stato === "pubblicato") campi.uscito_il = campi.aggiornato_il;
  return { campi, ritentabile: campi.stato === "errore" && tuttiPasseggeri };
}

/* PROVA: Meta prepara il Reel (contenitore FINISHED) ma NON lo pubblica. */
async function provaReel(d: Dipendenze, riga: any, acc: any) {
  const t0 = adesso(d);
  if (!(riga.piattaforme || []).includes("instagram") || !acc.account.ig_id)
    return { stato: "pubblicato", uscito_il: iso(d), errore: null, nota: "PROVA: nessun Reel mandato a Meta (Instagram non scelto) · video raggiungibile su GitHub Pages" };
  try {
    const { c } = await contenitoreIG(d, acc.account.ig_id, { ...riga, ig_container: null }, riga.immagini[0].url, (x) => d.db.aggiorna(riga.id, { ig_container: x }));
    const st = await aspettaVideo(d, c, 100e3);
    const s = Math.round((adesso(d) - t0) / 1000);
    return { stato: "pubblicato", uscito_il: iso(d), ig_container: c, errore: null,
             nota: `PROVA: Instagram ha preso il video da GitHub Pages — contenitore ${c} ${st} dopo ${s} s. NON pubblicato (scade da solo in 24 h).` };
  } catch (e: any) {
    return { stato: "errore", errore: `PROVA non riuscita — ${spiegaErrore(e)}`, nota: "PROVA: niente pubblicato" };
  }
}

/* ------------------------------------------------------------ «Programma come Reel» / «Pubblica ora» */
export async function pubblicaReel(d: Dipendenze, dr: DipReel, corpo: any, utente: { id: string; email: string; ruolo?: string }) {
  const chiave = String(corpo?.chiave || "");
  const clipId = Number(corpo?.clip_id);
  const didascalia = String(corpo?.didascalia ?? "");
  const piatt: string[] = Array.isArray(corpo?.piattaforme) ? [...new Set(corpo.piattaforme.map(String))] as string[] : [];
  const linkSito = corpo?.link_sito !== false;
  const prova = corpo?.prova === true;
  const errori: string[] = [];
  if (!UUID.test(chiave)) errori.push("chiave mancante o non valida");
  if (!Number.isInteger(clipId) || clipId <= 0) errori.push("clip non valida");
  if (!piatt.length || piatt.some((p) => !PIATTAFORME.includes(p))) errori.push("scegliere Instagram e/o Facebook");
  errori.push(...controllaDidascalia(didascalia));
  if (!errori.some((e) => /didascalia/.test(e)))
    for (const p of piatt) errori.push(...controllaDidascalia(conLink(didascalia, p, linkSito)).map((e) => `${e} (con il link al sito, ${p})`));
  if (prova && utente.ruolo !== "superadmin") errori.push("la prova del Reel è riservata al superadmin");
  let quando: number | null = null;
  if (corpo?.quando != null && corpo?.quando !== "") {
    quando = Date.parse(String(corpo.quando));
    if (!Number.isFinite(quando)) errori.push("ora di uscita non valida");
    else {
      quando = Math.floor(quando / 60e3) * 60e3;
      if (quando < adesso(d) + MIN_ANTICIPO_MS) errori.push("l'ora di uscita deve essere almeno fra 2 minuti");
      if (quando > adesso(d) + MAX_ANTICIPO_MS) errori.push("si programma al massimo a 60 giorni");
    }
  }
  if (errori.length) return { http: 400, esito: { errore: errori.join(" · ") } };

  const prima = await d.db.perChiave(chiave);
  if (prima) return { http: 200, esito: { ripetuta: true, post: prima } };

  const clip = await dr.clip(clipId);
  const no = clipUsabile(clip);
  if (no) return { http: 409, esito: { errore: no } };
  const url = urlDi(clip.percorso);
  const v = await videoRaggiungibile(d, url);
  if (!v.ok) return { http: 502, esito: { errore: v.errore } };

  const acc: any = await leggiAccount(d);
  if (!acc.collegato) return { http: 503, esito: { errore: acc.motivo } };
  if (piatt.includes("instagram") && !acc.account.ig_id) return { http: 400, esito: { errore: acc.avviso } };

  const prep = quando && quando - PREPARA_MS > adesso(d) + 60e3 ? quando - PREPARA_MS : null;
  const ins = await d.db.inserisci({
    chiave, creato_da: utente.id, creato_da_email: utente.email, gara_id: clip.gara_id ?? 0,
    immagini: [{ file: clip.file, url, copertina: clip.copertina ? urlDi(clip.copertina) : null, copertina_ms: clip.copertina_ms ?? null,
                 durata_s: clip.durata_s ?? null, titolo: clip.titolo || clip.file, codice: "REEL" }],
    versione_grafica: clip.impronta || `clip ${clip.id}`, impronta_dati: null, didascalia, link_sito: linkSito,
    piattaforme: piatt, account: acc.account, formato: "reel", clip_id: clip.id, prova,
    ...(quando
      ? { stato: "in_attesa", programmato_per: iso(d, quando), prossimo_tentativo: prep ? iso(d, prep) : null, tentativi: 0 }
      : { stato: "in_invio", tentativi: 1 }),
  });
  if (ins.doppia) return { http: 200, esito: { ripetuta: true, post: await d.db.perChiave(chiave) } };
  if (!ins.riga) return { http: 500, esito: { errore: `riga non scritta: ${ins.errore}` } };
  if (quando) return { http: 200, esito: { programmato: true, prepara_alle: prep ? iso(d, prep) : null, post: ins.riga } };

  const campi: any = prova ? { ...(await provaReel(d, ins.riga, acc)), aggiornato_il: iso(d) } : (await inviaReel(d, ins.riga, acc)).campi;
  await d.db.aggiorna(ins.riga.id, campi);
  return { http: 200, esito: { post: { ...ins.riga, ...campi } } };
}

/* ------------------------------------------------------------ la sveglia (riga già prenotata «in_invio») */
export async function scattaReel(d: Dipendenze, dr: DipReel, riga: any,
  chiudi: (campi: any, avviso: string | null) => Promise<any>, riprova: (errore: string) => Promise<any>) {
  const T = riga.programmato_per ? Date.parse(riga.programmato_per) : adesso(d);
  const quandoT = roma(T);
  const clip = await dr.clip(riga.clip_id);
  const no = clipUsabile(clip);
  if (no) return chiudi({ stato: "errore", errore: no }, `Il Reel delle ${quandoT} NON uscirà: ${no}`);
  const url = riga.immagini?.[0]?.url;
  const v = await videoRaggiungibile(d, url);
  if (!v.ok) return v.passeggero ? riprova(v.errore!) : chiudi({ stato: "errore", errore: v.errore }, `Il Reel delle ${quandoT} NON uscirà: ${v.errore}`);

  const acc: any = await leggiAccount(d);
  if (!acc.collegato) return acc.errore && passeggero(acc.errore) ? riprova(acc.motivo)
    : chiudi({ stato: "errore", errore: acc.motivo }, `Il Reel delle ${quandoT} NON uscirà: ${acc.motivo}`);
  if ((riga.piattaforme || []).includes("instagram") && !acc.account.ig_id)
    return chiudi({ stato: "errore", errore: acc.avviso }, `Il Reel delle ${quandoT} NON uscirà: ${acc.avviso}`);

  if (riga.prova) return chiudi({ ...(await provaReel(d, riga, acc)), account: acc.account }, null);

  /* 1. PREPARAZIONE (T−15′): nasce il contenitore Instagram, Meta elabora; si torna in coda per le T */
  if (adesso(d) < T - 2 * 60e3) {
    let nota = "preparato: niente Instagram da preparare";
    if ((riga.piattaforme || []).includes("instagram")) {
      try {
        const { c } = await contenitoreIG(d, acc.account.ig_id, riga, url, (x) => d.db.aggiorna(riga.id, { ig_container: x }));
        const st = await aspettaVideo(d, c, 60e3);
        riga.ig_container = c;
        nota = `preparato ${roma(adesso(d))}: Instagram ${st === "FINISHED" ? "ha già elaborato il video" : "sta elaborando il video"} (contenitore ${c})`;
      } catch (e: any) {
        if (!passeggero(e))
          return chiudi({ stato: "errore", errore: `preparazione: ${spiegaErrore(e)}` },
            `Il Reel delle ${quandoT} NON uscirà: Instagram ha rifiutato il video durante la preparazione — ${spiegaErrore(e)}`);
        nota = `preparazione non riuscita (${spiegaErrore(e)}): riprovo alle ${quandoT}`;
      }
    }
    await d.db.aggiorna(riga.id, { stato: "in_attesa", prossimo_tentativo: null, tentativi: Math.max(0, (riga.tentativi || 1) - 1),
                                   ig_container: riga.ig_container || null, nota, errore: null, aggiornato_il: iso(d) });
    return { esito: "preparato", nota };
  }

  /* 2. PUBBLICAZIONE (T) */
  const { campi, ritentabile } = await inviaReel(d, riga, acc);
  campi.account = acc.account;
  if (campi.stato === "pubblicato") return chiudi(campi, null);
  if (ritentabile) return riprova(campi.errore);
  return chiudi(campi, campi.stato === "incerto"
    ? `Reel INCERTO — Meta non ha risposto in tempo: controlla sull'app se è uscito PRIMA di riprovare. ${campi.errore}`
    : campi.stato === "parziale" ? `Reel uscito SOLO IN PARTE: ${campi.errore}`
    : `Il Reel programmato NON è uscito: ${campi.errore}`);
}

/* ------------------------------------------------------------ «Riconferma» di un Reel fermo */
export async function riconfermaReel(d: Dipendenze, dr: DipReel, riga: any, corpo: any, utente: { id: string; email: string; ruolo: string }) {
  const quando = Math.floor(Date.parse(String(corpo?.quando || "")) / 60e3) * 60e3;
  const clip = await dr.clip(riga.clip_id);
  const no = clipUsabile(clip);
  if (no) return { http: 409, esito: { errore: no } };
  const prep = quando - PREPARA_MS > adesso(d) + 60e3 ? quando - PREPARA_MS : null;
  const campi = {
    stato: "in_attesa", programmato_per: iso(d, quando), prossimo_tentativo: prep ? iso(d, prep) : null, tentativi: 0,
    ig_container: null, errore: null, nota: `riconfermato da ${utente.email}`, aggiornato_il: iso(d),
  };
  if (!(await d.db.aggiornaSe!(riga.id, ["da_ricontrollare", "errore"], campi)))
    return { http: 409, esito: { errore: "il Reel è cambiato mentre lo riconfermavi (annullato da un altro admin?): ricarica" } };
  return { http: 200, esito: { post: { ...riga, ...campi } } };
}

export function creaReel(d: Dipendenze, dr: DipReel): NonNullable<Dipendenze["reel"]> {
  return {
    pubblica: (corpo, utente) => pubblicaReel(d, dr, corpo, utente),
    scatta: (riga, chiudi, riprova) => scattaReel(d, dr, riga, chiudi, riprova),
    riconferma: (riga, corpo, utente) => riconfermaReel(d, dr, riga, corpo, utente),
  };
}
