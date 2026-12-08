/* Banco UI v12 — pannello VERO (admin.html + comune.js + moduli, CSP VERA da _headers) sulla linguetta Social → 🎬 Clip,
   Supabase e funzione `social` FINTI, il video VERO della R6 (12_anomalia_7039_verticale.mp4) servito come da GitHub Pages.
   SITO=…/sito/ VIDEO=…/12_anomalia_7039_verticale.mp4 node banco_ui_video.mjs  → prove + immagini in ./shotv/ */
import { chromium } from "playwright";
import { readFileSync, mkdirSync } from "node:fs";
const SITO = process.env.SITO;
const CSP = readFileSync(SITO + "_headers", "utf8").split("\n").find((l) => l.includes("Content-Security-Policy")).split("Content-Security-Policy:")[1].trim();
const HTML = readFileSync(SITO + "admin.html");
const MP4 = readFileSync(process.env.VIDEO), JPG = readFileSync("copertina.jpg");
mkdirSync("shotv", { recursive: true });
const CAT = "UFFICIALE_R06_raw_capture_20261019_211817";
const ora = Date.now();
const clip = (id, file, tipo, titolo, o = {}) => ({ id, cattura: CAT, file, tipo, gara_id: 230, categoria_id: 1, categoria: "ÉLITE", gp_nome: "Brasile", round: 6,
  gara_nome: "R6 Interlagos", titolo, testo: `${titolo.replace(/^R6 Interlagos · /, "")} 🔥\n\nR6 Interlagos · ÉLITE\n#DHNChampionship #F125 #simracing`,
  percorso: `clip/${CAT}/${file}`, copertina: `clip/${CAT}/${file.replace(".mp4", ".jpg")}`, larghezza: tipo === "orizzontale" ? 1920 : 1080, altezza: tipo === "orizzontale" ? 1080 : 1920,
  durata_s: 22.5, stato: "online", controlli: { reel_ok: tipo !== "orizzontale", problemi: tipo === "orizzontale" ? ["1920x1080 non è 9:16"] : [] },
  mandata_da: "fede@dhn.it", creato_il: new Date(ora - 6 * 3600e3).toISOString(), reel: [], promemoria: [], ...o });
const CLIPS = [
  clip(1, "12_anomalia_7039_verticale.mp4", "verticale", "R6 Interlagos · ANOMALIA ALLA CURVA 1", { reel: [
    { id: 91, formato: "video", stato: "pubblicato", piattaforme: ["tiktok", "youtube"], yt: "https://youtu.be/RHZEPbqOGGM", yt_vis: "unlisted", tt_stato: "published", tt_posta: true, tt_modo: "bozza" }] }),
  clip(2, "11_contatto_5098_verticale.mp4", "verticale", "R6 Interlagos · CONTATTO IN STAFFA", { reel: [
    { id: 92, formato: "video", stato: "in_attesa", quando: new Date(ora + 20 * 3600e3).toISOString(), piattaforme: ["tiktok", "youtube"], tt_modo: "bozza", yt_vis: "public" }] }),
  clip(3, "01_contatto_2615_verticale.mp4", "verticale", "R6 Interlagos · SORPASSO SUL BAGNATO"),
  clip(4, "05_orizzontale.mp4", "orizzontale", "R6 Interlagos · RIASSUNTO DEL PRIMO GIRO"),
];
const POST = [{ id: 92, chiave: "k92", gara_id: 230, formato: "video", clip_id: 2, stato: "in_attesa", programmato_per: new Date(ora + 20 * 3600e3).toISOString(),
  piattaforme: ["tiktok", "youtube"], creato_da: "u1", creato_da_email: "fede@dhn.it", creato_il: new Date(ora - 3600e3).toISOString(), versione_grafica: "x",
  immagini: [{ file: "11_contatto_5098_verticale.mp4", url: "https://fedecacciaf1.github.io/dhn-video/clip/" + CAT + "/11_contatto_5098_verticale.mp4",
               copertina: "https://fedecacciaf1.github.io/dhn-video/clip/" + CAT + "/11_contatto_5098_verticale.jpg", titolo: "R6 Interlagos · CONTATTO IN STAFFA", codice: "VIDEO" }], esiti: {} }];

const FAKE_SB = `
const store=window.__store={post:${JSON.stringify(POST)},invoke:[],rpc:[],scen:{}};
function q(table){
  const st={filtri:[]};
  const res=()=>{
    if(table==="admin_users") return {data:{user_id:"u1",email:"fede@dhn.it",ruolo:globalThis.__RUOLO||"superadmin",attivo:true},error:null};
    if(table==="stagione") return {data:[{id:2,nome:"Stagione 2",attiva:true,archiviata:false}],error:null};
    if(table==="post_social") return {data:store.post,error:null};
    return {data:[],error:null,count:0};
  };
  const o={select(){return o},eq(k,v){return o},order(){return o},in(){return o},neq(){return o},is(){return o},limit(){return o},contains(){return o},gte(){return o},lte(){return o},not(){return o},or(){return o},
    maybeSingle(){const r=res();return Promise.resolve({data:Array.isArray(r.data)?r.data[0]??null:r.data,error:null})}, single(){return o.maybeSingle()}, then(a,b){return Promise.resolve(res()).then(a,b)}};
  return o;
}
export function createClient(){
  return {
    auth:{getSession:async()=>({data:{session:{user:{id:"u1"},access_token:"x"}}}),onAuthStateChange(){return {data:{subscription:{unsubscribe(){}}}}},signOut:async()=>({})},
    from:q,
    rpc:async(nome,arg)=>{ store.rpc.push({nome,arg});
      if(nome==="pannello_oggi") return {data:{prossimi:[],dg:[],gare_senza_post:[],social:{ultimi:[]},caschi:{}},error:null};
      if(nome==="clip_lista") return {data:${JSON.stringify(CLIPS)},error:null};
      if(nome==="officina_lista") return {data:[],error:null};
      return {data:null,error:null}; },
    channel(){const c={on(){return c},subscribe(){return c}};return c}, removeChannel(){},
    storage:{from(){return {getPublicUrl:()=>({data:{publicUrl:""}}),upload:async()=>({})}}},
    functions:{async invoke(nome,{body}){
      store.invoke.push({nome,body:JSON.parse(JSON.stringify(body))});
      if(body.azione==="stato") return {data:{collegato:true,account:{pagina:"DHN Multiverse",pagina_id:"P1",ig_username:"dhnmultiverse",ig_id:"IG1"},limite:{usati:3,totale:100}},error:null};
      if(body.azione==="video_stato") return {data:store.scen.ttGiu?{tiktok:{chiave:true,ok:false,errore:"l'account TikTok risulta SCOLLEGATO su Zernio: ricollegalo da zernio.com"},youtube:{chiave:true,ok:true,canale:"DHN Multiverse"}}
        :{tiktok:{chiave:true,ok:true,account:"dhn.multiverse"},youtube:{chiave:true,ok:true,canale:"DHN Multiverse"}},error:null};
      if(body.azione==="pubblica"&&body.formato==="video"){ const p={id:200+store.invoke.length,stato:body.quando?"in_attesa":"pubblicato",programmato_per:body.quando||null,nota:null};
        return {data:body.quando?{programmato:true,post:p}:{post:p},error:null}; }
      return {data:{},error:null};
    }},
  };
}`;

const b = await chromium.launch({ executablePath: process.env.CHROME || "/opt/pw-browsers/chromium" });
let ok = 0, no = 0;
const prova = (nome, cond, info) => { if (cond) { ok++; console.log("  ok  " + nome); } else { no++; console.log("  NO  " + nome + (info !== undefined ? " → " + JSON.stringify(info).slice(0, 500) : "")); } };

async function pagina(viewport, o = {}) {
  const ctx = await b.newContext({ viewport, timezoneId: "Europe/Rome", deviceScaleFactor: o.dpr || 1 });
  await ctx.addInitScript(({ ruolo }) => { globalThis.__RUOLO = ruolo; }, { ruolo: o.ruolo || "superadmin" });
  const pg = await ctx.newPage();
  const errori = [];
  pg.on("console", (m) => { if (m.type() === "error") errori.push("console: " + m.text()); });
  pg.on("pageerror", (e) => errori.push("pageerror: " + e.message));
  await ctx.route("**/*", async (r) => {
    const u = new URL(r.request().url());
    if (u.host === "dhn.test" && u.pathname === "/admin.html") return r.fulfill({ body: HTML, headers: { "content-type": "text/html; charset=utf-8", "content-security-policy": CSP } });
    if (u.host === "dhn.test") { const f = SITO + decodeURIComponent(u.pathname).replace(/^\//, "");
      try { return r.fulfill({ body: readFileSync(f.split("?")[0]), headers: { "content-type": f.endsWith(".js") ? "text/javascript" : "application/octet-stream" } }); } catch { return r.fulfill({ status: 204, body: "" }); } }
    if (u.host === "cdn.jsdelivr.net" && u.pathname.includes("supabase-js")) return r.fulfill({ body: FAKE_SB, headers: { "content-type": "text/javascript", "access-control-allow-origin": "*" } });
    if (u.host === "fedecacciaf1.github.io") {
      if (u.pathname.endsWith(".mp4")) return r.fulfill({ body: MP4, headers: { "content-type": "video/mp4", "access-control-allow-origin": "*" } });
      if (u.pathname.endsWith(".jpg")) return r.fulfill({ body: JPG, headers: { "content-type": "image/jpeg", "access-control-allow-origin": "*" } });
    }
    if (u.host.endsWith("supabase.co")) errori.push("SUPABASE VERO: " + u.href);
    return r.fulfill({ status: 204, body: "" });
  });
  const dialoghi = [];
  pg.on("dialog", async (d) => { dialoghi.push(d.message()); await d.accept(); });
  await pg.goto("https://dhn.test/admin.html");
  await pg.waitForSelector('[data-mod="social"]', { timeout: 15000 });
  await pg.click('[data-mod="social"]');
  await pg.waitForSelector('[data-vista="clip"]', { timeout: 10000 });
  await pg.click('[data-vista="clip"]');
  await pg.waitForSelector(".clp-card", { timeout: 10000 });
  return { ctx, pg, errori, dialoghi };
}
const S = (pg) => pg.evaluate(() => window.__store);

/* ================= PC ================= */
{
  const { ctx, pg, errori, dialoghi } = await pagina({ width: 1440, height: 1000 });
  const btn = await pg.$$eval('[data-clip-az="video"]', (b) => b.map((x) => [x.dataset.id, x.textContent]));
  prova("🚀 su tutte le clip online: 3 verticali «TikTok + YouTube», l'orizzontale solo «YouTube»",
        btn.length === 4 && btn.filter(([, t]) => t.includes("TikTok + YouTube")).length === 3 && btn.find(([i]) => i === "4")?.[1].includes("🚀 YouTube"), btn);
  const usc1 = await pg.$eval('[data-clip-az="video"][data-id="1"]', (b) => b.closest(".clp-card").querySelector(".clp-usc")?.innerText || "");
  prova("clip già uscita: «✔ YouTube (non in elenco)» e «✔ TikTok: bozza nella posta»", /YouTube \(non in elenco\)/.test(usc1) && /bozza nella posta/.test(usc1), usc1);
  const lnk = await pg.$eval('[data-clip-az="video"][data-id="1"]', (b) => b.closest(".clp-card").querySelector('.clp-usc a')?.href || "");
  prova("…col link YouTube vero, da Short (v13: è una verticale)", lnk === "https://youtube.com/shorts/RHZEPbqOGGM", lnk);
  const usc2 = await pg.$eval('[data-clip-az="video"][data-id="2"]', (b) => b.closest(".clp-card").querySelector(".clp-usc")?.innerText || "");
  prova("clip programmata: «🗓 YouTube …» e «🗓 TikTok bozza …»", /🗓 YouTube/.test(usc2) && /🗓 TikTok bozza/.test(usc2), usc2);
  prova("i pulsanti di prima restano, col nome «a mano»", (await pg.$$('[data-clip-az="tiktok"]')).length === 3 && /a mano/.test(await pg.$eval('[data-clip-az="tiktok"]', (b) => b.textContent)));
  await pg.screenshot({ path: "shotv/PC_1_clip.png", fullPage: true });

  await pg.click('[data-clip-az="video"][data-id="3"]');
  await pg.waitForSelector("#clipVideo #cvColl");
  await pg.waitForFunction(() => /✔ YouTube/.test(document.getElementById("cvColl")?.innerText || ""), null, { timeout: 5000 });
  const coll = await pg.$eval("#cvColl", (e) => e.innerText);
  prova("la finestra dice i collegamenti: TikTok @dhn.multiverse, YouTube «DHN Multiverse»", /TikTok: @dhn\.multiverse/.test(coll) && /YouTube: «DHN Multiverse»/.test(coll), coll);
  const st = await pg.evaluate(() => ({ cons: document.getElementById("cvConsenso").checked, modo: document.querySelector('input[name="cvModo"]:checked').value,
    tit: document.getElementById("cvTit").value, vis: document.getElementById("cvVis").value, vid: document.getElementById("cvVid").src, testo: document.getElementById("cvTesto").value }));
  prova("si apre con: consenso NON spuntato, bozza, titolo pronto, Non in elenco (v13)", !st.cons && st.modo === "bozza" && st.tit === "R6 Interlagos · SORPASSO SUL BAGNATO | DHN Championship" && st.vis === "unlisted", st);
  prova("clip mai uscita: nessun avviso doppione, TikTok e YouTube spuntati", !(await pg.$("#cvGia")) && await pg.isChecked("#cvTT") && await pg.isChecked("#cvYT"));
  prova("anteprima: il video vero della clip", st.vid.endsWith("/01_contatto_2615_verticale.mp4"), st.vid);
  await pg.$eval("#cvVid", (v) => { v.currentTime = 4; });
  await pg.waitForFunction(() => document.getElementById("cvVid").readyState >= 2, null, { timeout: 8000 }).catch(() => {});
  await pg.waitForTimeout(400);
  await pg.screenshot({ path: "shotv/PC_2_finestra.png" });
  const n0 = (await S(pg)).invoke.filter((x) => x.body.azione === "pubblica").length;
  await pg.click("#cvProg");
  const m1 = await pg.$eval("#cvMsg", (e) => e.innerText);
  prova("senza consenso non parte niente, e lo dice", /acconsento/.test(m1) && (await S(pg)).invoke.filter((x) => x.body.azione === "pubblica").length === n0, m1);
  await pg.check("#cvConsenso");
  await pg.screenshot({ path: "shotv/PC_3_consenso.png" });
  await pg.click("#cvProg");
  await pg.waitForSelector("#clipVideo", { state: "detached", timeout: 5000 });
  const inv = (await S(pg)).invoke.filter((x) => x.body.azione === "pubblica").at(-1)?.body;
  prova("Programma: manda formato video, TikTok bozza + consenso, YouTube titolo + non in elenco, l'ora, la clip giusta, niente di_nuovo",
        inv && inv.formato === "video" && inv.clip_id === 3 && inv.piattaforme.join() === "tiktok,youtube" && inv.opzioni.tiktok.modo === "bozza" && inv.opzioni.tiktok.consenso === true
        && inv.opzioni.youtube.titolo === st.tit && inv.opzioni.youtube.visibilita === "unlisted" && !!inv.quando && !inv.di_nuovo && /^[0-9a-f-]{36}$/.test(inv.chiave), inv);
  await pg.screenshot({ path: "shotv/PC_4_dopo.png" });

  await pg.click('[data-clip-az="video"][data-id="4"]');
  await pg.waitForSelector("#clipVideo #cvTT");
  const oz = await pg.evaluate(() => ({ tt: document.getElementById("cvTT").disabled, box: getComputedStyle(document.getElementById("cvBoxTT")).display }));
  prova("orizzontale: TikTok spento, resta solo YouTube", oz.tt && oz.box === "none", oz);
  await pg.selectOption("#cvVis", "unlisted");
  await pg.click("#cvOra");
  await pg.waitForSelector("#clipVideo", { state: "detached", timeout: 5000 });
  const inv2 = (await S(pg)).invoke.filter((x) => x.body.azione === "pubblica").at(-1)?.body;
  prova("Pubblica adesso (orizzontale): solo YouTube, non in elenco, senza ora, con conferma", inv2.piattaforme.join() === "youtube" && inv2.opzioni.youtube.visibilita === "unlisted" && !inv2.quando && !inv2.opzioni.tiktok
        && dialoghi.some((d) => /YouTube \(Non in elenco/.test(d)), { inv2, dialoghi });
  /* v13: la clip 1 è già uscita su YouTube e TikTok (riga 91) */
  await pg.click('[data-clip-az="video"][data-id="1"]');
  await pg.waitForSelector("#clipVideo #cvTT");
  const gia = await pg.evaluate(() => ({ av: document.getElementById("cvGia")?.innerText || "", yt: document.getElementById("cvYT").checked, tt: document.getElementById("cvTT").checked }));
  prova("clip già uscita: avviso con riga e link Shorts (solo su YouTube), YouTube e TikTok NON spuntati", /GIÀ uscita/.test(gia.av) && /TikTok: riga 91 \(bozza nella posta\)/.test(gia.av) && (gia.av.match(/shorts/g) || []).length === 1 && /riga 91/.test(gia.av) && /youtube\.com\/shorts\/RHZEPbqOGGM/.test(gia.av) && !gia.yt && !gia.tt, gia);
  await pg.screenshot({ path: "shotv/PC_6_doppione.png" });
  const d0 = dialoghi.length, n1 = (await S(pg)).invoke.filter((x) => x.body.azione === "pubblica").length;
  await pg.check("#cvYT");
  await pg.click("#cvOra");
  await pg.waitForSelector("#clipVideo", { state: "detached", timeout: 5000 });
  const inv3 = (await S(pg)).invoke.filter((x) => x.body.azione === "pubblica").at(-1)?.body;
  prova("rispuntato YouTube: chiede «GIÀ su YouTube… DUE video uguali», poi manda di_nuovo=[youtube]",
        dialoghi.slice(d0).some((d) => /GIÀ su YouTube/.test(d) && /DUE video uguali/.test(d)) && inv3.di_nuovo?.join() === "youtube" && inv3.piattaforme.join() === "youtube"
        && (await S(pg)).invoke.filter((x) => x.body.azione === "pubblica").length === n1 + 1, { inv3, d: dialoghi.slice(d0) });
  prova("nessun errore nella pagina, niente Supabase vero", errori.length === 0, errori);
  await ctx.close();
}

/* ================= TikTok scollegato ================= */
{
  const { ctx, pg, errori } = await pagina({ width: 1280, height: 900 });
  await pg.evaluate(() => { window.__store.scen.ttGiu = true; });
  await pg.click('[data-clip-az="video"][data-id="3"]');
  await pg.waitForFunction(() => /✗ TikTok/.test(document.getElementById("cvColl")?.innerText || ""), null, { timeout: 5000 });
  const coll = await pg.$eval("#cvColl", (e) => e.innerText);
  prova("TikTok scollegato su Zernio: la finestra lo dice in rosso, prima di mandare", /SCOLLEGATO/.test(coll), coll);
  await pg.screenshot({ path: "shotv/PC_5_tiktok_scollegato.png" });
  prova("nessun errore nella pagina", errori.length === 0, errori);
  await ctx.close();
}

/* ================= admin (non superadmin): niente «Prova» ================= */
{
  const { ctx, pg } = await pagina({ width: 1280, height: 900 }, { ruolo: "admin" });
  await pg.click('[data-clip-az="video"][data-id="3"]');
  await pg.waitForSelector("#clipVideo #cvProg");
  prova("un admin non vede «🧪 Prova»", !(await pg.$("#cvProva")));
  await ctx.close();
}

/* ================= telefono ================= */
{
  const { ctx, pg, errori } = await pagina({ width: 390, height: 844 }, { dpr: 2 });
  await pg.screenshot({ path: "shotv/TEL_1_clip.png" });
  await pg.click('[data-clip-az="video"][data-id="3"]');
  await pg.waitForSelector("#clipVideo #cvColl");
  await pg.waitForTimeout(500);
  const larga = await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  prova("telefono: niente scorrimento orizzontale", larga);
  await pg.screenshot({ path: "shotv/TEL_2_finestra.png" });
  await pg.$eval("#clipVideo .soc-pcard", (e) => e.scrollIntoView({ block: "end" }));
  await pg.evaluate(() => { const c = document.querySelector("#clipVideo"); c.scrollTop = c.scrollHeight; });
  await pg.waitForTimeout(200);
  await pg.screenshot({ path: "shotv/TEL_3_finestra_fondo.png" });
  prova("telefono: nessun errore", errori.length === 0, errori);
  await ctx.close();
}
await b.close();
console.log(`\n${ok} ok / ${no} NO`);
process.exit(no ? 1 : 0);
