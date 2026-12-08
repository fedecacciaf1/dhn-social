/* Banco UI C6 (carosello MISTO) — admin.html VERO + CSP VERA da _headers, Supabase e funzione `social` FINTI.
   node banco_ui_fase3.mjs  → prove + screenshot PC e telefono in ./shot/ */
import { chromium } from "playwright";
import { readFileSync, mkdirSync } from "node:fs";
const ADMIN = readFileSync(process.env.HEADERS || "/mnt/user-data/uploads/RJDHN/sito/_headers", "utf8");
const CSP = ADMIN.split("\n").find((l) => l.includes("Content-Security-Policy")).split("Content-Security-Policy:")[1].trim();
const HTML = readFileSync(process.env.ADMIN || "/mnt/user-data/uploads/RJDHN/sito/admin.html");
const BIG = readFileSync("big.jpg"), MIN = readFileSync("min.jpg");
mkdirSync("shotm", { recursive: true });

const GEN = "2026-09-27T10:49:35.997Z";
const voce = (codice, file, titolo, orig = "generata dai dati") => ({ codice, file, titolo, larghezza: 1080, altezza: 1350,
  didascalia: `${titolo} — GP Belgio · Round 2\nROOKIE\n\n#DHN #simracing`, didascalia_origine: orig,
  instagram: { ok: true, problemi: [] }, facebook: { ok: true, problemi: [] } });
const mk = (gara_id, categoria, gp, round, stato, nomi, pre) => ({ generato: GEN, gara_id, categoria, gp_nome: gp, round, stato, saltate: [],
  voci: nomi.map(([c, t], i) => voce(c, `${pre}${i + 1}-${t.toLowerCase().replace(/ /g, "-")}.jpg`, t)) });
const MANI = {
  208: mk(208, "ÉLITE", "Canada", 5, "ufficiale", [["01", "RACE RESULT"], ["02", "WINNER"], ["03", "DRIVER STANDINGS"]], "e"),
  210: mk(210, "ROOKIE", "Canada", 5, "ufficiale", [["01", "RACE RESULT"], ["02", "WINNER"], ["03", "DRIVER STANDINGS"]], "r"),
  207: { ...mk(207, "ÉLITE", "Canada", 5, "provvisorio", [["05", "POLE"], ["13", "QUALI GAP"]], "q"), modo: "qualifica" },
  990000: { generato: "2026-10-05T00:00:00.000Z", modo: "caricate", categoria: "Foto", gp_nome: "Le tue foto", round: null, stato: "caricate", gara_id: 990000, saltate: [],
    voci: [["F1", "Foto uno"], ["F2", "Foto due"]].map(([c, t], i) => ({ ...voce(c, `foto${i + 1}.jpg`, t), solo_storia: false })) },
};
const IND = { gare: [
  { gara_id: 208, cartella: "gare/208/", stato: "ufficiale", stagione_id: 2, categoria: "ÉLITE", gp_nome: "Canada", round: 5, data_gara: "2026-10-12T22:06:00Z", immagini: 3 },
  { gara_id: 210, cartella: "gare/210/", stato: "ufficiale", stagione_id: 2, categoria: "ROOKIE", gp_nome: "Canada", round: 5, data_gara: "2026-10-15T22:06:00Z", immagini: 3 },
  { gara_id: 207, modo: "qualifica", cartella: "gare/207/", stato: "provvisorio", stagione_id: 2, categoria: "ÉLITE", gp_nome: "Canada", round: 5, data_gara: "2026-10-12T20:10:00Z", immagini: 2 },
  { gara_id: 205, modo: "gara", cartella: "gare/205/", stato: "ufficiale", stagione_id: 2, categoria: "ROOKIE", gp_nome: "Spa", round: 2, data_gara: "2026-09-24T21:00:00Z", immagini: 3 },
  { gara_id: 777, modo: "gara", cartella: "gare/777/", stato: "bozza", stagione_id: 2, categoria: "ÉLITE", gp_nome: "Prova", round: 9, data_gara: "2026-10-14T21:00:00Z", immagini: 3 },
  { gara_id: 778, modo: "gara", cartella: "gare/778/", stato: "ufficiale", stagione_id: 1, categoria: "ÉLITE", gp_nome: "Vecchia", round: 1, data_gara: "2026-10-13T21:00:00Z", immagini: 3 },
  { gara_id: 990000, modo: "caricate", cartella: "gare/990000/", stato: "caricate", stagione_id: null, categoria: "Foto", gp_nome: "Le tue foto", round: null, data_gara: null, immagini: 2 } ] };

/* il finto supabase-js: stessa forma di quello vero per ciò che admin.html usa */
const FAKE_SB = `
const store=window.__store={post:JSON.parse(JSON.stringify(globalThis.__POST||[])),chiamate:[],invoke:[],rpc:[],scen:{}};
class FunctionsHttpError extends Error{constructor(r){super("Edge Function returned a non-2xx status code");this.name="FunctionsHttpError";this.context=r;}}
class FunctionsFetchError extends Error{constructor(){super("Failed to send a request to the Edge Function");this.name="FunctionsFetchError";this.context=new TypeError("Failed to fetch");}}
function q(table){
  const st={table,filtri:[]};
  const res=()=>{
    store.chiamate.push(table);
    if(table==="admin_users") return {data:{user_id:"u1",email:"fede@dhn.it",ruolo:globalThis.__RUOLO||"superadmin",attivo:true},error:null};
    if(table==="stagione") return {data:[{id:2,nome:"Stagione 2",attiva:true,archiviata:false}],error:null};
    if(table==="post_social") return {data:store.post.filter(p=>st.filtri.every(([k,v])=>p[k]===v)),error:null};
    return {data:[],error:null,count:0};
  };
  const o={select(){return o},eq(k,v){st.filtri.push([k,v]);return o},order(){return o},in(){return o},neq(){return o},is(){return o},limit(){return o},contains(){return o},gte(){return o},lte(){return o},not(){return o},or(){return o},
    maybeSingle(){const r=res();return Promise.resolve({data:Array.isArray(r.data)?r.data[0]??null:r.data,error:null})},
    single(){return o.maybeSingle()}, then(a,b){return Promise.resolve(res()).then(a,b)}};
  return o;
}
export function createClient(){
  return {
    auth:{getSession:async()=>({data:{session:{user:{id:"u1"},access_token:"x"}}}),onAuthStateChange(){return {data:{subscription:{unsubscribe(){}}}}},signOut:async()=>({})},
    from:q, rpc:async(nome,arg)=>{ if(nome==="pannello_oggi") return {data:{prossimi:[],dg:[],gare_senza_post:[],social:{ultimi:[]},caschi:{}},error:null}; store.rpc.push({nome,arg}); const p=store.post.find(x=>x.id===arg?.p_id); if(nome==="social_annulla"&&p){p.stato="annullato";p.annullato_da_email="fede@dhn.it";} if(nome==="social_sposta"&&p){p.programmato_per=arg.p_quando;} return {data:p||null,error:null}; }, channel(){const c={on(){return c},subscribe(){return c}};return c}, removeChannel(){},
    storage:{from(){return {getPublicUrl:()=>({data:{publicUrl:""}}),upload:async()=>({})}}},
    functions:{async invoke(nome,{body}){
      store.invoke.push({nome,body:JSON.parse(JSON.stringify(body))});
      const s=store.scen;
      if(body.azione==="stato") return s.scollegato?{data:{collegato:false,motivo:"Meta non collegato: manca il segreto META_PAGE_TOKEN in Supabase"},error:null}
        :{data:{collegato:true,account:{pagina:"DHN Prova",pagina_id:"P1",ig_username:"dhn_prova",ig_id:"IG1"},limite:{usati:3,totale:100}},error:null};
      if(s.rete>0){ s.rete--; return {data:null,error:new FunctionsFetchError()}; }
      if(s.http409) return {data:null,error:new FunctionsHttpError(new Response(JSON.stringify({errore:"le grafiche di questa gara sono state rifatte dopo che le hai aperte"}),{status:409}))};
      if(body.azione==="riconferma"){ const p=store.post.find(x=>x.id===body.id); p.stato="in_attesa"; p.programmato_per=body.quando; p.versione_grafica=body.versione; return {data:{post:p},error:null}; }
      const gia=store.post.find(p=>p.chiave===body.chiave);
      if(gia) return {data:{ripetuta:true,post:gia},error:null};
      const voci=body.voci||(body.files||[body.file]).map(f=>({gara_id:body.gara_id,file:f,versione:body.versione}));
      const misto=new Set(voci.map(x=>x.gara_id)).size>1;
      const p={id:store.post.length+1,chiave:body.chiave,gara_id:voci[0].gara_id,creato_il:new Date().toISOString(),creato_da_email:"fede@dhn.it",
        creato_da:"u1",immagini:voci.map(x=>({file:x.file,codice:x.file.slice(0,2),...(misto?{gara:x.gara_id,versione:x.versione}:{})})),piattaforme:body.piattaforme,versione_grafica:voci[0].versione,
        stato:body.quando?"in_attesa":"pubblicato",programmato_per:body.quando||null,ig_permalink:body.quando?null:"https://www.instagram.com/p/ABC/",fb_permalink:body.quando?null:"https://www.facebook.com/P1_9"};
      store.post.push(p); return {data:body.quando?{programmato:true,post:p}:{post:p},error:null};
    }},
  };
}`;

const b = await chromium.launch({ executablePath: process.env.CHROME || "/opt/pw-browsers/chromium" });
let ok = 0, no = 0;
const prova = (nome, cond, info) => { if (cond) { ok++; console.log("  ok  " + nome); } else { no++; console.log("  NO  " + nome + (info !== undefined ? " → " + JSON.stringify(info) : "")); } };

async function pagina(viewport, o = {}) {
  const ctx = await b.newContext({ viewport, timezoneId: o.tz || "Europe/Rome" });
  await ctx.addInitScript(({ post, ruolo }) => { globalThis.__POST = post; globalThis.__RUOLO = ruolo; }, { post: o.post || POST, ruolo: o.ruolo || "superadmin" });
  const pg = await ctx.newPage();
  const esterne = [];
  pg.on("console", (m) => { if (m.type() === "error") esterne.push("console: " + m.text()); });
  pg.on("pageerror", (e) => esterne.push("pageerror: " + e.message));
  await ctx.route("**/*", async (r) => {
    const u = new URL(r.request().url());
    if (u.host === "dhn.test" && u.pathname === "/admin.html") return r.fulfill({ body: HTML, headers: { "content-type": "text/html; charset=utf-8", "content-security-policy": CSP } });
    /* P2b (04/10): il pannello ora parte dalla home Oggi, che chiede rpc pannello_oggi: il finto risponde vuoto (non entra nei conteggi rpc del Social). */
    /* P2a (04/10): i file accanto ad admin.html (admin/comune.js, admin/moduli/*.js) dalla cartella del sito */
    if (u.host === "dhn.test") { const __f = (process.env.SITO || (process.env.ADMIN || "/mnt/user-data/uploads/RJDHN/sito/admin.html").replace(/[^/]*$/, "")) + decodeURIComponent(u.pathname).replace(/^\//, "");
      try { return r.fulfill({ body: readFileSync(__f.split("?")[0]), headers: { "content-type": __f.endsWith(".js") ? "text/javascript" : __f.endsWith(".png") ? "image/png" : "application/octet-stream" } }); } catch { return r.fulfill({ status: 204, body: "" }); } }
    if (u.host === "cdn.jsdelivr.net" && u.pathname.includes("supabase-js")) return r.fulfill({ body: FAKE_SB, headers: { "content-type": "text/javascript", "access-control-allow-origin": "*" } });
    if (u.host === "fedecacciaf1.github.io") {
      const h = { "access-control-allow-origin": "*" };
      if (u.pathname.endsWith("indice.json")) return r.fulfill({ json: IND, headers: h });
      if (u.pathname.endsWith("manifesto.json")) { const g = u.pathname.match(/\/gare\/(\d+)\//)?.[1]; return MANI[g] ? r.fulfill({ json: MANI[g], headers: h }) : r.fulfill({ status: 404, body: "", headers: h }); }
      if (u.pathname.endsWith(".jpg")) return r.fulfill({ body: u.pathname.includes("/min/") ? MIN : BIG, headers: { ...h, "content-type": "image/jpeg" } });
    }
    if (u.host.endsWith("supabase.co")) esterne.push("SUPABASE VERO: " + u.href);
    return r.fulfill({ status: 204, body: "" });
  });
  const dialoghi = [];
  pg.on("dialog", async (d) => { dialoghi.push(d.message()); await d.accept(); });
  await pg.goto("https://dhn.test/admin.html");
  await pg.waitForSelector('[data-mod="social"]', { timeout: 15000 });
  await pg.click('[data-mod="social"]');
  await pg.waitForSelector('[data-vista="grafiche"]', { timeout: 10000 });
  if (o.libreria) { await pg.click('[data-vista="grafiche"]'); await pg.waitForSelector(".soc-th", { timeout: 10000 }); }
  else { if (viewport.width <= 820) { await pg.waitForSelector('[data-modo="settimana"]'); await pg.click('[data-modo="settimana"]'); } await pg.waitForSelector("#socVCal", { state: "attached", timeout: 10000 }); await pg.evaluate(() => document.getElementById("socVass")?.setAttribute("open", "")); }
  return { ctx, pg, esterne, dialoghi };
}
const S = (pg) => pg.evaluate(() => window.__store);
/* ================= CAROSELLO MISTO ================= */
function romaParti(ms){ const p={}; new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Rome",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"}).formatToParts(new Date(ms)).forEach(x=>{ if(x.type!=="literal") p[x.type]=+x.value; }); return {y:p.year,m:p.month,d:p.day,h:p.hour,mi:p.minute,s:p.second}; }
const domani21 = new Date(Date.now() + 26 * 3600e3).toISOString();
var POST = [
  { id: 21, gara_id: 208, stato: "in_attesa", programmato_per: domani21, creato_da: "u1", creato_da_email: "fede@dhn.it", piattaforme: ["instagram", "facebook"], versione_grafica: GEN, creato_il: new Date(Date.now() - 3600e3).toISOString(), formato: "post",
    immagini: [{ file: "e1-race-result.jpg", codice: "01", gara: 208, versione: GEN }, { file: "r2-winner.jpg", codice: "02", gara: 210, versione: GEN }, { file: "foto1.jpg", codice: "F1", gara: 990000, versione: "2026-10-05T00:00:00.000Z" }] },
];
const thumbDi = (pg, gara) => pg.waitForFunction((g) => { const i = document.querySelector("#socVGrid .soc-vth img"); return i && i.src.includes(`/gare/${g}/`); }, gara, { timeout: 8000 });
const GIORNO = { 208: "2026-10-12", 207: "2026-10-12", 210: "2026-10-15" };
const scegliGara = async (pg, g) => {
  if (g === 990000) await pg.click("#socVFoto");
  else { await pg.click(`.soc-cd.has[data-g="${GIORNO[g]}"]`); if (!(await pg.$(`[data-vs="${g}"].on`)) && (await pg.$(`[data-vs="${g}"]`))) await pg.click(`[data-vs="${g}"]`); }
  await thumbDi(pg, g);
};
const tocca = (pg, i) => pg.click(`#socVGrid .soc-vth[data-i="${i}"]`);
const barra = (pg) => pg.textContent("#socFotoBar");

/* ---- 1) il caso di Fede: ÉLITE + ROOKIE + le mie foto, tutto dal vassoio ---- */
{
  const { ctx, pg, esterne, dialoghi } = await pagina({ width: 1400, height: 900 });
  await scegliGara(pg, 208);
  prova("il pulsante carosello c'è ANCHE sulle grafiche di una gara (prima solo sulle foto)", await pg.isVisible("#socFotoCar") && /Carosello/.test(await pg.textContent("#socFotoCar")));
  await pg.click("#socFotoCar");
  await tocca(pg, 0); await tocca(pg, 2);
  prova("2 scelte ÉLITE: «2/10»", /2<\/b>\/10|2\/10/.test(await pg.innerHTML("#socFotoBar")) , await barra(pg));
  await scegliGara(pg, 210);
  prova("cambiando gara la scelta RESTA (barra ancora «2/10» e carosello acceso)", /2\/10/.test((await barra(pg)).replace(/\s+/g, "")) || /<b>2<\/b>\/10/.test(await pg.innerHTML("#socFotoBar")), await barra(pg));
  await tocca(pg, 1);
  await scegliGara(pg, 990000);
  await tocca(pg, 0);
  const tb = await pg.innerHTML("#socFotoBar");
  prova("dopo ÉLITE×2 + ROOKIE×1 + foto×1: «4/10» e «3 fonti»", /<b>4<\/b>\/10/.test(tb) && /3 fonti/.test(tb), (await barra(pg)).slice(0, 200));
  await pg.screenshot({ path: "shotm/PC_1_scelta_mista.png" });
  await pg.click("#socFotoVai");
  await pg.waitForSelector("#socOv .soc-sv");
  prova("il compositore mostra 4 immagini nell'ordine scelto", (await pg.$$eval("#socStrip .soc-sv", (n) => n.length)) === 4);
  prova("titolo «Carosello di 4» e intestazione «Misto» con le tre fonti", /Carosello di 4/.test(await pg.textContent("#socTit")) && /Misto/.test(await pg.textContent("#socTesta")) && /ÉLITE/.test(await pg.textContent("#socTesta")) && /ROOKIE/.test(await pg.textContent("#socTesta")) && /foto/i.test(await pg.textContent("#socTesta")), await pg.textContent("#socTesta"));
  const srcs = await pg.$$eval("#socStrip img", (n) => n.map((i) => i.src));
  prova("ogni miniatura punta alla SUA gara (208, 208, 210, 990000)", /\/gare\/208\//.test(srcs[0]) && /\/gare\/208\//.test(srcs[1]) && /\/gare\/210\//.test(srcs[2]) && /\/gare\/990000\//.test(srcs[3]), srcs);
  await pg.screenshot({ path: "shotm/PC_2_compositore_misto.png" });
  await pg.click('#socStrip [data-mv="3,-1"]');   // la foto passa davanti al ROOKIE
  await pg.waitForFunction(() => !document.getElementById("socPub").disabled);
  await pg.click("#socPub");
  await pg.waitForFunction(() => /uscit|Pubblicat|✔/i.test(document.getElementById("socDetMsg").textContent), null, { timeout: 8000 }).catch(() => {});
  const inv = (await S(pg)).invoke.filter((x) => x.body.azione === "pubblica");
  const b0 = inv[0]?.body;
  prova("alla funzione va `voci` con le 3 gare, nell'ordine (foto spostata prima del ROOKIE), niente gara_id/files", inv.length === 1 && Array.isArray(b0.voci) && b0.voci.map((v) => v.gara_id).join() === "208,208,990000,210" && b0.gara_id === undefined && b0.files === undefined, b0);
  prova("ogni voce porta la VERSIONE della sua gara", b0.voci.every((v) => v.versione) && b0.voci[2].versione === "2026-10-05T00:00:00.000Z" && b0.voci[0].versione === GEN, b0?.voci);
  prova("il conferma nomina il carosello MISTO e le fonti", /MISTO/.test(dialoghi.at(-1)) && /ROOKIE/.test(dialoghi.at(-1)) && /ÉLITE/.test(dialoghi.at(-1)), dialoghi.at(-1));
  prova("niente «PROVVISORIO» per le foto: le gare sono ufficiali", !/PROVVISORIO/.test(dialoghi.at(-1)), dialoghi.at(-1));
  await pg.keyboard.press("Escape");
  prova("a post uscito la scelta si azzera (pulsante torna «Carosello (anche misto)»)", /anche misto/.test(await pg.textContent("#socFotoCar")), await pg.textContent("#socFotoCar"));
  prova("nessuna chiamata a Supabase vero, nessun errore di console", esterne.length === 0, esterne);
  await ctx.close();
}

/* ---- 2) UNA sola gara: la richiesta resta quella di sempre (funziona anche con la funzione v10) ---- */
{
  const { ctx, pg, esterne } = await pagina({ width: 1400, height: 900 });
  await scegliGara(pg, 208);
  await pg.click("#socFotoCar"); await tocca(pg, 0); await tocca(pg, 1);
  await pg.click("#socFotoVai"); await pg.waitForSelector("#socOv .soc-sv");
  prova("una sola gara: intestazione di sempre (ÉLITE · Canada), NON «Misto»", /ÉLITE/.test(await pg.textContent("#socTesta")) && !/Misto/.test(await pg.textContent("#socTesta")), await pg.textContent("#socTesta"));
  await pg.waitForFunction(() => !document.getElementById("socPub").disabled);
  await pg.click("#socPub");
  await pg.waitForFunction(() => window.__store.invoke.some((x) => x.body.azione === "pubblica"), null, { timeout: 8000 });
  const b = (await S(pg)).invoke.find((x) => x.body.azione === "pubblica").body;
  prova("richiesta classica: gara_id 208 + files + versione, SENZA `voci`", b.gara_id === 208 && b.files?.length === 2 && b.versione === GEN && b.voci === undefined, b);
  await ctx.close();
}

/* ---- 3) solo foto: come prima ---- */
{
  const { ctx, pg } = await pagina({ width: 1400, height: 900 });
  await scegliGara(pg, 990000);
  await pg.click("#socFotoCar"); await tocca(pg, 0); await tocca(pg, 1);
  await pg.click("#socFotoVai"); await pg.waitForSelector("#socOv .soc-sv");
  await pg.waitForFunction(() => !document.getElementById("socPub").disabled);
  await pg.click("#socPub");
  await pg.waitForFunction(() => window.__store.invoke.some((x) => x.body.azione === "pubblica"), null, { timeout: 8000 });
  const b = (await S(pg)).invoke.find((x) => x.body.azione === "pubblica").body;
  prova("solo foto: gara_id 990000 + files (forma di sempre)", b.gara_id === 990000 && b.files?.length === 2 && b.voci === undefined, b);
  await ctx.close();
}

/* ---- 4) le Storie non fanno carosello: la barra sparisce ---- */
{
  const { ctx, pg } = await pagina({ width: 1400, height: 900 });
  await scegliGara(pg, 208);
  await pg.click("#socFotoCar");
  await pg.click('#socVass [data-vt="storia"]');
  prova("sul tipo «Storie» la barra del carosello non c'è", !(await pg.isVisible("#socFotoCar")));
  await ctx.close();
}

/* ---- 5) Libreria: la scelta passa da una gara all'altra ---- */
{
  const { ctx, pg, esterne } = await pagina({ width: 1400, height: 900 }, ) ;
  await ctx.close();
  const o = await pagina({ width: 1400, height: 900 }, { libreria: true });
  const pl = o.pg;
  await pl.click("#socCar");
  await pl.click('.soc-th[data-i="0"]');
  await pl.click('.soc-gi[data-gara="210"]'); await pl.waitForFunction(() => document.querySelector(".soc-th img")?.src.includes("/gare/210/"));
  prova("Libreria: cambiando gara la scelta RESTA accesa (la barra c'è, 1/10)", await pl.isVisible("#socBar") && /1<\/b>\/10/.test(await pl.innerHTML("#socBar")), await pl.innerHTML("#socBar"));
  await pl.click('.soc-th[data-i="1"]');
  prova("Libreria: 2 scelte da 2 gare → «2 fonti»", /2 fonti/.test(await pl.textContent("#socBar")), await pl.textContent("#socBar"));
  await pl.click("#socBarVai"); await pl.waitForSelector("#socOv .soc-sv");
  prova("Libreria: il carosello misto si apre con le 2 immagini", (await pl.$$eval("#socStrip .soc-sv", (n) => n.length)) === 2 && /Misto/.test(await pl.textContent("#socTesta")));
  await o.ctx.close();
}

/* ---- 6) Calendario: un carosello misto già in coda si legge giusto ---- */
{
  const { ctx, pg } = await pagina({ width: 1400, height: 900 });
  await pg.click('[data-modo="lista"]');
  await pg.waitForSelector("#socCard21", { timeout: 8000 });
  const imgs = await pg.$$eval("#socCard21 .soc-cimg img", (n) => n.map((i) => i.src));
  prova("Coda: le 3 miniature del post misto puntano alle 3 gare giuste", imgs.length === 3 && /\/gare\/208\//.test(imgs[0]) && /\/gare\/210\//.test(imgs[1]) && /\/gare\/990000\//.test(imgs[2]), imgs);
  prova("Coda: etichetta «Carosello misto»", /Carosello misto/.test(await pg.textContent("#socCard21")), (await pg.textContent("#socCard21")).slice(0, 160));
  await pg.screenshot({ path: "shotm/PC_3_coda_mista.png" });
  await ctx.close();
}

/* ---- 7) telefono ---- */
{
  const { ctx, pg, esterne } = await pagina({ width: 390, height: 844 });
  await scegliGara(pg, 208);
  await pg.click("#socFotoCar"); await tocca(pg, 0);
  await scegliGara(pg, 210); await tocca(pg, 0);
  await pg.click("#socFotoVai"); await pg.waitForSelector("#socOv .soc-sv");
  prova("telefono: carosello misto di 2 apre il compositore, niente scroll orizzontale", (await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)));
  await pg.screenshot({ path: "shotm/TEL_1_misto.png" });
  prova("telefono: nessun errore di console", esterne.length === 0, esterne);
  await ctx.close();
}


/* ---- 8) IL CALENDARIO DELLE GARE (17/10) ---- */
{
  const { ctx, pg, esterne } = await pagina({ width: 1400, height: 900 });
  const g = await pg.$$eval(".soc-cd.has", (n) => n.map((x) => ({ g: x.dataset.g, pt: [...x.querySelectorAll(".pt i")].map((i) => i.style.background), t: x.title })));
  prova("calendario: nessun menu a tendina delle gare", !(await pg.$("#socVG")));
  prova("calendario: il mese di ottobre ha 2 giorni di gara (12 ÉLITE, 15 ROOKIE)", g.length === 2 && g[0].g === "2026-10-12" && g[1].g === "2026-10-15", g);
  prova("puntino ÉLITE arancione, ROOKIE viola", /255, 90, 0|#ff5a00/i.test(g[0].pt[0]) && /165, 65, 244|#a541f4/i.test(g[1].pt[0]), g);
  prova("tooltip: categoria · GP · round · sessioni", /ÉLITE · Canada R5 — Gara, Qualifica/.test(g[0].t) || /ÉLITE · Canada R5 — Qualifica, Gara/.test(g[0].t), g[0].t);
  prova("NON compaiono: bozza (14/10), stagione vecchia (13/10), foto finta", !g.find((x) => ["2026-10-14", "2026-10-13"].includes(x.g)));
  await pg.click('.soc-cd.has[data-g="2026-10-12"]');
  const bt = await pg.$$eval("[data-vs]", (n) => n.map((x) => x.textContent));
  prova("giorno 12/10: tasti Gara + Qualifica, si apre la Gara", bt.join() === "Gara,Qualifica" && !!(await pg.$('[data-vs="208"].on')), bt);
  await pg.click('[data-vs="207"]'); await thumbDi(pg, 207);
  prova("Qualifica: la griglia mostra la qualifica ÉLITE", (await pg.$$("#socVGrid .soc-vth")).length === 2);
  await pg.screenshot({ path: "shotm/PC_4_calendario.png" });
  await pg.click('[data-vm="-1"]');
  prova("mese prima: settembre con la Spa ROOKIE del 24/09", !!(await pg.$('.soc-cd.has[data-g="2026-09-24"]')));
  prova("freccia «mese prima» spenta a settembre (niente prima)", await pg.$eval('[data-vm="-1"]', (e) => e.disabled));
  await pg.click('[data-vm="1"]');
  prova("freccia «mese dopo» spenta a ottobre (mese corrente)", await pg.$eval('[data-vm="1"]', (e) => e.disabled));
  await pg.click("#socVFoto"); await thumbDi(pg, 990000);
  prova("Le mie foto: nessun giorno evidenziato", !(await pg.$(".soc-cd.sel")));
  prova("nessun errore di console", esterne.length === 0, esterne);
  await ctx.close();
}
/* ---- 8b) telefono: tocco sul giorno ---- */
{
  const { ctx, pg, esterne } = await pagina({ width: 390, height: 844 });
  await pg.click('.soc-cd.has[data-g="2026-10-15"]');
  prova("telefono: toccando il 15/10 compare ROOKIE · Canada R5 con tasto Gara", /ROOKIE/.test(await pg.textContent(".soc-vsg")) && !!(await pg.$('[data-vs="210"].on')));
  prova("telefono: niente scroll orizzontale", await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await pg.screenshot({ path: "shotm/TEL_2_calendario.png" });
  prova("telefono: nessun errore", esterne.length === 0, esterne);
  await ctx.close();
}

await b.close();
console.log(`\n${no ? "ROSSO" : "VERDE"} — ${ok} ok / ${no} NO`);
process.exit(no ? 1 : 0);
