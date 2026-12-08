/* ============================================================================
   foto.ts — C2 (05/10/2026): le FOTO CARICATE a mano dagli admin.
   Piano: PIANO_PANNELLO_ADMIN_2026-10-02.md, chat C2. Decisione D5: GitHub Pages
   come tutto il resto (mai Supabase per i media).

   IDEA: le foto sono una «GARA FINTA» (gare/990000/) sul ramo `uscite` di
   dhn-social, con un manifesto uguale a quello di una resa. Così la logica che
   programma e pubblica (logica.ts, FASE 3-5) le tratta come grafiche: stesso
   controllo di raggiungibilità, stessa sveglia, stessa riconferma, carosello
   compreso. logica.ts NON è toccata.

   Struttura nella cartella gare/990000/:
     manifesto.json          voci (la più recente prima), generato COSTANTE
     <nome>.jpg  min/<nome>.jpg            post 4:5 (1080x1350) e miniatura
     storie/<nome>.jpg  storie/min/<nome>.jpg   storia 9:16 (1080x1920)
   Un nome file non si riscrive mai: per questo `generato` può restare costante
   (l'indirizzo con ?v=… non va mai in cache vecchia) e un nuovo caricamento NON
   fa ripartire il «le grafiche sono cambiate» (409) per chi ha una finestra aperta.

   Scrittura: UN commit solo per caricamento (Git Data API: blob → tree → commit
   → ref senza force), così GitHub Pages ricostruisce una volta. Se nel frattempo
   la resa (rendi.yml) o un altro admin scrive sul ramo, il ref è rifiutato e si
   riparte dal ramo nuovo: la foto dell'altro non si perde, la resa non si perde.
   ========================================================================== */
export const FOTO_GARA = 990000;
export const REPO = "fedecacciaf1/dhn-social";
export const RAMO = "uscite";
export const CART = `gare/${FOTO_GARA}`;
export const MANIFESTO = `${CART}/manifesto.json`;
export const GENERATO = "2026-10-05T00:00:00.000Z";
export const MAX_FOTO = 300;
export const MAX_BYTE = 3 * 1024 * 1024;
export const MAX_MIN_BYTE = 150 * 1024;
const FILE_OK = /^f\d{14}[0-9a-f]{6}\.jpg$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class ErroreFoto extends Error {
  http: number;
  constructor(msg: string, http = 400) { super(msg); this.http = http; }
}

export type DipFoto = {
  fetch: (url: string, init?: any) => Promise<any>;
  token: string | null;                                   // github_pat_social (dal Vault, via social_gh_token)
  db: { inUso: (file: string) => Promise<{ id: number; stato: string }[]> };
  ora?: () => number;
  attendi?: (ms: number) => Promise<void>;
};
const adesso = (d: DipFoto) => (d.ora ? d.ora() : Date.now());

/* ------------------------------------------------------------ JPEG */
export function daBase64(s: string): Uint8Array {
  const bin = atob(s.replace(/\s+/g, ""));
  const b = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
  return b;
}
/* larghezza e altezza dal primo marcatore SOF; null = non è un JPEG leggibile */
export function misuraJpeg(b: Uint8Array): { l: number; a: number } | null {
  if (b.length < 12 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) { i++; continue; }
    const m = b[i + 1];
    if (m === 0xff) { i++; continue; }
    if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
    const len = (b[i + 2] << 8) | b[i + 3];
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { a: (b[i + 5] << 8) | b[i + 6], l: (b[i + 7] << 8) | b[i + 8] };
    i += 2 + len;
  }
  return null;
}
type Parte = { jpg: Uint8Array; min: Uint8Array; l: number; a: number; ml: number; ma: number };
function leggiParte(nome: string, p: any, rapporto: number, lEsatta: number): Parte {
  if (!p || typeof p.jpg !== "string" || typeof p.min !== "string") throw new ErroreFoto(`${nome}: mancano immagine o miniatura`);
  let jpg: Uint8Array, min: Uint8Array;
  try { jpg = daBase64(p.jpg); min = daBase64(p.min); } catch { throw new ErroreFoto(`${nome}: dati non validi (base64)`); }
  const m = misuraJpeg(jpg), mm = misuraJpeg(min);
  if (!m) throw new ErroreFoto(`${nome}: non è un JPEG`);
  if (!mm) throw new ErroreFoto(`${nome}: la miniatura non è un JPEG`);
  if (jpg.length > MAX_BYTE) throw new ErroreFoto(`${nome}: ${(jpg.length / 1048576).toFixed(1)} MB (massimo 3 MB)`);
  if (min.length > MAX_MIN_BYTE) throw new ErroreFoto(`${nome}: miniatura troppo pesante (${Math.round(min.length / 1024)} KB, massimo 150)`);
  if (m.l !== lEsatta || Math.abs(m.l / m.a - rapporto) > 0.004) throw new ErroreFoto(`${nome}: ${m.l}×${m.a} — deve essere ${lEsatta} di larghezza e proporzione ${rapporto === 0.8 ? "4:5" : "9:16"}`);
  if (Math.abs(mm.l / mm.a - rapporto) > 0.01) throw new ErroreFoto(`${nome}: la miniatura ha un'altra proporzione`);
  return { jpg, min, l: m.l, a: m.a, ml: mm.l, ma: mm.a };
}

/* ------------------------------------------------------------ GitHub */
const percorso = (p: string) => p.split("/").map(encodeURIComponent).join("/");
async function gh(d: DipFoto, metodo: string, via: string, corpo?: any, grezzo = false) {
  let r: any;
  try {
    r = await d.fetch(`https://api.github.com/repos/${REPO}/${via}`, {
      method: metodo,
      headers: { Authorization: `Bearer ${d.token}`, Accept: grezzo ? "application/vnd.github.raw+json" : "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "dhn-social-foto", ...(corpo ? { "Content-Type": "application/json" } : {}) },
      body: corpo ? JSON.stringify(corpo) : undefined,
    });
  } catch (e: any) { throw new ErroreFoto(`GitHub non risponde: ${e?.message || e}`, 502); }
  const testo = await r.text();
  let json: any = null; if (!grezzo) { try { json = JSON.parse(testo); } catch { /* corpo non JSON */ } }
  return { ok: r.ok as boolean, status: r.status as number, testo, json };
}
function spiega(r: { status: number; json: any }, cosa: string) {
  if (r.status === 401) return `GitHub rifiuta il token (401) mentre ${cosa}: github_pat_social scaduto o revocato`;
  if (r.status === 403 || r.status === 404) return `GitHub non permette di ${cosa} (${r.status}): al token github_pat_social serve «Contents: Read and write» su dhn-social${r.json?.message ? ` — ${r.json.message}` : ""}`;
  return `GitHub risponde ${r.status} mentre ${cosa}${r.json?.message ? `: ${r.json.message}` : ""}`;
}
type Piano = { scrivi: { path: string; base64?: string; testo?: string }[]; togli: string[]; messaggio: string };
/* costruisci(leggi) riceve la lettura di un file dal ramo COM'È ADESSO e dice cosa scrivere.
   Può restituire null = niente da fare (richiesta già eseguita). Riparte se il ramo si muove. */
export async function commitSulRamo(d: DipFoto, costruisci: (leggi: (p: string) => Promise<string | null>) => Promise<Piano | null>) {
  const attendi = d.attendi || ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const blob: Record<string, string> = {};
  for (let t = 0; t < 5; t++) {
    const ref = await gh(d, "GET", `git/ref/heads/${RAMO}`);
    if (!ref.ok) throw new ErroreFoto(spiega(ref, "leggere il ramo uscite"), ref.status >= 500 ? 502 : 503);
    const base: string = ref.json.object.sha;
    const cm = await gh(d, "GET", `git/commits/${base}`);
    if (!cm.ok) throw new ErroreFoto(spiega(cm, "leggere il ramo uscite"), 502);
    const leggi = async (p: string) => {
      const r = await gh(d, "GET", `contents/${percorso(p)}?ref=${base}`, undefined, true);
      if (r.status === 404) return null;
      if (!r.ok) throw new ErroreFoto(spiega(r, `leggere ${p}`), 502);
      return r.testo;
    };
    const piano = await costruisci(leggi);
    if (!piano) return { commit: base, niente: true };
    const albero: any[] = [];
    for (const f of piano.scrivi) {
      const k = f.base64 ? `b:${f.base64.length}:${f.base64.slice(0, 64)}:${f.base64.slice(-64)}` : `t:${f.testo}`;
      if (!blob[k]) {
        const b = await gh(d, "POST", "git/blobs", f.base64 ? { content: f.base64, encoding: "base64" } : { content: f.testo, encoding: "utf-8" });
        if (!b.ok) throw new ErroreFoto(spiega(b, `scrivere ${f.path}`), b.status === 401 || b.status === 403 ? 503 : 502);
        blob[k] = b.json.sha;
      }
      albero.push({ path: f.path, mode: "100644", type: "blob", sha: blob[k] });
    }
    for (const p of piano.togli) albero.push({ path: p, mode: "100644", type: "blob", sha: null });
    const tr = await gh(d, "POST", "git/trees", { base_tree: cm.json.tree.sha, tree: albero });
    if (!tr.ok) throw new ErroreFoto(spiega(tr, "preparare il commit"), 502);
    const cmt = await gh(d, "POST", "git/commits", { message: piano.messaggio, tree: tr.json.sha, parents: [base] });
    if (!cmt.ok) throw new ErroreFoto(spiega(cmt, "fare il commit"), 502);
    const up = await gh(d, "PATCH", `git/refs/heads/${RAMO}`, { sha: cmt.json.sha, force: false });
    if (up.ok) return { commit: cmt.json.sha as string, niente: false };
    if (up.status === 422 || up.status === 409) { await attendi(500 * (t + 1)); continue; }   // il ramo si è mosso: si riparte da quello nuovo
    throw new ErroreFoto(spiega(up, "aggiornare il ramo uscite"), 502);
  }
  throw new ErroreFoto("il ramo uscite continua a cambiare (una resa in corso?): riprova fra un minuto", 409);
}

/* ------------------------------------------------------------ manifesto */
function manifestoVuoto(): any {
  return { schema: 1, generato: GENERATO, modo: "caricate", sessione_tipo: null, gara_id: FOTO_GARA, qualifica_id: null, sprint_id: null,
    stagione_id: null, categoria_id: null, categoria: "Foto", gp_nome: "Le tue foto", gp_cc: null, round: null, data_gara: null,
    stato: "caricate", impronta_dati: "caricate", base_url: `https://fedecacciaf1.github.io/dhn-social/${CART}/`,
    supabase: { byte: 0, richieste: 0 }, voci: [], saltate: [], storie: 0, storie_errore: null };
}
function leggiManifesto(testo: string | null): any {
  if (!testo) return manifestoVuoto();
  try { const m = JSON.parse(testo); if (!Array.isArray(m.voci)) throw 0; return m; }
  catch { throw new ErroreFoto("il manifesto delle foto su GitHub è illeggibile: non lo riscrivo (si ripara a mano)", 500); }
}
const pad = (n: number, k = 2) => String(n).padStart(k, "0");
function nomeFile(ms: number): string {
  const t = new Date(ms);
  const r = crypto.getRandomValues(new Uint8Array(3));
  return `f${t.getUTCFullYear()}${pad(t.getUTCMonth() + 1)}${pad(t.getUTCDate())}${pad(t.getUTCHours())}${pad(t.getUTCMinutes())}${pad(t.getUTCSeconds())}${[...r].map((x) => x.toString(16).padStart(2, "0")).join("")}.jpg`;
}
const b64 = (b: Uint8Array) => { let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };

/* ------------------------------------------------------------ carica */
export async function caricaFoto(d: DipFoto, corpo: any, utente: { id: string; email: string; ruolo: string }) {
  if (!d.token) throw new ErroreFoto("token GitHub non disponibile (Vault github_pat_social)", 503);
  const chiave = String(corpo?.chiave || "");
  if (!UUID.test(chiave)) throw new ErroreFoto("chiave mancante o non valida");
  const titolo = String(corpo?.titolo ?? "").replace(/\s+/g, " ").trim().slice(0, 80) || "Foto";
  const didascalia = String(corpo?.didascalia ?? "").slice(0, 2200);
  if (!corpo?.post && !corpo?.storia) throw new ErroreFoto("manca il ritaglio: scegli almeno Post o Storia");
  const post = corpo.post ? leggiParte("Post", corpo.post, 0.8, 1080) : null;
  const storia = corpo.storia ? leggiParte("Storia", corpo.storia, 9 / 16, 1080) : null;
  const nome = nomeFile(adesso(d));
  const iso = new Date(adesso(d)).toISOString();

  let esito: any = null;
  const r = await commitSulRamo(d, async (leggi) => {
    const man = leggiManifesto(await leggi(MANIFESTO));
    const gia = man.voci.find((v: any) => v.chiave === chiave);
    if (gia) { esito = { voce: gia, manifesto: man, ripetuta: true }; return null; }       // rete caduta e richiesta rimandata: stessa foto, nessun doppione
    if (man.voci.length >= MAX_FOTO) throw new ErroreFoto(`ci sono già ${MAX_FOTO} foto: toglierne qualcuna prima`);
    const n = Math.max(0, ...man.voci.map((v: any) => Number(/^FT(\d+)$/.exec(v.codice || "")?.[1] || 0))) + 1;
    const voce: any = {
      codice: `FT${pad(n)}`, titolo, file: nome, miniatura: `min/${nome}`,
      url: `${man.base_url}${nome}`, url_miniatura: `${man.base_url}min/${nome}`,
      sessione: null, larghezza: post ? post.l : 0, altezza: post ? post.a : 0, byte: post ? post.jpg.length : 0,
      miniatura_misure: post ? `${post.ml}x${post.ma}` : null,
      didascalia, didascalia_origine: didascalia.trim() ? "scritta a mano" : "nessuna",
      instagram: { ok: true, problemi: [] }, facebook: { ok: true, problemi: [] },
      storia: storia ? { file: `storie/${nome}`, miniatura: `storie/min/${nome}`, larghezza: storia.l, altezza: storia.a, byte: storia.jpg.length, url: `${man.base_url}storie/${nome}` } : null,
      ...(post ? {} : { solo_storia: true }),
      sorgente: "caricata", chiave, caricata_da: utente.email, caricata_il: iso,
    };
    man.voci.unshift(voce);
    man.storie = man.voci.filter((v: any) => v.storia).length;
    man.aggiornato = iso;
    const scrivi: Piano["scrivi"] = [];
    if (post) scrivi.push({ path: `${CART}/${nome}`, base64: b64(post.jpg) }, { path: `${CART}/min/${nome}`, base64: b64(post.min) });
    if (storia) scrivi.push({ path: `${CART}/storie/${nome}`, base64: b64(storia.jpg) }, { path: `${CART}/storie/min/${nome}`, base64: b64(storia.min) });
    scrivi.push({ path: MANIFESTO, testo: JSON.stringify(man, null, 1) });
    esito = { voce, manifesto: man, ripetuta: false };
    return { scrivi, togli: [], messaggio: `Foto ${voce.codice} «${titolo}» caricata da ${utente.email}` };
  });
  return { http: 200, esito: { ...esito, commit: r.commit, base: "https://fedecacciaf1.github.io/dhn-social" } };
}

/* ------------------------------------------------------------ togli */
export async function togliFoto(d: DipFoto, corpo: any, utente: { id: string; email: string; ruolo: string }) {
  if (!d.token) throw new ErroreFoto("token GitHub non disponibile (Vault github_pat_social)", 503);
  const file = String(corpo?.file || "");
  if (!FILE_OK.test(file)) throw new ErroreFoto("nome file non valido");
  const usi = (await d.db.inUso(file)).filter((p) => p.stato !== "annullato");
  if (usi.length) throw new ErroreFoto(`questa foto è dentro ${usi.length > 1 ? "i post" : "il post"} n. ${usi.map((p) => p.id).join(", ")} (${[...new Set(usi.map((p) => p.stato))].join(", ")}): non si toglie. Annulla prima il post dalla Coda.`, 409);
  let esito: any = null;
  const r = await commitSulRamo(d, async (leggi) => {
    const man = leggiManifesto(await leggi(MANIFESTO));
    const v = man.voci.find((x: any) => x.file === file);
    if (!v) { esito = { manifesto: man, gia_tolta: true }; return null; }
    if (utente.ruolo !== "superadmin" && v.caricata_da !== utente.email) throw new ErroreFoto("questa foto l'ha caricata un altro admin: la toglie lui o il superadmin", 403);
    const togli = [...(v.solo_storia ? [] : [`${CART}/${file}`, `${CART}/min/${file}`]), ...(v.storia ? [`${CART}/storie/${file}`, `${CART}/storie/min/${file}`] : [])];
    man.voci = man.voci.filter((x: any) => x.file !== file);
    man.storie = man.voci.filter((x: any) => x.storia).length;
    man.aggiornato = new Date(adesso(d)).toISOString();
    esito = { manifesto: man, tolta: v.codice };
    return { scrivi: [{ path: MANIFESTO, testo: JSON.stringify(man, null, 1) }], togli, messaggio: `Foto ${v.codice} tolta da ${utente.email}` };
  });
  return { http: 200, esito: { ...esito, commit: r.commit } };
}
