/* Banco C6 (carosello misto) — programmazione, sveglia, carosello, ritentativi, riconferma.
   La logica VERA (../funzione/logica.ts) contro un Meta FINTO e un database FINTO.
   node --experimental-strip-types banco_misto.mjs [--rompi]
   --rompi rende NON atomica la prenotazione del database finto: la prova
   «due sveglie insieme» DEVE diventare rossa (se resta verde, il banco non vede). */
import * as L from "../funzione/logica.ts";

const ROMPI = process.argv.includes("--rompi");
const T0 = Date.parse("2026-09-28T10:00:00.000Z");
const GEN = "2026-09-27T10:49:56.426Z", GEN2 = "2026-09-28T11:00:00.000Z";
const voce = (n, a = 1350) => ({ codice: String(n).padStart(2, "0"), titolo: "T" + n, file: `${String(n).padStart(2, "0")}-g.jpg`, larghezza: 1080, altezza: a });
const GENB = "2026-09-27T11:00:00.000Z", GENF = "2026-10-05T00:00:00.000Z";
const MAN = { generato: GEN, impronta_dati: "IMP1", gara_id: 208, voci: [...Array(12)].map((_, k) => voce(k + 1)).concat([voce(99, 1920)]) };
const MANB = { generato: GENB, impronta_dati: "IMPB", gara_id: 209, voci: [...Array(12)].map((_, k) => voce(k + 1)).concat([voce(99, 1920)]) };
const FOTO = (n) => ({ codice: "F" + n, titolo: "Foto " + n, file: `foto${n}.jpg`, larghezza: 1080, altezza: 1350 });
const MANF = { generato: GENF, impronta_dati: "caricate", gara_id: 990000, voci: [FOTO(1), FOTO(2)] };
const utente = { id: "U-FEDE", email: "fede@x", ruolo: "superadmin" };
const admin2 = { id: "U-LUCA", email: "luca@x", ruolo: "admin" };
const uuid = () => crypto.randomUUID();

function mondo(o = {}) {
  const M = { ora: T0, mani: { 208: MAN, 209: MANB, 990000: MANF }, cont: {}, igPost: [], fbPost: [], fbNonPubbl: [], chiamate: [], n: 0, avvisi: [], guasti: {}, ...o };
  const risp = (corpo, status = 200, tipo = "application/json") => ({
    ok: status < 400, status, headers: { get: (k) => (k.toLowerCase() === "content-type" ? tipo : null) }, json: async () => corpo });
  const guasto = (k) => { const g = M.guasti[k]; if (g && g.volte > 0) { g.volte--; return g; } return null; };
  M.fetch = async (url, init = {}) => {
    const u = new URL(url); const metodo = init.method || "GET";
    const p = metodo === "POST" ? new URLSearchParams(init.body) : u.searchParams;
    M.chiamate.push({ metodo, path: u.pathname, p: Object.fromEntries(p) });
    if (u.host === "fedecacciaf1.github.io") {
      if (u.pathname.endsWith("/manifesto.json")) { if (guasto("pages")) return risp(null, 503); const g = u.pathname.match(/\/gare\/(\d+)\//)?.[1]; return M.mani[g] ? risp(M.mani[g]) : risp({}, 404); }
      if (metodo === "HEAD") return risp(null, 200, "image/jpeg");
      return risp(null, 404);
    }
    const path = u.pathname.replace("/v25.0/", "");
    if (guasto("190")) return risp({ error: { code: 190, message: "Error validating access token" } }, 400);
    if (path === "me") { if (guasto("me500")) return risp({ error: { message: "down" } }, 500); return risp({ id: "PAG1", name: "DHN Multiverse" }); }
    if (path === "PAG1") return risp({ instagram_business_account: { id: "IG1", username: "dhnmultiverse" } });
    if (path === "IG1/content_publishing_limit") return risp({ data: [{ quota_usage: M.usati ?? 3, config: { quota_total: 100 } }] });
    if (path === "IG1/media" && metodo === "POST") {
      if (guasto("rate")) return risp({ error: { code: 4, message: "Application request limit reached" } }, 400);
      const id = "C" + ++M.n;
      if (p.get("media_type") === "CAROUSEL") {
        const figli = p.get("children").split(",");
        if (figli.length > 10 || figli.some((f) => !M.cont[f]?.figlio)) return risp({ error: { code: 100, message: "children non validi" } }, 400);
        M.cont[id] = { stato: "FINISHED", caption: p.get("caption"), figli, urls: figli.map((f) => M.cont[f].url) };
      } else {
        const figlio = p.get("is_carousel_item") === "true";
        if (figlio && p.get("caption")) return risp({ error: { code: 100, message: "caption su un figlio" } }, 400);
        M.cont[id] = { stato: M.statoIG ?? "FINISHED", caption: p.get("caption"), figlio, url: p.get("image_url"), urls: [p.get("image_url")] };
      }
      return risp({ id });
    }
    if (path === "IG1/media_publish") {
      if (guasto("publishRete")) throw new Error("socket hang up");
      const c = M.cont[p.get("creation_id")];
      if (!c || c.stato !== "FINISHED" || c.figlio) return risp({ error: { code: 9007, message: "Media ID is not available" } }, 400);
      c.stato = "PUBLISHED"; const id = "M" + ++M.n; M.igPost.push({ id, caption: c.caption, urls: c.urls }); return risp({ id });
    }
    if (M.cont[path]) return risp({ status_code: M.cont[path].stato, status: M.cont[path].stato === "ERROR" ? "2207026" : undefined });
    if (/^M\d+$/.test(path)) return risp({ permalink: `https://www.instagram.com/p/${path}/` });
    if (path === "PAG1/photos") {
      const id = "F" + ++M.n;
      if (p.get("published") === "false") { M.fbNonPubbl.push({ id, url: p.get("url") }); return risp({ id }); }
      M.fbPost.push({ id: `PAG1_${id}`, message: p.get("message"), urls: [p.get("url")] }); return risp({ id, post_id: `PAG1_${id}` });
    }
    if (path === "PAG1/feed" && metodo === "POST") {
      const att = [...p.keys()].filter((k) => /^attached_media\[\d+\]$/.test(k)).sort((a, b) => +a.match(/\d+/)[0] - +b.match(/\d+/)[0]).map((k) => JSON.parse(p.get(k)).media_fbid);
      if (att.some((f) => !M.fbNonPubbl.find((x) => x.id === f))) return risp({ error: { code: 100, message: "media_fbid sconosciuto" } }, 400);
      const id = "PAG1_P" + ++M.n; M.fbPost.push({ id, message: p.get("message"), urls: att.map((f) => M.fbNonPubbl.find((x) => x.id === f).url) }); return risp({ id });
    }
    if (/^PAG1_[FP]\d+$/.test(path)) return risp({ permalink_url: `https://www.facebook.com/${path}` });
    return risp({ error: { code: 100, message: "percorso sconosciuto " + path } }, 400);
  };
  const righe = []; let seq = 0;
  const pausa = () => new Promise((r) => setTimeout(r, 2));
  M.righe = righe;
  M.db = {
    async inserisci(r) { const dop = righe.some((x) => x.chiave === r.chiave); const riga = dop ? null : { id: ++seq, tentativi: 0, ...r }; if (riga) righe.push(riga); await pausa(); return dop ? { doppia: true } : { riga: { ...riga } }; },
    async perChiave(k) { const r = righe.find((x) => x.chiave === k); return r ? { ...r } : null; },
    async perId(id) { const r = righe.find((x) => x.id === id); return r ? { ...r } : null; },
    async aggiorna(id, c) { Object.assign(righe.find((x) => x.id === id), c); },
    async aggiornaSe(id, stati, c) { const r = righe.find((x) => x.id === id); if (!r || !stati.includes(r.stato)) return false; Object.assign(r, c); return true; },
    async prenota(id) {            // come social_prenota: UN update condizionato
      const r = righe.find((x) => x.id === id);
      const dovuto = (x) => x && x.stato === "in_attesa" && Date.parse(x.prossimo_tentativo || x.programmato_per) <= M.ora + 60e3;
      if (ROMPI) { const ok = dovuto(r); await pausa(); if (!ok) return { esito: "niente" }; r.stato = "in_invio"; r.tentativi++; return { esito: "prenotato", post: { ...r } }; }
      if (!dovuto(r)) { await pausa(); return { esito: "niente" }; }
      r.stato = "in_invio"; r.tentativi++; const copia = { ...r }; await pausa(); return { esito: "prenotato", post: copia };
    },
    async dovuti() { return righe.filter((x) => x.stato === "in_attesa" && Date.parse(x.prossimo_tentativo || x.programmato_per) <= M.ora + 60e3).map((x) => x.id); },
    async avvisa(id, t) { M.avvisi.push({ id, t }); },
  };
  M.d = { fetch: M.fetch, token: "TOKEN", db: M.db, attendi: async () => {}, ora: () => M.ora };
  M.postMeta = () => M.chiamate.filter((c) => c.metodo === "POST" && !c.path.includes("github"));
  return M;
}

const iso = (ms) => new Date(ms).toISOString();
const vv = (gara, file, versione) => ({ gara_id: gara, file, versione });
const MIX = () => [vv(208, "01-g.jpg", GEN), vv(209, "01-g.jpg", GENB), vv(990000, "foto1.jpg", GENF)];
const corpo = (o = {}) => ({ chiave: uuid(), voci: MIX(), didascalia: "Élite, Rookie e le mie foto #DHN", piattaforme: ["instagram", "facebook"], ...o });
const programma = (M, o = {}, chi = utente) => L.pubblicaOra(M.d, corpo({ quando: iso(M.ora + 10 * 60e3), ...o }), chi);
const prove = [];
const prova = (nome, f) => prove.push([nome, f]);

prova("MISTO programma: una riga, 3 immagini nell'ordine scelto, ognuna con la SUA gara/versione/impronta", async () => {
  const M = mondo(); const r = await programma(M); const x = M.righe[0]; const im = x.immagini;
  return r.http === 200 && r.esito.programmato && im.length === 3 && im.map((i) => i.gara).join() === "208,209,990000"
    && im.map((i) => i.versione).join() === [GEN, GENB, GENF].join() && im.map((i) => i.impronta).join() === "IMP1,IMPB,caricate"
    && x.gara_id === 208 && x.versione_grafica === GEN && x.impronta_dati === "IMP1" && L.misto(x) && M.postMeta().length === 0;
});
prova("MISTO: l'indirizzo di ogni immagine punta alla SUA gara (208, 209, 990000), mai a una sola", async () => {
  const M = mondo(); await programma(M); const u = M.righe[0].immagini.map((i) => i.url);
  return /\/gare\/208\/01-g\.jpg/.test(u[0]) && /\/gare\/209\/01-g\.jpg/.test(u[1]) && /\/gare\/990000\/foto1\.jpg/.test(u[2]);
});
prova("MISTO stesso nome file in due gare (01-g.jpg in 208 e 209): accettato, non è un doppione", async () => {
  const M = mondo(); const r = await programma(M, { voci: [vv(208, "01-g.jpg", GEN), vv(209, "01-g.jpg", GENB)] });
  return r.http === 200 && M.righe[0].immagini.length === 2;
});
prova("MISTO la stessa grafica della stessa gara due volte → 400", async () => {
  const M = mondo(); const r = await programma(M, { voci: [vv(208, "01-g.jpg", GEN), vv(209, "02-g.jpg", GENB), vv(208, "01-g.jpg", GEN)] });
  return r.http === 400 && /due volte/.test(r.esito.errore) && M.righe.length === 0;
});
prova("MISTO 11 immagini → 400", async () => {
  const M = mondo(); const v = [...MANB.voci.slice(0, 6).map((x) => vv(209, x.file, GENB)), ...MAN.voci.slice(0, 5).map((x) => vv(208, x.file, GEN))];
  const r = await programma(M, { voci: v }); return r.http === 400 && /10/.test(r.esito.errore);
});
prova("MISTO una gara senza manifesto (404) → errore, nessuna riga", async () => {
  const M = mondo(); delete M.mani[209]; const r = await programma(M); return r.http === 404 && M.righe.length === 0;
});
prova("MISTO versione vecchia di UNA gara (209 rifatta) → 409 che nomina la gara, nessuna riga", async () => {
  const M = mondo(); M.mani[209] = { ...MANB, generato: "2026-09-30T00:00:00.000Z" }; const r = await programma(M);
  return r.http === 409 && /gara 209/.test(r.esito.errore) && r.esito.versione_attuale && M.righe.length === 0;
});
prova("MISTO una 1080x1920 dentro → 400", async () => {
  const M = mondo(); const r = await programma(M, { voci: [vv(208, "01-g.jpg", GEN), vv(209, "99-g.jpg", GENB)] }); return r.http === 400 && M.righe.length === 0;
});
prova("MISTO storia con più voci → 400 (una storia è una grafica)", async () => {
  const M = mondo(); const r = await programma(M, { formato: "storia" }); return r.http === 400 && /storia/.test(r.esito.errore);
});
prova("MISTO pubblica ADESSO: IG e FB ricevono le 3 immagini, nell'ordine, ognuna dalla sua gara", async () => {
  const M = mondo(); const r = await L.pubblicaOra(M.d, corpo(), utente);
  const ig = M.igPost[0]?.urls || [], fb = M.fbPost[0]?.urls || [];
  const ordine = (u) => u.length === 3 && /\/208\//.test(u[0]) && /\/209\//.test(u[1]) && /\/990000\//.test(u[2]);
  return r.http === 200 && r.esito.post.stato === "pubblicato" && ordine(ig) && ordine(fb);
});
prova("MISTO sveglia all'ora: esce, 1 post IG + 1 FB, 3 immagini", async () => {
  const M = mondo(); await programma(M); M.ora = T0 + 10 * 60e3;
  const r = await L.scatta(M.d, 1); return r.esiti[0].esito === "pubblicato" && M.igPost.length === 1 && M.igPost[0].urls.length === 3 && M.fbPost.length === 1;
});
prova("MISTO due sveglie insieme: UN post", async () => {
  const M = mondo(); await programma(M); M.ora = T0 + 10 * 60e3;
  await Promise.all([L.scatta(M.d, 1), L.scatta(M.d, 1), L.scatta(M.d, null)]); return M.igPost.length === 1 && M.fbPost.length === 1;
});
prova("MISTO sveglia: una gara rifatta con gli STESSI dati → esce con le immagini nuove (nota), le altre invariate", async () => {
  const M = mondo(); await programma(M); M.mani[209] = { ...MANB, generato: "2026-09-30T00:00:00.000Z" }; M.ora = T0 + 10 * 60e3;
  const r = await L.scatta(M.d, 1); const x = M.righe[0];
  return r.esiti[0].esito === "pubblicato" && /gara 209 rifatte/.test(x.nota || "") && x.immagini[1].versione === "2026-09-30T00:00:00.000Z" && x.immagini[0].versione === GEN && M.igPost[0].urls.length === 3;
});
prova("MISTO sveglia: una gara rifatta con dati DIVERSI → FERMO, avviso, ZERO post", async () => {
  const M = mondo(); await programma(M); M.mani[209] = { ...MANB, generato: "2026-09-30T00:00:00.000Z", impronta_dati: "ALTRA" }; M.ora = T0 + 10 * 60e3;
  const r = await L.scatta(M.d, 1);
  return r.esiti[0].esito === "da_ricontrollare" && M.igPost.length === 0 && M.fbPost.length === 0 && M.avvisi.length === 1 && /gara 209/.test(M.righe[0].errore);
});
prova("MISTO sveglia: una foto TOLTA dopo la programmazione → FERMO, non esce", async () => {
  const M = mondo(); await programma(M); M.mani[990000] = { ...MANF, voci: [FOTO(2)] }; M.ora = T0 + 10 * 60e3;
  const r = await L.scatta(M.d, 1); return r.esiti[0].esito === "da_ricontrollare" && M.igPost.length === 0;
});
prova("MISTO sveglia: GitHub Pages giù (503) → riprova fra 15 minuti, non scrive errore definitivo", async () => {
  const M = mondo(); await programma(M); M.ora = T0 + 10 * 60e3; M.guasti.pages = { volte: 1 };
  const r = await L.scatta(M.d, 1); const x = M.righe[0]; return r.esiti[0].esito === "in_attesa" && x.stato === "in_attesa" && M.igPost.length === 0 && !!x.prossimo_tentativo;
});
prova("MISTO riconferma di un post fermo: servono le `versioni`, poi torna in coda con le versioni nuove", async () => {
  const M = mondo(); await programma(M); M.mani[209] = { ...MANB, generato: "2026-09-30T00:00:00.000Z", impronta_dati: "ALTRA" }; M.ora = T0 + 10 * 60e3;
  await L.scatta(M.d, 1);
  const q = iso(M.ora + 30 * 60e3);
  const senza = await L.riconferma(M.d, { id: 1, versione: "x", quando: q }, utente);
  const stantia = await L.riconferma(M.d, { id: 1, versioni: { 208: GEN, 209: GENB, 990000: GENF }, quando: q }, utente);
  const buona = await L.riconferma(M.d, { id: 1, versioni: { 208: GEN, 209: "2026-09-30T00:00:00.000Z", 990000: GENF }, quando: q }, utente);
  const x = M.righe[0];
  return senza.http === 400 && stantia.http === 409 && buona.http === 200 && x.stato === "in_attesa" && x.immagini[1].impronta === "ALTRA" && x.immagini[1].versione === "2026-09-30T00:00:00.000Z";
});
prova("MISTO riconferma di un altro admin: 403 (come per i post normali)", async () => {
  const M = mondo(); await programma(M); M.righe[0].stato = "errore";
  const r = await L.riconferma(M.d, { id: 1, versioni: {}, quando: iso(M.ora + 30 * 60e3) }, admin2); return r.http === 403;
});
prova("REGRESSIONE forma di sempre (gara_id + files): righe SENZA campo gara per immagine, non è «misto»", async () => {
  const M = mondo(); const r = await L.pubblicaOra(M.d, { chiave: uuid(), gara_id: 208, files: ["01-g.jpg", "02-g.jpg"], versione: GEN, didascalia: "x #DHN", piattaforme: ["instagram"], quando: iso(M.ora + 10 * 60e3) }, utente);
  const x = M.righe[0]; return r.http === 200 && x.immagini.every((i) => i.gara === undefined) && !L.misto(x);
});
prova("REGRESSIONE `voci` tutte della stessa gara = forma di sempre (nessun campo extra, sveglia di sempre)", async () => {
  const M = mondo(); const r = await programma(M, { voci: [vv(208, "01-g.jpg", GEN), vv(208, "02-g.jpg", GEN)] });
  const x = M.righe[0]; M.ora = T0 + 10 * 60e3; const s = await L.scatta(M.d, 1);
  return r.http === 200 && x.immagini.every((i) => i.gara === undefined) && s.esiti[0].esito === "pubblicato";
});
prova("REGRESSIONE foto da sole (gara 990000, `generato` costante): programma e sveglia come prima", async () => {
  const M = mondo(); const r = await L.pubblicaOra(M.d, { chiave: uuid(), gara_id: 990000, files: ["foto1.jpg", "foto2.jpg"], versione: GENF, didascalia: "x #DHN", piattaforme: ["instagram", "facebook"], quando: iso(M.ora + 10 * 60e3) }, utente);
  M.ora = T0 + 10 * 60e3; const s = await L.scatta(M.d, 1); return r.http === 200 && s.esiti[0].esito === "pubblicato";
});

let ok = 0, no = 0;
for (const [nome, f] of prove) {
  let v = false, err = "";
  try { v = await f(); } catch (e) { err = " — " + (e?.stack || e); }
  if (v) ok++; else no++;
  console.log(`${v ? "  ok" : "  NO"}  ${nome}${err}`);
}
console.log(`\n${no ? "ROSSO" : "VERDE"} — ${ok} ok / ${no} NO`);
process.exit(no ? 1 : 0);
