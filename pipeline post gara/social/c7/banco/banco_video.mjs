/* Banco v12 — i VIDEO (video.ts: TikTok via Zernio + YouTube) dentro la logica VERA dei post (logica.ts v12)
   e accanto ai Reel (reel.ts INTATTO), smistati come fa index.ts.
   GitHub Pages, Zernio, Google e database FINTI, ora finta.
   node --experimental-strip-types banco_video.mjs
   node --experimental-strip-types banco_video.mjs --rompi   → il finto Zernio ignora l'Idempotency-Key e
                                                              YouTube non sa riprendere: devono diventare rosse
                                                              le prove «niente doppioni» */
const L = await import("../funzione/logica.ts");
const R = await import("../funzione/reel.ts");
const V = await import("../funzione/video.ts");
const ROMPI = process.argv.includes("--rompi");
let ok = 0, no = 0;
const prova = (nome, c, extra = "") => { if (c) { ok++; console.log("  ok  " + nome); } else { no++; console.log("  NO  " + nome + (extra ? " → " + JSON.stringify(extra).slice(0, 500) : "")); } };

/* ---------------- le clip (= clip_social) */
const P1 = "clip/UFFICIALE_R06_raw_capture_20261019_211817/12_anomalia_7039_verticale.mp4";
const CLIP = {
  1: { id: 1, stato: "online", percorso: P1, file: "12_anomalia_7039_verticale.mp4", copertina: P1.replace(".mp4", ".jpg"), copertina_ms: 900,
       durata_s: 31.2, gara_id: 230, impronta: "imp1", titolo: "R6 Interlagos · ANOMALIA", controlli: { reel_ok: true, problemi: [] }, larghezza: 1080, altezza: 1920, tipo: "verticale" },
  2: { id: 2, stato: "tolta", percorso: "clip/X/vecchia.mp4", file: "vecchia.mp4", gara_id: 200, controlli: {} },
  3: { id: 3, stato: "online", percorso: "clip/X/corta.mp4", file: "corta.mp4", durata_s: 2.1, gara_id: 230, controlli: {} },
  4: { id: 4, stato: "sul_pc", percorso: null, file: "riassunto.mp4", gara_id: 230, controlli: {} },
  /* v13 */
  5: { id: 5, stato: "online", percorso: P1, file: "orizz.mp4", durata_s: 40, gara_id: 230, larghezza: 1920, altezza: 1080, tipo: "orizzontale", controlli: {} },
  6: { id: 6, stato: "online", percorso: P1, file: "QUALIFICA_ultimo_minuto_verticale.mp4", durata_s: 35.2, gara_id: 230, larghezza: 1080, altezza: 1920, tipo: "qualifica", controlli: {} },
  7: { id: 7, stato: "online", percorso: P1, file: "sette.mp4", durata_s: 20, gara_id: 230, tipo: "verticale", controlli: {} },
};
const BYTE = new Uint8Array(3_000_000).map((_, i) => (i * 7 + 3) & 255);

/* ---------------- i servizi finti */
let ora = Date.parse("2026-10-20T19:00:00Z");
const r = (b, s = 200, h = {}) => ({ ok: s >= 200 && s < 300, status: s, headers: { get: (k) => h[k.toLowerCase()] ?? null },
                                      json: async () => b, arrayBuffer: async () => (b instanceof Uint8Array ? b.slice().buffer : new ArrayBuffer(0)) });
const Z = { posts: {}, n: 0, chiamate: [], idem: {}, disconnesso: false, privacy: [{ value: "PUBLIC_TO_EVERYONE", label: "Public To Everyone" }],
            dopo: ["uploading", "published"], fallisci: 0, dup409: false, perdiRisposta: 0, inboxFinto: true, chiave: "sk_" + "a".repeat(64) };
const G = { video: [], sessioni: {}, n: 0, rompiPut: 0, perdiRisposta: 0, tokenOk: true, quota: false, chiamate: [] };
const FETCH = async (url, init = {}) => {
  const u = new URL(url), metodo = init.method || "GET";
  if (u.host === "fedecacciaf1.github.io") {
    if (u.pathname.endsWith(P1)) return metodo === "HEAD" ? r(null, 200, { "content-type": "video/mp4", "content-length": String(BYTE.length) }) : r(BYTE, 200, { "content-type": "video/mp4" });
    if (u.pathname.endsWith("corta.mp4")) return r(null, 200, { "content-type": "video/mp4", "content-length": "1000" });
    return r(null, 404, { "content-type": "text/html" });
  }
  if (u.host === "zernio.com") {
    Z.chiamate.push({ metodo, path: u.pathname + u.search, corpo: init.body ? JSON.parse(init.body) : null, headers: init.headers || {} });
    if (init.headers?.Authorization !== "Bearer " + Z.chiave) return r({ error: "Unauthorized" }, 401);
    const p = u.pathname.replace("/api/v1", "");
    if (p === "/accounts") {
      const acc = [{ _id: "6ad7bed70ec2cc8d418e7c8d", platform: "tiktok", username: "dhn.multiverse", displayName: "DHN MultiVerse", isActive: true }];
      if (u.searchParams.get("status") === "disconnected") return r({ accounts: Z.disconnesso ? acc : [] });
      return r({ accounts: acc });
    }
    if (/\/tiktok\/creator-info$/.test(p)) return r({ privacyLevels: Z.privacy });
    if (p === "/posts" && metodo === "POST") {
      const b = JSON.parse(init.body);
      if (Z.fallisci > 0) { Z.fallisci--; return r({ error: "boom" }, 500); }
      if (b.dryRun) return r({ dryRun: true, canPublish: true, tiktok: [{ canPublish: true }] });
      if (Z.dup409) return r({ error: "This exact content is already scheduled, publishing, or was posted to this account within the last 24 hours." }, 409);
      const k = init.headers?.["Idempotency-Key"];
      if (k && Z.idem[k] && !ROMPI) return r({ post: Z.posts[Z.idem[k]] }, 200);
      const id = "zp" + (++Z.n);
      const pid = b.tiktokSettings?.draft && Z.inboxFinto ? "v_inbox_url~v2.7698" + Z.n : "p_pub~v2." + Z.n;
      Z.posts[id] = { _id: id, status: "publishing", platforms: [{ platform: "tiktok", status: "uploading", platformSpecificData: { tiktokSettings: b.tiktokSettings, tiktokBusinessPublishId: pid } }],
                      _letture: [...Z.dopo] };
      if (k) Z.idem[k] = id;
      if (Z.perdiRisposta > 0) { Z.perdiRisposta--; throw new Error("connection reset (post CREATO, risposta persa)"); }
      return r({ post: Z.posts[id] }, 201);
    }
    const m = p.match(/^\/posts\/(zp\d+)$/);
    if (m && Z.posts[m[1]]) { const x = Z.posts[m[1]]; const s = x._letture.length > 1 ? x._letture.shift() : x._letture[0];
      x.platforms[0].status = s; if (s === "failed") x.platforms[0].errorMessage = "video rifiutato"; return r({ post: x }); }
    return r({ error: "inatteso " + metodo + " " + p }, 400);
  }
  if (u.host === "oauth2.googleapis.com") {
    G.chiamate.push("token");
    const b = Object.fromEntries(new URLSearchParams(init.body));
    if (!G.tokenOk || b.refresh_token !== "RT") return r({ error: "invalid_grant" }, 400);
    return r({ access_token: "AT", expires_in: 3599 });
  }
  if (u.host === "www.googleapis.com") {
    if (init.headers?.Authorization !== "Bearer AT") return r({ error: { message: "auth" } }, 401);
    if (u.pathname === "/youtube/v3/channels") return r({ items: [{ id: "UCxO23", snippet: { title: "DHN Multiverse" } }] });
    if (u.pathname === "/upload/youtube/v3/videos" && metodo === "POST") {
      if (G.quota) return r({ error: { message: "quota", errors: [{ reason: "quotaExceeded" }] } }, 403);
      const meta = JSON.parse(init.body); const sid = "s" + (++G.n);
      G.sessioni[sid] = { meta, N: Number(init.headers["X-Upload-Content-Length"]), dati: new Uint8Array(0) };
      G.chiamate.push("apri " + sid);
      return r({}, 200, { location: "https://www.googleapis.com/upload/youtube/v3/videos?upload_id=" + sid });
    }
    if (u.pathname === "/upload/youtube/v3/videos" && metodo === "PUT") {
      const s = G.sessioni[u.searchParams.get("upload_id")]; if (!s) return r({ error: { message: "sessione" } }, 404);
      const cr = init.headers["Content-Range"];
      if (/^bytes \*\//.test(cr)) {
        if (ROMPI) return r({ error: { message: "non so riprendere" } }, 404);
        if (s.fatto) return r(s.fatto, 200);
        return s.dati.length ? r({}, 308, { range: "bytes=0-" + (s.dati.length - 1) }) : r({}, 308);
      }
      const [, a] = cr.match(/^bytes (\d+)-(\d+)\/(\d+)$/).map(Number);
      if (a !== s.dati.length) return r({ error: { message: "offset sbagliato " + a + " vs " + s.dati.length } }, 400);
      const corpo = new Uint8Array(init.body);
      if (G.rompiPut > 0) { G.rompiPut--; const meta = corpo.subarray(0, Math.floor(corpo.length / 2)); const n = new Uint8Array(s.dati.length + meta.length); n.set(s.dati); n.set(meta, s.dati.length); s.dati = n; throw new Error("connection reset"); }
      const n = new Uint8Array(s.dati.length + corpo.length); n.set(s.dati); n.set(corpo, s.dati.length); s.dati = n;
      const id = "yt" + (G.video.length + 1);
      G.video.push({ id, meta: s.meta, dati: s.dati });
      s.fatto = { id, status: { privacyStatus: s.meta.status.privacyStatus } };
      if (G.perdiRisposta > 0) { G.perdiRisposta--; throw new Error("connection reset (video CARICATO, risposta persa)"); }
      return r(s.fatto, 200);
    }
  }
  return r({ error: "host inatteso " + u.host }, 400);
};

/* ---------------- database finto (le stesse regole di social_prenota) */
const POST = []; let pid = 700; const AVVISI = [];
const db = {
  async inserisci(riga) { if (POST.some((p) => p.chiave === riga.chiave)) return { doppia: true };
    const x = { id: ++pid, tentativi: 0, ig_container: null, prossimo_tentativo: null, programmato_per: null, esiti: {}, opzioni: {}, ...structuredClone(riga) }; POST.push(x); return { riga: structuredClone(x) }; },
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
  async dovuti() { return POST.filter((p) => p.stato === "in_attesa" && Date.parse(p.prossimo_tentativo || p.programmato_per) <= ora + 60e3).map((p) => p.id); },
  async avvisa(id, testo) { AVVISI.push({ id, testo }); },
};
const d = { fetch: (u, i) => { const { timeoutMs, ...resto } = i || {}; return FETCH(u, resto); }, token: "TOKEN", db,
            ora: () => ora, attendi: async (ms) => { ora += ms; } };
const DV = { clip: async (id) => structuredClone(CLIP[id] || null),
             uscite: async (cid) => structuredClone(POST.filter((p) => p.clip_id === cid && p.formato === "video" && p.stato !== "annullato")), zernioKey: Z.chiave, yt: { id: "CID", segreto: "CS", refresh: "RT" } };
const reel = R.creaReel(d, { clip: DV.clip });
const video = V.creaVideo(d, DV);
d.reel = {   // = index.ts v12
  pubblica: (c, u) => (c?.formato === "video" ? video.pubblica(c, u) : reel.pubblica(c, u)),
  scatta: (x, ch, ri) => (x?.formato === "video" ? video.scatta(x, ch, ri) : reel.scatta(x, ch, ri)),
  riconferma: (x, c, u) => (x?.formato === "video" ? video.riconferma(x, c, u) : reel.riconferma(x, c, u)),
};
const fede = { id: "U1", email: "fede@x", ruolo: "superadmin" }, admin = { id: "U2", email: "marcello@x", ruolo: "admin" };
const base = (o = {}) => ({ azione: "pubblica", formato: "video", chiave: crypto.randomUUID(), clip_id: 1, didascalia: "Che anomalia a Interlagos! #DHN",
  piattaforme: ["tiktok", "youtube"], opzioni: { tiktok: { modo: "bozza", consenso: true }, youtube: { titolo: "R6 Interlagos <ANOMALIA>", visibilita: "unlisted" } },
  di_nuovo: ["tiktok", "youtube"], ...o });   // v13: le prove di prima riusano la clip 1 apposta; i doppioni si provano sotto, senza di_nuovo
const ultimaZ = () => Z.chiamate.filter((c) => c.metodo === "POST" && c.path.startsWith("/api/v1/posts") && !c.corpo?.dryRun).at(-1);
const uguali = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

console.log("— controlli all'ingresso");
for (const [nome, o, att] of [
  ["senza consenso TikTok → no", { opzioni: { tiktok: { modo: "bozza", consenso: false }, youtube: { titolo: "x", visibilita: "unlisted" } } }, /acconsento/],
  ["senza modo TikTok → no", { opzioni: { tiktok: { consenso: true }, youtube: { titolo: "x", visibilita: "unlisted" } } }, /bozza o diretto/],
  ["YouTube senza titolo → no", { opzioni: { tiktok: { modo: "bozza", consenso: true }, youtube: { titolo: " <> ", visibilita: "unlisted" } } }, /titolo vuoto/],
  ["YouTube visibilità strana → no", { opzioni: { tiktok: { modo: "bozza", consenso: true }, youtube: { titolo: "x", visibilita: "tutti" } } }, /visibilità/],
  ["Instagram in un «video» → no", { piattaforme: ["instagram"] }, /TikTok e\/o YouTube/],
  ["testo TikTok oltre 2200 → no", { didascalia: "x".repeat(2201) }, /2200/],
  ["ora fra 1 minuto → no", { quando: new Date(ora + 60e3).toISOString() }, /2 minuti/],
]) {
  const x = await L.pubblicaOra(d, base(o), fede);
  prova(nome, x.http === 400 && att.test(x.esito.errore), x);
}
{ const x = await L.pubblicaOra(d, base({ prova: true }), admin); prova("prova solo al superadmin", x.http === 400 && /superadmin/.test(x.esito.errore), x); }
{ const x = await L.pubblicaOra(d, base({ clip_id: 2 }), fede); prova("clip tolta → 409", x.http === 409 && /non è online/.test(x.esito.errore), x); }
{ const x = await L.pubblicaOra(d, base({ clip_id: 4 }), fede); prova("clip rimasta sul PC → 409", x.http === 409, x); }
{ const x = await L.pubblicaOra(d, base({ clip_id: 3 }), fede); prova("TikTok: video di 2 s → 409", x.http === 409 && /3 s/.test(x.esito.errore), x); }
{ const v2 = V.creaVideo(d, { ...DV, zernioKey: null }); const x = await v2.pubblica(base(), fede); prova("senza ZERNIO_API_KEY → no, e lo dice", x.http === 400 && /ZERNIO_API_KEY/.test(x.esito.errore), x); }
prova("nessuna riga scritta dai rifiuti", POST.length === 0, POST.length);

console.log("— subito, TikTok bozza + YouTube non in elenco");
{
  const c = base();
  const x = await L.pubblicaOra(d, c, fede);
  const p = x.esito.post;
  prova("risposta 200, riga pubblicata", x.http === 200 && p.stato === "pubblicato", x);
  const z = ultimaZ();
  prova("Zernio: bozza, consensi, privacy come TESTO", z && z.corpo.tiktokSettings.draft === true && z.corpo.tiktokSettings.content_preview_confirmed === true
        && z.corpo.tiktokSettings.express_consent_given === true && z.corpo.tiktokSettings.privacy_level === "PUBLIC_TO_EVERYONE", z?.corpo);
  prova("Zernio: video da GitHub Pages, testo della didascalia", z.corpo.mediaItems[0].url === "https://fedecacciaf1.github.io/dhn-video/" + P1 && z.corpo.content === c.didascalia, z.corpo);
  prova("Zernio: Idempotency-Key = chiave-tiktok", z.headers["Idempotency-Key"] === c.chiave + "-tiktok", z.headers);
  const y = G.video.at(-1);
  prova("YouTube: byte identici al file", y && uguali(y.dati, BYTE), y?.dati?.length);
  prova("YouTube: titolo senza < >, non in elenco, gaming, non per bambini", y.meta.snippet.title === "R6 Interlagos ANOMALIA" && y.meta.status.privacyStatus === "unlisted"
        && y.meta.snippet.categoryId === "20" && y.meta.status.selfDeclaredMadeForKids === false, y.meta);
  const riga = POST.find((q) => q.chiave === c.chiave);
  prova("esiti salvati: link YouTube + post TikTok in posta", riga.esiti.youtube?.link === "https://youtube.com/shorts/" + y.id && riga.esiti.tiktok?.post_id && riga.esiti.tiktok.posta === true && riga.esiti.tiktok.status === "published", riga.esiti);
  prova("consenso registrato con chi e quando", riga.opzioni.tiktok.consenso_da === "fede@x" && riga.opzioni.tiktok.consenso_il, riga.opzioni);
  prova("formato video, link_sito false, account null", riga.formato === "video" && riga.link_sito === false && riga.account === null, riga);
  const n0 = G.video.length, z0 = Z.n;
  const x2 = await L.pubblicaOra(d, c, fede);
  prova("doppio clic: stessa chiave → la riga di prima, niente di nuovo", x2.esito.ripetuta === true && G.video.length === n0 && Z.n === z0, x2);
}

console.log("— TikTok diretto");
{
  const c = base({ piattaforme: ["tiktok"], opzioni: { tiktok: { modo: "diretto", consenso: true } } });
  const x = await L.pubblicaOra(d, c, fede);
  const z = ultimaZ();
  prova("diretto: draft false", z.corpo.tiktokSettings.draft === false && x.esito.post.stato === "pubblicato", { z: z.corpo, p: x.esito.post });
  prova("solo TikTok: nessun caricamento YouTube", POST.at(-1).esiti.youtube === undefined, POST.at(-1).esiti);
}

console.log("— la bozza che non arriva in posta");
{
  Z.inboxFinto = false;
  const x = await L.pubblicaOra(d, base({ piattaforme: ["tiktok"] }), fede);
  Z.inboxFinto = true;
  prova("chiesta bozza ma niente «inbox» → avviso ATTENZIONE nella nota", /ATTENZIONE/.test(x.esito.post.nota || ""), x.esito.post);
}

console.log("— TikTok che ci mette troppo (v13: la riga 24 del 20/10)");
{
  Z.dopo = Array(30).fill("uploading");
  const z0 = Z.n;
  const x = await L.pubblicaOra(d, base({ piattaforme: ["tiktok"] }), fede);
  const p = x.esito.post;
  prova("ancora «uploading» dopo 50 s → NON «pubblicato»: in coda per ricontrollare, e lo dice", p.stato === "in_attesa" && /non ha ancora confermato/.test(p.errore || "") && !p.uscito_il, p);
  ora += 15 * 60e3; await L.scatta(d, p.id);
  const r1 = POST.find((q) => q.id === p.id);
  prova("il giro dopo, ancora uploading: di nuovo in coda, e su Zernio NESSUN post nuovo", r1.stato === "in_attesa" && Z.n === z0 + 1, { st: r1.stato, er: r1.errore, nuovi: Z.n - z0 });
  Z.posts[r1.esiti.tiktok.post_id]._letture = ["published"];
  const ag = await video.aggiornaTikTok(POST.find((q) => q.id === p.id));
  const r2 = POST.find((q) => q.id === p.id);
  prova("«↻ controlla» quando TikTok ha confermato → la riga diventa «pubblicato», bozza in posta", ag.http === 200 && r2.stato === "pubblicato" && r2.uscito_il && r2.esiti.tiktok.posta === true && !r2.errore, r2);
  ora += 15 * 60e3; const s3 = await L.scatta(d, p.id);
  prova("…e la sveglia di ricontrollo non riparte", Z.n === z0 + 1 && POST.find((q) => q.id === p.id).stato === "pubblicato", s3);

  const y = await L.pubblicaOra(d, base(), fede);
  const q = y.esito.post;
  prova("YouTube uscito + TikTok non confermato → in coda solo per TikTok", q.stato === "in_attesa" && !!q.esiti.youtube?.video_id && /TikTok: mandato/.test(q.errore || ""), q);
  const v0 = G.video.length, z1 = Z.n;
  ora += 15 * 60e3; await L.scatta(d, q.id);
  ora += 15 * 60e3; await L.scatta(d, q.id);
  const r3 = POST.find((x) => x.id === q.id);
  prova("TikTok mai confermato per 3 giri → «parziale/errore» con avviso su Discord, niente rimandato", ["errore", "parziale"].includes(r3.stato) && r3.tentativi === 3 && AVVISI.some((a) => a.id === q.id) && Z.n === z1 && G.video.length === v0, { st: r3.stato, t: r3.tentativi, er: r3.errore });
  Z.dopo = ["uploading", "published"];
}

console.log("— v13: link YouTube giusto");
{
  const x = await L.pubblicaOra(d, base({ clip_id: 5, piattaforme: ["youtube"] }), fede);
  const id = G.video.at(-1).id;
  prova("orizzontale → youtu.be (lettore normale)", x.esito.post.esiti.youtube.link === "https://youtu.be/" + id, x.esito.post.esiti);
  const y = await L.pubblicaOra(d, base({ clip_id: 7, piattaforme: ["youtube"] }), fede);
  prova("verticale senza misure (tipo «verticale») → youtube.com/shorts/", y.esito.post.esiti.youtube.link === "https://youtube.com/shorts/" + G.video.at(-1).id, y.esito.post.esiti);
}

console.log("— v13: doppioni (la clip 6 caricata due volte il 20/10, righe 23 e 26)");
{
  const senza = (o) => { const c = base({ clip_id: 6, ...o }); if (!("di_nuovo" in o)) delete c.di_nuovo; return c; };
  const a = await L.pubblicaOra(d, senza({ piattaforme: ["youtube"] }), fede);
  prova("primo caricamento su YouTube: passa", a.http === 200 && a.esito.post.stato === "pubblicato", a);
  const v0 = G.video.length, n0 = POST.length;
  const b = await L.pubblicaOra(d, senza({ piattaforme: ["youtube"] }), fede);
  prova("di nuovo, senza conferma → 409 «già su YouTube», col numero di riga e il link Shorts", b.http === 409 && /già su YouTube \(riga \d+ https:\/\/youtube\.com\/shorts\//.test(b.esito.errore) && b.esito.doppione?.join() === "youtube", b);
  prova("…nessun caricamento e nessuna riga scritta", G.video.length === v0 && POST.length === n0, { yt: G.video.length - v0, righe: POST.length - n0 });
  const c = await L.pubblicaOra(d, senza({ piattaforme: ["youtube"], di_nuovo: ["youtube"] }), fede);
  prova("con «sì, di nuovo» → passa (decide l'admin)", c.http === 200 && c.esito.post.stato === "pubblicato" && G.video.length === v0 + 1, c);
  const t1 = await L.pubblicaOra(d, senza({ piattaforme: ["tiktok"] }), fede);
  const t2 = await L.pubblicaOra(d, senza({ piattaforme: ["tiktok"] }), fede);
  prova("TikTok: la seconda volta fermata PRIMA di Zernio", t1.esito.post?.stato === "pubblicato" && t2.http === 409 && /già su TikTok/.test(t2.esito.errore), { t1: t1.esito.post?.stato, t2 });
  const mix = await L.pubblicaOra(d, senza({ piattaforme: ["tiktok", "youtube"], di_nuovo: ["youtube"] }), fede);
  prova("tutte e due, conferma solo per YouTube → fermata per TikTok", mix.http === 409 && mix.esito.doppione?.join() === "tiktok", mix);
  const pr = await L.pubblicaOra(d, senza({ piattaforme: ["youtube"], prova: true }), fede);
  prova("la PROVA non è bloccata (non pubblica niente)", pr.http === 200 && /PROVA/.test(pr.esito.post.nota || ""), pr);
  const q1 = await L.pubblicaOra(d, base({ clip_id: 7, piattaforme: ["tiktok"], di_nuovo: undefined, quando: new Date(ora + 3600e3).toISOString() }), fede);
  const q2 = await L.pubblicaOra(d, senza({ clip_id: 7, piattaforme: ["tiktok"] }), fede);
  prova("una già IN CODA conta: «(in coda)»", q1.esito.programmato && q2.http === 409 && /in coda/.test(q2.esito.errore), q2);
  const bad = await L.pubblicaOra(d, base({ di_nuovo: ["instagram"] }), fede);
  prova("di_nuovo con una piattaforma strana → no", bad.http === 400 && /di_nuovo/.test(bad.esito.errore), bad);
}

console.log("— v13: il 409 di Zernio detto bene (riga 25 del 20/10)");
{
  Z.dup409 = true;
  const x = await L.pubblicaOra(d, base({ piattaforme: ["tiktok"] }), fede);
  Z.dup409 = false;
  prova("«già ricevuto questa stessa clip nelle ultime 24 ore», errore e NON riprovato", x.esito.post.stato === "errore" && /già ricevuto questa stessa clip nelle ultime 24 ore/.test(x.esito.post.errore), x.esito.post);
}

console.log("— TikTok rifiutato");
{
  Z.dopo = ["uploading", "failed"];
  const x = await L.pubblicaOra(d, base(), fede);
  Z.dopo = ["uploading", "published"];
  const p = x.esito.post;
  prova("YouTube uscito, TikTok no → «parziale» col motivo", p.stato === "parziale" && /TikTok: TikTok non l'ha preso: video rifiutato/.test(p.errore), p);
}

console.log("— programmato, la sveglia, e un guasto che si riprende");
{
  const c = base({ quando: new Date(ora + 3 * 3600e3).toISOString() });
  const x = await L.pubblicaOra(d, c, fede);
  const id = x.esito.post.id;
  prova("programmato: in coda, nessuna chiamata a TikTok/YouTube", x.esito.programmato && POST.find((q) => q.id === id).stato === "in_attesa", x);
  ora += 3 * 3600e3;
  const v0 = G.video.length, z0 = Z.n;
  G.rompiPut = 1; Z.fallisci = 1;              // YouTube cade a metà caricamento; Zernio dà 500 una volta
  const s1 = await L.scatta(d, id);
  const r1 = POST.find((q) => q.id === id);
  prova("primo giro: YouTube a metà + Zernio 500 → si riprova fra 15 minuti", r1.stato === "in_attesa" && /riprovo fra 15 minuti/.test(r1.errore || ""), { s1, r1 });
  prova("…e la sessione YouTube è salvata", !!r1.esiti.youtube?.sessione, r1.esiti);
  ora += 15 * 60e3;
  const s2 = await L.scatta(d, id);
  const r2 = POST.find((q) => q.id === id);
  prova("secondo giro: uscito", r2.stato === "pubblicato", { s2, r2 });
  prova("YouTube: UN video solo, ripreso da dove si era fermato, byte identici", G.video.length === v0 + 1 && uguali(G.video.at(-1).dati, BYTE), { n: G.video.length - v0, len: G.video.at(-1)?.dati?.length });
  prova("TikTok: UN post solo su Zernio", Z.n === z0 + 1, Z.n - z0);
}

console.log("— la risposta che si perde DOPO che il post è nato (il caso dei doppioni)");
{
  const x = await L.pubblicaOra(d, base({ quando: new Date(ora + 3600e3).toISOString() }), fede);
  const id = x.esito.post.id;
  ora += 3600e3;
  const v0 = G.video.length, z0 = Z.n;
  Z.perdiRisposta = 1; G.perdiRisposta = 1;
  await L.scatta(d, id);
  const r1 = POST.find((q) => q.id === id);
  prova("primo giro: risposte perse → si riprova (non «uscito», non «errore»)", r1.stato === "in_attesa", { st: r1.stato, er: r1.errore });
  ora += 15 * 60e3;
  await L.scatta(d, id);
  const r2 = POST.find((q) => q.id === id);
  prova("secondo giro: uscito", r2.stato === "pubblicato", { st: r2.stato, er: r2.errore });
  prova("YouTube: il video nato al primo giro è RICONOSCIUTO, non ricaricato (1 solo)", G.video.length === v0 + 1, G.video.length - v0);
  prova("Zernio: il post nato al primo giro è RICONOSCIUTO (Idempotency-Key), 1 solo", Z.n === z0 + 1, Z.n - z0);
}

console.log("— «parziale» non rifà quello che è già uscito");
{
  Z.fallisci = 5;                                // Zernio giù per tutti i tentativi di questo giro
  const x = await L.pubblicaOra(d, base({ quando: new Date(ora + 3600e3).toISOString() }), fede);
  const id = x.esito.post.id;
  ora += 3600e3; await L.scatta(d, id);
  ora += 15 * 60e3; await L.scatta(d, id);
  ora += 15 * 60e3; await L.scatta(d, id);
  const rr = POST.find((q) => q.id === id);
  prova("YouTube uscito, Zernio giù 3 volte → «errore» (riconfermabile) e avviso su Discord", rr.stato === "errore" && rr.tentativi === 3 && AVVISI.some((a) => a.id === id), { st: rr.stato, t: rr.tentativi, er: rr.errore });
  prova("…e YouTube resta segnato come uscito", !!rr.esiti.youtube?.video_id, rr.esiti);
  Z.fallisci = 0;
  const v0 = G.video.length;
  const rc = await L.riconferma(d, { id, quando: new Date(ora + 5 * 60e3).toISOString() }, fede);
  prova("riconferma: torna in coda", rc.http === 200 && POST.find((q) => q.id === id).stato === "in_attesa", rc);
  ora += 5 * 60e3; await L.scatta(d, id);
  const r3 = POST.find((q) => q.id === id);
  prova("dopo la riconferma: uscito, e YouTube NON ricaricato", r3.stato === "pubblicato" && G.video.length === v0, { st: r3.stato, nuovi: G.video.length - v0 });
}

console.log("— subito, e TikTok ha un guasto di passaggio");
{
  Z.fallisci = 1;
  const v0 = G.video.length;
  const x = await L.pubblicaOra(d, base(), fede);
  const p = x.esito.post;
  prova("YouTube uscito, Zernio 500 → in coda da sola fra 15 minuti", p.stato === "in_attesa" && Date.parse(p.programmato_per) === ora + 15 * 60e3 && /riprovo da solo/.test(p.errore), p);
  ora += 15 * 60e3; await L.scatta(d, p.id);
  const r2 = POST.find((q) => q.id === p.id);
  prova("al giro dopo: uscito tutto, YouTube caricato UNA volta", r2.stato === "pubblicato" && G.video.length === v0 + 1, { st: r2.stato, n: G.video.length - v0 });
}

console.log("— account e permessi");
{
  Z.disconnesso = true;
  const x = await L.pubblicaOra(d, base({ piattaforme: ["tiktok"] }), fede);
  Z.disconnesso = false;
  prova("TikTok scollegato su Zernio → errore che dice cosa fare", x.esito.post.stato === "errore" && /SCOLLEGATO/.test(x.esito.post.errore), x.esito.post);
  G.tokenOk = false;
  const y = await L.pubblicaOra(d, base({ piattaforme: ["youtube"] }), fede);
  G.tokenOk = true;
  prova("permesso YouTube revocato → errore con YOUTUBE_PROVA.bat", y.esito.post.stato === "errore" && /YOUTUBE_PROVA/.test(y.esito.post.errore), y.esito.post);
  G.quota = true;
  const q = await L.pubblicaOra(d, base({ piattaforme: ["youtube"] }), fede);
  G.quota = false;
  prova("quota YouTube finita → lo dice", /quota YouTube/.test(q.esito.post.errore || ""), q.esito.post);
  Z.privacy = [{ value: "SELF_ONLY", label: "Only me" }];
  await L.pubblicaOra(d, base({ piattaforme: ["tiktok"] }), fede);
  Z.privacy = [{ value: "PUBLIC_TO_EVERYONE", label: "Public To Everyone" }];
  prova("se TikTok permette solo SELF_ONLY, manda quello (non inventa)", ultimaZ().corpo.tiktokSettings.privacy_level === "SELF_ONLY", ultimaZ().corpo.tiktokSettings);
}

console.log("— la PROVA (superadmin): niente pubblicato");
{
  const v0 = G.video.length, z0 = Z.n;
  const x = await L.pubblicaOra(d, base({ prova: true }), fede);
  const p = x.esito.post;
  prova("prova riuscita, dice canale e account", p.stato === "pubblicato" && /DHN Multiverse/.test(p.nota) && /dhn\.multiverse/.test(p.nota), p);
  prova("prova: nessun video su YouTube, nessun post su Zernio (solo dryRun)", G.video.length === v0 && Z.n === z0, { yt: G.video.length - v0, z: Z.n - z0 });
  const st = await video.stato();
  prova("video_stato: chiavi, canale, account", st.tiktok.ok && st.tiktok.account === "dhn.multiverse" && st.youtube.ok && st.youtube.canale === "DHN Multiverse", st);
}

console.log("— i Reel non si accorgono di niente");
{
  const x = await L.pubblicaOra(d, { azione: "pubblica", formato: "reel", chiave: crypto.randomUUID(), clip_id: 1, didascalia: "x", piattaforme: ["tiktok"] }, fede);
  prova("un Reel con TikTok resta rifiutato da reel.ts (Instagram e/o Facebook)", x.http === 400 && /Instagram e\/o Facebook/.test(x.esito.errore), x);
}

console.log(`\n${ok} ok / ${no} NO${ROMPI ? "  (--rompi: devono esserci dei NO)" : ""}`);
process.exit(no && !ROMPI ? 1 : 0);
