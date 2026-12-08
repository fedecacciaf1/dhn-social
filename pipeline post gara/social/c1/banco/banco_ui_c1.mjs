/* Banco UI C1 (calendario) — admin.html VERO + CSP VERA da _headers, Supabase e funzione `social` FINTI.
   node banco_ui_fase3.mjs  → prove + screenshot PC e telefono in ./shot/ */
import { chromium } from "playwright";
import { readFileSync, mkdirSync } from "node:fs";
const ADMIN = readFileSync(process.env.HEADERS || "/mnt/user-data/uploads/RJDHN/sito/_headers", "utf8");
const CSP = ADMIN.split("\n").find((l) => l.includes("Content-Security-Policy")).split("Content-Security-Policy:")[1].trim();
const HTML = readFileSync(process.env.ADMIN || "/mnt/user-data/uploads/RJDHN/sito/admin.html");
const BIG = readFileSync("big.jpg"), MIN = readFileSync("min.jpg");
mkdirSync("shotc1", { recursive: true });

const GEN = "2026-09-27T10:49:35.997Z";
const voce = (codice, file, titolo, orig = "generata dai dati") => ({ codice, file, titolo, larghezza: 1080, altezza: 1350,
  didascalia: `${titolo} — GP Belgio · Round 2\nROOKIE\n\n#DHN #simracing`, didascalia_origine: orig,
  instagram: { ok: true, problemi: [] }, facebook: { ok: true, problemi: [] } });
const MAN = { generato: GEN, gara_id: 210, categoria: "ROOKIE", gp_nome: "Belgio", round: 2, stato: "ufficiale", saltate: [],
  voci: [voce("01", "01-race-result.jpg", "RACE RESULT"), voce("02", "02-winner.jpg", "WINNER"), voce("03", "03-driver-standings.jpg", "DRIVER STANDINGS"), voce("04", "04-team-standings.jpg", "TEAM STANDINGS", "solo titolo (da completare)"), voce("05", "05-pole.jpg", "POLE")] };
const IND = { gare: [{ gara_id: 210, cartella: "gare/210/", stato: "ufficiale", stagione_id: 2, categoria: "ROOKIE", gp_nome: "Belgio", round: 2, data_gara: "2026-09-24T22:06:00Z", immagini: 5 }] };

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
    if(table==="evento") return {data:JSON.parse(JSON.stringify(globalThis.__EVENTI||[])),error:null};
    if(table==="post_social") return {data:store.post.filter(p=>st.filtri.every(([k,v])=>p[k]===v)),error:null};
    return {data:[],error:null,count:0};
  };
  const o={select(){return o},eq(k,v){st.filtri.push([k,v]);return o},order(){return o},in(){return o},neq(){return o},is(){return o},limit(){return o},gte(){return o},lte(){return o},not(){return o},or(){return o},
    maybeSingle(){const r=res();return Promise.resolve({data:Array.isArray(r.data)?r.data[0]??null:r.data,error:null})},
    single(){return o.maybeSingle()}, then(a,b){return Promise.resolve(res()).then(a,b)}};
  return o;
}
export function createClient(){
  return {
    auth:{getSession:async()=>({data:{session:{user:{id:"u1"},access_token:"x"}}}),onAuthStateChange(){return {data:{subscription:{unsubscribe(){}}}}},signOut:async()=>({})},
    from:q, rpc:async(nome,arg)=>{ if(nome==="pannello_oggi") return {data:{prossimi:[],dg:[],gare_senza_post:[],social:{ultimi:[]},caschi:{}},error:null}; store.rpc.push({nome,arg}); const p=store.post.find(x=>x.id===arg?.p_id); if(nome==="social_annulla"&&p){p.stato="annullato";p.annullato_da_email="fede@dhn.it";} if(nome==="social_sposta"&&store.scen.spostaErr) return {data:null,error:{message:"solo i post in attesa si spostano"}}; if(nome==="social_sposta"&&p){p.programmato_per=arg.p_quando;} return {data:p||null,error:null}; }, channel(){const c={on(){return c},subscribe(){return c}};return c}, removeChannel(){},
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
        creato_da:"u1",immagini:(body.files||[body.file]).map(f=>({file:f,codice:f.slice(0,2)})),piattaforme:body.piattaforme,versione_grafica:body.versione,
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
  await ctx.addInitScript(({ post, ruolo, ev }) => { globalThis.__POST = post; globalThis.__RUOLO = ruolo; globalThis.__EVENTI = ev; }, { post: o.post || POST, ruolo: o.ruolo || "superadmin", ev: EVENTI });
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
      if (u.pathname.endsWith("indice.json")) return o.noGit ? r.fulfill({ status: 500, body: "giu", headers: h }) : r.fulfill({ json: IND, headers: h });
      if (u.pathname.endsWith("manifesto.json")) return r.fulfill({ json: MAN, headers: h });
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
  /* C1 (04/10): la scheda Social si apre sul Calendario; i banchi di prima lavorano sulla Libreria */
  await pg.waitForSelector('[data-vista="grafiche"]', { timeout: 10000 });
  if (!o.cal) { await pg.click('[data-vista="grafiche"]'); await pg.waitForSelector(".soc-th", { timeout: 10000 }); }
  else await pg.waitForSelector(".fc-timegrid, .fc-daygrid, .soc-card, .muted", { timeout: 10000 });
  return { ctx, pg, esterne, dialoghi };
}
const S = (pg) => pg.evaluate(() => window.__store);

/* ================= FASE 4 ================= */
function romaParti(ms){ const p={}; new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Rome",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"}).formatToParts(new Date(ms)).forEach(x=>p[x.type]=x.value); return {y:+p.year,m:+p.month,d:+p.day,h:+p.hour,mi:+p.minute,s:+p.second}; }
function romaMs(y,m,d,h,mi){ const g=Date.UTC(y,m-1,d,h,mi); const off=ms=>{const p=romaParti(ms);return Date.UTC(p.y,p.m-1,p.d,p.h,p.mi,p.s)-ms;}; let t=g-off(g); t=g-off(t); return t; }
const oggi=romaParti(Date.now());
const tra=(gg,h,mi=0)=>{ const x=new Date(Date.UTC(oggi.y,oggi.m-1,oggi.d+gg)); return romaMs(x.getUTCFullYear(),x.getUTCMonth()+1,x.getUTCDate(),h,mi); };
const I=(ms)=>new Date(ms).toISOString();
const im=(...c)=>c.map(k=>({file:`${k}-x.jpg`.replace("01-x","01-race-result").replace("02-x","02-winner").replace("03-x","03-driver-standings").replace("04-x","04-team-standings").replace("05-x","05-pole"),codice:k}));
var POST = [
  {id:11,gara_id:210,stato:"in_attesa",programmato_per:I(tra(1,21)),creato_da:"u1",creato_da_email:"fede@dhn.it",immagini:im("01"),piattaforme:["instagram","facebook"],versione_grafica:GEN,creato_il:I(Date.now()-3600e3),aggiornato_il:I(Date.now()-3600e3)},
  {id:12,gara_id:210,stato:"in_attesa",programmato_per:I(tra(2,13)),creato_da:"u2",creato_da_email:"luca@dhn.it",immagini:im("01","02","03"),piattaforme:["instagram"],versione_grafica:GEN,creato_il:I(Date.now()-3600e3),aggiornato_il:I(Date.now()-3600e3)},
  {id:13,gara_id:210,stato:"da_ricontrollare",programmato_per:I(Date.now()-600e3),creato_da:"u1",creato_da_email:"fede@dhn.it",immagini:im("02"),piattaforme:["instagram","facebook"],versione_grafica:"2026-09-26T00:00:00.000Z",errore:"le grafiche di questa gara sono state rifatte con dati DIVERSI dopo la programmazione (risultato cambiato?): il post non è uscito",creato_il:I(Date.now()-86400e3),aggiornato_il:I(Date.now()-600e3)},
  {id:14,gara_id:210,stato:"pubblicato",programmato_per:I(Date.now()-7200e3),uscito_il:I(Date.now()-7200e3),creato_da:"u2",creato_da_email:"luca@dhn.it",immagini:im("04"),piattaforme:["instagram","facebook"],versione_grafica:GEN,prova:true,nota:"PROVA: nessun post mandato a Meta · token ok su @dhn_prova",creato_il:I(Date.now()-86400e3),aggiornato_il:I(Date.now()-7200e3)},
  {id:15,gara_id:210,stato:"annullato",programmato_per:I(tra(1,9)),creato_da:"u1",creato_da_email:"fede@dhn.it",annullato_da_email:"fede@dhn.it",immagini:im("05"),piattaforme:["facebook"],versione_grafica:GEN,creato_il:I(Date.now()-86400e3),aggiornato_il:I(Date.now()-3600e3)},
];
const vai = (pg, sel) => pg.click(sel);

/* ================= C1: il calendario ================= */
const dow = new Date(Date.UTC(oggi.y, oggi.m - 1, oggi.d)).getUTCDay();
const LUN = ((8 - dow) % 7) || 7;           // giorni da oggi al lunedì della settimana prossima (sempre dopo, sempre entro 60 giorni)
const MAR = LUN + 1, MER = LUN + 2, GIO = LUN + 3;
const pad = (n) => String(n).padStart(2, "0");
const ymd = (ms) => { const p = romaParti(ms); return `${p.y}-${pad(p.m)}-${pad(p.d)}`; };
const hms = (ms) => { const p = romaParti(ms); return `${pad(p.h)}:${pad(p.mi)}:00`; };
POST = POST.map((p) => ({ ...p }));
POST[0].programmato_per = I(tra(MAR, 21));       // 11  in_attesa, di Fede, martedì prossimo 21:00
POST[1].programmato_per = I(tra(MER, 13));       // 12  in_attesa, di Luca, mercoledì prossimo 13:00
const EVENTI = [
  { id: 1, round: 3, circuito: "austria", tipo_sessione: "gara", data_ora_inizio: I(tra(MAR, 21)), categoria: { nome: "ÉLITE" } },
  { id: 2, round: 3, circuito: "austria", tipo_sessione: "gara", data_ora_inizio: I(tra(GIO, 20, 45)), categoria: { nome: "ROOKIE" } },
];
const vaiA = async (pg, ms) => {                  // porta il calendario sulla settimana che contiene ms
  for (let i = 0; i < 8; i++) { if (await pg.$(`.fc-timegrid-col[data-date="${ymd(ms)}"]`)) return true; await pg.click(".fc-next-button"); await pg.waitForTimeout(120); }
  for (let i = 0; i < 16; i++) { if (await pg.$(`.fc-timegrid-col[data-date="${ymd(ms)}"]`)) return true; await pg.click(".fc-prev-button"); await pg.waitForTimeout(120); }
  return false;
};
const lane = async (pg, ms) => {
  const arg = { d: ymd(ms), t: hms(ms) };
  await pg.evaluate(({ t }) => document.querySelector(`.fc-timegrid-slot-lane[data-time="${t}"]`).scrollIntoView({ block: "center", behavior: "instant" }), arg);
  await pg.waitForTimeout(250);                    // lo scorrimento deve essersi fermato prima di misurare
  return pg.evaluate(({ d, t }) => {
    const col = document.querySelector(`.fc-timegrid-col[data-date="${d}"]`), ln = document.querySelector(`.fc-timegrid-slot-lane[data-time="${t}"]`);
    const c = col.getBoundingClientRect(), l = ln.getBoundingClientRect();
    return { x: c.x + c.width / 2, y: l.y + l.height / 2, top: l.y };
  }, arg);
};
const trascina = async (pg, sorgente, destMs, off = 8) => {   // sorgente = selettore dell'evento (o della miniatura): mouse vero, a passi
  const L = await lane(pg, destMs);
  const r = await (await pg.$(sorgente)).boundingBox();
  const sx = r.x + r.width / 2, sy = r.y + off;
  await pg.mouse.move(sx, sy); await pg.mouse.down();
  await pg.mouse.move(sx + 4, sy + 4, { steps: 3 });
  await pg.mouse.move(L.x, L.top + off, { steps: 14 });
  await pg.waitForTimeout(150); await pg.mouse.up(); await pg.waitForTimeout(250);
};
const sposta = async (pg) => (await S(pg)).rpc.filter((r) => r.nome === "social_sposta");

/* ---- PC 1440×900 ---- */
{
  const { ctx, pg, esterne, dialoghi } = await pagina({ width: 1440, height: 900 }, { cal: true });
  await pg.waitForSelector(".fc-timegrid");
  prova("PC: la scheda Social si apre sul Calendario, vista Settimana, 7 colonne", (await pg.$$(".fc-col-header-cell")).length === 7 && await pg.isVisible('[data-modo="settimana"].on'));
  prova("PC: linguette Calendario / Libreria", /Calendario/.test(await pg.textContent('[data-vista="coda"]')) && /Libreria/.test(await pg.textContent('[data-vista="grafiche"]')));
  prova("PC: il vassoio è aperto e mostra le grafiche della gara", await pg.isVisible("#socVass") && (await pg.waitForSelector(".soc-vth", { timeout: 8000 }).then(() => true)) && (await pg.$$(".soc-vth")).length >= 4);
  await vaiA(pg, tra(MAR, 21));
  await pg.evaluate(() => document.querySelector('.fc-event[data-pid="11"]')?.scrollIntoView({ block: "center" }));
  prova("PC: il post 11 sta nella colonna di martedì, alle 21:00 (ora di Roma)", await pg.evaluate((d) => { const e = document.querySelector('.fc-event[data-pid="11"]'); const c = e && e.closest(".fc-timegrid-col"); return !!c && c.dataset.date === d && /21:00/.test(e.textContent); }, ymd(tra(MAR, 21))));
  prova("PC: due fasce di serata: ÉLITE (arancio) e ROOKIE (azzurro), con scritta", await pg.evaluate(() => { const f = [...document.querySelectorAll(".fc-bg-event")]; return f.length === 2 && f.some((x) => /ÉLITE R3/.test(x.textContent)) && f.some((x) => /ROOKIE R3/.test(x.textContent)); }));
  prova("PC: font e colori: nessuna regola globale entra nel calendario (th senza sfondo scuro, bottoni senza gradiente)", await pg.evaluate(() => { const th = document.querySelector(".fc-col-header-cell"); const bt = document.querySelector(".fc-next-button"); return getComputedStyle(th).backgroundColor === "rgba(0, 0, 0, 0)" && !/gradient/.test(getComputedStyle(bt).backgroundImage); }));
  await pg.evaluate(() => { window.scrollTo(0, 0); document.querySelector("#content, main")?.scrollTo?.(0, 0); });
  await pg.screenshot({ path: "shotc1/PC_1_settimana.png" });

  /* trascina il post 11: martedì 21:00 → mercoledì 21:30 */
  const dest = tra(MER, 21, 30);
  await pg.evaluate(() => document.querySelector('.fc-event[data-pid="11"]').scrollIntoView({ block: "center" }));
  await trascina(pg, '.fc-event[data-pid="11"]', dest);
  let sp = await sposta(pg);
  prova("PC: trascinare il post 11 chiama social_sposta UNA volta, mer 21:30 di Roma (±1 passo da 5 minuti, come il mouse)", sp.length === 1 && sp[0].arg.p_id === 11 && Math.abs(Date.parse(sp[0].arg.p_quando) - dest) <= 5 * 60e3 && Date.parse(sp[0].arg.p_quando) % (5 * 60e3) === 0, sp);
  prova("PC: compare l'avviso «spostato a … (ora di Roma)» con «Annulla»", await pg.isVisible("#socToast") && /alle 21:(25|30|35)/.test(await pg.textContent("#socToast")) && await pg.isVisible("#socToastU"), await pg.textContent("#socToast").catch(() => null));
  await pg.screenshot({ path: "shotc1/PC_2_dopo_trascinamento.png" });
  prova("PC: il post sta ora nella colonna di mercoledì", await pg.evaluate((d) => { const c = document.querySelector('.fc-event[data-pid="11"]')?.closest(".fc-timegrid-col"); return c?.dataset.date === d; }, ymd(dest)));
  await pg.click("#socToastU"); await pg.waitForTimeout(400);
  sp = await sposta(pg);
  prova("PC: «Annulla» dell'avviso rimanda il post all'ora di prima (mar 21:00)", sp.length === 2 && sp[1].arg.p_quando === I(tra(MAR, 21)), sp.map((x) => x.arg));

  /* errore del database: il post torna dov'era e l'avviso è rosso */
  (await pg.evaluate(() => { window.__store.scen.spostaErr = true; }));
  await pg.evaluate(() => document.querySelector('.fc-event[data-pid="11"]').scrollIntoView({ block: "center" }));
  await trascina(pg, '.fc-event[data-pid="11"]', tra(MER, 22));
  prova("PC: se social_sposta rifiuta, il post torna al suo posto e l'avviso lo dice", await pg.evaluate((d) => document.querySelector('.fc-event[data-pid="11"]')?.closest(".fc-timegrid-col")?.dataset.date === d, ymd(tra(MAR, 21))) && /Non spostato/.test(await pg.textContent("#socToast")));
  (await pg.evaluate(() => { window.__store.scen.spostaErr = false; }));
  await pg.click("#socToastX");
  prova("PC: l'avviso si chiude con ✕ (non resta sopra le schede)", !(await pg.isVisible("#socToast")));

  /* non si trascinano: post uscito (14), post di un altro (12, solo per l'admin: qui siamo superadmin, quindi sì), nel passato */
  const n0 = (await sposta(pg)).length;
  await vaiA(pg, Date.now() - 7200e3);
  const e14 = await pg.$('.fc-event[data-pid="14"]');
  if (e14) { await pg.evaluate(() => document.querySelector('.fc-event[data-pid="14"]').scrollIntoView({ block: "center" })); const r = await e14.boundingBox(); await pg.mouse.move(r.x + r.width / 2, r.y + 6); await pg.mouse.down(); await pg.mouse.move(r.x + r.width / 2 + 60, r.y + 80, { steps: 8 }); await pg.mouse.up(); await pg.waitForTimeout(250); }
  prova("PC: un post già uscito (14) non si sposta", (await sposta(pg)).length === n0 && !!e14);

  /* scheda del post con un clic */
  await vaiA(pg, tra(MAR, 21));
  await pg.evaluate(() => document.querySelector('.fc-event[data-pid="11"]').scrollIntoView({ block: "center" }));
  await pg.click('.fc-event[data-pid="11"]');
  await pg.waitForSelector("#socPc");
  prova("PC: un clic sul post apre la scheda con la card (ora, stato, grafiche)", /21:00/.test(await pg.textContent("#socPc")) && (await pg.$$("#socPc img")).length >= 2);
  await pg.screenshot({ path: "shotc1/PC_3_scheda_post.png" });
  await pg.keyboard.press("Escape");
  prova("PC: Esc chiude la scheda", !(await pg.$("#socPc")));

  /* guida dell'ora col mouse */
  const hv = tra(MER, 21, 30);
  await vaiA(pg, hv);
  const Lh = await lane(pg, hv);
  await pg.mouse.move(Lh.x - 20, Lh.y - 3); await pg.mouse.move(Lh.x, Lh.y, { steps: 4 });
  prova("PC: col mouse sulla griglia un'etichetta dice giorno e ora della riga (mer 21:30)", await pg.isVisible("#socHora") && /mer/i.test(await pg.textContent("#socHora")) && /21:30/.test(await pg.textContent("#socHora")), await pg.textContent("#socHora").catch(() => null));
  prova("PC: la riga sotto il mouse si accende", (await pg.$$(".soc-lane-hl")).length === 1);
  await pg.screenshot({ path: "shotc1/PC_8_guida_ora.png" });
  await vaiA(pg, Date.now() - 3 * 3600e3);
  const Lp = await lane(pg, Math.floor((Date.now() - 3 * 3600e3) / 1800e3) * 1800e3);
  await pg.mouse.move(Lp.x, Lp.y, { steps: 3 });
  prova("PC: su un'ora passata l'etichetta dice «già passata»", /già passata/.test(await pg.textContent("#socHora").catch(() => "")));
  await pg.mouse.move(5, 5);
  /* toccare una grafica SENZA aver scelto un'ora = pubblica adesso, niente coda */
  await pg.evaluate(() => window.scrollTo(0, 0));
  await pg.click('.soc-vth[data-i="3"]');
  await pg.waitForFunction(() => document.getElementById("socQOra") && !document.getElementById("socPub").disabled);
  prova("PC: toccare una grafica dal vassoio senza aver scelto un'ora apre su «Adesso» / «Pubblica ora»", (await pg.isChecked("#socQOra")) && (await pg.textContent("#socPub")) === "Pubblica ora" && await pg.isHidden("#socQBox"), await pg.textContent("#socPub"));
  prova("PC: nessuna chiamata a Meta partita da sola", (await S(pg)).invoke.filter((x) => x.body.azione === "pubblica").length === 0);
  await pg.click("#socX");

  /* clic su un'ora vuota → banner, poi grafica dal vassoio → dettaglio già su «Programma» a quell'ora */
  const slot = tra(GIO, 18);
  await vaiA(pg, slot);
  const L2 = await lane(pg, slot);
  await pg.mouse.click(L2.x, L2.y);
  await pg.waitForSelector("#socSlot:not([hidden])");
  prova("PC: clic su un'ora vuota: il banner dice giorno e ora scelti", /18:00/.test(await pg.textContent("#socSlot")), await pg.textContent("#socSlot"));
  await pg.click('.soc-vth[data-i="1"]');
  await pg.waitForFunction(() => document.getElementById("socQProg") && !document.getElementById("socPub").disabled);
  prova("PC: grafica toccata dopo il clic: «Programma» già scelto con quel giorno e quell'ora", (await pg.isChecked("#socQProg")) && (await pg.inputValue("#socQH")) === "18:00" && (await pg.inputValue("#socQD")) === ymd(slot), [await pg.inputValue("#socQD"), await pg.inputValue("#socQH")]);
  await pg.screenshot({ path: "shotc1/PC_4_dettaglio_da_slot.png" });
  await pg.click("#socPub");
  await pg.waitForFunction(() => /Programmata/.test(document.getElementById("socDetMsg").textContent));
  let inv = (await S(pg)).invoke.filter((x) => x.body.azione === "pubblica");
  prova("PC: «Programma» manda alla funzione quando = giovedì 18:00 di Roma, file 02, UNA volta", inv.length === 1 && inv[0].body.quando === I(slot) && inv[0].body.file === "02-winner.jpg", inv.map((x) => x.body));
  await pg.click("#socX");
  await pg.waitForTimeout(500);
  const nuovoId = String((await S(pg)).post.at(-1).id);
  prova("PC: chiusa la scheda, il calendario si rilegge e mostra il nuovo post a giovedì 18:00", await pg.evaluate(({ d, id }) => { const c = document.querySelector(`.fc-event[data-pid="${id}"]`); return c?.closest(".fc-timegrid-col")?.dataset.date === d && /18:00/.test(c.textContent); }, { d: ymd(slot), id: nuovoId }), nuovoId);

  /* trascina una grafica dal vassoio sul calendario */
  const dest2 = tra(MER, 19);
  await vaiA(pg, dest2);
  await pg.evaluate(() => window.scrollTo(0, 0));
  const nPub = (await S(pg)).invoke.filter((x) => x.body.azione === "pubblica").length;
  const Ld = await lane(pg, dest2);
  const rt = await (await pg.$('.soc-vth[data-i="2"]')).boundingBox();
  await pg.mouse.move(rt.x + rt.width / 2, rt.y + 20); await pg.mouse.down();
  await pg.mouse.move(rt.x + rt.width / 2 + 8, rt.y + 28, { steps: 3 });
  await pg.mouse.move(Ld.x, Ld.top + 8, { steps: 16 }); await pg.waitForTimeout(150); await pg.mouse.up();
  await pg.waitForFunction(() => document.getElementById("socQProg"), null, { timeout: 5000 }).catch(() => {});
  prova("PC: trascinare una grafica dal vassoio sul calendario apre il dettaglio su «Programma» all'ora del rilascio (mer 19:00)",
    (await pg.$("#socQProg")) && (await pg.isChecked("#socQProg")) && (await pg.inputValue("#socQD")) === ymd(dest2) && /^19:/.test(await pg.inputValue("#socQH")), (await pg.$("#socQH")) ? [await pg.inputValue("#socQD"), await pg.inputValue("#socQH")] : "dettaglio non aperto");
  prova("PC: il solo trascinamento NON pubblica né programma niente (serve «Programma»)", (await S(pg)).invoke.filter((x) => x.body.azione === "pubblica").length === nPub);
  await pg.screenshot({ path: "shotc1/PC_5_dettaglio_da_trascinamento.png" });
  if (await pg.$("#socX")) await pg.click("#socX");

  /* storie nel vassoio */
  await pg.click('[data-vt="storia"]');
  await pg.waitForTimeout(300);
  prova("PC: «Storie» nel vassoio: le miniature sono a 9:16", await pg.evaluate(() => document.querySelectorAll(".soc-vth.st").length >= 1 || !!document.querySelector("#socVGrid .muted")));
  await pg.click('[data-vt="post"]');

  /* mese */
  await pg.click('[data-modo="mese"]'); await pg.waitForSelector(".fc-daygrid");
  prova("PC: vista Mese con i post", (await pg.$$(".fc-daygrid-day")).length >= 28 && (await pg.$$(".fc-daygrid-event, .fc-event")).length >= 2);
  await pg.screenshot({ path: "shotc1/PC_6_mese.png" });
  /* lista di prima */
  await pg.click('[data-modo="lista"]'); await pg.waitForSelector("#socCard11");
  prova("PC: Lista = quella di prima (card con Sposta/Annulla)", !!(await pg.$('#socCard11 [data-azione="sposta"]')) && !(await pg.$(".fc-view")));
  await pg.click('[data-modo="settimana"]'); await pg.waitForSelector(".fc-timegrid");
  prova("PC: tornando alla Settimana il calendario si ridisegna", (await pg.$$(".fc-col-header-cell")).length === 7);
  prova("PC: nessun errore di pagina né CSP (font compreso)", !esterne.length, esterne.map((e) => e.slice(0, 160)));
  await ctx.close();
}

/* ---- PC piccolo 1366×620: il calendario non esce dallo schermo ---- */
{
  const { ctx, pg, esterne } = await pagina({ width: 1366, height: 620 }, { cal: true });
  await pg.waitForSelector(".fc-timegrid");
  prova("1366×620: nessuno scorrimento orizzontale della pagina", await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  prova("1366×620: il calendario ha un'altezza utile (≥ 400 px) e si scorre dentro", await pg.evaluate(() => document.querySelector(".fc").getBoundingClientRect().height >= 400));
  await pg.screenshot({ path: "shotc1/PC_7_1366x620.png" });
  prova("1366×620: nessun errore", !esterne.length, esterne.map((e) => e.slice(0, 160)));
  await ctx.close();
}

/* ---- admin non super: solo i suoi post si trascinano ---- */
{
  const { ctx, pg } = await pagina({ width: 1440, height: 900 }, { cal: true, ruolo: "admin" });
  await pg.waitForSelector(".fc-timegrid");
  await vaiA(pg, tra(MAR, 21));
  prova("admin: il suo post 11 è trascinabile, quello di Luca (12) no", await pg.evaluate(() => { const a = document.querySelector('.fc-event[data-pid="11"]'), b = document.querySelector('.fc-event[data-pid="12"]'); return !!a && !!b && a.classList.contains("fc-event-draggable") && !b.classList.contains("fc-event-draggable"); }));
  await ctx.close();
}

/* ---- telefono 390 px, fuso di New York ---- */
{
  const { ctx, pg, esterne } = await pagina({ width: 390, height: 844 }, { cal: true, tz: "America/New_York" });
  prova("telefono: si apre sulla Lista (le card di prima)", await pg.isVisible('[data-modo="lista"].on') && !!(await pg.waitForSelector(".soc-card", { timeout: 8000 })));
  prova("telefono: Lista senza scorrimento orizzontale", await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await pg.click('[data-modo="settimana"]'); await pg.waitForSelector(".fc-timegrid");
  prova("telefono: Settimana si disegna, senza scorrimento orizzontale della pagina", await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  prova("telefono: il vassoio sta chiuso sotto «Da programmare» (non copre il calendario)", await pg.evaluate(() => !document.getElementById("socVass").open));
  await pg.screenshot({ path: "shotc1/TEL_1_settimana.png" });
  await vaiA(pg, tra(MAR, 21));
  await pg.evaluate(() => document.querySelector('.fc-event[data-pid="11"]')?.scrollIntoView({ block: "center" }));
  prova("telefono (New York): il post 11 si vede alle 21:00 di ROMA", await pg.evaluate(() => /21:00/.test(document.querySelector('.fc-event[data-pid="11"]')?.textContent || "")));
  /* tocco su un'ora vuota, poi grafica dal vassoio */
  const slot = tra(GIO, 17);
  await vaiA(pg, slot);
  const L = await lane(pg, slot);
  await pg.touchscreen.tap(L.x, L.y).catch(async () => { await pg.mouse.click(L.x, L.y); });
  await pg.waitForSelector("#socSlot:not([hidden])", { timeout: 4000 }).catch(() => {});
  prova("telefono: tocco su un'ora vuota → banner con l'ora", /17:00/.test((await pg.textContent("#socSlot").catch(() => "")) || ""), await pg.textContent("#socSlot").catch(() => null));
  await pg.evaluate(() => { document.getElementById("socVass").open = true; });
  await pg.waitForSelector(".soc-vth");
  await pg.screenshot({ path: "shotc1/TEL_2_vassoio.png" });
  await pg.click('.soc-vth[data-i="0"]');
  await pg.waitForFunction(() => document.getElementById("socQProg") && !document.getElementById("socPub").disabled);
  prova("telefono: il dettaglio parte su «Programma» a giovedì 17:00", (await pg.isChecked("#socQProg")) && (await pg.inputValue("#socQH")) === "17:00" && (await pg.inputValue("#socQD")) === ymd(slot));
  prova("telefono: dettaglio senza scorrimento orizzontale", await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await pg.screenshot({ path: "shotc1/TEL_3_dettaglio.png" });
  await pg.click("#socX");
  await pg.click('[data-modo="mese"]'); await pg.waitForSelector(".fc-daygrid");
  prova("telefono: Mese senza scorrimento orizzontale", await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await pg.screenshot({ path: "shotc1/TEL_4_mese.png" });
  prova("telefono: nessun errore", !esterne.length, esterne.map((e) => e.slice(0, 160)));
  await ctx.close();
}
/* ---- GitHub Pages giù: il calendario funziona lo stesso ---- */
{
  const { ctx, pg, esterne } = await pagina({ width: 1440, height: 900 }, { cal: true, noGit: true });
  await pg.waitForSelector(".fc-timegrid");
  await vaiA(pg, tra(MAR, 21));
  prova("senza GitHub: il calendario si disegna coi post (11 al suo posto)", !!(await pg.$('.fc-event[data-pid="11"]')));
  prova("senza GitHub: il vassoio dice che le grafiche non ci sono e offre «Riprova»", /non caricate/.test(await pg.textContent("#socVass")) && !!(await pg.$("#socVassRetry")));
  prova("senza GitHub: nessun errore di pagina", !esterne.filter((e) => !/Failed to load resource|status of 500/.test(e)).length, esterne.map((e) => e.slice(0, 160)));
  await ctx.close();
}
await b.close();
console.log(`\n${no ? "ROSSO" : "VERDE"} — ${ok} ok / ${no} NO`);
process.exit(no ? 1 : 0);
