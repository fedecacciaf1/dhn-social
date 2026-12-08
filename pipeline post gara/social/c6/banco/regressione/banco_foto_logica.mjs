/* Banco C2 (2) — le foto caricate attraversano la logica VERA dei post (logica.ts, v5, intatta)
   come se fossero una gara: programma, scatta, storia, carosello, rifiuti, foto tolta.
   node --experimental-strip-types banco_foto_logica.mjs */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const QUI = dirname(fileURLToPath(import.meta.url));
const F = await import("../../funzione/foto.ts");
const L = await import("../../funzione/logica.ts");
const b64 = (n) => readFileSync(join(QUI, n)).toString("base64");
const POST = { jpg: b64("post.jpg"), min: b64("post_min.jpg") }, STORIA = { jpg: b64("storia.jpg"), min: b64("storia_min.jpg") };
const utente = { id: "U1", email: "fede@x", ruolo: "superadmin" };
const uuid = () => crypto.randomUUID();
let ok = 0, no = 0;
const prova = (nome, c, extra = "") => { if (c) { ok++; console.log("  ok  " + nome); } else { no++; console.log("  NO  " + nome + (extra ? " → " + extra : "")); } };

/* il ramo uscite finto, riempito DAVVERO da caricaFoto */
const albero = {}; let ramo = "c1";
const GH = async (url, init = {}) => {   // un GitHub finto minimo (come banco_foto.mjs, ma senza corse)
  const p = new URL(url).pathname.replace("/repos/fedecacciaf1/dhn-social/", ""), m = init.method || "GET", c = init.body ? JSON.parse(init.body) : null;
  const r = (s, j, t) => ({ ok: s < 400, status: s, text: async () => t ?? JSON.stringify(j) });
  if (m === "GET" && p === "git/ref/heads/uscite") return r(200, { object: { sha: ramo } });
  if (m === "GET" && p.startsWith("git/commits/")) return r(200, { tree: { sha: "T" + p.slice(12) } });
  if (m === "GET" && p.startsWith("contents/")) { const f = albero[decodeURIComponent(p.slice(9))]; return f === undefined ? r(404, {}) : r(200, null, f); }
  if (m === "POST" && p === "git/blobs") return r(201, { sha: JSON.stringify(c) });
  if (m === "POST" && p === "git/trees") { for (const e of c.tree) { if (e.sha === null) delete albero[e.path]; else { const b = JSON.parse(e.sha); albero[e.path] = b.encoding === "base64" ? "BIN" : b.content; } } return r(201, { sha: "Tx" }); }
  if (m === "POST" && p === "git/commits") return r(201, { sha: "c" + Math.random() });
  if (m === "PATCH") { ramo = c.sha; return r(200, {}); }
  return r(404, {});
};
const dipF = { fetch: GH, token: "T", attendi: async () => {}, db: { inUso: async () => [] } };
const car = async (o) => (await F.caricaFoto(dipF, { chiave: uuid(), ...o }, utente)).esito.voce;
const vP = await car({ titolo: "Podio", didascalia: "Che serata! #DHN", post: POST, storia: STORIA });
const vQ = await car({ titolo: "Paddock", didascalia: "Dietro le quinte", post: POST });
const vS = await car({ titolo: "Solo storia", storia: STORIA });
const vV = await car({ titolo: "Senza testo", post: POST });
const man = () => JSON.parse(albero[F.MANIFESTO]);

const T0 = Date.parse("2026-10-06T10:00:00.000Z"); let ora = T0;
const igPost = [], igStorie = [], fbPost = [], cont = {}, righe = []; let n = 0, seq = 0;
const Meta = async (url, init = {}) => {
  const u = new URL(url), metodo = init.method || "GET";
  const r = (b, s = 200, t = "application/json") => ({ ok: s < 400, status: s, headers: { get: () => t }, json: async () => b });
  if (u.host === "fedecacciaf1.github.io") {
    if (u.pathname.endsWith("/manifesto.json")) return u.pathname.includes("/gare/990000/") ? r(man()) : r({}, 404);
    return metodo === "HEAD" ? r(null, 200, "image/jpeg") : r(null, 404);
  }
  const p = metodo === "POST" ? new URLSearchParams(init.body) : u.searchParams, path = u.pathname.replace("/v25.0/", "");
  if (path === "me") return r({ id: "PAG1", name: "DHN" });
  if (path === "PAG1") return r({ instagram_business_account: { id: "IG1", username: "dhn" } });
  if (path === "IG1/content_publishing_limit") return r({ data: [{ quota_usage: 1, config: { quota_total: 100 } }] });
  if (path === "IG1/media") { const id = "C" + ++n;
    if (p.get("media_type") === "CAROUSEL") cont[id] = { st: "FINISHED", urls: p.get("children").split(",").map((f) => cont[f].url), cap: p.get("caption") };
    else if (p.get("media_type") === "STORIES") cont[id] = { st: "FINISHED", storia: true, urls: [p.get("image_url")] };
    else cont[id] = { st: "FINISHED", figlio: p.get("is_carousel_item") === "true", url: p.get("image_url"), urls: [p.get("image_url")], cap: p.get("caption") };
    return r({ id }); }
  if (path === "IG1/media_publish") { const c = cont[p.get("creation_id")]; c.st = "PUBLISHED"; const id = "M" + ++n; (c.storia ? igStorie : igPost).push({ id, urls: c.urls, cap: c.cap }); return r({ id }); }
  if (cont[path]) return r({ status_code: cont[path].st });
  if (/^M\d+$/.test(path)) return r({ permalink: "https://ig/" + path });
  if (path === "PAG1/photos") { const id = "F" + ++n; if (p.get("published") !== "false") fbPost.push({ urls: [p.get("url")] }); return r({ id, post_id: "PAG1_" + id }); }
  if (path === "PAG1/feed") { fbPost.push({ n: [...p.keys()].filter((k) => k.startsWith("attached")).length }); return r({ id: "PAG1_P" + ++n }); }
  if (path === "PAG1/photo_stories") return r({ success: true, post_id: "S" + ++n });
  if (/^PAG1_/.test(path)) return r({ permalink_url: "https://fb/" + path });
  return r({ error: { code: 100, message: "sconosciuto " + path } }, 400);
};
const db = {
  async inserisci(x) { if (righe.some((y) => y.chiave === x.chiave)) return { doppia: true }; const riga = { id: ++seq, tentativi: 0, ...x }; righe.push(riga); return { riga: { ...riga } }; },
  async perChiave(k) { return righe.find((x) => x.chiave === k) || null; }, async perId(id) { return righe.find((x) => x.id === id) || null; },
  async aggiorna(id, c) { Object.assign(righe.find((x) => x.id === id), c); },
  async aggiornaSe(id, st, c) { const r = righe.find((x) => x.id === id); if (!st.includes(r.stato)) return false; Object.assign(r, c); return true; },
  async prenota(id) { const r = righe.find((x) => x.id === id); if (r.stato !== "in_attesa" || Date.parse(r.programmato_per) > ora + 60e3) return { esito: "niente" }; r.stato = "in_invio"; r.tentativi++; return { esito: "prenotato", post: { ...r } }; },
  async dovuti() { return righe.filter((x) => x.stato === "in_attesa").map((x) => x.id); },
  async avvisa(id, t) { avvisi.push({ id, t }); },
};
const avvisi = [];
const d = { fetch: Meta, token: "TOK", db, attendi: async () => {}, ora: () => ora };
const GENERATO = man().generato;
const req = (o) => ({ chiave: uuid(), gara_id: 990000, versione: GENERATO, piattaforme: ["instagram", "facebook"], ...o });
const quando = (min) => new Date(T0 + min * 60e3).toISOString();

console.log("— come grafica: programma e scatta");
{
  const r = await L.pubblicaOra(d, req({ files: [vP.file], didascalia: "Che serata! #DHN", quando: quando(60) }), utente);
  prova("foto programmata come un post", r.http === 200 && r.esito.programmato === true, JSON.stringify(r.esito));
  prova("l'indirizzo è gare/990000/<file>?v=<generato costante>", r.esito.post.immagini[0].url === `https://fedecacciaf1.github.io/dhn-social/gare/990000/${vP.file}?v=${encodeURIComponent(GENERATO)}`, r.esito.post.immagini[0].url);
  // un'altra foto viene caricata dopo la programmazione: il manifesto cambia, la versione NO
  const nuova = await car({ titolo: "Arrivata dopo", post: POST });
  prova("un nuovo caricamento NON cambia `generato`", man().generato === GENERATO && man().voci[0].file === nuova.file);
  ora = T0 + 60 * 60e3 + 5e3;
  const s = await L.scatta(d, r.esito.post.id);
  prova("a ora esce su Instagram e Facebook, una volta", s.esiti[0].esito === "pubblicato" && igPost.length === 1 && igPost[0].urls[0].includes(vP.file) && fbPost.length === 1, JSON.stringify(s));
  prova("la didascalia scritta dall'admin arriva a Instagram (col link al sito)", /Che serata/.test(igPost[0].cap) && /dhn-multiverse/.test(igPost[0].cap));
  const s2 = await L.scatta(d, r.esito.post.id);
  prova("seconda sveglia: niente doppione", igPost.length === 1 && s2.esiti[0].esito !== "pubblicato");
}
console.log("— storia di una foto");
{
  ora = T0;
  const r = await L.pubblicaOra(d, req({ files: [vP.file], formato: "storia", quando: quando(30) }), utente);
  prova("storia programmata", r.http === 200 && r.esito.post.formato === "storia" && r.esito.post.immagini[0].url.includes(`/storie/${vP.file}`), JSON.stringify(r.esito).slice(0, 200));
  ora = T0 + 31 * 60e3; await L.scatta(d, r.esito.post.id);
  prova("esce come STORIA 9:16, senza didascalia", igStorie.length === 1 && igStorie[0].urls[0].includes(`/storie/${vP.file}`));
  const r2 = await L.pubblicaOra(d, req({ files: [vQ.file], formato: "storia", quando: quando(90) }), utente);
  prova("una foto senza ritaglio storia: non si fa storia (400)", r2.http === 404 && /non ha la storia/.test(r2.esito.errore), JSON.stringify(r2.esito));
}
console.log("— solo storia");
{
  ora = T0;
  const r = await L.pubblicaOra(d, req({ files: [vS.file], formato: "storia", quando: quando(120) }), utente);
  prova("foto solo-storia come storia: ok", r.http === 200, JSON.stringify(r.esito));
  const r2 = await L.pubblicaOra(d, req({ files: [vS.file], didascalia: "x", quando: quando(120) }), utente);
  prova("foto solo-storia come POST: rifiutata (misure sconosciute)", r2.http === 400 && /misure/.test(r2.esito.errore), JSON.stringify(r2.esito));
}
console.log("— carosello di foto");
{
  const r = await L.pubblicaOra(d, req({ files: [vP.file, vQ.file, vV.file], didascalia: "Tre foto", quando: quando(150) }), utente);
  prova("carosello di 3 foto programmato", r.http === 200 && r.esito.post.immagini.length === 3);
  ora = T0 + 151 * 60e3; igPost.length = 0; await L.scatta(d, r.esito.post.id);
  prova("esce un carosello di 3 con le foto nell'ordine scelto", igPost.length === 1 && igPost[0].urls.length === 3 && igPost[0].urls[0].includes(vP.file) && igPost[0].urls[2].includes(vV.file));
}
console.log("— didascalia e rifiuti");
{
  ora = T0;
  const r = await L.pubblicaOra(d, req({ files: [vV.file], didascalia: "", quando: quando(200) }), utente);
  prova("didascalia vuota rifiutata: la scrive l'admin", r.http === 400 && /didascalia vuota/.test(r.esito.errore));
  const r2 = await L.pubblicaOra(d, req({ files: ["f00000000000000aaaaaa.jpg"], didascalia: "x", quando: quando(200) }), utente);
  prova("foto che non esiste: 404", r2.http === 404 && /non è fra le grafiche/.test(r2.esito.errore));
}
console.log("— la foto sparisce prima dell'ora");
{
  ora = T0;
  const r = await L.pubblicaOra(d, req({ files: [vV.file], didascalia: "Ciao", quando: quando(300) }), utente);
  const mm = man(); albero[F.MANIFESTO] = JSON.stringify({ ...mm, voci: mm.voci.filter((v) => v.file !== vV.file) });
  ora = T0 + 301 * 60e3; avvisi.length = 0; const igPrima = igPost.length;
  const s = await L.scatta(d, r.esito.post.id);
  prova("foto tolta dopo la programmazione: il post si FERMA con avviso, non esce", s.esiti[0].esito === "da_ricontrollare" && igPost.length === igPrima && avvisi.length === 1, JSON.stringify(s));
}
console.log(`\nBANCO C2 LOGICA: ${ok} ok / ${no} NO`);
process.exit(no ? 1 : 0);
