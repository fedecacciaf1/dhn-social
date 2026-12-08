/* Banco UI C4 (linguetta 🎬 Clip + Reel nel calendario) — admin.html VERO + CSP VERA da _headers, Supabase FINTO.
   ADMIN=…/sito/admin.html HEADERS=…/sito/_headers VIDEO=vert.mp4 node banco_ui_c4.mjs → prove + screenshot in ./shotc4/
   Prova: UNA chiamata (clip_lista) all'apertura della linguetta; le clip raggruppate per gara; il video arriva da GitHub
   Pages e la CSP lo lascia passare (media-src); «📲 Reel» manda alla funzione social il payload giusto (formato reel,
   clip, piattaforme, ora di Roma) con la didascalia+hashtag di config; «Prova» solo al superadmin; clip non adatte senza
   «Reel»; TikTok/YouTube: link al video, testo, Studio in scheda nuova, «Fatto» (clip_fatta_a_mano), «Promemoria»
   (clip_promemoria); riassunto «sul PC» con titolo e descrizione; tolte nascoste; lista vuota con i 3 passi; errore di
   lettura visibile; un Reel in coda nel calendario con copertina e «REEL»; telefono 390; 0 errori in console. */
import { chromium } from "playwright";
import { readFileSync, mkdirSync } from "node:fs";
const HEAD = readFileSync(process.env.HEADERS, "utf8");
const CSP = HEAD.split("\n").find((l) => l.includes("Content-Security-Policy")).split("Content-Security-Policy:")[1].trim();
const HTML = readFileSync(process.env.ADMIN);
const BIG = readFileSync(process.env.BIG || "big.jpg"), VIDEO = readFileSync(process.env.VIDEO || "vert.mp4");
mkdirSync("shotc4", { recursive: true });
const ora = Date.now(), I = (ms) => new Date(ms).toISOString();
const CATT = "UFFICIALE_R02_raw_capture_20260921_215828";
const clip = (id, o) => ({ id, creato_il: I(ora - 3600e3), aggiornato_il: I(ora - 3600e3), cattura: CATT, file: `c${id}.mp4`, tipo: "verticale", gara_id: 208, categoria_id: 1,
  gara_nome: "R2 Spa", categoria: "ÉLITE", gp_nome: "Belgio", round: 2, titolo: `R2 Spa · CLIP ${id}`, testo: `GANCIO ${id}\n\nChi lo ferma? 👇\n\n#DHNChampionship #F126 #simracing`,
  youtube: null, percorso: `clip/${CATT}/c${id}.mp4`, copertina: `clip/${CATT}/c${id}.jpg`, sul_pc: null, larghezza: 1080, altezza: 1920, durata_s: 27.4,
  controlli: { reel_ok: true, problemi: [] }, meta: {}, stato: "online", online_dal: I(ora - 3600e3), mandata_da: "HP@PC-FEDE", reel: [], promemoria: [], ...o });
const CLIPS = [
  clip(1, { reel: [{ id: 900, stato: "pubblicato", piattaforme: ["instagram", "facebook"], quando: I(ora - 7200e3), ig: "https://www.instagram.com/reel/AAA/", prova: false }] }),
  clip(2, { promemoria: [{ id: 70, stato: "in_attesa", piattaforma: "tiktok", quando: I(ora + 7200e3) }] }),
  clip(3, { tipo: "orizzontale", larghezza: 1280, altezza: 720, titolo: "R2 Spa · 01 sorpasso", testo: null, controlli: { reel_ok: false, problemi: ["1280x720 non e' 9:16"] } }),
  clip(4, { tipo: "riassunto", larghezza: 1280, altezza: 720, durata_s: 611, titolo: "DHN ÉLITE R2 Spa · Highlights", testo: null, percorso: null, copertina: `clip/${CATT}/RIASSUNTO.jpg`,
    stato: "sul_pc", sul_pc: "C:\\Users\\HP\\Desktop\\stream\\RJDHN\\dhn_telemetry\\referti\\X\\esporta\\RIASSUNTO_R2_portale.mp4",
    youtube: { titolo: "DHN ÉLITE R2 Spa · Highlights", descrizione: "Capitoli\n0:00 Partenza", hashtag: "#DHN #F126" } }),
  clip(5, { stato: "tolta", titolo: "R2 Spa · VECCHIA TOLTA" }),
  clip(6, { gara_id: null, categoria: null, gp_nome: null, round: null, cattura: "TEST_raw_capture_20261001_100000", gara_nome: "R9 Prova", titolo: "R9 Prova · SENZA GARA" }),
];
const REEL_CODA = { id: 901, creato_il: I(ora - 600e3), aggiornato_il: I(ora - 600e3), creato_da: "u1", creato_da_email: "fede@dhn.it", gara_id: 208, formato: "reel", clip_id: 2,
  immagini: [{ file: "c2.mp4", url: `https://fedecacciaf1.github.io/dhn-video/clip/${CATT}/c2.mp4`, copertina: `https://fedecacciaf1.github.io/dhn-video/clip/${CATT}/c2.jpg`, titolo: "R2 Spa · CLIP 2", codice: "REEL" }],
  piattaforme: ["instagram", "facebook"], stato: "in_attesa", programmato_per: I(Math.ceil((ora + 3 * 3600e3) / 3600e3) * 3600e3), prossimo_tentativo: I(Math.ceil((ora + 3 * 3600e3) / 3600e3) * 3600e3 - 15 * 60e3),
  uscito_il: null, errore: null, nota: null, prova: false, tentativi: 0, versione_grafica: "abc", regola: null };
const FAKE_SB = `
const store=window.__store={clip:JSON.parse(JSON.stringify(globalThis.__CLIPS)),rpc:[],chiamate:[],fn:[]};
function q(table){
  const res=()=>{ store.chiamate.push(table);
    if(table==="admin_users") return {data:{user_id:"u1",email:"fede@dhn.it",ruolo:globalThis.__RUOLO||"admin",attivo:true},error:null};
    if(table==="stagione") return {data:[{id:2,nome:"Stagione 2",attiva:true,archiviata:false}],error:null};
    if(table==="config") return {data:[{chiave:"social_hashtag",valore:"#DHN #CONFIG"},{chiave:"social_firma",valore:"Firma DHN"},{chiave:"social_piano",valore:"[]"},{chiave:"social_auto",valore:"pausa"}],error:null};
    if(table==="post_social") return {data:globalThis.__POST||[],error:null};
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
    if(nome==="clip_lista"){ if(globalThis.__LISTA_KO) return {data:null,error:{message:"permission denied (finto)"}}; return {data:globalThis.__VUOTA?[]:store.clip,error:null}; }
    if(nome==="promemoria_lista") return {data:[],error:null};
    if(nome==="clip_fatta_a_mano"){ const c=store.clip.find(x=>x.id===arg.p_clip); c.promemoria.push({id:99,stato:"fatto",piattaforma:arg.p_piattaforma,quando:new Date().toISOString(),link_uscito:arg.p_link}); return {data:{id:99},error:null}; }
    if(nome==="clip_promemoria"){ const c=store.clip.find(x=>x.id===arg.p_clip); c.promemoria.push({id:98,stato:"in_attesa",piattaforma:arg.p_piattaforma,quando:arg.p_quando}); return {data:{id:98},error:null}; }
    return {data:null,error:null};
  },
  channel(){const c={on(){return c},subscribe(){return c}};return c}, removeChannel(){},
  storage:{from(){return {getPublicUrl:()=>({data:{publicUrl:""}}),upload:async()=>({})}}},
  functions:{async invoke(nome,o){ store.fn.push({nome,body:JSON.parse(JSON.stringify(o.body))});
    if(o.body.azione==="stato") return {data:{collegato:true,account:{ig_username:"dhnmultiverse"}},error:null};
    if(o.body.formato==="reel"){ const p={id:950,stato:o.body.quando?"in_attesa":o.body.prova?"pubblicato":"pubblicato",programmato_per:o.body.quando||null,nota:o.body.prova?"PROVA: Instagram ha preso il video":null};
      return {data:o.body.quando?{programmato:true,post:p}:{post:p},error:null}; }
    return {data:{},error:null}; }},
};}`;
const b = await chromium.launch({ executablePath: process.env.CHROME || "/opt/pw-browsers/chromium" });
let ok = 0, no = 0;
const prova = (nome, cond, info) => { if (cond) { ok++; console.log("  ok  " + nome); } else { no++; console.log("  NO  " + nome + (info !== undefined ? " → " + JSON.stringify(info).slice(0, 500) : "")); } };
async function pagina(viewport, o = {}) {
  const ctx = await b.newContext({ viewport, timezoneId: "Europe/Rome", hasTouch: !!o.touch });
  await ctx.addInitScript((x) => { globalThis.__CLIPS = x.clips; globalThis.__RUOLO = x.ruolo; globalThis.__LISTA_KO = x.listaKo; globalThis.__VUOTA = x.vuota; globalThis.__POST = x.post; },
    { clips: CLIPS, ruolo: o.ruolo || "admin", listaKo: !!o.listaKo, vuota: !!o.vuota, post: o.post || [] });
  const pg = await ctx.newPage(); const esterne = [], csp = [];
  pg.on("console", (m) => { const t = m.text(); if (/Content Security Policy|Refused to/.test(t)) csp.push(t);
    if (m.type() === "error" && !(o.listaKo && /lista non letta/.test(t)) && !(o.csp && /Content Security Policy|Refused to/.test(t))) esterne.push("console: " + t); });
  pg.on("pageerror", (e) => esterne.push("pageerror: " + e.message));
  const video = [];
  await ctx.route("**/*", async (r) => {
    const u = new URL(r.request().url());
    if (u.host === "dhn.test" && u.pathname === "/admin.html") return r.fulfill({ body: HTML, headers: { "content-type": "text/html; charset=utf-8", "content-security-policy": o.csp || CSP } });
    if (u.host === "dhn.test") { const f = process.env.ADMIN.replace(/[^/]*$/, "") + decodeURIComponent(u.pathname).replace(/^\//, "");
      try { return r.fulfill({ body: readFileSync(f.split("?")[0]), headers: { "content-type": f.endsWith(".js") ? "text/javascript" : f.endsWith(".css") ? "text/css" : "application/octet-stream" } }); } catch { return r.fulfill({ status: 204, body: "" }); } }
    if (u.host === "cdn.jsdelivr.net" && u.pathname.includes("supabase-js")) return r.fulfill({ body: FAKE_SB, headers: { "content-type": "text/javascript", "access-control-allow-origin": "*" } });
    if (u.host === "fedecacciaf1.github.io") { const h = { "access-control-allow-origin": "*" };
      if (u.pathname.endsWith("indice.json")) return r.fulfill({ json: { gare: [] }, headers: h });
      if (u.pathname.endsWith(".mp4")) { video.push(u.pathname); return r.fulfill({ body: VIDEO, headers: { ...h, "content-type": "video/mp4" } }); }
      if (u.pathname.endsWith(".jpg")) return r.fulfill({ body: BIG, headers: { ...h, "content-type": "image/jpeg" } }); }
    if (u.host.endsWith("supabase.co")) esterne.push("SUPABASE VERO: " + u.href);
    return r.fulfill({ status: 204, body: "" });
  });
  const dialoghi = []; pg.on("dialog", async (d) => { dialoghi.push(d.message()); await d.accept(); });
  await pg.goto("https://dhn.test/admin.html");
  await pg.waitForSelector('[data-mod="social"]', { timeout: 15000 });
  await pg.click('[data-mod="social"]');
  await pg.waitForSelector('[data-vista="clip"]', { timeout: 12000 });
  return { ctx, pg, esterne, dialoghi, csp, video };
}
const S = (pg) => pg.evaluate(() => window.__store);
const romeStr = (iso) => new Date(iso).toLocaleString("sv", { timeZone: "Europe/Rome" });
const domani = new Date(ora + 24 * 3600e3).toLocaleDateString("sv", { timeZone: "Europe/Rome" });
const apriClip = async (pg) => { await pg.click('[data-vista="clip"]'); await pg.waitForSelector(".clp-card, .clp-vuoto, .msg.e", { timeout: 8000 }); };

console.log("— PC 1440, admin");
let { ctx, pg, esterne, dialoghi, csp, video } = await pagina({ width: 1440, height: 900 });
let st0 = (await S(pg)).rpc.length;
await apriClip(pg);
let st = await S(pg);
prova("aprire la linguetta = UNA chiamata (clip_lista, 45 giorni)", st.rpc.slice(st0).filter((r) => r.nome === "clip_lista").length === 1 && st.rpc.find((r) => r.nome === "clip_lista").arg.p_giorni === 45, st.rpc.map((r) => r.nome));
const gare = await pg.$$eval(".clp-gara", (x) => x.map((e) => e.textContent.replace(/\s+/g, " ").trim()));
prova("raggruppate per gara: «ÉLITE Belgio · R2» e la cattura senza gara", gare.length === 2 && /ÉLITE\s*Belgio · R2/.test(gare[0]) && /R9 Prova/.test(gare[1]) && /gara non trovata/.test(gare[1]), gare);
const tit = await pg.$$eval(".clp-tit", (x) => x.map((e) => e.textContent));
prova("la clip tolta NON si vede (di serie)", !tit.some((t) => /TOLTA/.test(t)), tit);
prova("ordine: verticali, poi orizzontali, poi riassunto", tit.slice(0, 4).join("|") === "CLIP 1|CLIP 2|01 sorpasso|DHN ÉLITE R2 Spa · Highlights", tit);
const src = await pg.$eval(".clp-card video", (v) => ({ src: v.getAttribute("src"), poster: v.getAttribute("poster"), pre: v.getAttribute("preload") }));
prova("video da GitHub Pages (dhn-video) con copertina, preload=none", src.src === `https://fedecacciaf1.github.io/dhn-video/clip/${CATT}/c1.mp4` && /c1\.jpg$/.test(src.poster) && src.pre === "none", src);
prova("aprire la linguetta NON scarica nessun video", video.length === 0, video);
/* il Chromium del banco NON ha l'H.264 (codec proprietario): si misura che la richiesta PARTE e che la CSP non la blocca.
   Il controprova con la CSP di prima (senza github.io in media-src) è più sotto: lì deve comparire il blocco. */
const esitoV = await pg.$eval(".clp-card video", (v) => new Promise((ok) => { v.preload = "metadata"; v.addEventListener("loadedmetadata", () => ok({ d: v.duration }), { once: true }); v.addEventListener("error", () => ok({ err: v.error?.code }), { once: true }); v.load(); setTimeout(() => ok({ t: 1 }), 8000); }));
await pg.waitForTimeout(300);
prova("il video parte da GitHub Pages e la CSP NON lo blocca (media-src)", video.length >= 1 && csp.length === 0 && (esitoV.d > 20 || esitoV.err === 4), { esitoV, csp, video });
const usc = await pg.$$eval(".clp-card", (x) => x.map((e) => e.querySelector(".clp-usc")?.textContent || ""));
prova("dove è già uscita: «✔ Reel IG+FB» (link) e «🔔 TikTok …»", /✔ Reel IG\+FB/.test(usc[0]) && /🔔 TikTok/.test(usc[1]), usc);
prova("link del Reel uscito in scheda nuova", await pg.$eval(".clp-usc a", (a) => a.href === "https://www.instagram.com/reel/AAA/" && a.target === "_blank" && /noopener/.test(a.rel)));
const btn = await pg.$$eval(".clp-card", (x) => x.map((e) => [...e.querySelectorAll("button")].map((b) => b.textContent.trim()).join(",")));
prova("verticale: Reel + TikTok + Shorts", btn[0] === "📲 Reel IG + FB,🎵 TikTok,▶ Shorts", btn);
prova("orizzontale: niente Reel (non è 9:16), c'è YouTube", btn[2] === "▶ YouTube", btn);
prova("riassunto sul PC: miniatura + YouTube", btn[3] === "▶ YouTube" && !!(await pg.$('.clp-card img[alt="miniatura"]')), btn);
await pg.screenshot({ path: "shotc4/PC_clip.png", fullPage: true });

console.log("— «📲 Reel»");
await pg.click('[data-clip-az="reel"]'); await pg.waitForSelector("#clipReel");
const txt = await pg.inputValue("#crTesto");
prova("didascalia = testo della clip + firma + hashtag di config (quelli del ponte tolti)", txt.startsWith("GANCIO 1") && txt.includes("Firma DHN") && txt.endsWith("#DHN #CONFIG") && !txt.includes("#simracing"), txt);
prova("«Prova» NON c'è per un admin", !(await pg.$("#crProva")));
await pg.fill("#crD", domani); await pg.fill("#crH", "19:30");
await pg.click("#crProg"); await pg.waitForFunction(() => !document.getElementById("clipReel"), null, { timeout: 5000 }).catch(() => {});
st = await S(pg); let f = st.fn.filter((x) => x.body.formato === "reel").pop();
prova("Programma → funzione social: formato reel, clip 1, IG+FB, chiave uuid", f && f.nome === "social" && f.body.azione === "pubblica" && f.body.clip_id === 1 && f.body.piattaforme.join() === "instagram,facebook" && /^[0-9a-f-]{36}$/.test(f.body.chiave) && !f.body.prova, f?.body);
prova("…all'ora di ROMA scelta (domani 19:30)", f && romeStr(f.body.quando) === domani + " 19:30:00", f && romeStr(f.body.quando));
prova("…con la didascalia del riquadro", f && f.body.didascalia === txt);
prova("dopo: la lista delle clip si rilegge", (await S(pg)).rpc.filter((r) => r.nome === "clip_lista").length >= 2);
await pg.click('[data-clip-az="reel"]'); await pg.waitForSelector("#clipReel");
await pg.uncheck("#crIG"); await pg.uncheck("#crFB"); await pg.click("#crProg"); await pg.waitForTimeout(200);
prova("nessuna piattaforma: rifiutato, nessuna chiamata", (await pg.textContent("#crMsg")).includes("Instagram") && (await S(pg)).fn.filter((x) => x.body.formato === "reel").length === 1);
await pg.check("#crIG"); await pg.fill("#crD", "2026-01-01"); await pg.fill("#crH", "10:00"); await pg.click("#crProg"); await pg.waitForTimeout(200);
prova("ora passata: rifiutata", (await pg.textContent("#crMsg")).length > 3 && (await S(pg)).fn.filter((x) => x.body.formato === "reel").length === 1, await pg.textContent("#crMsg"));
await pg.click("#crOra"); await pg.waitForFunction(() => !document.getElementById("clipReel"), null, { timeout: 5000 }).catch(() => {});
f = (await S(pg)).fn.filter((x) => x.body.formato === "reel").pop();
prova("Pubblica adesso: conferma, poi senza ora e solo Instagram", dialoghi.some((d) => /ADESSO/.test(d)) && f && !f.body.quando && f.body.piattaforme.join() === "instagram", f?.body);
await ctx.close();

console.log("— TikTok / YouTube");
({ ctx, pg, esterne, dialoghi } = await pagina({ width: 1440, height: 900 }));
await apriClip(pg);
await pg.click('[data-clip-az="tiktok"]'); await pg.waitForSelector("#clipStudio");
const a = await pg.$$eval("#clipStudio a", (x) => x.map((e) => ({ h: e.href, t: e.target, r: e.rel, x: e.textContent })));
prova("link al video (Pages) e a TikTok Studio, in scheda nuova", a.some((x) => x.h.endsWith("/c1.mp4") && x.t === "_blank") && a.some((x) => x.h === "https://www.tiktok.com/tiktokstudio/upload" && x.t === "_blank" && /noopener/.test(x.r)), a);
prova("testo pronto con gli hashtag di config", (await pg.inputValue("#csTesto")).endsWith("#DHN #CONFIG"));
await pg.screenshot({ path: "shotc4/PC_tiktok.png" });
await pg.fill("#csLink", "http://no"); await pg.click("#csFatto"); await pg.waitForTimeout(200);
prova("Fatto con link non https: rifiutato", (await pg.textContent("#csMsg")).includes("https") && !(await S(pg)).rpc.some((r) => r.nome === "clip_fatta_a_mano"));
await pg.fill("#csLink", "https://www.tiktok.com/@dhn/video/1"); await pg.click("#csFatto"); await pg.waitForTimeout(500);
let r = (await S(pg)).rpc.find((x) => x.nome === "clip_fatta_a_mano");
prova("Fatto → clip_fatta_a_mano (clip 1, tiktok, link)", r && r.arg.p_clip === 1 && r.arg.p_piattaforma === "tiktok" && r.arg.p_link === "https://www.tiktok.com/@dhn/video/1", r?.arg);
prova("…e la clip mostra «✔ TikTok»", (await pg.$$eval(".clp-card", (x) => x[0].textContent)).includes("✔ TikTok"));
await pg.click('[data-clip-az="youtube_shorts"] >> nth=1'); await pg.waitForSelector("#clipStudio");
prova("Shorts: link a YouTube upload", await pg.$$eval("#clipStudio a", (x) => x.some((e) => e.href === "https://www.youtube.com/upload")));
await pg.fill("#csD", domani); await pg.fill("#csH", "12:15"); await pg.click("#csProm"); await pg.waitForTimeout(500);
r = (await S(pg)).rpc.find((x) => x.nome === "clip_promemoria");
prova("Promemoria → clip_promemoria (clip 2, youtube_shorts, ora di Roma, testo)", r && r.arg.p_clip === 2 && r.arg.p_piattaforma === "youtube_shorts" && romeStr(r.arg.p_quando) === domani + " 12:15:00" && r.arg.p_testo.includes("GANCIO 2"), r?.arg);
await pg.click('[data-clip-az="youtube"] >> nth=1'); await pg.waitForSelector("#clipStudio");
const rs = await pg.textContent("#clipStudio");
prova("riassunto: «sul PC» col percorso, titolo e descrizione YouTube, miniatura", rs.includes("sul PC") && rs.includes("RIASSUNTO_R2_portale.mp4") && (await pg.inputValue("#csTit")) === "DHN ÉLITE R2 Spa · Highlights" && (await pg.inputValue("#csTesto")).startsWith("Capitoli") && !!(await pg.$("#clipStudio img.clp-mini")), rs.slice(0, 200));
prova("riassunto: niente «Promemoria» (il file non è online)", !(await pg.$("#csProm")));
await pg.keyboard.press("Escape"); await pg.waitForTimeout(150);
prova("Esc chiude", !(await pg.$("#clipStudio")));
await pg.click('[data-clip-tolte="1"]'); await pg.waitForTimeout(200);
prova("«Anche le tolte» le mostra, senza tasti", (await pg.$$eval(".clp-card.tolta", (x) => x.map((e) => e.querySelectorAll("button").length))).join() === "0");
await pg.click('[data-clip-f="oriz"]'); await pg.waitForTimeout(150);
prova("filtro Orizzontali", (await pg.$$eval(".clp-card", (x) => x.length)) === 2);
prova("0 errori in console, nessuna chiamata al database vero", esterne.length === 0, esterne);
await ctx.close();

console.log("— controprova: con la CSP di prima il video è bloccato");
{ const vecchia = CSP.replace("media-src 'self' blob: https://afzgermmvjuukojxrhet.supabase.co https://fedecacciaf1.github.io;", "media-src 'self' blob: https://afzgermmvjuukojxrhet.supabase.co;");
  const x = await pagina({ width: 1440, height: 900 }, { csp: vecchia });
  await apriClip(x.pg);
  await x.pg.$eval(".clp-card video", (v) => new Promise((ok) => { v.preload = "metadata"; v.addEventListener("error", ok, { once: true }); v.load(); setTimeout(ok, 4000); }));
  await x.pg.waitForTimeout(300);
  prova("controprova: CSP di prima → il browser blocca il video (quindi il banco se ne accorge)", vecchia !== CSP && x.csp.some((m) => /media-src/.test(m)) && x.video.length === 0, { csp: x.csp, video: x.video });
  await x.ctx.close(); }
console.log("— superadmin: Prova");
({ ctx, pg, esterne } = await pagina({ width: 1440, height: 900 }, { ruolo: "superadmin" }));
await apriClip(pg); await pg.click('[data-clip-az="reel"]'); await pg.waitForSelector("#crProva");
await pg.click("#crProva"); await pg.waitForTimeout(500);
f = (await S(pg)).fn.filter((x) => x.body.formato === "reel").pop();
prova("Prova → prova:true e senza ora", f && f.body.prova === true && !f.body.quando, f?.body);
await ctx.close();

console.log("— lista vuota / errore");
({ ctx, pg, esterne } = await pagina({ width: 1440, height: 900 }, { vuota: true }));
await apriClip(pg);
prova("vuota: i 3 passi con MANDA_CLIP_AL_PANNELLO.bat", (await pg.textContent(".clp-vuoto")).includes("MANDA_CLIP_AL_PANNELLO.bat"));
await ctx.close();
({ ctx, pg, esterne } = await pagina({ width: 1440, height: 900 }, { listaKo: true }));
await apriClip(pg);
prova("errore di lettura: avviso visibile, non muto", (await pg.textContent(".msg.e")).includes("Clip non lette"));
prova("0 errori inattesi", esterne.length === 0, esterne);
await ctx.close();

console.log("— il Reel nel calendario");
({ ctx, pg, esterne } = await pagina({ width: 1440, height: 900 }, { post: [REEL_CODA] }));
await pg.click('[data-vista="coda"]'); await pg.waitForSelector(".fc-timegrid", { timeout: 10000 }); await pg.waitForTimeout(600);
const ev = await pg.$$eval(".soc-ev", (x) => x.map((e) => ({ t: e.textContent, img: e.querySelector("img")?.getAttribute("src") })));
const er = ev.find((x) => /REEL/.test(x.t));
const atteso = new Date(REEL_CODA.programmato_per).toLocaleTimeString("it-IT", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit" });
prova("Reel in coda disegnato con «REEL» e la copertina del video", er && er.img === REEL_CODA.immagini[0].copertina, ev);
prova("…all'ora SCELTA, non a quella della preparazione (15′ prima)", er && er.t.includes(atteso), { t: er?.t, atteso });
await pg.screenshot({ path: "shotc4/PC_calendario_reel.png" });
await pg.click('[data-modo="lista"]'); await pg.waitForTimeout(400);
const card = await pg.textContent(".soc-card");
prova("Lista: card con «🎬 REEL» e il titolo della clip", card.includes("🎬 REEL") && card.includes("CLIP 2"), card.slice(0, 200));
prova("0 errori", esterne.length === 0, esterne);
await ctx.close();

console.log("— telefono 390");
({ ctx, pg, esterne } = await pagina({ width: 390, height: 844 }, { touch: true }));
await apriClip(pg); await pg.waitForTimeout(300);
let sx = await pg.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
prova("linguetta Clip: niente scorrimento orizzontale", sx <= 1, sx);
const hb = await pg.$$eval(".clp-btn button", (x) => x.map((e) => Math.round(e.getBoundingClientRect().height)));
prova("tasti ≥ 44 px", hb.length && hb.every((h) => h >= 44), hb);
await pg.screenshot({ path: "shotc4/TEL_clip.png", fullPage: true });
await pg.click('[data-clip-az="reel"]'); await pg.waitForSelector("#clipReel");
sx = await pg.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
const hr = await pg.$$eval("#clipReel button:not(.soc-x)", (x) => x.map((e) => Math.round(e.getBoundingClientRect().height)));
prova("finestra Reel: niente scorrimento, tasti ≥ 44 px", sx <= 1 && hr.every((h) => h >= 44), { sx, hr });
await pg.screenshot({ path: "shotc4/TEL_reel.png" });
await pg.keyboard.press("Escape");
await pg.click('[data-clip-az="tiktok"]'); await pg.waitForSelector("#clipStudio");
const ht = await pg.$$eval("#clipStudio button:not(.soc-x), #clipStudio a.clp-a", (x) => x.map((e) => Math.round(e.getBoundingClientRect().height)));
sx = await pg.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
prova("finestra TikTok: niente scorrimento, tasti ≥ 44 px", sx <= 1 && ht.every((h) => h >= 44), { sx, ht });
await pg.screenshot({ path: "shotc4/TEL_tiktok.png" });
prova("0 errori", esterne.length === 0, esterne);
await ctx.close();

await b.close();
console.log(`\nBANCO C4: ${ok} ok / ${no} NO`);
process.exit(no ? 1 : 0);
