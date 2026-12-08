/* Banco C4 — i REEL (reel.ts) dentro la logica VERA dei post (logica.ts v10).
   GitHub Pages, Meta e database FINTI, ora finta.
   node --experimental-strip-types banco_reel.mjs */
const L = await import("../../funzione/logica.ts");
const R = await import("../../funzione/reel.ts");
let ok = 0, no = 0;
const prova = (nome, c, extra = "") => { if (c) { ok++; console.log("  ok  " + nome); } else { no++; console.log("  NO  " + nome + (extra ? " → " + JSON.stringify(extra).slice(0, 400) : "")); } };

/* ---------------- le clip (= clip_social) */
const CLIP = {
  1: { id: 1, stato: "online", percorso: "clip/UFFICIALE_R09_raw_capture_20261005_214500/03_nuovo_leader_2700_verticale.mp4", file: "03_nuovo_leader_2700_verticale.mp4",
       copertina: "clip/UFFICIALE_R09_raw_capture_20261005_214500/03_nuovo_leader_2700_verticale.jpg", copertina_ms: 800, durata_s: 27.4,
       gara_id: 208, impronta: "abc123", titolo: "R9 Spa · GUASTELLA PRENDE IL COMANDO", controlli: { reel_ok: true, problemi: [] } },
  2: { id: 2, stato: "tolta", percorso: "clip/X/vecchia.mp4", file: "vecchia.mp4", gara_id: 200, controlli: { reel_ok: true } },
  3: { id: 3, stato: "online", percorso: "clip/X/oriz.mp4", file: "oriz.mp4", gara_id: 208, controlli: { reel_ok: false, problemi: ["1280x720 non e' 9:16"] } },
  4: { id: 4, stato: "online", percorso: "clip/X/sparita.mp4", file: "sparita.mp4", gara_id: 208, controlli: { reel_ok: true } },
  5: { id: 5, stato: "online", percorso: "clip/X/nojekyll.mp4", file: "nojekyll.mp4", gara_id: null, controlli: { reel_ok: true } },
};
/* ---------------- GitHub Pages finto */
const PAGES = { "/dhn-video/clip/UFFICIALE_R09_raw_capture_20261005_214500/03_nuovo_leader_2700_verticale.mp4": ["video/mp4", 17700000],
                "/dhn-video/clip/X/oriz.mp4": ["video/mp4", 9000000], "/dhn-video/clip/X/nojekyll.mp4": ["text/html", 100] };
let pagesGiu = false;

/* ---------------- Meta finto */
let tokenOk = true, igStati = [], igErrore = null, fbRupload = 200, fbStart = true;
const CH = [];
let nC = 0, nM = 0;
const r = (b, s = 200, h = {}) => ({ ok: s < 400, status: s, headers: { get: (k) => h[k.toLowerCase()] ?? null }, json: async () => b });
const FETCH = async (url, init = {}) => {
  const u = new URL(url), metodo = init.method || "GET";
  if (u.host === "fedecacciaf1.github.io") {
    if (pagesGiu) throw new Error("ECONNRESET");
    const p = PAGES[u.pathname];
    return p ? r(null, 200, { "content-type": p[0], "content-length": String(p[1]) }) : r(null, 404, { "content-type": "text/html" });
  }
  const corpo = Object.fromEntries(new URLSearchParams(init.body || u.search));
  CH.push({ metodo, path: u.pathname, corpo, host: u.host, headers: init.headers || {} });
  if (u.host === "rupload.facebook.com") {
    if (init.headers?.Authorization !== "OAuth TOKEN" || !init.headers?.file_url) return r({ error: { message: "intestazioni sbagliate" } }, 400);
    return fbRupload === 200 ? r({ success: true }) : r({ error: { message: "rupload giù" } }, fbRupload);
  }
  if (!tokenOk) return r({ error: { code: 190, message: "token scaduto" } }, 400);
  const path = u.pathname.replace("/v25.0/", "");
  if (path === "me") return r({ id: "PAG1", name: "DHN Multiverse" });
  if (path === "PAG1") return r({ instagram_business_account: { id: "IG1", username: "dhnmultiverse" } });
  if (path === "IG1/content_publishing_limit") return r({ data: [{ quota_usage: 3, config: { quota_total: 100 } }] });
  if (path === "IG1/media" && metodo === "POST") {
    if (corpo.media_type !== "REELS" || !corpo.video_url) return r({ error: { code: 100, message: "manca REELS/video_url" } }, 400);
    nC++; return r({ id: "CONT" + nC });
  }
  if (/^CONT\d+$/.test(path)) {
    if (igErrore) return r({ status_code: "ERROR", status: igErrore });
    return r({ status_code: igStati.length ? igStati.shift() : "FINISHED" });
  }
  if (path === "IG1/media_publish") { nM++; return r({ id: "MEDIA" + nM }); }
  if (/^MEDIA\d+$/.test(path)) return r({ permalink: "https://www.instagram.com/reel/XYZ/" });
  if (path === "PAG1/video_reels") {
    if (corpo.upload_phase === "start") return fbStart ? r({ video_id: "VID1", upload_url: "https://rupload.facebook.com/video-upload/v25.0/VID1" }) : r({ error: { code: 200, message: "permesso" } }, 400);
    if (corpo.upload_phase === "finish") return corpo.video_state === "PUBLISHED" && corpo.video_id === "VID1" ? r({ success: true }) : r({ error: { code: 100, message: "finish sbagliato" } }, 400);
  }
  if (path === "VID1") return r({ permalink_url: "/reel/VID1" });
  return r({ error: { code: 1, message: "chiamata inattesa " + metodo + " " + path } }, 400);
};

/* ---------------- database finto (le stesse regole di social_prenota) */
let ora = Date.parse("2026-10-07T16:00:00Z");
const POST = []; let pid = 500; const AVVISI = [];
const db = {
  async inserisci(riga) { if (POST.some((p) => p.chiave === riga.chiave)) return { doppia: true };
    const x = { id: ++pid, tentativi: 0, ig_container: null, prossimo_tentativo: null, programmato_per: null, ...structuredClone(riga) }; POST.push(x); return { riga: structuredClone(x) }; },
  async perChiave(k) { const x = POST.find((p) => p.chiave === k); return x ? structuredClone(x) : null; },
  async perId(id) { const x = POST.find((p) => p.id === id); return x ? structuredClone(x) : null; },
  async aggiorna(id, c) { Object.assign(POST.find((p) => p.id === id), structuredClone(c)); },
  async aggiornaSe(id, stati, c) { const x = POST.find((p) => p.id === id); if (!x || !stati.includes(x.stato)) return false; Object.assign(x, structuredClone(c)); return true; },
  async prenota(id) {
    const x = POST.find((p) => p.id === id);
    if (!x || x.stato !== "in_attesa") return { esito: "niente" };
    if (Date.parse(x.prossimo_tentativo || x.programmato_per) > ora + 60e3) return { esito: "niente" };
    x.stato = "in_invio"; x.tentativi++; return { esito: "prenotato", post: structuredClone(x) };
  },
  async avvisa(id, t) { AVVISI.push({ id, t }); },
};
const d = { fetch: FETCH, token: "TOKEN", db, ora: () => ora, attendi: async (ms) => { ora += ms; } };
d.reel = R.creaReel(d, { clip: async (id) => CLIP[id] ? structuredClone(CLIP[id]) : null });
const ADMIN = { id: "u1", email: "fede@x", ruolo: "superadmin" }, ALTRO = { id: "u2", email: "cava@x", ruolo: "admin" };
const uuid = () => crypto.randomUUID();
const base = (x = {}) => ({ azione: "pubblica", formato: "reel", chiave: uuid(), clip_id: 1, didascalia: "GUASTELLA PRENDE IL COMANDO\n\nChi lo ferma? 👇\n\n#DHN #F126", piattaforme: ["instagram", "facebook"], ...x });
const T = (min) => new Date(ora + min * 60e3).toISOString();
const meta = () => CH.filter((c) => c.host !== "fedecacciaf1.github.io").map((c) => `${c.metodo} ${c.host === "rupload.facebook.com" ? "rupload " : ""}${c.path.replace(/^\/(video-upload\/)?v25\.0\//, "")}${c.corpo.upload_phase ? ":" + c.corpo.upload_phase : ""}`);

console.log("\n— richieste rifiutate");
for (const [nome, corpo, http, re_] of [
  ["clip tolta", base({ clip_id: 2, quando: T(60) }), 409, /non è online/],
  ["clip orizzontale (controlli Reel non passati)", base({ clip_id: 3, quando: T(60) }), 409, /9:16/],
  ["video sparito da Pages", base({ clip_id: 4, quando: T(60) }), 502, /HTTP 404/],
  ["Pages lo serve come html", base({ clip_id: 5, quando: T(60) }), 502, /non lo serve come video/],
  ["didascalia vuota", base({ didascalia: "  ", quando: T(60) }), 400, /didascalia vuota/],
  ["piattaforma TikTok", base({ piattaforme: ["tiktok"], quando: T(60) }), 400, /Instagram e\/o Facebook/],
  ["ora fra 1 minuto", base({ quando: T(1) }), 400, /almeno fra 2 minuti/],
  ["prova da un admin non superadmin", base({ prova: true }), 400, /superadmin/],
  ["chiave non valida", base({ chiave: "x", quando: T(60) }), 400, /chiave/],
]) {
  const n0 = POST.length;
  const x = await L.pubblicaOra(d, corpo, nome.includes("non superadmin") ? ALTRO : ADMIN);
  prova(nome + ` → ${http}`, x.http === http && re_.test(x.esito.errore || "") && POST.length === n0, x);
}

console.log("\n— programmato alle T: si prepara a T−15′, esce a T");
CH.length = 0;
const c1 = base({ quando: T(60) });
const p1 = await L.pubblicaOra(d, c1, ADMIN);
const r1 = POST.find((p) => p.chiave === c1.chiave);
prova("riga scritta in coda, formato reel, clip legata", p1.http === 200 && p1.esito.programmato && r1.stato === "in_attesa" && r1.formato === "reel" && r1.clip_id === 1, p1);
prova("ora di uscita T e preparazione T−15′", r1.programmato_per === T(60) && r1.prossimo_tentativo === T(45), r1);
prova("l'indirizzo del video l'ha fatto la funzione (dal percorso della clip), non il browser",
  r1.immagini[0].url === "https://fedecacciaf1.github.io/dhn-video/" + CLIP[1].percorso && r1.immagini[0].copertina_ms === 800);
prova("programmare non tocca Instagram (solo la lettura dell'account)", !meta().some((m) => m.startsWith("POST")), meta());
const p1b = await L.pubblicaOra(d, c1, ADMIN);
prova("stesso clic due volte = la stessa riga", p1b.esito.ripetuta && POST.filter((p) => p.chiave === c1.chiave).length === 1);

ora += 30 * 60e3;   // T−30′: niente
let s = await L.scatta(d, r1.id);
prova("a T−30′ la sveglia non prende niente", s.esiti[0].esito === "niente", s);
ora += 15 * 60e3;   // T−15′
CH.length = 0; igStati = ["IN_PROGRESS", "IN_PROGRESS", "FINISHED"];
s = await L.scatta(d, r1.id);
prova("a T−15′: preparato", s.esiti[0].esito === "preparato", s);
prova("…contenitore REELS con video_url, share_to_feed e thumb_offset", CH.some((c) => c.path.endsWith("IG1/media") && c.corpo.media_type === "REELS" && c.corpo.share_to_feed === "true" && c.corpo.thumb_offset === "800"));
prova("…la didascalia di Instagram ha il «link in bio»", CH.find((c) => c.path.endsWith("IG1/media")).corpo.caption.includes("link in bio"));
prova("…NIENTE pubblicato, niente Facebook", !meta().some((m) => /media_publish|video_reels/.test(m)), meta());
prova("…torna in coda per le T, contenitore salvato, tentativi come prima", r1.stato === "in_attesa" && r1.prossimo_tentativo === null && r1.ig_container === "CONT1" && r1.tentativi === 0, r1);
ora = Date.parse(r1.programmato_per);
CH.length = 0;
s = await L.scatta(d, r1.id);
prova("alle T: pubblicato", s.esiti[0].esito === "pubblicato" && r1.stato === "pubblicato", { s, r1 });
prova("…Instagram usa il contenitore preparato (nessun contenitore nuovo)", !CH.some((c) => c.metodo === "POST" && c.path.endsWith("IG1/media")) && CH.some((c) => c.path.endsWith("media_publish") && c.corpo.creation_id === "CONT1"), meta());
prova("…Facebook: start → rupload con file_url → finish PUBLISHED", JSON.stringify(meta().filter((m) => /video_reels|VID1/.test(m) && !m.startsWith("GET"))) === JSON.stringify(["POST PAG1/video_reels:start", "POST rupload VID1", "POST PAG1/video_reels:finish"]), meta());
prova("…rupload ha file_url = il video su Pages", CH.find((c) => c.host === "rupload.facebook.com").headers.file_url === r1.immagini[0].url);
prova("…descrizione Facebook col link cliccabile", CH.find((c) => c.corpo.upload_phase === "finish").corpo.description.includes("https://dhn-multiverse.com"));
prova("…link dei due post salvati", r1.ig_permalink === "https://www.instagram.com/reel/XYZ/" && r1.fb_permalink === "https://www.facebook.com/reel/VID1" && r1.uscito_il, r1);
s = await L.scatta(d, r1.id);
prova("una seconda sveglia non lo ripubblica", s.esiti[0].esito === "niente" && nM === 1);

console.log("\n— preparazione che va male per un motivo vero → ferma e avvisa subito");
const c2 = base({ quando: T(60) }); await L.pubblicaOra(d, c2, ADMIN);
const r2 = POST.find((p) => p.chiave === c2.chiave);
ora += 45 * 60e3; igErrore = "ERROR: The video format is not supported";
s = await L.scatta(d, r2.id); igErrore = null; console.log("    (sveglia:", JSON.stringify(s), ")");
prova("stato errore con il perché", r2.stato === "errore" && /preparazione/.test(r2.errore), r2);
prova("avviso su Discord che il Reel NON uscirà, con l'ora", AVVISI.some((a) => a.id === r2.id && /NON uscirà/.test(a.t)), AVVISI);
const rc = await L.riconferma(d, { id: r2.id, versione: "x", quando: T(30) }, ADMIN);
prova("Riconferma di un Reel fermo: torna in coda con preparazione a T−15′", rc.http === 200 && r2.stato === "in_attesa" && r2.prossimo_tentativo === T(15) && r2.ig_container === null, { rc, r2 });

console.log("\n— Instagram lento alle T → riprova fra 15 minuti, contenitore tenuto");
const c3 = base({ quando: T(3), piattaforme: ["instagram"] }); await L.pubblicaOra(d, c3, ADMIN);
const r3 = POST.find((p) => p.chiave === c3.chiave);
prova("a 3 minuti: niente preparazione (non c'è tempo), esce alle T", r3.prossimo_tentativo === null);
ora += 3 * 60e3; igStati = Array(60).fill("IN_PROGRESS");
s = await L.scatta(d, r3.id);
prova("in coda di nuovo, fra 15 minuti, contenitore salvato", r3.stato === "in_attesa" && Date.parse(r3.prossimo_tentativo) === ora + 15 * 60e3 && r3.ig_container, r3);
igStati = []; ora += 15 * 60e3; const nC0 = nC;
s = await L.scatta(d, r3.id);
prova("al secondo giro esce, senza contenitore nuovo", r3.stato === "pubblicato" && nC === nC0, r3);

console.log("\n— Facebook giù, Instagram ok → parziale e avviso");
const c4 = base({ quando: T(3) }); await L.pubblicaOra(d, c4, ADMIN);
const r4 = POST.find((p) => p.chiave === c4.chiave);
ora += 3 * 60e3; fbRupload = 500;
s = await L.scatta(d, r4.id); fbRupload = 200;
prova("stato parziale, Instagram uscito", r4.stato === "parziale" && r4.ig_permalink && /Facebook/.test(r4.errore), r4);
prova("avviso «solo in parte»", AVVISI.some((a) => a.id === r4.id && /SOLO IN PARTE/.test(a.t)));

console.log("\n— PROVA (superadmin): Meta prepara, niente pubblicato");
CH.length = 0; const nM0 = nM;
const c5 = base({ prova: true });
const p5 = await L.pubblicaOra(d, c5, ADMIN);
const r5 = POST.find((p) => p.chiave === c5.chiave);
prova("contenitore FINISHED, nessun media_publish, nessun Facebook", r5.prova && r5.ig_container && nM === nM0 && !meta().some((m) => /video_reels/.test(m)), { r5, m: meta() });
prova("nota che lo dice", /PROVA: Instagram ha preso il video da GitHub Pages/.test(r5.nota) && /NON pubblicato/.test(r5.nota), r5.nota);

console.log("\n— Pubblica ora (senza ora): esce subito");
const c6 = base({});
const p6 = await L.pubblicaOra(d, c6, ADMIN);
prova("pubblicato in una chiamata", p6.http === 200 && p6.esito.post.stato === "pubblicato", p6);

console.log("\n— clip tolta dopo la programmazione");
const c7 = base({ quando: T(60) }); await L.pubblicaOra(d, c7, ADMIN);
const r7 = POST.find((p) => p.chiave === c7.chiave);
CLIP[1].stato = "tolta"; ora += 45 * 60e3;
s = await L.scatta(d, r7.id); CLIP[1].stato = "online";
prova("errore + avviso, niente a Meta", r7.stato === "errore" && /non è online/.test(r7.errore) && AVVISI.some((a) => a.id === r7.id), r7);

console.log("\n— token scaduto alle T");
const c8 = base({ quando: T(3) }); await L.pubblicaOra(d, c8, ADMIN);
const r8 = POST.find((p) => p.chiave === c8.chiave);
ora += 3 * 60e3; tokenOk = false;
s = await L.scatta(d, r8.id); tokenOk = true;
prova("errore 190 spiegato, si ferma", r8.stato === "errore" && /190/.test(r8.errore), r8);

console.log("\n— i post normali non passano dai Reel");
prova("formato post senza manifesto → l'errore di sempre (non quello dei Reel)",
  /manifesto|GitHub/.test((await L.pubblicaOra(d, { chiave: uuid(), gara_id: 208, file: "03-x.jpg", versione: "v", didascalia: "x", piattaforme: ["instagram"] }, ADMIN)).esito.errore || ""));

console.log(`\n${no ? "ROSSO" : "VERDE"}: ${ok} ok, ${no} NO`);
process.exit(no ? 1 : 0);
