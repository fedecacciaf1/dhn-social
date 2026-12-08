/* Banco UI Q1-bis (06/10/2026) — le cartelle «solo shootout» e «solo sprint» nel
   pannello Social. Copia di banco_ui_q1.mjs (stesso admin.html VERO + CSP VERA,
   Supabase e funzione `social` FINTI), immagini VERE delle rese fatte in questa
   chat: 216 sprint shootout ÉLITE R3, 217 sprint ÉLITE R3, 223 qualifica ROOKIE R3.
   ADMIN=… HEADERS=… RESE=cartella/gare node banco_ui_q1bis.mjs → prove + ./shotq1bis/ */
import { chromium } from "playwright";
import { readFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
const ADMIN = readFileSync(process.env.HEADERS || "/mnt/user-data/uploads/RJDHN/sito/_headers", "utf8");
const CSP = ADMIN.split("\n").find((l) => l.includes("Content-Security-Policy")).split("Content-Security-Policy:")[1].trim();
const HTML = readFileSync(process.env.ADMIN || "/mnt/user-data/uploads/RJDHN/sito/admin.html");
const RESE = process.env.RESE || "gare";
const BIG = readFileSync("big.jpg"), MIN = readFileSync("min.jpg");
mkdirSync("shotq1bis", { recursive: true });
const MANI = {}; for (const id of [216, 217, 223]) MANI[id] = JSON.parse(readFileSync(join(RESE, String(id), "manifesto.json"), "utf8"));
const MANQ = MANI[223];
const GEN = "2026-10-01T21:40:00.000Z";
const voce = (codice, file, titolo) => ({ codice, file, titolo, larghezza: 1080, altezza: 1350,
  didascalia: `${titolo} — GP Austria · Round 3\nROOKIE\n\n#DHN #simracing`, didascalia_origine: "generata dai dati",
  instagram: { ok: true, problemi: [] }, facebook: { ok: true, problemi: [] },
  storia: { file: `storie/${file}`, miniatura: `storie/min/${file}`, larghezza: 1080, altezza: 1920 } });
const MAN = { generato: GEN, modo: "gara", gara_id: 224, qualifica_id: 223, categoria: "ROOKIE", gp_nome: "Austria", round: 3, stato: "provvisorio", saltate: [], data_gara: "2026-10-01T21:22:17Z",
  voci: [voce("01", "01-race-result.jpg", "RISULTATO"), voce("02", "02-winner.jpg", "VINCITORE"), voce("05", "05-pole.jpg", "POLE")] };
const riga = (id) => ({ modo: MANI[id].modo, gara_id: id, cartella: `gare/${id}/`, stato: MANI[id].stato, stagione_id: 2, categoria: MANI[id].categoria, gp_nome: MANI[id].gp_nome, round: MANI[id].round, data_gara: MANI[id].data_gara, immagini: MANI[id].voci.length });
const IND = { gare: [
  { modo: "gara", gara_id: 224, cartella: "gare/224/", stato: "provvisorio", stagione_id: 2, categoria: "ROOKIE", gp_nome: "Austria", round: 3, data_gara: MAN.data_gara, immagini: 3 },
  riga(223), riga(217), riga(216),
  { gara_id: 210, cartella: "gare/210/", stato: "ufficiale", stagione_id: 2, categoria: "ROOKIE", gp_nome: "Belgio", round: 2, data_gara: "2026-09-24T21:00:00Z", immagini: 3 },
] };
var POST = [];

/* il finto supabase-js: stessa forma di quello vero per ciò che admin.html usa */
const FAKE_SB = `
const store=window.__store={post:JSON.parse(JSON.stringify(globalThis.__POST||[])),chiamate:[],invoke:[],rpc:[],scen:{},
  cfg:[{chiave:"social_hashtag",valore:"#DHNChampionship #F125 #simracing"},{chiave:"social_firma",valore:"DHN Championship · Stagione 2"},{chiave:"social_piano",valore:globalThis.__PIANO??null}]};
class FunctionsHttpError extends Error{constructor(r){super("Edge Function returned a non-2xx status code");this.name="FunctionsHttpError";this.context=r;}}
class FunctionsFetchError extends Error{constructor(){super("Failed to send a request to the Edge Function");this.name="FunctionsFetchError";this.context=new TypeError("Failed to fetch");}}
function q(table){
  const st={table,filtri:[]};
  const res=()=>{
    store.chiamate.push(table+(st.dentro?":"+st.dentro.join(","):""));
    if(table==="admin_users") return {data:{user_id:"u1",email:"fede@dhn.it",ruolo:globalThis.__RUOLO||"superadmin",attivo:true},error:null};
    if(table==="stagione") return {data:[{id:2,nome:"Stagione 2",attiva:true,archiviata:false}],error:null};
    if(table==="config") return globalThis.__CFG_ERR?{data:null,error:{message:"permesso negato (finto)"}}:{data:store.cfg,error:null};
    if(table==="post_social") return {data:store.post.filter(p=>st.filtri.every(([k,v])=>p[k]===v)),error:null};
    return {data:[],error:null,count:0};
  };
  const o={select(){return o},eq(k,v){st.filtri.push([k,v]);return o},order(){return o},in(k,v){st.dentro=v;return o},neq(){return o},is(){return o},limit(){return o},gte(){return o},lte(){return o},not(){return o},or(){return o},
    maybeSingle(){const r=res();return Promise.resolve({data:Array.isArray(r.data)?r.data[0]??null:r.data,error:null})},
    single(){return o.maybeSingle()}, then(a,b){return Promise.resolve(res()).then(a,b)}};
  return o;
}
export function createClient(){
  return {
    auth:{getSession:async()=>({data:{session:{user:{id:"u1"},access_token:"x"}}}),onAuthStateChange(){return {data:{subscription:{unsubscribe(){}}}}},signOut:async()=>({})},
    from:q, rpc:async(nome,arg)=>{ if(nome==="pannello_oggi") return {data:{prossimi:[],dg:[],gare_senza_post:[],social:{ultimi:[]},caschi:{}},error:null}; store.rpc.push({nome,arg});
      if(nome==="social_impostazioni"){ const h=String(arg.p_hashtag).trim().replace(/\s+/g," "); if(h.split(" ").some(t=>!/^#/.test(t))) return {data:null,error:{message:"hashtag non valido"}};
        store.cfg.find(x=>x.chiave==="social_hashtag").valore=h; store.cfg.find(x=>x.chiave==="social_firma").valore=String(arg.p_firma).trim(); return {data:{hashtag:h,firma:String(arg.p_firma).trim(),hashtag_n:h.split(" ").length},error:null}; } const p=store.post.find(x=>x.id===arg?.p_id); if(nome==="social_annulla"&&p){p.stato="annullato";p.annullato_da_email="fede@dhn.it";} if(nome==="social_sposta"&&p){p.programmato_per=arg.p_quando;} return {data:p||null,error:null}; }, channel(){const c={on(){return c},subscribe(){return c}};return c}, removeChannel(){},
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
      const p={id:store.post.length+1,chiave:body.chiave,gara_id:body.gara_id,creato_il:new Date().toISOString(),creato_da_email:"fede@dhn.it",
        creato_da:"u1",formato:body.formato||"post",immagini:(body.files||[body.file]).map(f=>({file:f,codice:f.slice(0,2)})),piattaforme:body.piattaforme,versione_grafica:body.versione,
        stato:body.quando?"in_attesa":"pubblicato",programmato_per:body.quando||null,ig_permalink:body.quando?null:"https://www.instagram.com/p/ABC/",fb_permalink:body.quando?null:"https://www.facebook.com/P1_9"};
      store.post.push(p); return {data:body.quando?{programmato:true,post:p}:{post:p},error:null};
    }},
  };
}`;

async function pagina(viewport, o = {}) {
  const ctx = await b.newContext({ viewport, timezoneId: o.tz || "Europe/Rome" });
  await ctx.addInitScript(({ post, ruolo, cfgErr, piano }) => { globalThis.__POST = post; globalThis.__RUOLO = ruolo; globalThis.__CFG_ERR = cfgErr; globalThis.__PIANO = piano; },
    { post: o.post || POST, ruolo: o.ruolo || "superadmin", cfgErr: !!o.cfgErr, piano: o.piano ?? null });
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
      if (u.pathname.endsWith("manifesto.json")) { const mm = u.pathname.match(/\/gare\/(\d+)\//); return r.fulfill({ json: (mm && MANI[mm[1]]) || MAN, headers: h }); }
      if (u.pathname.endsWith(".jpg")) { const m = u.pathname.match(/\/gare\/(\d+)\/(.+\.jpg)$/); const vf = m && join(RESE, m[1], decodeURIComponent(m[2])); const vera = vf && existsSync(vf) ? readFileSync(vf) : null;
        return r.fulfill({ body: vera || (u.pathname.includes("/min/") ? MIN : BIG), headers: { ...h, "content-type": "image/jpeg" } }); }
    }
    if (u.host.endsWith("supabase.co")) esterne.push("SUPABASE VERO: " + u.href);
    return r.fulfill({ status: 204, body: "" });
  });
  const dialoghi = [];
  pg.on("dialog", async (d) => { dialoghi.push(d.message()); await d.accept(); });
  await pg.goto("https://dhn.test/admin.html");
  await pg.waitForSelector('[data-mod="social"]', { timeout: 15000 });
  await pg.click('[data-mod="social"]');
  /* C1 (04/10): la scheda Social si apre sul Calendario; i banchi di prima lavorano sulla Libreria */
  await pg.waitForSelector('[data-vista="grafiche"]', { timeout: 10000 }); await pg.click('[data-vista="grafiche"]');
  await pg.waitForSelector(".soc-th", { timeout: 10000 });
  return { ctx, pg, esterne, dialoghi };
}
const S = (pg) => pg.evaluate(() => window.__store);
const b = globalThis.__b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || "/opt/pw-browsers/chromium" });
let ok = 0, no = 0;
const prova = (nome, cond, info) => { if (cond) { ok++; console.log("  ok  " + nome); } else { no++; console.log("  NO  " + nome + (info !== undefined ? " → " + JSON.stringify(info) : "")); } };


/* ---------------- 1. PC: elenco ---------------- */
{
  const domani = new Date(Date.now() + 86400e3).toISOString();
  const gia = [{ id: 51, gara_id: 217, stato: "in_attesa", formato: "post", programmato_per: domani, creato_da: "u1", creato_da_email: "fede@dhn.it",
    immagini: [{ file: "10-sprint-result.jpg", codice: "10" }], piattaforme: ["instagram"], versione_grafica: MANI[217].generato, creato_il: domani, aggiornato_il: domani }];
  const { ctx, pg, esterne, dialoghi } = await pagina({ width: 1400, height: 900 }, { post: gia });
  const elenco = await pg.$$eval(".soc-gi", (xs) => xs.map((x) => ({ id: x.dataset.gara, t: x.textContent.replace(/\s+/g, " ").trim() })));
  const per = (id) => (elenco.find((x) => x.id === String(id)) || {}).t || "";
  prova("cinque cartelle nell'ordine dell'indice (224, 223, 217, 216, 210)", elenco.map((x) => x.id).join() === "224,223,217,216,210", elenco);
  prova("la 216 dice «Qualifica Sprint» e «POLE SPRINT pronta · 4 grafiche»", /Austria · R3 · Qualifica Sprint/.test(per(216)) && /POLE SPRINT pronta · 4 grafiche/.test(per(216)), per(216));
  prova("la 217 dice «Sprint» e «SPRINT pronta · 1 grafiche»", /Austria · R3 · Sprint/.test(per(217)) && /SPRINT pronta · 1 grafiche/.test(per(217)) && !/Qualifica/.test(per(217)), per(217));
  prova("la 223 resta «Qualifica · POLE pronta» (non «POLE SPRINT»)", /R3 · Qualifica/.test(per(223)) && /🅿️ POLE pronta/.test(per(223)) && !/Sprint|SPRINT/.test(per(223)), per(223));
  prova("gara 224 e vecchia 210 senza etichette", !/Qualifica|Sprint|pronta/.test(per(224)) && !/Qualifica|Sprint|pronta/.test(per(210)), [per(224), per(210)]);

  /* 216 shootout */
  await pg.click('.soc-gi[data-gara="216"]');
  await pg.waitForFunction(() => document.querySelectorAll(".soc-th").length === 4, null, { timeout: 10000 });
  const testa = (await pg.textContent(".soc-head .soc-gt")).trim();
  prova("216 testata: «Austria · Round 3 · Qualifica Sprint»", testa === "Austria · Round 3 · Qualifica Sprint", testa);
  const codici = await pg.$$eval(".soc-th .lb b", (xs) => xs.map((x) => x.textContent));
  prova("216: le 4 grafiche 05 06 07 08", codici.join() === "05,06,07,08", codici);
  await pg.waitForFunction(() => [...document.querySelectorAll(".soc-th img")].every((i) => i.complete && i.naturalWidth > 0));
  await pg.screenshot({ path: "shotq1bis/PC_1_shootout.png" });
  await pg.click("#socRifai");
  await pg.waitForFunction(() => window.__store.rpc.some((x) => x.nome === "social_rendi"), null, { timeout: 10000 }).catch(() => {});
  const rr = (await S(pg)).rpc.filter((x) => x.nome === "social_rendi");
  prova("«Rifai grafiche» sulla 216 chiama social_rendi con 216", rr.length === 1 && rr[0].arg.p_gara === 216, { rr, dialoghi });
  if (await pg.$("#socX")) await pg.click("#socX").catch(() => {});
  await pg.click('.soc-th[data-i="0"]'); await pg.waitForSelector("#socCap");
  const cap = await pg.inputValue("#socCap");
  prova("didascalia: «POLE SPRINT — GP Austria», tempo, niente frasi sulla gara", /POLE SPRINT — GP Austria/.test(cap) && /1:04\.459/.test(cap) && !/vittoria|servito/i.test(cap), cap);
  await pg.screenshot({ path: "shotq1bis/PC_2_pole_sprint.png" });
  await pg.click("#socX");

  /* 217 sprint */
  await pg.click('.soc-gi[data-gara="217"]');
  await pg.waitForFunction(() => document.querySelectorAll(".soc-th").length === 1, null, { timeout: 10000 });
  const testa2 = (await pg.textContent(".soc-head .soc-gt")).trim();
  prova("217 testata: «Austria · Round 3 · Sprint»", testa2 === "Austria · Round 3 · Sprint", testa2);
  await pg.click('.soc-th[data-i="0"]'); await pg.waitForSelector("#socCap");
  const cap2 = await pg.inputValue("#socCap");
  prova("didascalia della SPRINT: vincitore e podio", /SPRINT — GP Austria/.test(cap2) && /Vince Contex/.test(cap2), cap2);
  await pg.waitForFunction(() => !document.getElementById("socPub").disabled);
  await pg.click("#socPub");
  await pg.waitForFunction(() => window.__store.invoke.some((x) => x.body.azione === "pubblica"), null, { timeout: 10000 });
  const inv = (await S(pg)).invoke.filter((x) => x.body.azione === "pubblica").map((x) => x.body);
  prova("«Pubblica» manda gara_id 217 e 10-sprint-result.jpg con la versione del manifesto", inv.length === 1 && inv[0].gara_id === 217 && inv[0].file === "10-sprint-result.jpg" && inv[0].versione === MANI[217].generato, inv);
  await pg.screenshot({ path: "shotq1bis/PC_3_sprint.png" });
  await pg.click("#socX");
  await pg.click('[data-vista="coda"]'); await pg.click('[data-modo="lista"]'); await pg.waitForSelector(".soc-card");
  const card = (await pg.$$eval(".soc-card .soc-ct", (xs) => xs.map((x) => x.textContent.replace(/\s+/g, " ")))).join(" | ");
  prova("in Coda il post programmato dice «ÉLITE · Austria R3 · Sprint — 10»", /ÉLITE · Austria R3 · Sprint — 10/.test(card), card);
  prova("PC: nessun errore di pagina né CSP", esterne.length === 0, esterne);
  await ctx.close();
}

/* ---------------- 2. telefono ---------------- */
{
  const { ctx, pg, esterne } = await pagina({ width: 390, height: 844 });
  const chips = await pg.$$eval(".soc-chips-tel .soc-chip", (xs) => xs.map((x) => x.textContent.trim()));
  prova("telefono: «ÉLITE · Austria R3 · Qualifica Sprint» e «… · Sprint»", chips.includes("ÉLITE · Austria R3 · Qualifica Sprint") && chips.includes("ÉLITE · Austria R3 · Sprint"), chips);
  await pg.click('.soc-chips-tel .soc-chip[data-gara="216"]');
  await pg.waitForFunction(() => document.querySelectorAll(".soc-th").length === 4, null, { timeout: 10000 });
  await pg.waitForFunction(() => [...document.querySelectorAll(".soc-th img")].every((i) => i.complete && i.naturalWidth > 0));
  prova("telefono: niente scorrimento orizzontale", await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await pg.screenshot({ path: "shotq1bis/TEL_1_shootout.png", fullPage: true });
  prova("telefono: nessun errore", esterne.length === 0, esterne);
  await ctx.close();
}

await b.close();
console.log(`\n${no ? "ROSSO" : "VERDE"} — ${ok} ok / ${no} NO`);
process.exit(no ? 1 : 0);
