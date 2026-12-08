/* ============================================================================
   Edge Function `social` — C3 (05/10/2026): LE USCITE AUTOMATICHE DOPO LA GARA.
   Piano: PIANO_PANNELLO_ADMIN_2026-10-02.md, chat C3. SQL: migrazioni_s2/11_UP_social_auto.sql

   Chi lo chiama: la sveglia del database (social_auto_coda → pg_cron → social_auto_chiama)
   con il segreto social_cron, {azione:"piano_auto", id}. Mai il browser.
   Cosa fa: legge le REGOLE (config.social_piano), il manifesto della resa su GitHub
   Pages, e per ogni regola attiva mette in coda UN post programmato passando dalla
   STESSA strada di «Programma» del pannello (pubblicaOra di logica.ts, intatta):
   stessi controlli (manifesto, versione, misure, JPEG raggiungibili, didascalia,
   account Meta), stessa riga in post_social, stessa sveglia della FASE 4.

   Regole fatte codice:
   - chiave del post = sha-256 di «dhn-auto:<resa>:<regola>» in forma di uuid → la
     stessa regola sulla stessa resa NON produce mai due post (UNIQUE in post_social),
     anche se la DG ripubblica, ufficializza, o la sveglia suona due volte; un post
     automatico ANNULLATO resta annullato (la chiave c'è già);
   - la gara finta 990000 (le foto di C2) è rifiutata qui, oltre che nel database;
   - si parte solo da una resa NUOVA (manifesto generato dopo il clic della DG) e da
     una sessione che il database dice pubblicata; regola «serve ufficiale» = sessione
     ufficiale nel database E bollo «ufficiale» sulle grafiche;
   - resa non ancora pronta (o GitHub giù) → riprova fra 3 minuti, al massimo 10 volte,
     poi «fermo» + avviso; un errore di UNA regola (es. didascalia troppo lunga) non
     ferma le altre;
   - ora della regola già passata: se da meno di 12 ore → esce fra 5 minuti
     («in ritardo»), se da più di 12 ore → saltata (la DG ha pubblicato giorni dopo);
   - «subito» = fra 5 minuti: il tempo che arrivi l'avviso nel canale staff e che
     qualcuno lo annulli dal telefono.
   v9 (stesso giorno, dopo l'agente di verifica):
   - niente DOPPIONI con un post messo A MANO (es. «Proponi il piano» mentre le automatiche
     erano in pausa): se sulla stessa resa c'è già un post vivo dello stesso formato con
     una di queste grafiche, la regola si salta («già programmata a mano»); idem un post
     automatico di un'ALTRA regola con le stesse identiche grafiche (regola rifatta con id nuovo);
   - «resa nuova» giudicata dall'INIZIO della resa (generato − secondi), non dalla fine;
   - un'eccezione non lascia più la riga «in corso» muta: riprova, e alla fine avviso;
   - data della gara mancante = regola «giorno» saltata col motivo, non un errore;
   - ora prevista a meno di 4 minuti = «in ritardo» (+5 min): niente 400 se il giro è lento.
   ========================================================================== */
import { pubblicaOra, BASE_PAGES, type Dipendenze } from "./logica.ts";

export const FOTO_GARA = 990000;
export const RIPROVA_MIN = 3;
export const MAX_GIRI = 10;
export const SUBITO_MS = 5 * 60e3;
export const RITARDO_MAX_MS = 12 * 3600e3;
export const MIN_ANTICIPO_AUTO_MS = 4 * 60e3;            // logica.ts vuole ≥ 2 min: 2 min di margine per un giro lento

export type Regola = {
  id: string; nome: string; attiva: boolean; sessione: "gara" | "qualifica";
  grafiche: string[]; formato: "post" | "storia"; quando: "subito" | "dopo" | "giorno";
  dopo_min?: number; giorno?: number; ora?: string; piattaforme: string[]; serve: "provvisorio" | "ufficiale";
};
export type DipAuto = {
  d: Dipendenze;
  prendi: (id: number) => Promise<any>;
  chiudi: (id: number, stato: string | null, esito: any, riprovaMin?: number | null) => Promise<any>;
  avvisa: (testo: string, chiave: string) => Promise<any>;
  postDellaResa?: (resa: number) => Promise<any[]>;      // id, stato, formato, immagini, regola, prova
};
const VIVI = ["in_attesa", "in_invio", "pubblicato", "parziale", "incerto", "da_ricontrollare"];
/* c'è già un post che fa la stessa cosa? (non conta quello di QUESTA regola: lo copre la chiave) */
export function giaCoperta(x: any, posts: any[]): any | null {
  const fx = new Set<string>(x.files || []);
  for (const p of posts || []) {
    if (p.prova || !VIVI.includes(p.stato) || (p.formato || "post") !== x.formato || p.regola === x.regola) continue;
    const fp: string[] = (p.immagini || []).map((i: any) => i.file);
    if (!p.regola && fp.some((f) => fx.has(f))) return { post_id: p.id, motivo: `già programmata a mano (post n. ${p.id}, ${p.stato})` };
    if (p.regola && fp.length === fx.size && fp.every((f) => fx.has(f))) return { post_id: p.id, motivo: `stesse grafiche già messe dalla regola «${p.regola}» (post n. ${p.id})` };
  }
  return null;
}
const adesso = (d: Dipendenze) => (d.ora ? d.ora() : Date.now());

/* ------------------------------------------------------------ ore di Roma */
function scartoRoma(ms: number): number {
  const f = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Rome", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const p: any = Object.fromEntries(f.formatToParts(ms).map((x) => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(ms / 1000) * 1000;
}
export function romaMs(y: number, m: number, d: number, hh: number, mi: number): number {
  const g = Date.UTC(y, m - 1, d, hh, mi);
  const t = g - scartoRoma(g);
  return g - scartoRoma(t);
}
export function romaParti(ms: number) {
  const f = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit" });
  const p: any = Object.fromEntries(f.formatToParts(ms).map((x) => [x.type, x.value]));
  return { y: +p.year, m: +p.month, d: +p.day };
}
export function romaTesto(ms: number): string {
  return new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(ms);
}

/* ------------------------------------------------------------ regole */
export function leggiRegole(valore: unknown): { regole: Regola[]; errore: string | null } {
  try {
    const x = typeof valore === "string" ? JSON.parse(valore) : valore;
    if (!Array.isArray(x)) throw new Error("non è una lista");
    // le righe del formato vecchio (FASE 5, senza id) non sono regole automatiche
    return { regole: x.filter((r: any) => r && typeof r.id === "string" && typeof r.attiva === "boolean"), errore: null };
  } catch (e: any) { return { regole: [], errore: `config.social_piano illeggibile: ${e?.message || e}` }; }
}

/* uuid fisso per resa + regola: mai due post per la stessa coppia */
export async function chiaveAuto(resa: number, regola: string): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`dhn-auto:${resa}:${regola}`)));
  const x = [...h.slice(0, 16)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20, 32)}`;
}

/* la didascalia della resa + firma + hashtag di adesso: la stessa regola del pannello
   (socialApplicaFissi in sito/admin/moduli/social.js) */
export function applicaFissi(t: string, hashtag: string | null, firma: string | null): string {
  if (hashtag == null) return String(t || "");
  const r = String(t || "").replace(/\s+$/, "").split("\n");
  if (r.length > 1 && /^\s*(#[^\s#]+\s*)+$/.test(r[r.length - 1])) r.pop();
  let x = r.join("\n").replace(/\s+$/, "");
  if (firma && !x.includes(firma)) x += `\n\n${firma}`;
  if (hashtag) x += `\n\n${hashtag}`;
  return x;
}

/* quando esce: un numero (ms) o il motivo per cui la regola si salta */
export function quandoRegola(r: Regola, man: any, ora: number): { ms?: number; nota?: string; salta?: string } {
  let ms: number;
  if (r.quando === "subito") ms = ora + SUBITO_MS;
  else if (r.quando === "dopo") ms = ora + Math.max(5, Number(r.dopo_min) || 0) * 60e3;
  else {
    if (!Number.isFinite(Date.parse(man?.data_gara))) return { salta: "la resa non dice la data della gara: regola «giorno e ora» saltata" };
    const base = romaParti(Date.parse(man.data_gara) - 6 * 3600e3);       // la sera della gara (come il pannello)
    const [hh, mi] = String(r.ora || "19:00").split(":").map(Number);
    const g = new Date(Date.UTC(base.y, base.m - 1, base.d + (Number(r.giorno) || 0)));
    ms = romaMs(g.getUTCFullYear(), g.getUTCMonth() + 1, g.getUTCDate(), hh || 0, mi || 0);
  }
  if (ms < ora + MIN_ANTICIPO_AUTO_MS) {
    if (ms < ora - RITARDO_MAX_MS) return { salta: `ora prevista (${romaTesto(ms)}) passata da più di 12 ore: la DG ha pubblicato tardi` };
    const nota = `in ritardo: l'ora prevista era ${romaTesto(ms)}`;
    ms = Math.ceil((ora + SUBITO_MS) / 60e3) * 60e3;
    return { ms, nota };
  }
  return { ms: Math.ceil(ms / 60e3) * 60e3 };
}

/* ------------------------------------------------------------ il piano (puro) */
/* Cosa farebbero le regole su questa resa, adesso. Niente rete, niente database:
   lo usano sia l'uscita vera sia l'anteprima del pannello. */
export function calcolaPiano(regole: Regola[], man: any, modo: string, ufficiale: boolean, cfg: { hashtag: string | null; firma: string | null }, ora: number) {
  const voci = man?.voci || [];
  return regole.filter((r) => r.sessione === modo).map((r) => {
    const base: any = { regola: r.id, nome: r.nome, formato: r.formato, piattaforme: r.piattaforme, serve: r.serve };
    if (!r.attiva) return { ...base, salta: "regola spenta" };
    if (r.serve === "ufficiale" && !ufficiale) return { ...base, salta: "aspetta l'Ufficializza", aspetta: true };
    let vv = (r.grafiche || []).map((c) => voci.find((v: any) => v.codice === String(c).padStart(2, "0"))).filter(Boolean);
    if (r.formato === "storia") vv = vv.filter((v: any) => v.storia?.file).slice(0, 1);
    const mancano = (r.grafiche || []).filter((c) => !vv.some((v: any) => v.codice === String(c).padStart(2, "0")));
    if (!vv.length) return { ...base, salta: r.formato === "storia" ? "nessuna storia di queste grafiche in questa resa" : "nessuna di queste grafiche c'è in questa resa", mancano };
    const q = quandoRegola(r, man, ora);
    if (q.salta) return { ...base, salta: q.salta, mancano };
    return { ...base, ms: q.ms, nota: q.nota || null, mancano, files: vv.map((v: any) => v.file), codici: vv.map((v: any) => v.codice),
             didascalia: r.formato === "storia" ? "" : applicaFissi(vv[0].didascalia || "", cfg.hashtag, cfg.firma) };
  });
}

async function leggiManifesto(d: Dipendenze, resa: number) {
  try {
    const r = await d.fetch(`${BASE_PAGES}/gare/${resa}/manifesto.json?t=${adesso(d)}`);
    if (!r.ok) return { errore: `manifesto della resa ${resa}: GitHub Pages risponde ${r.status}` };
    return { man: await r.json() };
  } catch (e: any) { return { errore: `GitHub Pages non risponde: ${e?.message || e}` }; }
}
const PIATT = (p: string[]) => p.map((x) => (x === "instagram" ? "Instagram" : "Facebook")).join(" + ");

/* ------------------------------------------------------------ l'uscita vera */
export async function pianoAuto(dep: DipAuto, id: number) {
  const d = dep.d;
  const p = await dep.prendi(id);
  if (p?.esito !== "presa") return { id, esito: p?.esito || "niente", stato: p?.stato ?? null };
  const riga = p.riga;
  try { return await pianoAutoRiga(dep, id, p); }
  catch (e: any) {
    const motivo = `errore inatteso nella funzione: ${String(e?.message || e).slice(0, 300)}`;
    console.error(`piano_auto ${id}:`, e);
    if (riga.tentativi >= MAX_GIRI) {
      await dep.avvisa(`⚠️ **Uscite automatiche NON messe in coda** — resa ${riga.resa_id}: ${motivo}. Se servono, programmale a mano dal Calendario.`, `eccezione:${id}`);
      await dep.chiudi(id, "fermo", { motivo, nuovi: riga.esito?.nuovi || [] }, null);
      return { id, esito: "fermo", motivo };
    }
    await dep.chiudi(id, null, { motivo, tentativi: riga.tentativi, nuovi: riga.esito?.nuovi || [] }, RIPROVA_MIN);
    return { id, esito: "riprova", motivo };
  }
}
async function pianoAutoRiga(dep: DipAuto, id: number, p: any) {
  const d = dep.d;
  const riga = p.riga;
  const resa = Number(riga.resa_id);
  const chiudi = (stato: string, esito: any) => dep.chiudi(id, stato, esito, null).then(() => ({ id, esito: stato, ...esito }));
  if (resa === FOTO_GARA) return chiudi("fermo", { motivo: "la gara finta 990000 (foto caricate) non ha uscite automatiche" });
  if (!p.sessione?.pubblicata) return chiudi("fermo", { motivo: `la sessione ${resa} non risulta pubblicata dalla Direzione Gara` });

  const { regole, errore } = leggiRegole(p.config?.social_piano);
  if (errore) { await dep.avvisa(`⚠️ **Uscite automatiche FERME** — ${errore}. Correggi le regole dal pannello (Social → Calendario → 🤖 Regole).`, `regole:${id}`); return chiudi("fermo", { motivo: errore }); }
  const attive = regole.filter((r) => r.attiva && r.sessione === riga.modo);
  if (!attive.length) return chiudi("fatto", { motivo: `nessuna regola attiva per «${riga.modo}»` });

  /* la resa deve essere QUELLA fatta dopo il clic della DG */
  const riprova = async (motivo: string) => {
    if (riga.tentativi >= MAX_GIRI) {
      await dep.avvisa(`⚠️ **Uscite automatiche NON messe in coda** — resa ${resa}: ${motivo} (dopo ${riga.tentativi} tentativi, ~${riga.tentativi * RIPROVA_MIN} min). Se servono, programmale a mano dal Calendario.`, `fermo:${id}`);
      return chiudi("fermo", { motivo, tentativi: riga.tentativi });
    }
    await dep.chiudi(id, null, { motivo, tentativi: riga.tentativi, nuovi: riga.esito?.nuovi || [] }, RIPROVA_MIN);
    return { id, esito: "riprova", motivo };
  };
  const lm: any = await leggiManifesto(d, resa);
  if (!lm.man) return riprova(lm.errore);
  const man = lm.man;
  if ((man.modo || "gara") !== riga.modo) return riprova(`la resa ${resa} su GitHub è «${man.modo || "gara"}», non «${riga.modo}»`);
  /* l'INIZIO della resa (fine − durata) deve essere dopo il clic: una resa partita prima ha letto dati vecchi */
  const inizio = Date.parse(man.generato) - (Number(man.secondi) || 0) * 1000;
  if (!(inizio >= Date.parse(riga.richiesto_il))) return riprova(`le grafiche nuove non sono ancora pronte (su GitHub c'è la resa del ${man.generato})`);

  const ufficiale = !!p.sessione.ufficiale && man.stato === "ufficiale";
  const cfg = { hashtag: p.config?.social_hashtag ?? null, firma: p.config?.social_firma ?? "" };
  const piano = calcolaPiano(attive, man, riga.modo, ufficiale, cfg, adesso(d));

  const nuovi: any[] = [], gia: any[] = [], saltate: any[] = [], errori: any[] = [];
  const giaMiei = new Set<number>((riga.esito?.nuovi || []).map((x: any) => Number(x.post_id)));
  const esistenti = dep.postDellaResa ? await dep.postDellaResa(resa) : [];
  let daRiprovare: string | null = null;
  for (const x of piano) {
    if (x.salta) { (x.aspetta ? gia : saltate).push(x); continue; }
    const coperta = giaCoperta(x, esistenti);
    if (coperta) { gia.push({ ...x, post_id: coperta.post_id, salta: coperta.motivo }); continue; }
    const chiave = await chiaveAuto(resa, x.regola);
    const dAuto: Dipendenze = { ...d, db: { ...d.db, inserisci: (r: any) => d.db.inserisci({ ...r, regola: x.regola, creato_da: null, creato_da_email: "automatico" }) } };
    const corpo = { chiave, gara_id: resa, files: x.files, versione: man.generato, formato: x.formato,
      didascalia: x.didascalia, link_sito: x.formato !== "storia", piattaforme: x.piattaforme, quando: new Date(x.ms).toISOString() };
    let r: any;
    try { r = await pubblicaOra(dAuto, corpo, { id: null as any, email: "automatico" }); }
    catch (e: any) { r = { http: 500, esito: { errore: String(e?.message || e) } }; }
    if (r.http === 200 && r.esito?.ripetuta) {
      const post = r.esito.post || {};
      // messo in coda da QUESTA riga a un tentativo precedente (riprova dopo un 409/502): conta come nuovo
      (giaMiei.has(Number(post.id)) && post.stato === "in_attesa" ? nuovi : gia)
        .push({ ...x, post_id: post.id, stato: post.stato, ms: Date.parse(post.programmato_per) || x.ms });
    } else if (r.http === 200) nuovi.push({ ...x, post_id: r.esito.post?.id });
    else if (r.http === 409 || r.http >= 500) { daRiprovare = `${x.nome}: ${r.esito?.errore}`; errori.push({ ...x, errore: r.esito?.errore, http: r.http }); }
    else errori.push({ ...x, errore: r.esito?.errore, http: r.http });
  }
  const esito = {
    resa, modo: riga.modo, fase: riga.fase, bollo: man.stato, versione: man.generato,
    nuovi: nuovi.map((x) => ({ regola: x.regola, post_id: x.post_id, quando: new Date(x.ms).toISOString(), nota: x.nota })),
    gia: gia.map((x) => ({ regola: x.regola, post_id: x.post_id ?? null, stato: x.stato ?? null, motivo: x.salta ?? null })),
    saltate: saltate.map((x) => ({ regola: x.regola, motivo: x.salta })),
    errori: errori.map((x) => ({ regola: x.regola, errore: x.errore })),
  };
  if (daRiprovare && riga.tentativi < MAX_GIRI) { await dep.chiudi(id, null, esito, RIPROVA_MIN); return { id, esito: "riprova", ...esito }; }

  /* l'avviso nel canale staff: solo se c'è qualcosa da sapere */
  if (nuovi.length || errori.length || saltate.some((x) => /passata/.test(x.salta))) {
    const titolo = `${man.categoria || ""} · GP ${man.gp_nome || "?"}${man.round != null ? " R" + man.round : ""}${riga.modo === "qualifica" ? " · qualifica" : ""} (${man.stato === "ufficiale" ? "ufficiale" : "provvisorio"})`;
    const righe = [`🤖 **Uscite automatiche** — ${titolo}`];
    for (const x of nuovi.sort((a, b) => a.ms - b.ms))
      righe.push(`• ${romaTesto(x.ms)} — ${x.nome}${x.formato === "storia" ? " (storia)" : ""} [${x.codici.join("+")}] · ${PIATT(x.piattaforme)}${x.nota ? ` · ${x.nota}` : ""}${x.mancano?.length ? ` · mancano ${x.mancano.join(", ")}` : ""}`);
    if (!nuovi.length) righe.push("Nessuna uscita nuova in coda.");
    for (const x of saltate) if (x.salta !== "regola spenta") righe.push(`↷ saltata: ${x.nome} — ${x.salta}`);
    for (const x of errori) righe.push(`✗ NON in coda: ${x.nome} — ${x.errore}`);
    if (man.stato !== "ufficiale" && nuovi.length) righe.push("⚠ Risultato PROVVISORIO: se le grafiche cambiano coi dati, il post si ferma da solo e arriva un avviso.");
    if (nuovi.length) righe.push("Annulla o sposta: pannello admin → Social → Calendario (i post col 🤖).");
    await dep.avvisa(righe.join("\n"), `fatto:${id}`);
  }
  return chiudi(errori.length && !nuovi.length ? "fermo" : "fatto", esito);
}

/* ------------------------------------------------------------ l'anteprima (admin) */
/* Cosa uscirebbe ADESSO per questa resa con le regole salvate. Non scrive niente. */
export async function anteprimaPiano(d: Dipendenze, resa: number, modo: string | null, ufficialeDb: boolean, cfgRaw: any) {
  if (resa === FOTO_GARA) return { http: 400, esito: { errore: "la gara finta delle foto non ha uscite automatiche" } };
  const lm: any = await leggiManifesto(d, resa);
  if (!lm.man) return { http: 404, esito: { errore: lm.errore } };
  const man = lm.man; const m = modo || man.modo || "gara";
  const { regole, errore } = leggiRegole(cfgRaw?.social_piano);
  if (errore) return { http: 400, esito: { errore } };
  const ufficiale = ufficialeDb && man.stato === "ufficiale";
  const piano = calcolaPiano(regole, man, m, ufficiale, { hashtag: cfgRaw?.social_hashtag ?? null, firma: cfgRaw?.social_firma ?? "" }, adesso(d));
  const voci = await Promise.all(piano.map(async (x) => ({ ...x, chiave: await chiaveAuto(resa, x.regola), quando: x.ms ? new Date(x.ms).toISOString() : null })));
  return { http: 200, esito: { resa, modo: m, bollo: man.stato, versione: man.generato, piano: voci } };
}
