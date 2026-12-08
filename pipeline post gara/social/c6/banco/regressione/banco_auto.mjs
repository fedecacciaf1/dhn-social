/* Banco C3 — le uscite automatiche (auto.ts) sopra la logica VERA dei post (logica.ts, intatta).
   GitHub Pages, Meta e database FINTI; il tempo è finto (ora che si sposta a mano).
   node --experimental-strip-types banco_auto.mjs            → tutto verde atteso
   node --experimental-strip-types banco_auto.mjs --rompi    → database senza UNIQUE sulla chiave:
                                                              devono diventare rosse le prove dei doppioni */
const A = await import("../../funzione/auto.ts");
const ROMPI = process.argv.includes("--rompi");
let ok = 0, no = 0;
const prova = (nome, c, extra = "") => { if (c) { ok++; console.log("  ok  " + nome); } else { no++; console.log("  NO  " + nome + (extra ? " → " + extra : "")); } };

/* ---------------- le regole (= quelle scritte nel database il 05/10) */
const REGOLE = [
  { id: "risultato", nome: "Risultato", attiva: true, sessione: "gara", grafiche: ["02", "01"], formato: "post", quando: "giorno", giorno: 0, ora: "23:30", piattaforme: ["instagram", "facebook"], serve: "provvisorio" },
  { id: "storia-vincitore", nome: "Storia del vincitore", attiva: true, sessione: "gara", grafiche: ["02"], formato: "storia", quando: "giorno", giorno: 0, ora: "23:35", piattaforme: ["instagram", "facebook"], serve: "provvisorio" },
  { id: "classifiche", nome: "Classifiche", attiva: true, sessione: "gara", grafiche: ["03", "04"], formato: "post", quando: "giorno", giorno: 1, ora: "13:00", piattaforme: ["instagram", "facebook"], serve: "provvisorio" },
  { id: "storia-classifica", nome: "Storia della classifica", attiva: true, sessione: "gara", grafiche: ["03"], formato: "storia", quando: "giorno", giorno: 1, ora: "13:05", piattaforme: ["instagram", "facebook"], serve: "provvisorio" },
  { id: "qualifica-giro-veloce", nome: "Qualifica e giro veloce", attiva: true, sessione: "gara", grafiche: ["05", "13", "12"], formato: "post", quando: "giorno", giorno: 1, ora: "19:00", piattaforme: ["instagram", "facebook"], serve: "provvisorio" },
  { id: "numeri-gara", nome: "I numeri della gara", attiva: true, sessione: "gara", grafiche: ["14", "18", "19", "20"], formato: "post", quando: "giorno", giorno: 2, ora: "19:00", piattaforme: ["instagram", "facebook"], serve: "provvisorio" },
  { id: "pole", nome: "POLE (prima della gara)", attiva: false, sessione: "qualifica", grafiche: ["05"], formato: "post", quando: "subito", piattaforme: ["instagram", "facebook"], serve: "provvisorio" },
];
let CONFIG = { social_piano: JSON.stringify(REGOLE), social_hashtag: "#DHNChampionship #F126 #simracing", social_firma: "Firma DHN" };

/* ---------------- GitHub Pages finto: manifesti per resa */
const voce = (cod, nome, storia = true) => ({ codice: cod, titolo: nome, file: `${cod}-${nome.toLowerCase()}.jpg`, larghezza: 1080, altezza: 1350,
  didascalia: `Didascalia ${cod}\n\n#DHNChampionship #F125 #simracing`, ...(storia ? { storia: { file: `storie/${cod}-${nome.toLowerCase()}.jpg`, larghezza: 1080, altezza: 1920 } } : {}) });
const MAN = {};
const manGara = (resa, generato, stato = "provvisorio", dataGara = "2026-10-08T21:20:00Z", senza = []) => (MAN[resa] = {
  generato, gara_id: resa, stato, impronta_dati: "imp" + resa, data_gara: dataGara, categoria: "ROOKIE", gp_nome: "Spagna", round: 4,
  voci: ["01 risultato", "02 vincitore", "03 piloti", "04 scuderie", "05 pole", "12 giroveloce", "13 griglia", "18 sorpassi", "19 rimonta", "20 costanza"]
    .map((x) => x.split(" ")).filter(([c]) => !senza.includes(c)).map(([c, n]) => voce(c, n, c !== "01")),
});
let pagesGiu = false;

/* ---------------- Meta finto */
let tokenOk = true; const metaChiamate = [];
const r = (b, s = 200, t = "application/json") => ({ ok: s < 400, status: s, headers: { get: () => t }, json: async () => b });
const FETCH = async (url, init = {}) => {
  const u = new URL(url), metodo = init.method || "GET";
  if (u.host === "fedecacciaf1.github.io") {
    if (pagesGiu) throw new Error("ECONNRESET");
    const m = u.pathname.match(/\/gare\/(\d+)\/manifesto\.json$/);
    if (m) return MAN[m[1]] ? r(MAN[m[1]]) : r({}, 404);
    return metodo === "HEAD" ? r(null, 200, "image/jpeg") : r(null, 404);
  }
  metaChiamate.push(`${metodo} ${u.pathname}`);
  if (!tokenOk) return r({ error: { code: 190, message: "token scaduto" } }, 400);
  const path = u.pathname.replace("/v25.0/", "");
  if (path === "me") return r({ id: "PAG1", name: "DHN Multiverse" });
  if (path === "PAG1") return r({ instagram_business_account: { id: "IG1", username: "dhnmultiverse" } });
  if (path === "IG1/content_publishing_limit") return r({ data: [{ quota_usage: 3, config: { quota_total: 100 } }] });
  return r({ error: { code: 1, message: "Meta: questa chiamata non doveva partire (" + path + ")" } }, 400);
};

/* ---------------- database finto */
let ora = Date.parse("2026-10-08T21:40:00Z");      // giovedì 08/10 23:40 di Roma: la DG ha pubblicato da poco
const POST = []; let pid = 100;
const CODA = {}; let auto = "accesa"; const AVVISI = [], CHIUSE = [];
const db = {
  async inserisci(riga) {
    if (!ROMPI && POST.some((p) => p.chiave === riga.chiave)) return { doppia: true };
    const x = { id: ++pid, creato_il: new Date(ora).toISOString(), ...riga }; POST.push(x); return { riga: x };
  },
  async perChiave(k) { return ROMPI ? null : POST.find((p) => p.chiave === k) || null; },
  async aggiorna(id, campi) { Object.assign(POST.find((p) => p.id === id), campi); },
};
const d = { fetch: FETCH, token: "TOKEN", db, ora: () => ora, attendi: async () => {} };
const sessioni = {};   // resa → {pubblicata, ufficiale}
const dep = {
  d,
  async prendi(id) {
    const c = CODA[id];
    if (!c || c.stato !== "attesa" || Date.parse(c.prossimo) > ora + 60e3) return { esito: "niente", stato: c?.stato };
    c.stato = "in_corso"; c.tentativi++;
    if (auto !== "accesa") { c.stato = "pausa"; return { esito: "pausa" }; }
    return { esito: "presa", riga: { ...c }, sessione: sessioni[c.resa_id] || null, config: { ...CONFIG } };
  },
  async chiudi(id, stato, esito, riprova) {
    const c = CODA[id]; CHIUSE.push({ id, stato, riprova, esito });
    if (riprova != null) { c.stato = "attesa"; c.prossimo = new Date(ora + riprova * 60e3).toISOString(); c.esito = esito; return "armata"; }
    c.stato = stato; c.esito = esito; return stato;
  },
  async avvisa(testo, chiave) { AVVISI.push({ testo, chiave }); return "discord:1"; },
  async postDellaResa(resa) { if (globalThis.__rompiLettura) throw new Error("rete giù verso il database"); return POST.filter((p) => p.gara_id === resa); },
};
let cid = 0;
const accoda = (resa, modo = "gara", fase = "provvisorio") => { const id = ++cid; CODA[id] = { id, resa_id: resa, modo, sessione_id: resa, fase, creato_il: new Date(ora).toISOString(), richiesto_il: new Date(ora).toISOString(), prossimo: new Date(ora).toISOString(), tentativi: 0, stato: "attesa" }; return id; };
const postDi = (resa) => POST.filter((p) => p.gara_id === resa);
const roma = (iso) => new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(Date.parse(iso));

/* ================= 1. ore di Roma, anche al cambio dell'ora (25/10/2026) */
console.log("— ore di Roma");
prova("romaMs 08/10 23:30 = 21:30 UTC (ora legale)", A.romaMs(2026, 10, 8, 23, 30) === Date.parse("2026-10-08T21:30:00Z"));
prova("romaMs 26/10 13:00 = 12:00 UTC (ora solare)", A.romaMs(2026, 10, 26, 13, 0) === Date.parse("2026-10-26T12:00:00Z"));
prova("romaMs 25/10 13:00 (giorno del cambio) = 12:00 UTC", A.romaMs(2026, 10, 25, 13, 0) === Date.parse("2026-10-25T12:00:00Z"));

/* ================= 2. chiave fissa */
console.log("— chiave");
const k1 = await A.chiaveAuto(501, "risultato"), k1b = await A.chiaveAuto(501, "risultato"), k2 = await A.chiaveAuto(501, "classifiche"), k3 = await A.chiaveAuto(502, "risultato");
prova("stessa resa+regola = stessa chiave", k1 === k1b);
prova("regola o resa diversa = chiave diversa", k1 !== k2 && k1 !== k3);
prova("la chiave ha la forma uuid che logica.ts accetta", /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(k1));

/* ================= 3. pausa */
console.log("— interruttore in pausa");
manGara(501, "2026-10-08T21:38:00Z"); sessioni[501] = { pubblicata: true, ufficiale: false };
auto = "pausa"; let c = accoda(501);
let e = await A.pianoAuto(dep, c);
prova("in pausa: niente post", postDi(501).length === 0 && e.esito === "pausa");
prova("in pausa: nessuna chiamata a Meta", metaChiamate.length === 0);
auto = "accesa";

/* ================= 4. la serata normale: provvisorio pubblicato 23:29, resa pronta 23:38 */
console.log("— serata normale (provvisorio)");
c = accoda(501); CODA[c].richiesto_il = "2026-10-08T21:29:00Z";
e = await A.pianoAuto(dep, c);
let ps = postDi(501);
prova("6 regole gara attive → 6 post in coda (POLE spenta e di qualifica: fuori)", ps.length === 6, `${ps.length} post · ${JSON.stringify(e).slice(0, 300)}`);
prova("tutti «in_attesa», con regola, senza autore, email «automatico»", ps.every((p) => p.stato === "in_attesa" && p.regola && p.creato_da === null && p.creato_da_email === "automatico"));
const P = Object.fromEntries(ps.map((p) => [p.regola, p]));
prova("Risultato: era 23:30, la resa è delle 23:38 → esce 23:45 (in ritardo, +5 min)", roma(P.risultato?.programmato_per) === "08/10, 23:45", roma(P.risultato?.programmato_per));
prova("Storia del vincitore 23:35 → anche lei 23:45", roma(P["storia-vincitore"]?.programmato_per) === "08/10, 23:45");
prova("Classifiche: venerdì 09/10 13:00 di Roma", roma(P.classifiche?.programmato_per) === "09/10, 13:00");
prova("I numeri della gara: sabato 10/10 19:00", roma(P["numeri-gara"]?.programmato_per) === "10/10, 19:00");
prova("Risultato = carosello 02 + 01 nell'ordine della regola", P.risultato?.immagini.map((x) => x.codice).join(",") === "02,01");
prova("Storia = formato storia, file da storie/, niente testo, niente link", P["storia-vincitore"]?.formato === "storia" && /\/storie\//.test(P["storia-vincitore"].immagini[0].url) && P["storia-vincitore"].didascalia === "" && P["storia-vincitore"].link_sito === false);
prova("Didascalia: hashtag di ADESSO (#F126) al posto di quelli della resa, firma sopra", /Firma DHN\n\n#DHNChampionship #F126 #simracing$/.test(P.risultato?.didascalia || "") && !/#F125/.test(P.risultato?.didascalia || ""));
prova("Post col link al sito acceso (come di serie nel pannello)", P.risultato?.link_sito === true);
prova("versione e impronta della resa scritte nel post (servono alla FASE 4)", P.risultato?.versione_grafica === "2026-10-08T21:38:00Z" && P.risultato?.impronta_dati === "imp501");
prova("chiave = quella fissa di resa+regola", P.risultato?.chiave === k1);
prova("I numeri: la 14 manca nella resa → carosello delle 3 che ci sono", P["numeri-gara"]?.immagini.map((x) => x.codice).join(",") === "18,19,20");
prova("riga della coda chiusa «fatto»", CODA[c].stato === "fatto");
prova("UN avviso nel canale staff, con le ore e «annulla»", AVVISI.length === 1 && /23:45/.test(AVVISI[0].testo) && /Annulla o sposta/.test(AVVISI[0].testo) && /PROVVISORIO/.test(AVVISI[0].testo), AVVISI[0]?.testo);
prova("nessun post mandato a Meta adesso (solo lettura account)", metaChiamate.every((x) => x.startsWith("GET")));

/* ================= 5. la sveglia suona due volte / la DG ripubblica */
console.log("— mai due volte");
const prima = POST.length, avvPrima = AVVISI.length;
c = accoda(501); CODA[c].richiesto_il = "2026-10-08T21:29:00Z";
e = await A.pianoAuto(dep, c);
prova("seconda pubblicazione: 0 post nuovi", POST.length === prima, `${POST.length - prima} nuovi`);
prova("e nessun secondo avviso", AVVISI.length === avvPrima);
POST.find((p) => p.regola === "classifiche").stato = "annullato";
c = accoda(501); CODA[c].richiesto_il = "2026-10-08T21:29:00Z";
await A.pianoAuto(dep, c);
prova("un post automatico ANNULLATO dal telefono non rinasce", POST.filter((p) => p.gara_id === 501 && p.regola === "classifiche").length === 1);

/* ================= 6. resa non ancora pronta → riprova, poi fermo */
console.log("— resa in ritardo");
manGara(502, "2026-10-08T20:00:00Z"); sessioni[502] = { pubblicata: true, ufficiale: false };
c = accoda(502); CODA[c].richiesto_il = "2026-10-08T21:39:00Z";
e = await A.pianoAuto(dep, c);
prova("manifesto più vecchio del clic → riprova fra 3 min, niente post", e.esito === "riprova" && CHIUSE.at(-1).riprova === 3 && postDi(502).length === 0, JSON.stringify(e));
manGara(502, "2026-10-08T21:41:00Z");
ora += 3 * 60e3;
e = await A.pianoAuto(dep, c);
prova("al giro dopo la resa c'è → post in coda", postDi(502).length === 6 && CODA[c].stato === "fatto", `${postDi(502).length}`);
manGara(503, "2026-10-08T20:00:00Z"); sessioni[503] = { pubblicata: true, ufficiale: false };
c = accoda(503); CODA[c].richiesto_il = new Date(ora).toISOString();
const avv = AVVISI.length;
for (let k = 0; k < 12 && CODA[c].stato === "attesa"; k++) { ora += 3 * 60e3; await A.pianoAuto(dep, c); }
prova("dopo 10 tentativi: «fermo» + avviso «programmale a mano»", CODA[c].stato === "fermo" && CODA[c].tentativi === 10 && AVVISI.length === avv + 1 && /a mano/.test(AVVISI.at(-1).testo), `${CODA[c].stato} ${CODA[c].tentativi}`);
pagesGiu = true; manGara(504, new Date(ora + 60e3).toISOString()); sessioni[504] = { pubblicata: true, ufficiale: false };
c = accoda(504); e = await A.pianoAuto(dep, c);
prova("GitHub Pages giù → riprova, niente rotto", e.esito === "riprova" && postDi(504).length === 0);
pagesGiu = false;

/* ================= 7. «serve l'ufficiale» */
console.log("— regola che vuole l'ufficiale");
CONFIG = { ...CONFIG, social_piano: JSON.stringify(REGOLE.map((x) => x.id === "classifiche" ? { ...x, serve: "ufficiale" } : x)) };
ora = Date.parse("2026-10-08T21:50:00Z");
manGara(505, "2026-10-08T21:48:00Z"); sessioni[505] = { pubblicata: true, ufficiale: false };
c = accoda(505); CODA[c].richiesto_il = "2026-10-08T21:44:00Z"; await A.pianoAuto(dep, c);
prova("al provvisorio: 5 post, le Classifiche aspettano", postDi(505).length === 5 && !postDi(505).some((p) => p.regola === "classifiche"));
ora = Date.parse("2026-10-09T09:00:00Z");
sessioni[505] = { pubblicata: true, ufficiale: true };
c = accoda(505, "gara", "ufficiale"); CODA[c].richiesto_il = "2026-10-09T08:55:00Z";
e = await A.pianoAuto(dep, c);
prova("DB ufficiale ma grafiche ancora PROVVISORIE → riprova (resa vecchia)", e.esito === "riprova");
manGara(505, "2026-10-09T08:59:00Z", "ufficiale"); ora += 3 * 60e3;
await A.pianoAuto(dep, c);
prova("all'Ufficializza con grafiche ufficiali: entrano le Classifiche, le altre 5 non si doppiano", postDi(505).length === 6 && postDi(505).filter((p) => p.regola === "classifiche").length === 1, `${postDi(505).length}`);
prova("Classifiche alle 13:00 del giorno dopo la gara", roma(postDi(505).find((p) => p.regola === "classifiche").programmato_per) === "09/10, 13:00");
CONFIG = { ...CONFIG, social_piano: JSON.stringify(REGOLE) };

/* ================= 8. la DG pubblica giorni dopo (come la ÉLITE R3: gara 28/09, DG 01/10) */
console.log("— pubblicazione tardiva");
ora = Date.parse("2026-10-11T15:00:00Z");
manGara(506, "2026-10-11T14:58:00Z", "provvisorio", "2026-10-08T21:20:00Z"); sessioni[506] = { pubblicata: true, ufficiale: false };
c = accoda(506); CODA[c].richiesto_il = "2026-10-11T14:55:00Z";
const av2 = AVVISI.length; await A.pianoAuto(dep, c);
prova("tutte le ore passate da più di 12 h → 0 post", postDi(506).length === 0);
prova("…e l'avviso lo dice (saltate, «pubblicato tardi»)", AVVISI.length === av2 + 1 && /tardi/.test(AVVISI.at(-1).testo), AVVISI.at(-1)?.testo);

/* ================= 9. la qualifica sola (POLE) */
console.log("— qualifica");
ora = Date.parse("2026-10-08T20:45:00Z");
MAN[507] = { ...manGara(507, "2026-10-08T20:44:00Z"), modo: "qualifica", voci: [voce("05", "pole"), voce("06", "primafila")] }; sessioni[507] = { pubblicata: true, ufficiale: false };
c = accoda(507, "qualifica"); CODA[c].richiesto_il = "2026-10-08T20:41:00Z"; e = await A.pianoAuto(dep, c);
prova("POLE spenta → niente, e niente avviso", postDi(507).length === 0 && CODA[c].stato === "fatto");
CONFIG = { ...CONFIG, social_piano: JSON.stringify(REGOLE.map((x) => x.id === "pole" ? { ...x, attiva: true } : x)) };
c = accoda(507, "qualifica"); CODA[c].richiesto_il = "2026-10-08T20:41:00Z"; await A.pianoAuto(dep, c);
const pole = postDi(507);
prova("POLE accesa → 1 post, solo la 05, fra 5 minuti", pole.length === 1 && pole[0].immagini[0].codice === "05" && Date.parse(pole[0].programmato_per) === Date.parse("2026-10-08T20:50:00Z"), pole[0] && roma(pole[0].programmato_per));
prova("le regole della gara NON partono sulla resa di qualifica", !pole.some((p) => p.regola !== "pole"));
c = accoda(501, "qualifica"); CODA[c].richiesto_il = "2026-10-08T20:00:00Z"; e = await A.pianoAuto(dep, c);
prova("cartella di una GARA presa per qualifica → riprova (non mischia)", e.esito === "riprova");
CONFIG = { ...CONFIG, social_piano: JSON.stringify(REGOLE) };

/* ================= 10. la gara finta delle foto e le sessioni non pubblicate */
console.log("— gara finta 990000 e sessioni non pubblicate");
MAN[990000] = { ...manGara(990000, "2026-10-08T20:00:00Z"), gara_id: 990000 }; sessioni[990000] = { pubblicata: true, ufficiale: true };
const pr990 = POST.length;
c = accoda(990000); e = await A.pianoAuto(dep, c);
prova("990000 → fermo, nessun post", CODA[c].stato === "fermo" && POST.length === pr990 && !POST.some((p) => p.gara_id === 990000));
const ant = await A.anteprimaPiano(d, 990000, null, true, CONFIG);
prova("anche l'anteprima rifiuta 990000", ant.http === 400);
manGara(508, "2026-10-08T20:00:00Z"); sessioni[508] = { pubblicata: false, ufficiale: false };
c = accoda(508); await A.pianoAuto(dep, c);
prova("sessione non pubblicata dalla DG → fermo, nessun post", CODA[c].stato === "fermo" && postDi(508).length === 0);

/* ================= 11. errori di UNA regola e di Meta */
console.log("— errori");
ora = Date.parse("2026-10-08T21:40:00Z");
manGara(509, "2026-10-08T21:38:00Z"); sessioni[509] = { pubblicata: true, ufficiale: false };
MAN[509].voci.find((v) => v.codice === "03").didascalia = "x".repeat(2300);
c = accoda(509); CODA[c].richiesto_il = "2026-10-08T21:29:00Z";
const av3 = AVVISI.length; e = await A.pianoAuto(dep, c);
prova("didascalia troppo lunga nelle Classifiche: le altre 5 escono lo stesso", postDi(509).length === 5 && !postDi(509).some((p) => p.regola === "classifiche"));
prova("…e l'avviso dice quale NON è in coda e perché", AVVISI.length === av3 + 1 && /NON in coda: Classifiche/.test(AVVISI.at(-1).testo));
tokenOk = false; manGara(510, "2026-10-08T21:38:00Z"); sessioni[510] = { pubblicata: true, ufficiale: false };
c = accoda(510); CODA[c].richiesto_il = "2026-10-08T21:29:00Z"; e = await A.pianoAuto(dep, c);
prova("token Meta scaduto → nessun post scritto (logica.ts si ferma prima)", postDi(510).length === 0);
prova("…e la riga riprova (non si perde)", e.esito === "riprova");
tokenOk = true;

/* ================= 11-bis. riprova a metà: i post già messi contano come nuovi nell'avviso */
console.log("— riprova a metà strada");
manGara(511, "2026-10-08T21:38:00Z"); sessioni[511] = { pubblicata: true, ufficiale: false };
c = accoda(511); CODA[c].richiesto_il = "2026-10-08T21:29:00Z";
let giri = 0; const fOrig = d.fetch;
d.fetch = async (u, i) => { if (/\/gare\/511\/manifesto/.test(u) && ++giri === 4) throw new Error("rete"); return fOrig(u, i); };
const av4 = AVVISI.length; e = await A.pianoAuto(dep, c);
prova("GitHub cade a metà → riprova, qualche post già in coda", e.esito === "riprova" && postDi(511).length > 0 && postDi(511).length < 6 && AVVISI.length === av4, `${e.esito} ${postDi(511).length}`);
d.fetch = fOrig; ora += 3 * 60e3; await A.pianoAuto(dep, c);
prova("al giro dopo: 6 in tutto, e UN avviso con tutte e 6", postDi(511).length === 6 && AVVISI.length === av4 + 1 && (AVVISI.at(-1).testo.match(/^• /gm) || []).length === 6, AVVISI.at(-1)?.testo);

/* ================= 11-ter. v9: doppioni a mano, resa partita prima del clic, eccezioni, data mancante */
console.log("— v9: post a mano, resa vecchia, eccezioni, data mancante");
ora = Date.parse("2026-10-08T21:40:00Z");
manGara(512, "2026-10-08T21:38:00Z"); sessioni[512] = { pubblicata: true, ufficiale: false };
POST.push({ id: ++pid, gara_id: 512, chiave: "a-mano", stato: "in_attesa", formato: "post", regola: null, prova: false, immagini: [{ file: "03-piloti.jpg", codice: "03" }], programmato_per: "2026-10-10T17:00:00Z" });
c = accoda(512); CODA[c].richiesto_il = "2026-10-08T21:29:00Z";
const av5 = AVVISI.length; e = await A.pianoAuto(dep, c);
prova("Classifiche già programmata A MANO (stessa grafica 03) → saltata, le altre 5 sì", postDi(512).filter((p) => p.regola).length === 5 && !postDi(512).some((p) => p.regola === "classifiche"), postDi(512).map((p) => p.regola));
prova("…e nell'esito c'è il perché («già programmata a mano»)", (CODA[c].esito.gia || []).some((x) => x.regola === "classifiche" && /a mano/.test(x.motivo)));
prova("un post a mano ANNULLATO non blocca la regola", (() => { const r = A.giaCoperta({ regola: "classifiche", formato: "post", files: ["03-piloti.jpg"] }, [{ id: 1, stato: "annullato", formato: "post", regola: null, immagini: [{ file: "03-piloti.jpg" }] }]); return r === null; })());
prova("una STORIA a mano non blocca un POST con la stessa grafica", A.giaCoperta({ regola: "x", formato: "post", files: ["03-piloti.jpg"] }, [{ id: 1, stato: "in_attesa", formato: "storia", regola: null, immagini: [{ file: "03-piloti.jpg" }] }]) === null);
prova("regola rifatta con id nuovo e stesse grafiche → non doppia il post della vecchia", !!A.giaCoperta({ regola: "nuova", formato: "post", files: ["03-piloti.jpg", "04-scuderie.jpg"] }, [{ id: 9, stato: "in_attesa", formato: "post", regola: "classifiche", immagini: [{ file: "03-piloti.jpg" }, { file: "04-scuderie.jpg" }] }]));
manGara(513, "2026-10-08T21:31:00Z"); MAN[513].secondi = 120; sessioni[513] = { pubblicata: true, ufficiale: false };
c = accoda(513); CODA[c].richiesto_il = "2026-10-08T21:30:00Z"; e = await A.pianoAuto(dep, c);
prova("resa FINITA dopo il clic ma PARTITA prima (21:29 < 21:30) → riprova, niente post", e.esito === "riprova" && postDi(513).length === 0, e.esito);
manGara(514, "2026-10-08T21:38:00Z"); sessioni[514] = { pubblicata: true, ufficiale: false };
globalThis.__rompiLettura = true; c = accoda(514); CODA[c].richiesto_il = "2026-10-08T21:29:00Z"; e = await A.pianoAuto(dep, c);
prova("eccezione (database giù a metà) → riprova, la riga non resta «in corso»", e.esito === "riprova" && CODA[c].stato === "attesa" && postDi(514).length === 0, e);
for (let k = 0; k < 10 && CODA[c].stato === "attesa"; k++) { ora += 3 * 60e3; await A.pianoAuto(dep, c); }
prova("…dopo 10 tentativi: «fermo» + avviso, mai muta", CODA[c].stato === "fermo" && /errore inatteso/.test(AVVISI.at(-1).testo));
globalThis.__rompiLettura = false;
ora = Date.parse("2026-10-08T21:40:00Z");
manGara(515, "2026-10-08T21:38:00Z"); delete MAN[515].data_gara; sessioni[515] = { pubblicata: true, ufficiale: false };
CONFIG = { ...CONFIG, social_piano: JSON.stringify([...REGOLE, { id: "subito-x", nome: "Subito", attiva: true, sessione: "gara", grafiche: ["05"], formato: "post", quando: "subito", piattaforme: ["instagram"], serve: "provvisorio" }]) };
c = accoda(515); CODA[c].richiesto_il = "2026-10-08T21:29:00Z"; e = await A.pianoAuto(dep, c);
prova("data della gara mancante: le regole «giorno» saltate col motivo, «subito» esce", postDi(515).length === 1 && postDi(515)[0].regola === "subito-x" && (CODA[c].esito.saltate || []).some((x) => /data della gara/.test(x.motivo)), postDi(515).map((p) => p.regola));
CONFIG = { ...CONFIG, social_piano: JSON.stringify(REGOLE) };
const q3 = A.quandoRegola({ quando: "dopo", dopo_min: 5 }, {}, ora);
prova("ora prevista a meno di 4 min non dà 400: diventa +5 min (qui 5 min esatti restano 5)", q3.ms - ora === 5 * 60e3 && !q3.salta);
const q4 = A.quandoRegola({ quando: "giorno", giorno: 0, ora: "23:43" }, { data_gara: "2026-10-08T21:20:00Z" }, ora);
prova("ora prevista fra 3 minuti → «in ritardo», esce fra 5", q4.ms - ora === 5 * 60e3 && /ritardo/.test(q4.nota || ""), q4);

/* ================= 12. regole del formato vecchio, config rotta, anteprima */
console.log("— config e anteprima");
prova("righe senza id (formato FASE 5) ignorate", A.leggiRegole('[{"nome":"Risultato","giorno":0,"ora":"23:30","grafiche":["02"]}]').regole.length === 0);
prova("config illeggibile → errore, non eccezione", !!A.leggiRegole("{rotto").errore);
const nPrima = POST.length;
const an = await A.anteprimaPiano(d, 501, null, false, CONFIG);
prova("anteprima sulla gara: 6 righe (la POLE è di qualifica: fuori)", an.http === 200 && an.esito.piano.length === 6, JSON.stringify(an.esito).slice(0, 200));
prova("anteprima: non scrive niente", POST.length === nPrima);

console.log(`\n${ok} ok · ${no} NO${ROMPI ? "   (--rompi: attese rosse le prove «mai due volte»)" : ""}`);
process.exit(no ? 1 : 0);
