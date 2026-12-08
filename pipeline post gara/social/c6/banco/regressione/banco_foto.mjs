/* Banco C2 — la funzione `foto.ts` (VERA) contro un GitHub FINTO (ref, commit, blob, albero, contents)
   node --experimental-strip-types banco_foto.mjs [--rompi]
   --rompi: il GitHub finto accetta il ref anche se il ramo si è mosso (niente controllo «fast-forward»):
   la prova «una resa scrive nel mezzo» DEVE diventare rossa. */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const QUI = dirname(fileURLToPath(import.meta.url));
const F = await import("../../funzione/foto.ts");
const ROMPI = process.argv.includes("--rompi");
const b64 = (n) => readFileSync(join(QUI, n)).toString("base64");
const POST = { jpg: b64("post.jpg"), min: b64("post_min.jpg") };
const STORIA = { jpg: b64("storia.jpg"), min: b64("storia_min.jpg") };
const utente = { id: "U1", email: "fede@x", ruolo: "superadmin" };
const admin2 = { id: "U2", email: "luca@x", ruolo: "admin" };
const uuid = () => crypto.randomUUID();

let ok = 0, no = 0;
const prova = (nome, cond, extra = "") => { if (cond) { ok++; console.log("  ok  " + nome); } else { no++; console.log("  NO  " + nome + (extra ? "  → " + extra : "")); } };

/* ---- GitHub finto: un repo con un ramo; ogni commit = mappa path → contenuto ---- */
function repo(o = {}) {
  const G = { commits: {}, ref: null, blobs: {}, alberi: {}, n: 0, chiamate: [], guasti: o.guasti || {}, nelMezzo: o.nelMezzo || null, tokenBuono: o.token ?? "TOK", ...o };
  const nuovo = (pre) => `${pre}${(++G.n).toString(16).padStart(8, "0")}`;
  const c0 = nuovo("c"); const t0 = nuovo("t");
  G.alberi[t0] = { ...(o.file || {}) };
  G.commits[c0] = { tree: t0, parents: [] }; G.ref = c0;
  G.fetch = async (url, init = {}) => {
    const u = new URL(url); const m = init.method || "GET"; const corpo = init.body ? JSON.parse(init.body) : null;
    const p = u.pathname.replace("/repos/fedecacciaf1/dhn-social/", "");
    G.chiamate.push(`${m} ${p}`);
    const r = (status, j, testo) => ({ ok: status < 400, status, text: async () => testo ?? JSON.stringify(j) });
    if (init.headers?.Authorization !== `Bearer ${G.tokenBuono}`) return r(401, { message: "Bad credentials" });
    if (G.guasti[p] && G.guasti[p].volte-- > 0) return r(G.guasti[p].status, { message: "guasto finto" });
    if (m === "GET" && p === "git/ref/heads/uscite") return r(200, { object: { sha: G.ref } });
    if (m === "GET" && p.startsWith("git/commits/")) { const c = G.commits[p.slice(12)]; return c ? r(200, { tree: { sha: c.tree } }) : r(404, { message: "Not Found" }); }
    if (m === "GET" && p.startsWith("contents/")) {
      const ref = u.searchParams.get("ref"); const f = G.alberi[G.commits[ref].tree][decodeURIComponent(p.slice(9))];
      return f === undefined ? r(404, { message: "Not Found" }) : r(200, null, typeof f === "string" ? f : f.dati);
    }
    if (m === "POST" && p === "git/blobs") { const s = nuovo("b"); G.blobs[s] = corpo; return r(201, { sha: s }); }
    if (m === "POST" && p === "git/trees") {
      const base = { ...G.alberi[corpo.base_tree] };
      for (const e of corpo.tree) { if (e.sha === null) { if (!(e.path in base)) return r(422, { message: "path inesistente" }); delete base[e.path]; }
        else { const b = G.blobs[e.sha]; base[e.path] = b.encoding === "base64" ? { bin: true, dati: b.content } : b.content; } }
      const s = nuovo("t"); G.alberi[s] = base; return r(201, { sha: s });
    }
    if (m === "POST" && p === "git/commits") { const s = nuovo("c"); G.commits[s] = { tree: corpo.tree, parents: corpo.parents, messaggio: corpo.message }; return r(201, { sha: s }); }
    if (m === "PATCH" && p === "git/refs/heads/uscite") {
      if (G.nelMezzo) { const f = G.nelMezzo; G.nelMezzo = null; f(G); }          // un altro scrive PRIMA del nostro ref
      if (!ROMPI && !G.commits[corpo.sha].parents.includes(G.ref)) return r(422, { message: "Update is not a fast forward" });
      G.ref = corpo.sha; return r(200, { ok: 1 });
    }
    return r(404, { message: "rotta non prevista: " + m + " " + p });
  };
  G.file = () => G.alberi[G.commits[G.ref].tree];
  G.man = () => JSON.parse(G.file()[F.MANIFESTO]);
  return G;
}
const dip = (G, usi = []) => ({ fetch: G.fetch, token: "TOK", attendi: async () => {}, ora: () => Date.parse("2026-10-05T10:00:00Z"), db: { inUso: async () => usi } });
const copre = async (f) => { try { await f(); return null; } catch (e) { return e; } };

console.log("— JPEG");
{
  const m = F.misuraJpeg(F.daBase64(POST.jpg)); prova("post 1080x1350 letto", m?.l === 1080 && m?.a === 1350, JSON.stringify(m));
  const s = F.misuraJpeg(F.daBase64(STORIA.jpg)); prova("storia 1080x1920 letta", s?.l === 1080 && s?.a === 1920);
  prova("un PNG non è un JPEG", F.misuraJpeg(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4, 5, 6, 7, 8, 9])) === null);
}

console.log("— caricamento di un post");
{
  const G = repo({ file: { "gare/224/manifesto.json": "{}" } });
  const k = uuid();
  const r = await F.caricaFoto(dip(G), { chiave: k, titolo: "  Podio   Monza  ", didascalia: "Che serata", post: POST }, utente);
  const man = G.man();
  prova("un commit solo sul ramo", G.commits[G.ref].parents.length === 1 && G.commits[G.ref].parents[0] === "c00000001");
  prova("scritte 2 immagini + manifesto, resto intatto", Object.keys(G.file()).sort().join("|") === ["gare/224/manifesto.json", F.MANIFESTO, `gare/990000/${man.voci[0].file}`, `gare/990000/min/${man.voci[0].file}`].sort().join("|"), Object.keys(G.file()).join(","));
  prova("voce FT01, titolo pulito, scritta a mano", man.voci[0].codice === "FT01" && man.voci[0].titolo === "Podio Monza" && man.voci[0].didascalia_origine === "scritta a mano");
  prova("misure e generato costante", man.voci[0].larghezza === 1080 && man.voci[0].altezza === 1350 && man.generato === F.GENERATO && man.gara_id === 990000 && man.stagione_id === null);
  prova("nessuna storia", man.voci[0].storia === null && man.storie === 0 && !man.voci[0].solo_storia);
  prova("campi che l'indice di consegna.mjs legge (supabase.byte, saltate, voci)", man.supabase.byte === 0 && Array.isArray(man.saltate));
  prova("nome file valido per la funzione dei post (FILE_OK)", /^[\w.\-]+\.jpg$/i.test(man.voci[0].file));
  prova("risposta col manifesto e il commit", r.esito.manifesto.voci.length === 1 && !!r.esito.commit && r.esito.ripetuta === false);
  // stessa chiave: rete caduta e richiesta rimandata
  const n0 = G.chiamate.length, c0 = G.ref;
  const r2 = await F.caricaFoto(dip(G), { chiave: k, titolo: "Podio Monza", post: POST }, utente);
  prova("richiesta ripetuta = nessun doppione, nessun commit", r2.esito.ripetuta === true && G.ref === c0 && G.man().voci.length === 1 && !G.chiamate.slice(n0).some(c => c.startsWith("POST")));
  // seconda foto: numero progressivo, la più recente prima
  await F.caricaFoto(dip(G), { chiave: uuid(), titolo: "Due", post: POST, storia: STORIA }, utente);
  const m2 = G.man();
  prova("seconda foto: FT02 in testa, FT01 dopo", m2.voci[0].codice === "FT02" && m2.voci[1].codice === "FT01");
  prova("post+storia: 4 file e voce.storia 1080x1920", m2.voci[0].storia?.larghezza === 1080 && m2.voci[0].storia?.altezza === 1920 && !!G.file()[`gare/990000/storie/${m2.voci[0].file}`] && !!G.file()[`gare/990000/storie/min/${m2.voci[0].file}`] && m2.storie === 1);
}

console.log("— solo storia");
{
  const G = repo();
  await F.caricaFoto(dip(G), { chiave: uuid(), titolo: "Storia", storia: STORIA }, utente);
  const v = G.man().voci[0];
  prova("solo_storia, niente file di post, misure del post a 0", v.solo_storia === true && v.larghezza === 0 && !G.file()[`gare/990000/${v.file}`] && !!G.file()[`gare/990000/storie/${v.file}`]);
}

console.log("— rifiuti (il browser può sbagliare o mentire)");
{
  const G = repo(); const n = () => Object.keys(G.alberi).length;
  const base = { chiave: uuid(), titolo: "x" };
  const casi = [
    ["niente ritagli", { ...base }, /almeno Post o Storia/],
    ["chiave non valida", { ...base, chiave: "1", post: POST }, /chiave/],
    ["post quadrato 1000x1000", { ...base, post: { jpg: b64("quadrata.jpg"), min: POST.min } }, /1080 di larghezza/],
    ["storia data come post (9:16 al posto di 4:5)", { ...base, post: STORIA }, /4:5/],
    ["post dato come storia", { ...base, storia: POST }, /9:16/],
    ["non JPEG", { ...base, post: { jpg: Buffer.from("ciao mondo, non sono un jpeg").toString("base64"), min: POST.min } }, /non è un JPEG/],
    ["base64 rotto", { ...base, post: { jpg: "@@@", min: POST.min } }, /base64|JPEG/],
    ["miniatura mancante", { ...base, post: { jpg: POST.jpg } }, /miniatura/],
    ["miniatura troppo pesante", { ...base, post: { jpg: POST.jpg, min: POST.jpg } }, /miniatura troppo pesante/],
  ];
  for (const [nome, corpo, re] of casi) {
    const e = await copre(() => F.caricaFoto(dip(G), corpo, utente));
    prova(`rifiutato: ${nome}`, e instanceof F.ErroreFoto && e.http === 400 && re.test(e.message), e?.message);
  }
  prova("i rifiuti avvengono PRIMA di toccare GitHub: zero chiamate", n() === 1 && G.chiamate.length === 0, String(G.chiamate.length));
  const gr = { ...POST, jpg: Buffer.concat([Buffer.from(POST.jpg, "base64"), Buffer.alloc(3 * 1024 * 1024)]).toString("base64") };
  const e3 = await copre(() => F.caricaFoto(dip(G), { ...base, post: gr }, utente));
  prova("rifiutato: oltre 3 MB", e3 instanceof F.ErroreFoto && /massimo 3 MB/.test(e3.message), e3?.message);
}

console.log("— la corsa: una resa scrive sul ramo mentre si carica");
{
  const G = repo({ file: { "gare/224/manifesto.json": "{}" } });
  G.nelMezzo = (g) => {          // la resa (rendi.yml): commit nuovo sul ramo, con una gara nuova
    const t = `tR${g.n}`; g.alberi[t] = { ...g.file(), "gare/225/manifesto.json": "{\"resa\":1}" };
    const c = `cR${g.n}`; g.commits[c] = { tree: t, parents: [g.ref] }; g.ref = c;
  };
  const r = await F.caricaFoto(dip(G), { chiave: uuid(), titolo: "Corsa", post: POST }, utente);
  prova("la foto c'è E la gara della resa pure", !!G.file()["gare/225/manifesto.json"] && G.man().voci.length === 1 && !!r.esito.commit, ROMPI ? "(con --rompi deve diventare NO)" : "");
  prova("il nostro commit discende dal ramo nuovo", G.commits[G.ref].parents[0].startsWith("cR"));
}
console.log("— la corsa fra due admin: stessa foto-numero");
{
  const G = repo();
  G.nelMezzo = async () => {};   // vuoto
  const a = F.caricaFoto(dip(G), { chiave: uuid(), titolo: "A", post: POST }, utente);
  const b = F.caricaFoto(dip(G), { chiave: uuid(), titolo: "B", post: POST }, admin2);
  await Promise.all([a, b]);
  const m = G.man();
  prova("due caricamenti insieme = due foto, numeri diversi", m.voci.length === 2 && new Set(m.voci.map(v => v.codice)).size === 2, m.voci.map(v => v.codice).join(","));
}

console.log("— GitHub dice no");
{
  const G1 = repo(); G1.tokenBuono = "ALTRO";
  const e1 = await copre(() => F.caricaFoto(dip(G1), { chiave: uuid(), titolo: "x", post: POST }, utente));
  prova("token scaduto: messaggio chiaro, 503", e1?.http === 503 && /github_pat_social scaduto|401/.test(e1.message), e1?.message);
  const G2 = repo({ guasti: { "git/trees": { volte: 9, status: 403 } } });
  const e2 = await copre(() => F.caricaFoto(dip(G2), { chiave: uuid(), titolo: "x", post: POST }, utente));
  prova("permesso mancante: dice quale permesso serve", /Contents: Read and write/.test(e2?.message || ""), e2?.message);
  const nonMosso = G2.commits[G2.ref].parents.length === 0;
  prova("e il ramo non è stato toccato", nonMosso);
  const e3 = await copre(() => F.caricaFoto({ ...dip(repo()), token: null }, { chiave: uuid(), titolo: "x", post: POST }, utente));
  prova("senza token: 503", e3?.http === 503);
  const G4 = repo({ guasti: { "git/refs/heads/uscite": { volte: 9, status: 422 } } });
  const e4 = await copre(() => F.caricaFoto(dip(G4), { chiave: uuid(), titolo: "x", post: POST }, utente));
  prova("ramo che non smette di muoversi: 5 tentativi poi 409, nessuna foto a metà", e4?.http === 409 && G4.commits[G4.ref].parents.length === 0, e4?.message);
}
console.log("— manifesto rovinato");
{
  const G = repo({ file: { [F.MANIFESTO]: "{non json" } });
  const e = await copre(() => F.caricaFoto(dip(G), { chiave: uuid(), titolo: "x", post: POST }, utente));
  prova("non riscrive un manifesto che non capisce", e?.http === 500 && G.commits[G.ref].parents.length === 0, e?.message);
}

console.log("— togliere");
{
  const G = repo();
  await F.caricaFoto(dip(G), { chiave: uuid(), titolo: "Una", post: POST, storia: STORIA }, utente);
  await F.caricaFoto(dip(G), { chiave: uuid(), titolo: "Due", post: POST }, admin2);
  const [due, una] = G.man().voci;
  const eU = await copre(() => F.togliFoto(dip(G, [{ id: 7, stato: "in_attesa" }]), { file: una.file }, utente));
  prova("in un post in coda: non si toglie", eU?.http === 409 && /post n\. 7/.test(eU.message), eU?.message);
  const eA = await copre(() => F.togliFoto(dip(G), { file: una.file }, admin2));
  prova("un altro admin non toglie la foto di Fede", eA?.http === 403, eA?.message);
  const eN = await copre(() => F.togliFoto(dip(G), { file: "../../x.jpg" }, utente));
  prova("nome file strano rifiutato", eN?.http === 400);
  const r = await F.togliFoto(dip(G, [{ id: 3, stato: "annullato" }]), { file: una.file }, utente);
  prova("un post annullato non blocca", r.esito.tolta === "FT01");
  const f = G.file();
  prova("tolti i 4 file di FT01 e la voce; FT02 intatta", !f[`gare/990000/${una.file}`] && !f[`gare/990000/min/${una.file}`] && !f[`gare/990000/storie/${una.file}`] && !f[`gare/990000/storie/min/${una.file}`] && !!f[`gare/990000/${due.file}`] && G.man().voci.length === 1 && G.man().storie === 0);
  const r2 = await F.togliFoto(dip(G), { file: una.file }, utente);
  prova("toglierla due volte non fa danni", r2.esito.gia_tolta === true);
  const r3 = await F.togliFoto(dip(G), { file: due.file }, admin2);
  prova("l'autore la toglie, il manifesto resta valido e vuoto", r3.esito.tolta === "FT02" && G.man().voci.length === 0);
}
console.log(`\nBANCO C2 FUNZIONE: ${ok} ok / ${no} NO`);
process.exit(no ? 1 : 0);
