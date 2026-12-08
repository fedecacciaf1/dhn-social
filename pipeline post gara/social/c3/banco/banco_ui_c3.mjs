/* Banco UI C3 (uscite automatiche) — admin.html VERO + CSP VERA da _headers, Supabase e funzione `social` FINTI.
   node banco_ui_c3.mjs → prove + screenshot PC e telefono in ./shotc3/
   Prova: interruttore nella testata, finestra delle regole (leggi, cambia, aggiungi, togli, salva con il payload giusto),
   anteprima, ultimi giri, post automatici col 🤖 che un admin qualsiasi sposta e annulla (e quelli a mano no),
   «Proponi il piano» che non mischia le regole della qualifica, telefono 390 senza scorrimento orizzontale, 0 errori. */
import { chromium } from "playwright";
import { readFileSync, mkdirSync } from "node:fs";
const HEAD = readFileSync(process.env.HEADERS || "/mnt/user-data/uploads/RJDHN/sito/_headers", "utf8");
const CSP = HEAD.split("\n").find((l) => l.includes("Content-Security-Policy")).split("Content-Security-Policy:")[1].trim();
const HTML = readFileSync(process.env.ADMIN || "/mnt/user-data/uploads/RJDHN/sito/admin.html");
const BIG = readFileSync("big.jpg"), MIN = readFileSync("min.jpg");
mkdirSync("shotc3", { recursive: true });

const GEN = "2026-10-01T21:33:29.180Z";
const voce = (codice, file, titolo) => ({ codice, file, titolo, larghezza: 1080, altezza: 1350, didascalia: `${titolo}\n\n#DHN #F125`, storia: { file: "storie/" + file, larghezza: 1080, altezza: 1920 } });
const MAN = { generato: GEN, gara_id: 224, categoria: "ROOKIE", gp_nome: "Austria", round: 3, stato: "provvisorio", data_gara: "2026-10-01T21:22:17Z",
  voci: [voce("01", "01-race-result.jpg", "RISULTATO"), voce("02", "02-winner.jpg", "VINCITORE"), voce("03", "03-driver-standings.jpg", "CLASSIFICA PILOTI"), voce("04", "04-team-standings.jpg", "CLASSIFICA SCUDERIE"), voce("05", "05-pole.jpg", "POLE")] };
const IND = { gare: [{ modo: "gara", gara_id: 224, cartella: "gare/224/", stato: "provvisorio", stagione_id: 2, categoria: "ROOKIE", gp_nome: "Austria", round: 3, data_gara: MAN.data_gara, generato: GEN, immagini: 5 },
  { modo: "qualifica", gara_id: 223, cartella: "gare/223/", stato: "provvisorio", stagione_id: 2, categoria: "ROOKIE", gp_nome: "Austria", round: 3, data_gara: MAN.data_gara, generato: GEN, immagini: 1 }] };
const REGOLE = [
  { id: "risultato", nome: "Risultato", attiva: true, sessione: "gara", grafiche: ["02", "01"], formato: "post", quando: "giorno", giorno: 0, ora: "23:30", piattaforme: ["instagram", "facebook"], serve: "provvisorio" },
  { id: "storia-vincitore", nome: "Storia del vincitore", attiva: true, sessione: "gara", grafiche: ["02"], formato: "storia", quando: "giorno", giorno: 0, ora: "23:35", piattaforme: ["instagram", "facebook"], serve: "provvisorio" },
  { id: "classifiche", nome: "Classifiche", attiva: true, sessione: "gara", grafiche: ["03", "04"], formato: "post", quando: "giorno", giorno: 1, ora: "13:00", piattaforme: ["instagram", "facebook"], serve: "provvisorio" },
  { id: "pole", nome: "POLE (prima della gara)", attiva: false, sessione: "qualifica", grafiche: ["05"], formato: "post", quando: "subito", piattaforme: ["instagram", "facebook"], serve: "provvisorio" },
];
const ora = Date.now(), I = (ms) => new Date(ms).toISOString();
const POST = [
  { id: 31, gara_id: 224, stato: "in_attesa", programmato_per: I(ora + 26 * 3600e3), creato_da: null, creato_da_email: "automatico", regola: "classifiche", immagini: [{ file: "03-driver-standings.jpg", codice: "03" }, { file: "04-team-standings.jpg", codice: "04" }], piattaforme: ["instagram", "facebook"], versione_grafica: GEN, creato_il: I(ora - 600e3), aggiornato_il: I(ora - 600e3) },
  { id: 32, gara_id: 224, stato: "in_attesa", programmato_per: I(ora + 27 * 3600e3), creato_da: "u2", creato_da_email: "luca@dhn.it", immagini: [{ file: "01-race-result.jpg", codice: "01" }], piattaforme: ["instagram"], versione_grafica: GEN, creato_il: I(ora - 600e3), aggiornato_il: I(ora - 600e3) },
  { id: 33, gara_id: 224, stato: "da_ricontrollare", programmato_per: I(ora + 28 * 3600e3), creato_da: null, creato_da_email: "automatico", regola: "risultato", errore: "fermato dalla pausa delle uscite automatiche (fede@dhn.it)", immagini: [{ file: "02-winner.jpg", codice: "02" }], piattaforme: ["instagram"], versione_grafica: GEN, creato_il: I(ora - 600e3), aggiornato_il: I(ora - 300e3) },
];
const GIRI = [{ id: 11, resa_id: 224, modo: "gara", fase: "provvisorio", stato: "fatto", creato_il: I(ora - 3600e3), aggiornato_il: I(ora - 3500e3), esito: { nuovi: [{ regola: "classifiche", post_id: 31 }], saltate: [{ regola: "x", motivo: "y" }], errori: [] } },
  { id: 12, resa_id: 224, modo: "gara", fase: "provvisorio", stato: "pausa", creato_il: I(ora - 1800e3), aggiornato_il: I(ora - 1800e3), esito: { motivo: "uscite automatiche in pausa: niente messo in coda" } }];

const FAKE_SB = `
const store=window.__store={post:JSON.parse(JSON.stringify(globalThis.__POST)),cfg:{social_hashtag:"#DHNChampionship #F126",social_firma:"",social_piano:JSON.stringify(globalThis.__REGOLE),social_auto:globalThis.__AUTO||"pausa"},chiamate:[],invoke:[],rpc:[]};
function q(table){
  const st={table,filtri:[]};
  const res=()=>{
    store.chiamate.push(table);
    if(table==="admin_users") return {data:{user_id:"u1",email:"marcello@dhn.it",ruolo:globalThis.__RUOLO||"admin",attivo:true},error:null};
    if(table==="stagione") return {data:[{id:2,nome:"Stagione 2",attiva:true,archiviata:false}],error:null};
    if(table==="config") return {data:Object.entries(store.cfg).map(([chiave,valore])=>({chiave,valore})),error:null};
    if(table==="social_auto_coda") return {data:JSON.parse(JSON.stringify(globalThis.__GIRI)),error:null};
    if(table==="evento") return {data:[],error:null};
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
    from:q,
    rpc:async(nome,arg)=>{
      if(nome==="pannello_oggi") return {data:{prossimi:[],dg:[],gare_senza_post:[],social:{ultimi:[]},caschi:{}},error:null};
      store.rpc.push({nome,arg:JSON.parse(JSON.stringify(arg||{}))});
      if(nome==="social_auto_imposta"){ store.cfg.social_auto=arg.p_stato; return {data:{stato:arg.p_stato,post_toccati:arg.p_stato==="accesa"?1:2,restano_fermi:0},error:null}; }
      if(nome==="social_regole_salva"){ if(globalThis.__RIFIUTA) return {data:null,error:{message:"regola «x»: ora HH:MM"}}; store.cfg.social_piano=JSON.stringify(arg.p_regole); return {data:{regole:arg.p_regole,n:arg.p_regole.length},error:null}; }
      const p=store.post.find(x=>x.id===arg?.p_id);
      if(nome==="social_annulla"&&p){p.stato="annullato";}
      if(nome==="social_sposta"&&p){p.programmato_per=arg.p_quando;}
      return {data:p||null,error:null};
    },
    channel(){const c={on(){return c},subscribe(){return c}};return c}, removeChannel(){},
    storage:{from(){return {getPublicUrl:()=>({data:{publicUrl:""}}),upload:async()=>({})}}},
    functions:{async invoke(nome,{body}){
      store.invoke.push({nome,body:JSON.parse(JSON.stringify(body))});
      if(body.azione==="stato") return {data:{collegato:true,account:{pagina:"DHN Prova",pagina_id:"P1",ig_username:"dhn_prova",ig_id:"IG1"},limite:{usati:3,totale:100}},error:null};
      if(body.azione==="piano_anteprima") return {data:{resa:body.gara_id,modo:"gara",bollo:"provvisorio",versione:"${GEN}",piano:[
        {regola:"risultato",nome:"Risultato",formato:"post",quando:new Date(Date.now()+5*60e3).toISOString(),codici:["02","01"],nota:"in ritardo: l'ora prevista era gio 01/10, 23:30",mancano:[]},
        {regola:"classifiche",nome:"Classifiche",formato:"post",salta:"ora prevista (ven 02/10, 13:00) passata da più di 12 ore: la DG ha pubblicato tardi"}]},error:null};
      return {data:{},error:null};
    }},
  };
}`;

const b = await chromium.launch({ executablePath: process.env.CHROME || "/opt/pw-browsers/chromium" });
let ok = 0, no = 0;
const prova = (nome, cond, info) => { if (cond) { ok++; console.log("  ok  " + nome); } else { no++; console.log("  NO  " + nome + (info !== undefined ? " → " + JSON.stringify(info) : "")); } };
async function pagina(viewport, o = {}) {
  const ctx = await b.newContext({ viewport, timezoneId: o.tz || "Europe/Rome" });
  await ctx.addInitScript((x) => { globalThis.__POST = x.post; globalThis.__REGOLE = x.regole; globalThis.__RUOLO = x.ruolo; globalThis.__AUTO = x.auto; globalThis.__GIRI = x.giri; globalThis.__RIFIUTA = x.rifiuta; },
    { post: POST, regole: REGOLE, ruolo: o.ruolo || "admin", auto: o.auto || "pausa", giri: GIRI, rifiuta: !!o.rifiuta });
  const pg = await ctx.newPage();
  const esterne = [];
  pg.on("console", (m) => { if (m.type() === "error") esterne.push("console: " + m.text()); });
  pg.on("pageerror", (e) => esterne.push("pageerror: " + e.message));
  await ctx.route("**/*", async (r) => {
    const u = new URL(r.request().url());
    if (u.host === "dhn.test" && u.pathname === "/admin.html") return r.fulfill({ body: HTML, headers: { "content-type": "text/html; charset=utf-8", "content-security-policy": CSP } });
    if (u.host === "dhn.test") { const f = (process.env.SITO || (process.env.ADMIN || "/mnt/user-data/uploads/RJDHN/sito/admin.html").replace(/[^/]*$/, "")) + decodeURIComponent(u.pathname).replace(/^\//, "");
      try { return r.fulfill({ body: readFileSync(f.split("?")[0]), headers: { "content-type": f.endsWith(".js") ? "text/javascript" : "application/octet-stream" } }); } catch { return r.fulfill({ status: 204, body: "" }); } }
    if (u.host === "cdn.jsdelivr.net" && u.pathname.includes("supabase-js")) return r.fulfill({ body: FAKE_SB, headers: { "content-type": "text/javascript", "access-control-allow-origin": "*" } });
    if (u.host === "fedecacciaf1.github.io") {
      const h = { "access-control-allow-origin": "*" };
      if (u.pathname.endsWith("indice.json")) return r.fulfill({ json: IND, headers: h });
      if (u.pathname.endsWith("manifesto.json")) return r.fulfill({ json: u.pathname.includes("/223/") ? { ...MAN, modo: "qualifica", gara_id: 223, voci: [MAN.voci[4]] } : MAN, headers: h });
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
  await pg.waitForSelector("#socAuto", { timeout: 10000 });
  return { ctx, pg, esterne, dialoghi };
}
const S = (pg) => pg.evaluate(() => window.__store);

/* ======== PC 1440 ======== */
console.log("— PC 1440, admin (non superadmin)");
let { ctx, pg, esterne, dialoghi } = await pagina({ width: 1440, height: 900 });
prova("testata: «🤖 Automatiche: IN PAUSA» sempre visibile nel Calendario", (await pg.textContent("#socAuto")).includes("IN PAUSA"));
await pg.click('[data-modo="lista"]'); await pg.waitForSelector("#socCard31");
const c31 = await pg.textContent("#socCard31"), c32 = await pg.textContent("#socCard32"), c33 = await pg.textContent("#socCard33");
prova("post automatico: bollino 🤖 col nome della regola", c31.includes("🤖 Classifiche"), c31.slice(0, 200));
prova("post automatico: un admin qualsiasi ha Sposta e Annulla", !!(await pg.$('#socCard31 [data-azione="sposta"]')) && !!(await pg.$('#socCard31 [data-azione="annulla"]')));
prova("post a mano di un altro admin: niente Sposta (come prima)", !(await pg.$('#socCard32 [data-azione="sposta"]')));
prova("post automatico fermato dalla pausa: Annulla sì, Riconferma no (resta del superadmin)", !!(await pg.$('#socCard33 [data-azione="annulla"]')) && !(await pg.$('#socCard33 [data-azione="riconferma"]')) && c33.includes("fermato dalla pausa"));
await pg.click('#socCard31 [data-azione="annulla"]'); await pg.waitForTimeout(300);
prova("Annulla su un post automatico → rpc social_annulla(31)", (await S(pg)).rpc.some((r) => r.nome === "social_annulla" && r.arg.p_id === 31));
await pg.click('[data-modo="settimana"]'); await pg.waitForSelector(".fc-timegrid", { timeout: 10000 }); await pg.waitForTimeout(400);
const ev32 = await pg.$('[data-pid="32"]');
prova("nel calendario il post a mano di un altro admin NON si trascina", ev32 ? !(await ev32.evaluate((e) => e.classList.contains("soc-e-mov"))) : true);
await pg.screenshot({ path: "shotc3/PC_calendario.png" });

console.log("— la finestra delle regole");
await pg.click("#socAuto"); await pg.waitForSelector("#socRg .soc-rg");
await pg.waitForTimeout(400);
const nreg = await pg.$$eval("#socRg .soc-rg", (x) => x.length);
prova("4 regole lette da config.social_piano", nreg === 4, nreg);
prova("la POLE è spenta (spunta tolta, riga grigia)", await pg.$eval('.soc-rg[data-id="pole"] [data-f=attiva]', (e) => !e.checked) && await pg.$eval('.soc-rg[data-id="pole"]', (e) => e.classList.contains("off")));
prova("nomi delle grafiche dal manifesto (02 VINCITORE · 01 RISULTATO)", (await pg.textContent('.soc-rg[data-id="risultato"] [data-tit]')).includes("02 VINCITORE · 01 RISULTATO"));
const vis = (sel) => pg.$eval(sel, (e) => getComputedStyle(e).display !== "none" && e.getBoundingClientRect().height > 0);
prova("«Quando» della Storia: giorno/ora SI VEDONO, minuti NON si vedono (stile calcolato, non solo l'attributo)", await vis('.soc-rg[data-id="storia-vincitore"] [data-q=giorno]') && !(await vis('.soc-rg[data-id="storia-vincitore"] [data-q=dopo]')));
prova("ultimi giri: le 2 righe di social_auto_coda", (await pg.textContent("#socGiri")).includes("1 in coda") && (await pg.textContent("#socGiri")).includes("pausa"));
await pg.screenshot({ path: "shotc3/PC_regole.png" });
// interruttore
await pg.click("#socAswB"); await pg.waitForTimeout(300);
let st = await S(pg);
prova("Accendi: chiede conferma e chiama social_auto_imposta('accesa')", dialoghi.some((d) => d.includes("Accendere")) && st.rpc.some((r) => r.nome === "social_auto_imposta" && r.arg.p_stato === "accesa"));
prova("…l'interruttore e il tasto in testata dicono ACCESE", (await pg.textContent("#socAsw")).includes("ACCESE") && (await pg.textContent("#socAuto")).includes("ACCESE"));
// modifiche
await pg.uncheck('.soc-rg[data-id="classifiche"] [data-f=attiva]');
await pg.fill('.soc-rg[data-id="classifiche"] [data-f=grafiche]', "03, 4");
await pg.selectOption('.soc-rg[data-id="classifiche"] [data-f=quando]', "dopo");
prova("cambiando «Quando» in «dopo» compaiono i minuti e sparisce giorno/ora", await vis('.soc-rg[data-id="classifiche"] [data-q=dopo]') && !(await vis('.soc-rg[data-id="classifiche"] [data-q=giorno]')));
await pg.fill('.soc-rg[data-id="classifiche"] [data-f=dopo_min]', "45");
await pg.check('.soc-rg[data-id="classifiche"] [data-f=uff]');
await pg.uncheck('.soc-rg[data-id="classifiche"] [data-p=facebook]');
await pg.click("#socRgAdd");
await pg.click('.soc-rg[data-id="storia-vincitore"] [data-del]');
await pg.click("#socRgOk"); await pg.waitForTimeout(300);
st = await S(pg);
const sal = st.rpc.find((r) => r.nome === "social_regole_salva")?.arg?.p_regole || [];
const cl = sal.find((r) => r.id === "classifiche");
prova("Salva → social_regole_salva con 4 regole (una tolta, una aggiunta)", sal.length === 4 && !sal.some((r) => r.id === "storia-vincitore") && sal.some((r) => /^r-[0-9a-f]{6}$/.test(r.id)), sal.map((r) => r.id));
prova("Classifiche: spenta, grafiche [03,04], dopo 45 min, solo Instagram, aspetta l'Ufficializza", cl && cl.attiva === false && cl.grafiche.join() === "03,04" && cl.quando === "dopo" && cl.dopo_min === 45 && cl.piattaforme.join() === "instagram" && cl.serve === "ufficiale", cl);
prova("gli id delle regole che c'erano non cambiano (servono alla chiave «mai due volte»)", ["risultato", "classifiche", "pole"].every((id) => sal.some((r) => r.id === id)));
prova("messaggio «Salvate»", (await pg.textContent("#socRgMsg")).includes("Salvate"));
// anteprima
await pg.click("#socAnOk"); await pg.waitForTimeout(300);
const an = await pg.textContent("#socAn");
prova("Cosa uscirebbe: chiama piano_anteprima sulla gara scelta e mostra ora + saltate", (await S(pg)).invoke.some((x) => x.body.azione === "piano_anteprima" && x.body.gara_id === 224) && an.includes("Risultato") && an.includes("in ritardo") && an.includes("saltata") === false && an.includes("passata da più di 12 ore"), an.slice(0, 300));
prova("nell'elenco dell'anteprima NON c'è la gara finta 990000", !(await pg.$$eval("#socAnG option", (o) => o.map((x) => x.value))).includes("990000"));
await pg.screenshot({ path: "shotc3/PC_regole_dopo.png", fullPage: false });
// pausa di nuovo
await pg.click("#socAswB"); await pg.waitForTimeout(300);
prova("Metti in pausa: conferma che avvisa dei post fermati + rpc 'pausa'", dialoghi.some((d) => d.includes("si FERMANO")) && (await S(pg)).rpc.filter((r) => r.nome === "social_auto_imposta").at(-1).arg.p_stato === "pausa");
prova("nessuna richiesta al Supabase vero, 0 errori in console", esterne.length === 0, esterne);
await ctx.close();

console.log("— salvataggio rifiutato dal database");
({ ctx, pg, esterne, dialoghi } = await pagina({ width: 1366, height: 620 }, { rifiuta: true }));
await pg.click("#socAuto"); await pg.waitForSelector("#socRg .soc-rg");
await pg.click("#socRgOk"); await pg.waitForTimeout(300);
prova("errore del database mostrato com'è («Non salvate: …»)", (await pg.textContent("#socRgMsg")).includes("Non salvate: regola «x»: ora HH:MM"));
const scrolla = await pg.evaluate(() => { const s = document.querySelector("#socOv .soc-comp"); const h = s.scrollHeight > s.clientHeight; s.scrollTop = 1e6; return h && s.scrollTop > 0; });
prova("1366×620: la finestra scorre fino in fondo (anteprima e ultimi giri raggiungibili)", scrolla);
await ctx.close();

console.log("— Proponi il piano (Libreria) non usa le regole della qualifica");
({ ctx, pg, esterne, dialoghi } = await pagina({ width: 1440, height: 900 }));
await pg.click('[data-vista="grafiche"]'); await pg.waitForSelector(".soc-th", { timeout: 10000 });
await pg.click(`.soc-list [data-gara="224"]`).catch(() => {});
await pg.waitForTimeout(300);
await pg.click("#socPiano"); await pg.waitForSelector("#socPl .soc-pl");
const npl = await pg.$$eval("#socPl .soc-pl", (x) => x.length), tpl = await pg.textContent("#socPl");
prova("piano della gara: 3 righe (Risultato, Storia, Classifiche), la POLE no", npl === 3 && !tpl.includes("POLE"), { npl });
prova("0 errori in console", esterne.length === 0, esterne);
await ctx.close();

console.log("— telefono 390");
({ ctx, pg, esterne, dialoghi } = await pagina({ width: 390, height: 844 }));
prova("il tasto «🤖 Automatiche» c'è anche sul telefono", !!(await pg.$("#socAuto")));
await pg.click("#socAuto"); await pg.waitForSelector("#socRg .soc-rg"); await pg.waitForTimeout(300);
const tel = await pg.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: window.innerWidth, b: document.querySelector("#socAswB").getBoundingClientRect().height, ov: [...document.querySelectorAll("#socOv *")].filter((e) => e.getBoundingClientRect().right > window.innerWidth + 1).map((e) => e.tagName + "." + e.className).slice(0, 5) }));
prova("niente scorrimento orizzontale e niente esce dallo schermo", tel.sw <= tel.w && tel.ov.length === 0, tel);
prova("il tasto dell'interruttore è alto almeno 44 px (pollice)", tel.b >= 44, tel.b);
await pg.screenshot({ path: "shotc3/TEL_regole.png" });
prova("0 errori in console", esterne.length === 0, esterne);
await ctx.close();

await b.close();
console.log(`\n${no ? "ROSSO" : "VERDE"} — ${ok} ok / ${no} NO`);
process.exit(no ? 1 : 0);
