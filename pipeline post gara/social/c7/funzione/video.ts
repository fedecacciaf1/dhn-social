/* ============================================================================
   Edge Function `social` — i VIDEO (v12, 20/10/2026, chat «Officina social e grafica»).
   Una clip mandata dal PC (ponte_clip.py → GitHub Pages dhn-video → clip_social) esce su
   TikTok (via Zernio) e/o YouTube (col NOSTRO progetto Google), programmata o subito,
   dal pannello Social → 🎬 Clip. formato = "video" in post_social (i Reel IG/FB restano in
   reel.ts, INTATTO).

   Provato sul vero prima di scrivere questo file (20/10/2026, controlli/youtube_prova e
   controlli/tiktok_prova): YouTube «non in elenco» dal progetto non verificato NON viene
   bloccato; Zernio manda a TikTok sia la bozza (posta) sia il diretto (pubblico).

   Doc lette il 20/10/2026:
   - YouTube Data API v3 videos.insert (aggiornata 08/10/2026): caricamento a riprese
     (uploadType=resumable), 1 unità del secchio «Video Uploads», 100 al giorno.
     Token: https://oauth2.googleapis.com/token grant_type=refresh_token.
   - Zernio: POST /v1/posts {content, mediaItems[{type,url}], platforms[{platform,accountId}],
     tiktokSettings{privacy_level, allow_comment, allow_duet, allow_stitch,
     content_preview_confirmed, express_consent_given, draft}, publishNow}, Idempotency-Key;
     GET /v1/accounts?platform=tiktok[&status=disconnected]; GET /v1/accounts/{id}/tiktok/creator-info;
     GET /v1/posts/{id}. Misurato: creator-info dà privacyLevels come OGGETTI {value,label};
     la bozza si riconosce da tiktokBusinessPublishId «v_inbox_url~…», NON da isDraft.

   Regole fatte codice (come reel.ts):
   - l'indirizzo del video NON arriva dal browser: si legge da clip_social;
   - una `chiave` per clic, UNIQUE: il secondo invio restituisce il primo;
   - il consenso TikTok («ho visto l'anteprima e acconsento») è una spunta VERA del pannello:
     senza, la funzione rifiuta (TikTok lo chiede per legge, non si mette d'ufficio);
   - ogni piattaforma riuscita si SALVA subito in `esiti`: un nuovo tentativo non la rifà
     (niente doppioni su YouTube; su Zernio anche l'Idempotency-Key = chiave della riga);
   - YouTube: la sessione di caricamento si salva prima di mandare i byte: se la rete cade,
     il tentativo dopo chiede a Google a che punto è invece di ricaricare tutto.
   v13 (20/10/2026 notte, dopo la prova vera di Fede, post_social 23-26):
   - TikTok ricevuto ma NON confermato non è più «pubblicato»: guasto di passaggio, la riga torna in coda
     e il giro dopo RILEGGE lo stato su Zernio senza rimandare; «↻ controlla» chiude la riga se è tutto uscito;
   - verticale → link youtube.com/shorts/<id> (youtu.be apre sempre il lettore normale);
   - la stessa clip già su YouTube/TikTok non riparte senza «di_nuovo» (YouTube i doppioni NON li blocca);
   - il 409 «stesso contenuto nelle 24 ore» di Zernio detto in italiano.
   ========================================================================== */
import { MIN_ANTICIPO_MS, MAX_ANTICIPO_MS, RITENTA_MS, type Dipendenze } from "./logica.ts";
import { BASE_VIDEO } from "./reel.ts";

export const ZERNIO = "https://zernio.com/api/v1";
export const YT_TOKEN = "https://oauth2.googleapis.com/token";
export const YT_API = "https://www.googleapis.com/youtube/v3";
export const YT_UPLOAD = "https://www.googleapis.com/upload/youtube/v3/videos";
export const PIATT_VIDEO = ["tiktok", "youtube"];
export const MODI_TIKTOK = ["bozza", "diretto"];
export const VISIBILITA_YT = ["public", "unlisted", "private"];
export const BUDGET_MS = 120e3;            // la funzione ha 150 s in tutto: si lascia margine
export const SEGUI_TIKTOK_MS = 50e3;       // quanto si aspetta che TikTok confermi (misurato: ~1 min)
export const MAX_BYTE = 1024 * 1024 * 1024;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PERCORSO_OK = /^clip\/[\w.\-]+\/[\w.\-]+\.(mp4|jpg)$/;

export type DipVideo = {
  clip: (id: number) => Promise<any>;
  /* v13: le righe video GIÀ fatte su questa clip (per non caricarla due volte: YouTube i doppioni non li blocca) */
  uscite: (clipId: number) => Promise<any[]>;
  zernioKey: string | null;
  yt: { id: string | null; segreto: string | null; refresh: string | null };
};
export class ErroreVideo extends Error {
  passeggero: boolean; incerto: boolean; http: number;
  constructor(msg: string, passeggero = false, incerto = false, http = 0) { super(msg); this.passeggero = passeggero; this.incerto = incerto; this.http = http; }
}
const adesso = (d: Dipendenze) => (d.ora ? d.ora() : Date.now());
const iso = (d: Dipendenze, ms?: number) => new Date(ms ?? adesso(d)).toISOString();
const attesa = (d: Dipendenze) => d.attendi || ((ms: number) => new Promise((r) => setTimeout(r, ms)));
const urlDi = (percorso: string) => BASE_VIDEO + percorso.split("/").map(encodeURIComponent).join("/");
const roma = (ms: number) => new Date(ms).toLocaleString("it-IT", { timeZone: "Europe/Rome", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const NOME = (p: string) => (p === "tiktok" ? "TikTok" : "YouTube");
const senzaAngoli = (s: string) => String(s || "").replace(/[<>]/g, "");      // YouTube rifiuta < e > in titolo e descrizione
const spiega = (e: any) => String(e?.message || e);
export const linkYouTube = (id: string, short: boolean) => (short ? `https://youtube.com/shorts/${id}` : `https://youtu.be/${id}`);
/* una clip è verticale come la riconosce il pannello (clip.js `verticale`) */
export const clipVerticale = (c: any) => (c?.altezza && c?.larghezza ? Number(c.altezza) > Number(c.larghezza) : ["verticale", "qualifica"].includes(c?.tipo));
/* v13: le righe di prima che hanno GIÀ messo (o stanno per mettere) questa clip su una piattaforma */
export function giaFatte(righe: any[], piatt: string): any[] {
  return (righe || []).filter((r) => r && !r.prova && r.stato !== "annullato" && (r.piattaforme || []).includes(piatt) && (
    piatt === "youtube" ? !!r.esiti?.youtube?.video_id || !!r.esiti?.youtube?.sessione || ["in_attesa", "in_invio", "incerto"].includes(r.stato)
                        : (!!r.esiti?.tiktok?.post_id && !["failed", "error"].includes(r.esiti.tiktok.status)) || ["in_attesa", "in_invio", "incerto"].includes(r.stato)));
}
const descriviGia = (righe: any[], piatt: string) => righe.map((r) =>
  `riga ${r.id}${piatt === "youtube" && r.esiti?.youtube?.link ? " " + r.esiti.youtube.link : ""}${r.esiti?.[piatt] ? "" : " (in coda)"}`).join(", ");

/* ------------------------------------------------------------ la clip */
export function clipUsabile(c: any): string | null {
  if (!c) return "clip non trovata";
  if (c.stato !== "online" || !c.percorso) return "la clip non è online (tolta dopo 14 giorni, o rimasta sul PC): rimandala con MANDA_CLIP_AL_PANNELLO.bat";
  if (!PERCORSO_OK.test(c.percorso) || !/\.mp4$/.test(c.percorso)) return "percorso della clip non valido";
  return null;
}
async function videoRaggiungibile(d: Dipendenze, url: string) {
  try {
    const h = await d.fetch(url, { method: "HEAD" });
    const tipo = String(h.headers?.get?.("content-type") || "");
    const n = Number(h.headers?.get?.("content-length") || 0);
    if (!h.ok) return { errore: `il video non è raggiungibile su GitHub Pages (HTTP ${h.status})`, passeggero: h.status >= 500 || h.status === 404 };
    if (!/video\/mp4/i.test(tipo)) return { errore: `GitHub Pages non lo serve come video (${tipo || "tipo sconosciuto"})`, passeggero: false };
    if (n > MAX_BYTE) return { errore: `video di ${(n / 1048576).toFixed(0)} MB: troppo grande`, passeggero: false };
    return { ok: true };
  } catch (e: any) { return { errore: `video non raggiungibile: ${spiega(e)}`, passeggero: true }; }
}

/* ------------------------------------------------------------ Zernio (TikTok) */
async function zernio(d: Dipendenze, dv: DipVideo, metodo: string, percorso: string, corpo?: any, extra: Record<string, string> = {}, timeoutMs = 25000) {
  if (!dv.zernioKey) throw new ErroreVideo("manca ZERNIO_API_KEY nei segreti della funzione (Supabase → Edge Functions → Secrets)");
  let r: any;
  try {
    r = await d.fetch(ZERNIO + percorso, {
      method: metodo, timeoutMs,
      headers: { Authorization: `Bearer ${dv.zernioKey}`, Accept: "application/json", ...(corpo ? { "Content-Type": "application/json" } : {}), ...extra },
      ...(corpo ? { body: JSON.stringify(corpo) } : {}),
    } as any);
  } catch (e: any) { throw new ErroreVideo(`Zernio non risponde (${spiega(e)})`, true); }
  let j: any = null; try { j = await r.json(); } catch { /* corpo non JSON */ }
  if (!r.ok) {
    const m = j?.error?.message || j?.message || j?.error || `HTTP ${r.status}`;
    if (r.status === 401) throw new ErroreVideo("Zernio rifiuta la chiave (401): rifalla su zernio.com e rimettila nei segreti (ZERNIO_API_KEY)", false, false, 401);
    // misurato il 20/10 (riga 25): «This exact content is already scheduled, publishing, or was posted to this account within the last 24 hours»
    if (r.status === 409 && /already|exact content/i.test(String(m)))
      throw new ErroreVideo("TikTok ha già ricevuto questa stessa clip nelle ultime 24 ore: Zernio non la rimanda, per non fare un doppione. Se era una bozza, è nella posta di TikTok", false, false, 409);
    throw new ErroreVideo(`Zernio ${r.status}: ${typeof m === "string" ? m : JSON.stringify(m)}`, r.status >= 500 || r.status === 429, false, r.status);
  }
  return j;
}
export async function accountTikTok(d: Dipendenze, dv: DipVideo) {
  const tutti = (await zernio(d, dv, "GET", "/accounts?platform=tiktok"))?.accounts || [];
  const giu = new Set(((await zernio(d, dv, "GET", "/accounts?platform=tiktok&status=disconnected"))?.accounts || []).map((a: any) => a._id));
  const sani = tutti.filter((a: any) => !giu.has(a._id));
  if (!sani.length) throw new ErroreVideo(giu.size ? "l'account TikTok risulta SCOLLEGATO su Zernio: ricollegalo da zernio.com (accetta tutti i permessi)"
    : "nessun account TikTok collegato su Zernio");
  if (sani.length > 1) throw new ErroreVideo(`su Zernio ci sono ${sani.length} account TikTok: ne serve uno solo (quello del DHN)`);
  return sani[0];
}
export async function privacyTikTok(d: Dipendenze, dv: DipVideo, accId: string) {
  const info = await zernio(d, dv, "GET", `/accounts/${encodeURIComponent(accId)}/tiktok/creator-info?mediaType=video`);
  const livelli = (info?.privacyLevels || info?.privacy_level_options || []).map((x: any) => (x && typeof x === "object" ? x.value : x)).filter((x: any) => typeof x === "string");
  if (!livelli.length) throw new ErroreVideo(`TikTok non dice con che visibilità si può pubblicare (creator-info: ${JSON.stringify(info).slice(0, 200)})`);
  return livelli.includes("PUBLIC_TO_EVERYONE") ? "PUBLIC_TO_EVERYONE" : livelli[0];
}
export function statoTikTok(post: any) {
  const p = (post?.platforms || []).find((x: any) => x?.platform === "tiktok") || {};
  const pid = p.platformSpecificData?.tiktokBusinessPublishId || null;
  return { status: p.status || post?.status || null, url: p.platformPostUrl || null, publish_id: pid,
           posta: typeof pid === "string" && /inbox/i.test(pid), errore: p.errorMessage || p.error || p.errorDetails || null };
}
async function seguiTikTok(d: Dipendenze, dv: DipVideo, postId: string, fineMs: number) {
  let s: any = { status: null };
  for (;;) {
    const j = await zernio(d, dv, "GET", `/posts/${encodeURIComponent(postId)}`);
    s = statoTikTok(j?.post || j);
    if (["published", "failed", "error"].includes(s.status) || adesso(d) >= fineMs) return s;
    await attesa(d)(5000);
  }
}
async function inviaTikTok(d: Dipendenze, dv: DipVideo, riga: any, url: string, salva: (e: any) => Promise<void>, fineMs: number) {
  const modo = riga.opzioni?.tiktok?.modo === "diretto" ? "diretto" : "bozza";
  let ex = riga.esiti?.tiktok || {};
  if (!ex.post_id) {
    if (riga.opzioni?.tiktok?.consenso !== true) throw new ErroreVideo("manca il consenso TikTok (la spunta «ho visto il video e acconsento»)");
    const acc = await accountTikTok(d, dv);
    const privacy = await privacyTikTok(d, dv, acc._id);
    const j = await zernio(d, dv, "POST", "/posts", {
      content: riga.didascalia || "",
      mediaItems: [{ type: "video", url }],
      platforms: [{ platform: "tiktok", accountId: acc._id }],
      tiktokSettings: { privacy_level: privacy, allow_comment: true, allow_duet: true, allow_stitch: true,
                        content_preview_confirmed: true, express_consent_given: true, draft: modo === "bozza" },
      publishNow: true,
    }, { "Idempotency-Key": `${riga.chiave}-tiktok` }, 60000);
    const post = j?.post || j;
    const pid = post?._id || j?.postId;
    if (!pid) throw new ErroreVideo("Zernio non ha restituito il numero del post: controlla su zernio.com PRIMA di riprovare", false, true);
    ex = { post_id: String(pid), account: acc.username || null, modo, privacy, mandato_il: iso(d), ...statoTikTok(post) };
    await salva(ex);
  }
  const s = await seguiTikTok(d, dv, ex.post_id, Math.min(fineMs, adesso(d) + SEGUI_TIKTOK_MS));
  ex = { ...ex, ...s, letto_il: iso(d) };
  await salva(ex);
  if (s.status === "failed" || s.status === "error") throw new ErroreVideo(`TikTok non l'ha preso: ${s.errore || s.status}`);
  /* v13 (prova del 20/10, riga 24): ricevuto ma NON confermato non è «uscito». Guasto di passaggio: il post resta
     su Zernio (post_id salvato), il giro dopo NON lo rimanda, rilegge soltanto lo stato. */
  if (s.status !== "published")
    throw new ErroreVideo(`mandato, ma TikTok non ha ancora confermato (stato «${s.status || "?"}» dopo ${SEGUI_TIKTOK_MS / 1000} s): lo ricontrollo senza rimandarlo`, true);
  if (modo === "bozza" && !s.posta)
    ex.avviso = "ATTENZIONE: chiesta come BOZZA ma TikTok non dice «posta in arrivo»: controlla sul profilo";
  return ex;
}

/* ------------------------------------------------------------ YouTube (nostro progetto Google) */
async function tokenYouTube(d: Dipendenze, dv: DipVideo) {
  const { id, segreto, refresh } = dv.yt || ({} as any);
  if (!id || !segreto || !refresh) throw new ErroreVideo("mancano i segreti YouTube della funzione (YOUTUBE_CLIENT_ID / YOUTUBE_CLIENT_SECRET / YOUTUBE_REFRESH_TOKEN)");
  let r: any;
  try {
    r = await d.fetch(YT_TOKEN, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: id, client_secret: segreto, refresh_token: refresh, grant_type: "refresh_token" }).toString() });
  } catch (e: any) { throw new ErroreVideo(`Google non risponde (${spiega(e)})`, true); }
  let j: any = null; try { j = await r.json(); } catch { /* */ }
  if (!r.ok || !j?.access_token) {
    if (j?.error === "invalid_grant") throw new ErroreVideo("il permesso YouTube non vale più (revocato o password cambiata): rifai il collegamento con strumenti\\video\\YOUTUBE_PROVA.bat e rimetti YOUTUBE_REFRESH_TOKEN nei segreti");
    throw new ErroreVideo(`Google non dà il token YouTube (HTTP ${r.status}: ${j?.error_description || j?.error || "?"})`, r.status >= 500);
  }
  return String(j.access_token);
}
function erroreYouTube(st: number, j: any): ErroreVideo {
  const er = j?.error || {}; const motivo = er.errors?.[0]?.reason || er.status || "";
  if (/quota/i.test(motivo)) return new ErroreVideo("quota YouTube del giorno finita (100 caricamenti): riprova domani", false, false, st);
  if (st === 401) return new ErroreVideo("YouTube rifiuta il token (401)", true, false, st);
  return new ErroreVideo(`YouTube ${st}${motivo ? " " + motivo : ""}: ${er.message || "nessun dettaglio"}`, st >= 500, false, st);
}
async function leggiJson(r: any) { try { return await r.json(); } catch { return null; } }
async function inviaYouTube(d: Dipendenze, dv: DipVideo, riga: any, url: string, salva: (e: any) => Promise<void>, fineMs: number) {
  let ex = riga.esiti?.youtube || {};
  if (ex.video_id) return ex;
  const o = riga.opzioni?.youtube || {};
  const tok = await tokenYouTube(d, dv);
  const auth = { Authorization: `Bearer ${tok}` };
  let byte: Uint8Array;
  try {
    const r = await d.fetch(url, { timeoutMs: 40000 } as any);
    if (!r.ok) throw new ErroreVideo(`video non scaricato da GitHub Pages (HTTP ${r.status})`, r.status >= 500 || r.status === 404);
    byte = new Uint8Array(await r.arrayBuffer());
  } catch (e: any) { if (e instanceof ErroreVideo) throw e; throw new ErroreVideo(`video non scaricato da GitHub Pages (${spiega(e)})`, true); }
  const N = byte.length;
  let sess: string | null = ex.sessione || null; let da = 0;
  const finito = async (j: any) => {
    if (!j?.id) throw new ErroreVideo("YouTube ha finito il caricamento ma non ha dato il numero del video: guarda su YouTube Studio PRIMA di riprovare", false, true);
    // v13: una verticale è uno Short e youtu.be apre SEMPRE il lettore normale (Fede, 20/10: «lo carica come video»)
    ex = { ...ex, video_id: String(j.id), link: linkYouTube(String(j.id), o.short === true), visibilita: j.status?.privacyStatus || o.visibilita || null,
           caricato_il: iso(d), byte: N, sessione: null };
    await salva(ex);
    return ex;
  };
  if (sess) {                                     // un tentativo di prima: a che punto è?
    let q: any = null;
    try { q = await d.fetch(sess, { method: "PUT", redirect: "manual", headers: { ...auth, "Content-Range": `bytes */${N}` }, timeoutMs: 20000 } as any); }
    catch (e: any) { throw new ErroreVideo(`YouTube non risponde (${spiega(e)})`, true); }
    if (q.status === 200 || q.status === 201) return finito(await leggiJson(q));
    if (q.status === 308) { const rg = q.headers?.get?.("range"); da = rg ? Number(String(rg).split("-")[1]) + 1 : 0; }
    else sess = null;                              // sessione scaduta (una settimana) o rifiutata: se ne apre una nuova
  }
  if (!sess) {
    const titolo = senzaAngoli(o.titolo || "").trim().slice(0, 100);
    const meta = { snippet: { title: titolo, description: senzaAngoli(riga.didascalia || "").slice(0, 4900), categoryId: "20",
                              defaultLanguage: "it", defaultAudioLanguage: "it" },
                   status: { privacyStatus: VISIBILITA_YT.includes(o.visibilita) ? o.visibilita : "unlisted", selfDeclaredMadeForKids: false, embeddable: true } };
    let i: any;
    try {
      i = await d.fetch(`${YT_UPLOAD}?uploadType=resumable&part=snippet,status`, { method: "POST", timeoutMs: 20000,
        headers: { ...auth, "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Length": String(N), "X-Upload-Content-Type": "video/mp4" },
        body: JSON.stringify(meta) } as any);
    } catch (e: any) { throw new ErroreVideo(`YouTube non risponde (${spiega(e)})`, true); }
    if (!i.ok) throw erroreYouTube(i.status, await leggiJson(i));
    sess = i.headers?.get?.("location") || null;
    if (!sess) throw new ErroreVideo("YouTube non ha aperto il caricamento (manca l'indirizzo della sessione)", true);
    ex = { ...ex, sessione: sess, aperta_il: iso(d) };
    await salva(ex);
    da = 0;
  }
  const resta = Math.max(15000, fineMs - adesso(d));
  let p: any;
  try {
    p = await d.fetch(sess, { method: "PUT", redirect: "manual", timeoutMs: resta,
      headers: { ...auth, "Content-Type": "video/mp4", "Content-Range": `bytes ${da}-${N - 1}/${N}` }, body: byte.subarray(da) } as any);
  } catch (e: any) { throw new ErroreVideo(`caricamento su YouTube interrotto (${spiega(e)}): al prossimo tentativo riprendo da dove si è fermato`, true); }
  if (p.status === 200 || p.status === 201) return finito(await leggiJson(p));
  if (p.status === 308) throw new ErroreVideo("YouTube ha preso solo una parte del video: riprendo al prossimo tentativo", true);
  throw erroreYouTube(p.status, await leggiJson(p));
}

/* ------------------------------------------------------------ l'invio di UNA riga (prenotata o subito) */
export async function inviaVideo(d: Dipendenze, dv: DipVideo, riga: any) {
  const url = riga.immagini?.[0]?.url;
  const fine = adesso(d) + BUDGET_MS;
  const esiti: any = { ...(riga.esiti || {}) };
  const salva = (p: string) => async (e: any) => { esiti[p] = e; riga.esiti = esiti; await d.db.aggiorna(riga.id, { esiti }); };
  const piatt: string[] = riga.piattaforme || [];
  const problemi: string[] = [], avvisi: string[] = [];
  let riusciti = 0, incerto = false, tuttiPasseggeri = true;
  // YouTube prima: ha bisogno di più tempo e non dipende da un'elaborazione esterna
  for (const p of ["youtube", "tiktok"].filter((x) => piatt.includes(x))) {
    try {
      const e: any = p === "youtube" ? await inviaYouTube(d, dv, riga, url, salva(p), fine) : await inviaTikTok(d, dv, riga, url, salva(p), fine);
      riusciti++;
      if (e.avviso) avvisi.push("TikTok: " + e.avviso);
    } catch (e: any) {
      problemi.push(`${NOME(p)}: ${spiega(e)}`);
      if (e?.incerto) incerto = true;
      if (!e?.passeggero) tuttiPasseggeri = false;
    }
  }
  const campi: any = {
    esiti,
    stato: riusciti === piatt.length ? "pubblicato" : incerto ? "incerto" : riusciti ? "parziale" : "errore",
    errore: problemi.length ? problemi.join(" · ") : null,
    nota: avvisi.length ? avvisi.join(" · ") : null,
    aggiornato_il: iso(d),
  };
  if (campi.stato === "pubblicato") campi.uscito_il = campi.aggiornato_il;
  // anche «parziale»: quello che è già uscito sta in `esiti` e non si rifà, si ritenta solo il resto
  return { campi, ritentabile: ["errore", "parziale"].includes(campi.stato) && tuttiPasseggeri && !incerto };
}

/* PROVA (solo superadmin): controlla chiavi, account e video senza pubblicare niente */
export async function provaVideo(d: Dipendenze, dv: DipVideo, riga: any) {
  const piatt: string[] = riga.piattaforme || [];
  const note: string[] = [], problemi: string[] = [];
  if (piatt.includes("youtube")) {
    try {
      const tok = await tokenYouTube(d, dv);
      const r = await d.fetch(`${YT_API}/channels?part=snippet&mine=true`, { headers: { Authorization: `Bearer ${tok}` } });
      const j = await leggiJson(r);
      if (!r.ok) throw erroreYouTube(r.status, j);
      note.push(`YouTube: token ok, canale «${j?.items?.[0]?.snippet?.title || "?"}»`);
    } catch (e: any) { problemi.push("YouTube: " + spiega(e)); }
  }
  if (piatt.includes("tiktok")) {
    try {
      const acc = await accountTikTok(d, dv);
      const privacy = await privacyTikTok(d, dv, acc._id);
      const j = await zernio(d, dv, "POST", "/posts", {
        content: riga.didascalia || "", mediaItems: [{ type: "video", url: riga.immagini?.[0]?.url }],
        platforms: [{ platform: "tiktok", accountId: acc._id }],
        tiktokSettings: { privacy_level: privacy, allow_comment: true, allow_duet: true, allow_stitch: true,
                          content_preview_confirmed: true, express_consent_given: true, draft: riga.opzioni?.tiktok?.modo !== "diretto" },
        publishNow: true, dryRun: true });
      if (j?.canPublish === false) throw new ErroreVideo(`Zernio dice che non si può: ${JSON.stringify(j?.tiktok || j).slice(0, 300)}`);
      note.push(`TikTok: account @${acc.username || "?"} collegato, ${privacy}, controllo a vuoto ok`);
    } catch (e: any) { problemi.push("TikTok: " + spiega(e)); }
  }
  return problemi.length
    ? { stato: "errore", errore: `PROVA non riuscita — ${problemi.join(" · ")}`, nota: ["PROVA: niente pubblicato", ...note].join(" · "), aggiornato_il: iso(d) }
    : { stato: "pubblicato", uscito_il: iso(d), errore: null, nota: ["PROVA: niente pubblicato", ...note].join(" · "), aggiornato_il: iso(d) };
}

/* ------------------------------------------------------------ «Programma» / «Pubblica ora» dal pannello */
export function controllaVideo(corpo: any, utente: { ruolo?: string }, ora: number) {
  const errori: string[] = [];
  const piatt: string[] = Array.isArray(corpo?.piattaforme) ? [...new Set(corpo.piattaforme.map(String))] as string[] : [];
  const testo = String(corpo?.didascalia ?? "");
  const o = corpo?.opzioni || {};
  if (!UUID.test(String(corpo?.chiave || ""))) errori.push("chiave mancante o non valida");
  if (!Number.isInteger(Number(corpo?.clip_id)) || Number(corpo?.clip_id) <= 0) errori.push("clip non valida");
  if (!piatt.length || piatt.some((p) => !PIATT_VIDEO.includes(p))) errori.push("scegliere TikTok e/o YouTube");
  if (piatt.includes("tiktok")) {
    if ([...testo].length > 2200) errori.push(`testo di ${[...testo].length} caratteri (TikTok: massimo 2200)`);
    if (!MODI_TIKTOK.includes(o?.tiktok?.modo)) errori.push("TikTok: scegliere bozza o diretto");
    if (o?.tiktok?.consenso !== true) errori.push("TikTok: spunta «ho visto il video e acconsento a pubblicarlo» (lo chiede TikTok)");
  }
  if (piatt.includes("youtube")) {
    const t = senzaAngoli(o?.youtube?.titolo || "").trim();
    if (!t) errori.push("YouTube: titolo vuoto");
    if ([...t].length > 100) errori.push(`YouTube: titolo di ${[...t].length} caratteri (massimo 100)`);
    if (new TextEncoder().encode(senzaAngoli(testo)).length > 4900) errori.push("YouTube: descrizione troppo lunga (massimo 5000 byte)");
    if (!VISIBILITA_YT.includes(o?.youtube?.visibilita)) errori.push("YouTube: scegliere la visibilità (pubblico, non in elenco, privato)");
  }
  if (corpo?.prova === true && utente.ruolo !== "superadmin") errori.push("la prova è riservata al superadmin");
  if (corpo?.di_nuovo != null && (!Array.isArray(corpo.di_nuovo) || corpo.di_nuovo.some((p: any) => !PIATT_VIDEO.includes(p)))) errori.push("di_nuovo non valido");
  let quando: number | null = null;
  if (corpo?.quando != null && corpo?.quando !== "") {
    quando = Date.parse(String(corpo.quando));
    if (!Number.isFinite(quando)) errori.push("ora di uscita non valida");
    else {
      quando = Math.floor(quando / 60e3) * 60e3;
      if (quando < ora + MIN_ANTICIPO_MS) errori.push("l'ora di uscita deve essere almeno fra 2 minuti");
      if (quando > ora + MAX_ANTICIPO_MS) errori.push("si programma al massimo a 60 giorni");
    }
  }
  return { errori, piatt, testo, quando };
}

export async function pubblicaVideo(d: Dipendenze, dv: DipVideo, corpo: any, utente: { id: string; email: string; ruolo?: string }) {
  const { errori, piatt, testo, quando } = controllaVideo(corpo, utente, adesso(d));
  if (piatt.includes("tiktok") && !dv.zernioKey) errori.push("manca ZERNIO_API_KEY nei segreti della funzione");
  if (piatt.includes("youtube") && !(dv.yt?.id && dv.yt?.segreto && dv.yt?.refresh)) errori.push("mancano i segreti YouTube della funzione");
  if (errori.length) return { http: 400, esito: { errore: errori.join(" · ") } };
  const chiave = String(corpo.chiave), prova = corpo?.prova === true;

  const prima = await d.db.perChiave(chiave);
  if (prima) return { http: 200, esito: { ripetuta: true, post: prima } };

  const clip = await dv.clip(Number(corpo.clip_id));
  const no = clipUsabile(clip);
  if (no) return { http: 409, esito: { errore: no } };
  if (piatt.includes("tiktok") && clip.durata_s != null && (clip.durata_s < 3 || clip.durata_s > 600))
    return { http: 409, esito: { errore: `TikTok accetta video da 3 s a 10 minuti (questo: ${Math.round(clip.durata_s)} s)` } };
  /* v13: la stessa clip già su YouTube/TikTok si rimanda solo se l'admin l'ha confermato apposta (di_nuovo) */
  if (!prova) {
    const prime = await dv.uscite(clip.id);
    const ancora: string[] = Array.isArray(corpo.di_nuovo) ? corpo.di_nuovo : [];
    const gia = piatt.map((p) => ({ p, righe: giaFatte(prime, p) })).filter((x) => x.righe.length && !ancora.includes(x.p));
    if (gia.length) return { http: 409, esito: { doppione: gia.map((x) => x.p), errore: gia.map((x) =>
      `questa clip è già su ${NOME(x.p)} (${descriviGia(x.righe, x.p)}): per mandarla un'altra volta conferma «sì, di nuovo»`).join(" · ") } };
  }
  const url = urlDi(clip.percorso);
  const v = await videoRaggiungibile(d, url);
  if (!v.ok) return { http: 502, esito: { errore: v.errore } };

  const o = corpo.opzioni || {};
  const opzioni: any = {};
  if (piatt.includes("tiktok")) opzioni.tiktok = { modo: o.tiktok.modo, consenso: true, consenso_da: utente.email, consenso_il: iso(d) };
  if (piatt.includes("youtube")) opzioni.youtube = { titolo: senzaAngoli(o.youtube.titolo).trim(), visibilita: o.youtube.visibilita, short: clipVerticale(clip) };
  const ins = await d.db.inserisci({
    chiave, creato_da: utente.id, creato_da_email: utente.email, gara_id: clip.gara_id ?? 0,
    immagini: [{ file: clip.file, url, copertina: clip.copertina ? urlDi(clip.copertina) : null, copertina_ms: clip.copertina_ms ?? null,
                 durata_s: clip.durata_s ?? null, titolo: clip.titolo || clip.file, codice: "VIDEO" }],
    versione_grafica: clip.impronta || `clip ${clip.id}`, impronta_dati: null, didascalia: testo, link_sito: false,
    piattaforme: piatt, account: null, formato: "video", clip_id: clip.id, prova, opzioni, esiti: {},
    ...(quando ? { stato: "in_attesa", programmato_per: iso(d, quando), prossimo_tentativo: null, tentativi: 0 }
               : { stato: "in_invio", tentativi: 1 }),
  });
  if (ins.doppia) return { http: 200, esito: { ripetuta: true, post: await d.db.perChiave(chiave) } };
  if (!ins.riga) return { http: 500, esito: { errore: `riga non scritta: ${ins.errore}` } };
  if (quando) return { http: 200, esito: { programmato: true, post: ins.riga } };

  let campi: any;
  if (prova) campi = await provaVideo(d, dv, ins.riga);
  else {
    const x = await inviaVideo(d, dv, ins.riga);
    campi = x.campi;
    // un guasto di passaggio: si rimette in coda da sola fra 15 minuti (il trigger arma la sveglia), solo per quello che manca
    if (x.ritentabile) campi = { ...campi, stato: "in_attesa", programmato_per: iso(d, adesso(d) + RITENTA_MS), prossimo_tentativo: null,
                                 errore: `${campi.errore} (riprovo da solo fra 15 minuti)` };
  }
  await d.db.aggiorna(ins.riga.id, campi);
  return { http: 200, esito: { post: { ...ins.riga, ...campi } } };
}

/* ------------------------------------------------------------ la sveglia (riga già prenotata «in_invio») */
export async function scattaVideo(d: Dipendenze, dv: DipVideo, riga: any,
  chiudi: (campi: any, avviso: string | null) => Promise<any>, riprova: (errore: string) => Promise<any>) {
  const quandoT = roma(riga.programmato_per ? Date.parse(riga.programmato_per) : adesso(d));
  const dove = (riga.piattaforme || []).map(NOME).join(" + ");
  const clip = await dv.clip(riga.clip_id);
  const no = clipUsabile(clip);
  if (no) return chiudi({ stato: "errore", errore: no }, `Il video ${dove} delle ${quandoT} NON uscirà: ${no}`);
  const v = await videoRaggiungibile(d, riga.immagini?.[0]?.url);
  if (!v.ok) return v.passeggero ? riprova(v.errore!) : chiudi({ stato: "errore", errore: v.errore }, `Il video ${dove} delle ${quandoT} NON uscirà: ${v.errore}`);
  if (riga.prova) return chiudi(await provaVideo(d, dv, riga), null);
  const { campi, ritentabile } = await inviaVideo(d, dv, riga);
  if (campi.stato === "pubblicato") return chiudi(campi, campi.nota && /ATTENZIONE/.test(campi.nota) ? `Video ${dove}: ${campi.nota}` : null);
  if (ritentabile) { await d.db.aggiorna(riga.id, { esiti: campi.esiti }); return riprova(campi.errore); }
  return chiudi(campi, campi.stato === "incerto"
    ? `Video ${dove} INCERTO: controlla sull'app se è uscito PRIMA di riprovare. ${campi.errore}`
    : campi.stato === "parziale" ? `Video uscito SOLO IN PARTE: ${campi.errore}`
    : `Il video ${dove} programmato NON è uscito: ${campi.errore}`);
}

/* ------------------------------------------------------------ «Riconferma» di un video fermo */
export async function riconfermaVideo(d: Dipendenze, dv: DipVideo, riga: any, corpo: any, utente: { id: string; email: string; ruolo: string }) {
  const quando = Math.floor(Date.parse(String(corpo?.quando || "")) / 60e3) * 60e3;
  if (!Number.isFinite(quando) || quando < adesso(d) + MIN_ANTICIPO_MS) return { http: 400, esito: { errore: "l'ora deve essere almeno fra 2 minuti" } };
  const clip = await dv.clip(riga.clip_id);
  const no = clipUsabile(clip);
  if (no) return { http: 409, esito: { errore: no } };
  // gli esiti restano: una piattaforma già uscita NON si rifà
  const campi = { stato: "in_attesa", programmato_per: iso(d, quando), prossimo_tentativo: null, tentativi: 0,
                  errore: null, nota: `riconfermato da ${utente.email}`, aggiornato_il: iso(d) };
  if (!(await d.db.aggiornaSe!(riga.id, ["da_ricontrollare", "errore", "parziale"], campi)))
    return { http: 409, esito: { errore: "il video è cambiato mentre lo riconfermavi (annullato da un altro admin?): ricarica" } };
  return { http: 200, esito: { post: { ...riga, ...campi } } };
}

/* ------------------------------------------------------------ per il pannello */
/* stato dei collegamenti (aprendo la finestra «Video»): 2-4 chiamate, solo quando serve */
export async function statoVideo(d: Dipendenze, dv: DipVideo) {
  const out: any = { tiktok: { chiave: !!dv.zernioKey }, youtube: { chiave: !!(dv.yt?.id && dv.yt?.segreto && dv.yt?.refresh) } };
  if (out.tiktok.chiave) {
    try { const a = await accountTikTok(d, dv); out.tiktok.account = a.username || a.displayName || a._id; out.tiktok.ok = true; }
    catch (e: any) { out.tiktok.ok = false; out.tiktok.errore = spiega(e); }
  }
  if (out.youtube.chiave) {
    try {
      const tok = await tokenYouTube(d, dv);
      const r = await d.fetch(`${YT_API}/channels?part=snippet&mine=true`, { headers: { Authorization: `Bearer ${tok}` } });
      const j = await leggiJson(r);
      if (!r.ok) throw erroreYouTube(r.status, j);
      out.youtube.canale = j?.items?.[0]?.snippet?.title || null; out.youtube.ok = true;
    } catch (e: any) { out.youtube.ok = false; out.youtube.errore = spiega(e); }
  }
  return out;
}
/* «↻ controlla TikTok»: rilegge su Zernio lo stato di un video già mandato */
export async function aggiornaTikTok(d: Dipendenze, dv: DipVideo, riga: any) {
  const ex = riga?.esiti?.tiktok;
  if (!ex?.post_id) return { http: 409, esito: { errore: "questo video non è ancora stato mandato a TikTok" } };
  try {
    const j = await zernio(d, dv, "GET", `/posts/${encodeURIComponent(ex.post_id)}`);
    const esiti = { ...(riga.esiti || {}), tiktok: { ...ex, ...statoTikTok(j?.post || j), letto_il: iso(d) } };
    await d.db.aggiorna(riga.id, { esiti, aggiornato_il: iso(d) });
    /* v13: TikTok ha confermato e il resto era già uscito → la riga è «pubblicato» (e la sveglia di ricontrollo, se c'era, non riparte) */
    const tutto = (riga.piattaforme || []).every((p: string) => p === "tiktok" ? esiti.tiktok.status === "published" : !!esiti.youtube?.video_id);
    if (tutto && riga.stato !== "pubblicato") {
      const campi: any = { stato: "pubblicato", uscito_il: iso(d), errore: null, prossimo_tentativo: null, aggiornato_il: iso(d),
        nota: riga.opzioni?.tiktok?.modo !== "diretto" && !esiti.tiktok.posta ? "TikTok: ATTENZIONE: chiesta come BOZZA ma TikTok non dice «posta in arrivo»: controlla sul profilo" : null };
      if (await d.db.aggiornaSe!(riga.id, ["in_attesa", "parziale", "errore"], campi)) return { http: 200, esito: { post: { ...riga, esiti, ...campi } } };
    }
    return { http: 200, esito: { post: { ...riga, esiti } } };
  } catch (e: any) { return { http: 502, esito: { errore: spiega(e) } }; }
}

export function creaVideo(d: Dipendenze, dv: DipVideo) {
  return {
    pubblica: (corpo: any, utente: any) => pubblicaVideo(d, dv, corpo, utente),
    scatta: (riga: any, chiudi: any, riprova: any) => scattaVideo(d, dv, riga, chiudi, riprova),
    riconferma: (riga: any, corpo: any, utente: any) => riconfermaVideo(d, dv, riga, corpo, utente),
    stato: () => statoVideo(d, dv),
    aggiornaTikTok: (riga: any) => aggiornaTikTok(d, dv, riga),
  };
}
