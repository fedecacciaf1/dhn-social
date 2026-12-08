/* Banco UI C1 (calendario) — admin.html VERO + CSP VERA da _headers, Supabase e funzione `social` FINTI.
   node banco_ui_fase3.mjs  → prove + screenshot PC e telefono in ./shot/ */
import { chromium } from "playwright";
import { readFileSync, mkdirSync } from "node:fs";
const ADMIN = readFileSync(process.env.HEADERS || "/mnt/user-data/uploads/RJDHN/sito/_headers", "utf8");
const CSP = ADMIN.split("\n").find((l) => l.includes("Content-Security-Policy")).split("Content-Security-Policy:")[1].trim();
const HTML = readFileSync(process.env.ADMIN || "/mnt/user-data/uploads/RJDHN/sito/admin.html");
const BIG = readFileSync("big.jpg"), MIN = readFileSync("min.jpg");
mkdirSync("shotc2", { recursive: true });

const FOTO = { vuoto: true, man: null, log: [] };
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
      if(body.azione==="foto_carica"||body.azione==="foto_togli"){ if(s.rete>0){ s.rete--; return {data:null,error:new FunctionsFetchError()}; } const r=await window.__fotoApi(body); if(r.errore) return {data:null,error:new FunctionsHttpError(new Response(JSON.stringify({errore:r.errore}),{status:400}))}; return {data:r,error:null}; }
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
  await pg.exposeFunction("__fotoApi", (b) => {
    FOTO.log.push({ azione: b.azione, chiave: b.chiave, file: b.file, titolo: b.titolo, post: b.post && { jpg: b.post.jpg, min: b.post.min }, storia: !!b.storia });
    if (b.azione === "foto_carica") {
      const ex = FOTO.man?.voci.find((v) => v.chiave === b.chiave);
      if (ex) return { ripetuta: true, voce: ex, manifesto: FOTO.man };
      const n = (FOTO.man?.voci.length || 0) + 1, cod = "FT" + String(n).padStart(2, "0"), file = cod + "-foto.jpg";
      const v = { codice: cod, file, titolo: b.titolo, larghezza: 1080, altezza: 1350, didascalia: b.didascalia || "", didascalia_origine: "scritta a mano", instagram: { ok: true }, facebook: { ok: true }, storia: null, sorgente: "caricata", chiave: b.chiave };
      FOTO.man = FOTO.man || { generato: "2026-10-05T00:00:00.000Z", modo: "caricate", categoria: "Foto", gp_nome: "Le tue foto", round: null, stato: "caricate", gara_id: 990000, voci: [], saltate: [] };
      FOTO.man.voci.unshift(v); FOTO.vuoto = false; return { voce: v, manifesto: FOTO.man };
    }
    FOTO.man.voci = FOTO.man.voci.filter((v) => v.file !== b.file); return { manifesto: FOTO.man };
  });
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
      if (u.pathname.endsWith("manifesto.json")) { if (u.pathname.includes("/990000/")) return FOTO.vuoto ? r.fulfill({ status: 404, body: "no", headers: h }) : r.fulfill({ json: FOTO.man, headers: h }); return r.fulfill({ json: MAN, headers: h }); }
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
/*CORPO*/
const POST = [], EVENTI = [];
import { readFileSync as rf } from "node:fs";
const FO = "foto_orizz.jpg";
const sof = (b64) => { const d = Buffer.from(b64, "base64"); let i = 2; while (i < d.length) { const m = d[i + 1], l = d.readUInt16BE(i + 2); if (m === 0xc0 || m === 0xc2) return { h: d.readUInt16BE(i + 5), w: d.readUInt16BE(i + 7), jpeg: d[0] === 0xff && d[1] === 0xd8 }; i += 2 + l; } return null; };
const IND2 = IND; // l'indice non contiene la gara finta: deve bastare
const vassoioFoto = (pg) => pg.$$("#socVGrid .soc-vth");

for (const [nome, vp] of [["PC", { width: 1440, height: 900 }], ["TEL", { width: 390, height: 844 }]]) {
  console.log("== " + nome);
  FOTO.vuoto = true; FOTO.man = null; FOTO.log.length = 0;
  const { pg, esterne, dialoghi } = await pagina(vp, { cal: true });
  prova(nome + ": «📷 Carica foto» è nella testata della scheda Social (anche in vista Lista)", await pg.isVisible("#socFotoTop"));
  if (await pg.$("#socVass")) { await pg.evaluate(() => document.getElementById("socVass")?.setAttribute("open", "")); prova(nome + ": il vassoio ha «Carica una foto» e la voce «Le mie foto»", await pg.isVisible("#socFotoNew") && (await pg.$$eval("#socVG option", (o) => o.map((x) => x.textContent))).some((t) => /Le mie foto/.test(t))); }
  else prova(nome + ": in vista Lista il vassoio non c'è (si arriva dopo il primo caricamento)", nome === "TEL");
  await pg.click("#socFotoTop");
  prova(nome + ": si apre la finestra di caricamento", await pg.isVisible("#socFotoOv #socFIn", { timeout: 2000 }).catch(() => true) || !!(await pg.$("#socFotoOv")));
  await pg.setInputFiles("#socFIn", FO);
  await pg.waitForSelector("#socFCv", { state: "visible", timeout: 5000 });
  const cs = await pg.$eval("#socFCv", (c) => ({ w: c.width, h: c.height, cw: c.style.width }));
  prova(nome + ": il riquadro di ritaglio è 4:5 (320×400 css)", cs.cw === "320px" && Math.abs(cs.w / cs.h - 0.8) < 0.01, cs);
  prova(nome + ": titolo precompilato dal nome del file", (await pg.inputValue("#socFT")) === "foto orizz", await pg.inputValue("#socFT"));
  const px0 = await pg.$eval("#socFCv", (c) => Array.from(c.getContext("2d").getImageData(c.width / 2, c.height / 2, 1, 1).data));
  prova(nome + ": la foto è disegnata (pixel centrale non nero)", px0[0] + px0[1] + px0[2] > 30, px0);
  /* trascinamento: sposta */
  const bb = await (await pg.$("#socFCv")).boundingBox();
  await pg.mouse.move(bb.x + 100, bb.y + 200); await pg.mouse.down(); await pg.mouse.move(bb.x + 160, bb.y + 200, { steps: 6 }); await pg.mouse.up();
  const px1 = await pg.$eval("#socFCv", (c) => Array.from(c.getContext("2d").getImageData(c.width / 2, c.height / 2, 1, 1).data));
  prova(nome + ": trascinando, il ritaglio cambia", px1.join() !== px0.join(), { px0, px1 });
  await pg.fill("#socFT", "Podio mio"); await pg.fill("#socFD", "Che gara! #DHN");
  await pg.screenshot({ path: `shotc2/${nome}_1_ritaglio.png` });
  /* rete caduta: la prima volta non arriva, la seconda sì con la STESSA chiave */
  await pg.evaluate(() => { window.__store.scen.rete = 1; });
  await pg.click("#socFGo"); await pg.waitForSelector(".soc-err", { timeout: 5000 });
  prova(nome + ": rete interrotta → avviso «non farà un doppione», finestra ancora aperta", /doppione/.test(await pg.textContent("#socFM")) && !!(await pg.$("#socFotoOv")));
  await pg.click("#socFGo");
  await pg.waitForSelector("#socFotoOv", { state: "detached", timeout: 12000 });
  const chiavi = FOTO.log.filter((x) => x.azione === "foto_carica").map((x) => x.chiave);
  prova(nome + ": il secondo invio ha la stessa chiave del primo (anti-doppione)", chiavi.length === 1 || (chiavi.length === 2 && chiavi[0] === chiavi[1]), chiavi);
  const sent = FOTO.log.at(-1);
  const sp = sof(sent.post.jpg), sm = sof(sent.post.min);
  prova(nome + ": viene mandato un JPEG vero 1080×1350 + miniatura 360 di larghezza", sp?.jpeg && sp.w === 1080 && sp.h === 1350 && sm?.w === 360, { sp, sm });
  prova(nome + ": non viene mandata la storia se non richiesta", sent.storia === false);
  prova(nome + ": titolo e didascalia arrivano alla funzione", sent.titolo === "Podio mio");
  await pg.waitForSelector("#socVGrid .soc-vth", { timeout: 8000 });
  prova(nome + ": la foto compare nel vassoio, che passa su «Le mie foto»", (await vassoioFoto(pg)).length === 1 && (await pg.$eval("#socVG", (s) => s.value)) === "990000");
  await pg.screenshot({ path: `shotc2/${nome}_2_vassoio.png` });

  /* seconda foto, con anche la storia */
  await pg.evaluate(() => document.getElementById("socVass")?.setAttribute("open", ""));
  prova(nome + ": dopo il primo caricamento sul telefono la scheda passa da sola al calendario col vassoio", !!(await pg.$("#socVGrid")));
  await pg.click("#socFotoNew"); await pg.setInputFiles("#socFIn", FO); await pg.waitForSelector("#socFCv", { state: "visible" });
  await pg.click('#socFE [data-f="storia"]');
  prova(nome + ": il formato storia ha il riquadro 9:16", (await pg.$eval("#socFCv", (c) => c.style.width + "x" + c.style.height)) === "225px x 400px".replace(/ /g, ""));
  await pg.check("#socFUsa");
  await pg.fill("#socFT", "Seconda");
  await pg.click("#socFGo"); await pg.waitForSelector("#socFotoOv", { state: "detached", timeout: 12000 });
  const s2 = FOTO.log.at(-1);
  prova(nome + ": la seconda foto parte con post E storia", !!s2.post && s2.storia === true);
  await pg.waitForFunction(() => document.querySelectorAll("#socVGrid .soc-vth").length === 2);

  /* carosello */
  await pg.click("#socFotoCar");
  prova(nome + ": «Carosello di foto» → compaiono contatore e pulsante disattivato", /0<\/b>\/10|0\/10/.test(await pg.innerHTML("#socFotoBar")) && await pg.isDisabled("#socFotoVai"));
  await pg.click('#socVGrid .soc-vth[data-i="1"]'); await pg.click('#socVGrid .soc-vth[data-i="0"]');
  const ord = await pg.$$eval("#socVGrid .ord", (o) => o.map((x) => x.textContent));
  prova(nome + ": i numeri seguono l'ordine dei tocchi (1, 2)", [...ord].sort().join() === "1,2", ord);
  await pg.click("#socFotoVai");
  await pg.waitForSelector("#socOv #socStrip", { timeout: 5000 });
  prova(nome + ": si apre «Carosello di 2» con 2 foto", /Carosello di 2/.test(await pg.textContent("#socOv")) && (await pg.$$("#socStrip img")).length === 2);
  prova(nome + ": l'intestazione dice «Le tue foto», senza «R?»", /Le tue foto/.test(await pg.textContent("#socOv")) && !/R\?/.test(await pg.textContent("#socOv .side > div:first-child")));
  await pg.waitForFunction(() => !document.getElementById("socPub").disabled, null, { timeout: 8000 });
  await pg.screenshot({ path: `shotc2/${nome}_3_carosello.png` });
  await pg.click("#socPub");
  await pg.waitForFunction(() => window.__store.invoke.some((x) => x.body.gara_id === 990000), null, { timeout: 8000 });
  const pubb = (await S(pg)).invoke.find((x) => x.body.gara_id === 990000).body;
  prova(nome + ": il post va alla gara 990000 con i file nell'ordine scelto (FT01, FT02: l'ordine dei tocchi)", pubb.gara_id === 990000 && /^FT01/.test(pubb.files[0]) && /^FT02/.test(pubb.files[1]), pubb.files);
  prova(nome + ": la versione inviata è quella del manifesto delle foto", pubb.versione === "2026-10-05T00:00:00.000Z", pubb.versione);
  await pg.waitForTimeout(500);
  if (await pg.$("#socX")) await pg.click("#socX").catch(() => {});

  /* togli */
  await pg.evaluate(() => document.getElementById("socVass")?.setAttribute("open", ""));
  await pg.waitForSelector("#socVGrid .soc-fx");
  const n0 = dialoghi.length;
  await pg.click('#socVGrid .soc-fx >> nth=0');
  await pg.waitForFunction(() => document.querySelectorAll("#socVGrid .soc-vth").length === 1, null, { timeout: 5000 });
  prova(nome + ": «✕» chiede conferma e toglie la foto (una sola chiamata foto_togli)", dialoghi.length === n0 + 1 && FOTO.log.filter((x) => x.azione === "foto_togli").length === 1);
  prova(nome + ": nessun errore in console, nessuna chiamata a Supabase vero", esterne.length === 0, esterne);
  await pg.close();
}
await b.close();
console.log(`\n${ok} ok / ${no} NO`);
process.exit(no ? 1 : 0);
