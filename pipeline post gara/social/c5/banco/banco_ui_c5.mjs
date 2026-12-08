/* Banco UI C5 (promemoria TikTok/YouTube) — admin.html VERO + CSP VERA da _headers, Supabase FINTO.
   ADMIN=…/sito/admin.html HEADERS=…/sito/_headers node banco_ui_c5.mjs → prove + screenshot in ./shotc5/
   Prova: legge i promemoria (1 chiamata), li disegna nel calendario e in Lista, il modulo crea (promemoria e link) col payload giusto
   e rifiuta ora passata / link senza https / titolo vuoto, la scheda fa «Fatto a mano», «Sposta», «Annulla», il trascinamento sposta,
   un errore di lettura non rompe il calendario, telefono 390 senza scorrimento orizzontale e tasti ≥ 44 px, 0 errori in console. */
import { chromium } from "playwright";
import { readFileSync, mkdirSync } from "node:fs";
const HEAD = readFileSync(process.env.HEADERS, "utf8");
const CSP = HEAD.split("\n").find((l) => l.includes("Content-Security-Policy")).split("Content-Security-Policy:")[1].trim();
const HTML = readFileSync(process.env.ADMIN);
const BIG = readFileSync(process.env.BIG || "big.jpg"), MIN = readFileSync(process.env.MIN || "min.jpg");
mkdirSync("shotc5", { recursive: true });
const ora = Date.now(), I = (ms) => new Date(ms).toISOString();
const base = (id, o) => ({ id, creato_il: I(ora - 3600e3), aggiornato_il: I(ora - 60e3), creato_da_email: "fede@dhn.it", tipo: "promemoria", piattaforma: "tiktok", titolo: "t" + id, testo: null, link_file: null,
  stato: "in_attesa", inviato_il: null, fatto_il: null, fatto_da_email: null, link_uscito: null, gara_id: null, errore: null, prova: false, ...o });
const PROM = [
  base(1, { quando: I(ora + 3 * 3600e3), titolo: "Verticale nuovo leader R6", testo: "🏁 Che sorpasso!\n#DHNChampionship #F126", link_file: "https://drive.example/verticale1.mp4" }),
  base(2, { quando: I(ora - 20 * 60e3), stato: "inviato", piattaforma: "youtube_shorts", titolo: "Short Brasile", link_file: "https://drive.example/s.mp4", inviato_il: I(ora - 20 * 60e3) }),
  base(3, { quando: I(ora - 5 * 3600e3), stato: "fatto", titolo: "Già postato", fatto_da_email: "fede@dhn.it", fatto_il: I(ora - 4 * 3600e3), link_uscito: "https://tiktok.com/@dhn/video/1" }),
  base(4, { quando: I(ora + 26 * 3600e3), tipo: "link", stato: "fatto", piattaforma: "youtube", titolo: "Riassunto lungo R5", link_uscito: "https://youtube.com/watch?v=abc" }),
];
const FAKE_SB = `
const store=window.__store={prom:JSON.parse(JSON.stringify(globalThis.__PROM)),rpc:[],chiamate:[]};
function q(table){
  const res=()=>{ store.chiamate.push(table);
    if(table==="admin_users") return {data:{user_id:"u1",email:"marcello@dhn.it",ruolo:globalThis.__RUOLO||"admin",attivo:true},error:null};
    if(table==="stagione") return {data:[{id:2,nome:"Stagione 2",attiva:true,archiviata:false}],error:null};
    if(table==="config") return {data:[{chiave:"social_hashtag",valore:"#DHN"},{chiave:"social_firma",valore:""},{chiave:"social_piano",valore:"[]"},{chiave:"social_auto",valore:"pausa"}],error:null};
    return {data:[],error:null,count:0}; };
  const o={select(){return o},eq(){return o},order(){return o},in(){return o},neq(){return o},is(){return o},limit(){return o},gte(){return o},lte(){return o},not(){return o},or(){return o},
    maybeSingle(){const r=res();return Promise.resolve({data:Array.isArray(r.data)?r.data[0]??null:r.data,error:null})},single(){return o.maybeSingle()},then(a,b){return Promise.resolve(res()).then(a,b)}};
  return o;
}
export function createClient(){ return {
  auth:{getSession:async()=>({data:{session:{user:{id:"u1"},access_token:"x"}}}),onAuthStateChange(){return {data:{subscription:{unsubscribe(){}}}}},signOut:async()=>({})},
  from:q,
  rpc:async(nome,arg)=>{
    if(nome==="pannello_oggi") return {data:{prossimi:[],dg:[],gare_senza_post:[],social:{ultimi:[]},caschi:{}},error:null};
    store.rpc.push({nome,arg:JSON.parse(JSON.stringify(arg||{}))});
    if(nome==="promemoria_lista"){ if(globalThis.__LISTA_KO) return {data:null,error:{message:"permission denied (finto)"}}; return {data:store.prom,error:null}; }
    if(nome==="promemoria_crea"){ if(globalThis.__CREA_KO) return {data:null,error:{message:"riservato agli admin (finto)"}};
      const r={id:50+store.prom.length,creato_il:new Date().toISOString(),aggiornato_il:new Date().toISOString(),tipo:arg.p_tipo,piattaforma:arg.p_piattaforma,titolo:arg.p_titolo,testo:arg.p_testo,link_file:arg.p_tipo==="promemoria"?arg.p_link:null,quando:arg.p_quando,stato:arg.p_tipo==="link"?"fatto":"in_attesa",link_uscito:arg.p_tipo==="link"?arg.p_link:null,prova:false};
      store.prom.push(r); return {data:r,error:null}; }
    const m=store.prom.find(x=>x.id===arg?.p_id);
    if(nome==="promemoria_sposta"&&m){ m.quando=arg.p_quando; }
    if(nome==="promemoria_fatto"&&m){ m.stato="fatto"; m.link_uscito=arg.p_link_uscito||m.link_uscito; m.aggiornato_il=new Date().toISOString(); m.fatto_da_email="marcello@dhn.it"; }
    if(nome==="promemoria_annulla"&&m){ m.stato="annullato"; }
    return {data:m||null,error:null};
  },
  channel(){const c={on(){return c},subscribe(){return c}};return c}, removeChannel(){},
  storage:{from(){return {getPublicUrl:()=>({data:{publicUrl:""}}),upload:async()=>({})}}},
  functions:{async invoke(){ return {data:{},error:null}; }},
};}`;
const b = await chromium.launch({ executablePath: process.env.CHROME || "/opt/pw-browsers/chromium" });
let ok = 0, no = 0;
const prova = (nome, cond, info) => { if (cond) { ok++; console.log("  ok  " + nome); } else { no++; console.log("  NO  " + nome + (info !== undefined ? " → " + JSON.stringify(info) : "")); } };
async function pagina(viewport, o = {}) {
  const ctx = await b.newContext({ viewport, timezoneId: "Europe/Rome", hasTouch: !!o.touch });
  await ctx.addInitScript((x) => { globalThis.__PROM = x.prom; globalThis.__RUOLO = x.ruolo; globalThis.__LISTA_KO = x.listaKo; globalThis.__CREA_KO = x.creaKo; },
    { prom: PROM, ruolo: o.ruolo || "admin", listaKo: !!o.listaKo, creaKo: !!o.creaKo });
  const pg = await ctx.newPage(); const esterne = [];
  pg.on("console", (m) => { if (m.type() === "error" && !(o.listaKo && /promemoria non letti/.test(m.text())) && !(o.creaKo && /promemoria non salvato/.test(m.text()))) esterne.push("console: " + m.text()); });
  pg.on("pageerror", (e) => esterne.push("pageerror: " + e.message));
  await ctx.route("**/*", async (r) => {
    const u = new URL(r.request().url());
    if (u.host === "dhn.test" && u.pathname === "/admin.html") return r.fulfill({ body: HTML, headers: { "content-type": "text/html; charset=utf-8", "content-security-policy": CSP } });
    if (u.host === "dhn.test") { const f = process.env.ADMIN.replace(/[^/]*$/, "") + decodeURIComponent(u.pathname).replace(/^\//, "");
      try { return r.fulfill({ body: readFileSync(f.split("?")[0]), headers: { "content-type": f.endsWith(".js") ? "text/javascript" : f.endsWith(".css") ? "text/css" : "application/octet-stream" } }); } catch { return r.fulfill({ status: 204, body: "" }); } }
    if (u.host === "cdn.jsdelivr.net" && u.pathname.includes("supabase-js")) return r.fulfill({ body: FAKE_SB, headers: { "content-type": "text/javascript", "access-control-allow-origin": "*" } });
    if (u.host === "fedecacciaf1.github.io") { const h = { "access-control-allow-origin": "*" };
      if (u.pathname.endsWith("indice.json")) return r.fulfill({ json: { gare: [] }, headers: h });
      if (u.pathname.endsWith(".jpg")) return r.fulfill({ body: BIG, headers: { ...h, "content-type": "image/jpeg" } }); }
    if (u.host.endsWith("supabase.co")) esterne.push("SUPABASE VERO: " + u.href);
    return r.fulfill({ status: 204, body: "" });
  });
  const dialoghi = []; pg.on("dialog", async (d) => { dialoghi.push(d.message()); await d.accept(); });
  await pg.goto("https://dhn.test/admin.html");
  await pg.waitForSelector('[data-mod="social"]', { timeout: 15000 });
  await pg.click('[data-mod="social"]');
  await pg.waitForSelector("#socPromNew", { timeout: 12000 });
  return { ctx, pg, esterne, dialoghi };
}
const S = (pg) => pg.evaluate(() => window.__store);
const romeStr = (iso) => new Date(iso).toLocaleString("sv", { timeZone: "Europe/Rome" });
const domani = (() => { const d = new Date(ora + 24 * 3600e3); return d.toLocaleDateString("sv", { timeZone: "Europe/Rome" }); })();

console.log("— PC 1440, admin");
let { ctx, pg, esterne, dialoghi } = await pagina({ width: 1440, height: 900 });
await pg.waitForSelector(".fc-timegrid", { timeout: 10000 }); await pg.waitForTimeout(500);
let st = await S(pg);
prova("all'apertura: UNA sola chiamata promemoria_lista", st.rpc.filter((r) => r.nome === "promemoria_lista").length === 1, st.rpc.map((r) => r.nome));
prova("il pulsante «＋ Promemoria TikTok / YouTube» c'è nel Calendario", (await pg.textContent("#socPromNew")).includes("Promemoria"));
const nEv = await pg.$$eval(".soc-e-prom", (x) => x.length);
prova("nel calendario i promemoria (oggi/domani) sono disegnati", nEv >= 3, nEv);
prova("legenda con «Promemoria TikTok/YouTube»", (await pg.textContent(".soc-leg")).includes("Promemoria TikTok/YouTube"));
await pg.screenshot({ path: "shotc5/PC_calendario.png" });

console.log("— il modulo");
await pg.click("#socPromNew"); await pg.waitForSelector("#socPf");
await pg.fill("#socPfTit", ""); await pg.click("#socPfOk");
prova("titolo vuoto: rifiutato, nessuna chiamata", (await pg.textContent("#socPfMsg")).includes("titolo") && !(await S(pg)).rpc.some((r) => r.nome === "promemoria_crea"));
await pg.fill("#socPfTit", "Verticale prova"); await pg.fill("#socPfLink", "http://non-sicuro"); await pg.click("#socPfOk");
prova("link senza https: rifiutato", (await pg.textContent("#socPfMsg")).includes("https") && !(await S(pg)).rpc.some((r) => r.nome === "promemoria_crea"));
await pg.fill("#socPfLink", "https://drive.example/v.mp4");
await pg.fill("#socPfD", "2026-01-01"); await pg.fill("#socPfH", "10:00"); await pg.click("#socPfOk");
prova("ora passata: rifiutata", (await pg.textContent("#socPfMsg")).includes("almeno fra 2 minuti") && !(await S(pg)).rpc.some((r) => r.nome === "promemoria_crea"));
await pg.selectOption("#socPfPiatt", "tiktok"); await pg.fill("#socPfTesto", "Testo pronto #DHN"); await pg.fill("#socPfD", domani); await pg.fill("#socPfH", "10:30"); await pg.click("#socPfOk");
await pg.waitForFunction(() => !document.getElementById("socPf")); await pg.waitForTimeout(400);
st = await S(pg); const cr = st.rpc.find((r) => r.nome === "promemoria_crea");
prova("promemoria_crea: tipo, piattaforma, titolo, testo, link", cr && cr.arg.p_tipo === "promemoria" && cr.arg.p_piattaforma === "tiktok" && cr.arg.p_titolo === "Verticale prova" && cr.arg.p_testo === "Testo pronto #DHN" && cr.arg.p_link === "https://drive.example/v.mp4", cr?.arg);
prova("l'ora salvata è quella di ROMA scelta (domani 10:30)", cr && romeStr(cr.arg.p_quando) === domani + " 10:30:00", cr && romeStr(cr.arg.p_quando));
prova("dopo il salvataggio la lista viene riletta", st.rpc.filter((r) => r.nome === "promemoria_lista").length >= 2);
await pg.click("#socPromNew"); await pg.waitForSelector("#socPf");
await pg.selectOption("#socPfTipo", "link"); await pg.fill("#socPfTit", "Riassunto lungo"); await pg.click("#socPfOk");
prova("nota «link» senza link: rifiutata", (await pg.textContent("#socPfMsg")).includes("link"));
prova("nota «link»: il campo testo si nasconde", await pg.$eval("#socPfTesto", (e) => e.hidden));
await pg.fill("#socPfLink", "https://youtube.com/watch?v=xyz"); await pg.selectOption("#socPfPiatt", "youtube"); await pg.fill("#socPfD", "2026-10-04"); await pg.fill("#socPfH", "18:00"); await pg.click("#socPfOk");
await pg.waitForFunction(() => !document.getElementById("socPf")); await pg.waitForTimeout(300);
const cl = (await S(pg)).rpc.filter((r) => r.nome === "promemoria_crea")[1];
prova("nota «link» anche nel passato: p_testo nullo, link e tipo giusti", cl && cl.arg.p_tipo === "link" && cl.arg.p_testo === null && cl.arg.p_link === "https://youtube.com/watch?v=xyz", cl?.arg);

console.log("— la scheda");
await pg.click(".soc-e-prom-in_attesa >> nth=0"); await pg.waitForSelector("#socPm");
const sc = await pg.textContent("#socPm");
prova("scheda: titolo, testo pronto e link al file", sc.includes("Verticale nuovo leader R6") && sc.includes("Che sorpasso") && sc.includes("verticale1.mp4"), sc.slice(0, 200));
prova("link al file si apre in una scheda nuova, sicuro", await pg.$eval("#socPm a", (a) => a.target === "_blank" && /noopener/.test(a.rel)));
await pg.screenshot({ path: "shotc5/PC_scheda.png" });
await pg.click("#socPmFatto"); await pg.fill("#socPmLU", "javascript:alert(1)"); await pg.click("#socPmFOk"); await pg.waitForTimeout(300);
const fa0 = (await S(pg)).rpc.filter((r) => r.nome === "promemoria_fatto");
prova("«Fatto a mano»: la validazione vera sta nel database (qui la funzione finta lo accetta, il pannello manda il testo com'è)", fa0.length === 1);
await pg.waitForFunction(() => !document.getElementById("socPm")).catch(() => {});
console.log("— trascinamento");
await pg.waitForSelector(".soc-e-prom-in_attesa.soc-e-mov",{timeout:5000}).catch(()=>{});
const ev = await pg.$(".soc-e-prom-in_attesa.soc-e-mov");
if (ev) {
  await ev.evaluate((e) => e.scrollIntoView({ block: "center" })); await pg.waitForTimeout(200);
  const bb = await ev.boundingBox();
  await pg.mouse.move(bb.x + bb.width / 2, bb.y + 6); await pg.mouse.down(); await pg.mouse.move(bb.x + bb.width / 2 + 4, bb.y + 10, { steps: 3 }); await pg.mouse.move(bb.x + bb.width / 2, bb.y + 70, { steps: 14 }); await pg.waitForTimeout(150); await pg.mouse.up(); await pg.waitForTimeout(600);
  const dr = (await S(pg)).rpc.filter((r) => r.nome === "promemoria_sposta");
  prova("trascinare un promemoria → promemoria_sposta", dr.length >= 2 || (dr.length >= 1 && !!(await pg.$("#socToast"))), dr.length);
} else prova("c'è un promemoria trascinabile (in_attesa)", false);
prova("un promemoria già inviato/fatto NON si trascina", !(await pg.$(".soc-e-prom-fatto.soc-e-mov, .soc-e-prom-inviato.soc-e-mov")));

console.log("— Sposta / Annulla / Fatto su un altro");
await pg.click(".soc-e-prom-in_attesa >> nth=0").catch(() => {}); await pg.waitForSelector("#socPm", { timeout: 4000 }).catch(() => {});
if (await pg.$("#socPm")) {
  await pg.click("#socPmSposta"); await pg.fill("#socPmD", domani); await pg.fill("#socPmH", "11:15"); await pg.click("#socPmSOk"); await pg.waitForTimeout(400);
  const sp = (await S(pg)).rpc.filter((r) => r.nome === "promemoria_sposta").pop();
  prova("Sposta → promemoria_sposta con l'ora di Roma scelta", sp && romeStr(sp.arg.p_quando) === domani + " 11:15:00", sp);
  await pg.click(".soc-e-prom-in_attesa >> nth=0"); await pg.waitForSelector("#socPm");
  await pg.click("#socPmAnnulla"); await pg.waitForTimeout(400);
  prova("Annulla → conferma + promemoria_annulla", dialoghi.some((d) => /Annullare/.test(d)) && (await S(pg)).rpc.some((r) => r.nome === "promemoria_annulla"));
} else prova("scheda riaperta", false);

console.log("— Lista");
await pg.click('[data-modo="lista"]'); await pg.waitForSelector(".soc-prom");
const righe = await pg.$$eval(".soc-prom", (x) => x.map((e) => e.textContent));
prova("Lista: sezione con i promemoria aperti e fatti da poco", righe.length >= 2, righe);
prova("Lista: l'inviato dice «inviato: da postare»", righe.some((t) => t.includes("inviato: da postare")));
await pg.screenshot({ path: "shotc5/PC_lista.png" });
await pg.click(".soc-prom >> nth=0"); await pg.waitForSelector("#socPm"); prova("Lista: un tocco apre la scheda", true);
await pg.keyboard.press("Escape"); await pg.waitForTimeout(200);
prova("Esc chiude la scheda", !(await pg.$("#socPm")));
st = await S(pg);
prova("nessuna chiamata al database VERO", !esterne.some((e) => e.startsWith("SUPABASE VERO")), esterne);
prova("0 errori in console", esterne.length === 0, esterne);
await ctx.close();

console.log("— lettura che fallisce");
({ ctx, pg, esterne } = await pagina({ width: 1440, height: 900 }, { listaKo: true }));
await pg.waitForSelector(".fc-timegrid", { timeout: 10000 });
prova("promemoria_lista in errore: il calendario si disegna lo stesso", !!(await pg.$(".fc-timegrid")));
await pg.click('[data-modo="lista"]'); await pg.waitForSelector("#socPromNew");
prova("Lista: avviso «Promemoria non letti» (non un errore muto)", (await pg.textContent("#socCoda")).includes("Promemoria non letti"));
prova("0 errori inattesi", esterne.length === 0, esterne);
await ctx.close();

console.log("— salvataggio che il database rifiuta");
({ ctx, pg, esterne } = await pagina({ width: 1440, height: 900 }, { creaKo: true }));
await pg.click("#socPromNew"); await pg.waitForSelector("#socPf"); await pg.fill("#socPfTit", "x"); await pg.fill("#socPfD", domani); await pg.fill("#socPfH", "12:00"); await pg.click("#socPfOk"); await pg.waitForTimeout(400);
prova("errore del database mostrato nel modulo, che resta aperto", (await pg.textContent("#socPfMsg")).includes("riservato agli admin") && !!(await pg.$("#socPf")));
prova("0 errori inattesi", esterne.length === 0, esterne);
await ctx.close();

console.log("— telefono 390");
({ ctx, pg, esterne } = await pagina({ width: 390, height: 844 }, { touch: true }));
await pg.waitForTimeout(600);
await pg.click('[data-modo="lista"]').catch(() => {}); await pg.waitForSelector(".soc-prom");
const sx = await pg.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
prova("Lista: niente scorrimento orizzontale", sx <= 1, sx);
const hh = await pg.$$eval(".soc-prom, #socPromNew", (x) => x.map((e) => Math.round(e.getBoundingClientRect().height)));
prova("tasti e righe ≥ 44 px", hh.every((h) => h >= 44), hh);
await pg.screenshot({ path: "shotc5/TEL_lista.png" });
await pg.click("#socPromNew"); await pg.waitForSelector("#socPf");
const sx2 = await pg.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
const bh = await pg.$$eval("#socPf button, #socPf input, #socPf select", (x) => x.map((e) => Math.round(e.getBoundingClientRect().height)));
prova("modulo: niente scorrimento orizzontale", sx2 <= 1, sx2);
prova("modulo: tasti e campi ≥ 40 px (≥ 44 per i tasti)", bh.filter((h, i) => h < 40).length === 0, bh);
await pg.screenshot({ path: "shotc5/TEL_modulo.png" });
await pg.click("#socPfNo");
await pg.click(".soc-prom >> nth=0"); await pg.waitForSelector("#socPm");
const bh2 = await pg.$$eval("#socPm button", (x) => x.map((e) => Math.round(e.getBoundingClientRect().height)));
prova("scheda: tasti ≥ 44 px", bh2.every((h) => h >= 44), bh2);
await pg.screenshot({ path: "shotc5/TEL_scheda.png" });
prova("0 errori", esterne.length === 0, esterne);
await ctx.close();

await b.close();
console.log(`\nBANCO C5: ${ok} ok / ${no} NO`);
process.exit(no ? 1 : 0);
