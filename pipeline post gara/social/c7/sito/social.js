/* ============================================================================
   sito/admin/moduli/social.js — modulo «social» del pannello admin.
   Chat P2a del PIANO_PANNELLO_ADMIN_2026-10-02 (04/10/2026): SMONTO SENZA CAMBIARE NIENTE.
   Il codice sotto le righe import è COPIATO byte per byte da sito/admin.html
   del 02/10 (md5 530aa768df4e63bf758dcb610bef5301, 365627 byte) con smonta.mjs: stesse istruzioni,
   stesso ordine, stessi commenti. Si cambia QUI d'ora in poi, non in admin.html
   (che resta solo pagina + stile), e la scialuppa admin-classico.html non si tocca.
   ⚠ Un valore importato da comune.js non si riassegna qui: se serve, la funzione
   che lo riscrive va in comune.js.
   Chat C1 (04/10/2026): la «Coda» diventa «Calendario» (settimana con le ore,
   mese, lista), con vassoio di grafiche e storie e trascinamento — vedi il blocco
   «C1 — IL CALENDARIO» sotto socialCard. La Lista è la stessa di prima.
   Backup: social.PRIMA_C1_2026-10-04.js.bak
   Chat C3 (05/10/2026): le USCITE AUTOMATICHE — interruttore «🤖 Automatiche» nella
   testata del Calendario, finestra delle regole (config.social_piano), anteprima, bollino
   🤖 sui post messi dalle regole (li sposta e li annulla qualsiasi admin). Vedi il blocco
   «C3 — LE USCITE AUTOMATICHE». Backup: social.PRIMA_C3_2026-10-05.js.bak
   ========================================================================== */
import { esc, me, sb, season } from "../comune.js";
/* Chat C4 (06/10/2026): linguetta «🎬 Clip» (moduli/clip.js) + i REEL nel calendario
   (formato "reel" di post_social: copertina del video al posto della grafica, ora = quella
   scelta e non la preparazione 15′ prima). Backup: social.PRIMA_C4_2026-10-06.js.bak */
import { renderClip } from "./clip.js";


/* ====================== MODULO SOCIAL — 27/09/2026 =========================
   Piano social, FASE 2 (pipeline post gara/PIANO_SOCIAL_2026-09-25.md).
   Layout B + dettaglio D, scelti da Fede sull'anteprima del 27/09
   (pipeline post gara/social/anteprima_fase2/).

   REGOLE, DA NON DIMENTICARE
   - Le immagini arrivano da GitHub Pages (ramo `uscite` di dhn-social), MAI
     da Supabase: aprire questa scheda non consuma egress. L'unica chiamata al
     database e' il tasto «Rifai grafiche» (rpc social_rendi, pochi byte).
   - La scheda NON disegna le grafiche: mostra le JPEG gia' fatte dalla resa.
   - `indice.json` e i manifesti si leggono con ?t= (niente cache): dopo una
     resa nuova devono vedersi subito. Le immagini con ?v=<generato>: stessa
     immagine = cache, resa nuova = indirizzo nuovo.
   - ⚠ Serve `https://fedecacciaf1.github.io` in img-src e connect-src di
     sito/_headers: una direttiva mancante NON e' permissiva (vedi 25/08).
   - Il bollo PROVVISORIO/UFFICIALE e' quello del momento della resa: quando
     Direzione Gara ufficializza, il trigger `trg_live_storico_social` rifa'
     le grafiche da solo (3 min di attesa + ~2 min di resa).
   ========================================================================== */
const SOCIAL_BASE="https://fedecacciaf1.github.io/dhn-social";
const FOTO_GARA=990000;   // C2: la «gara finta» che contiene le foto caricate a mano
const FOTO_G={gara_id:FOTO_GARA,cartella:`gare/${FOTO_GARA}/`,categoria:"Foto",gp_nome:"Le tue foto",round:null,stato:"caricate",modo:"caricate",stagione_id:null};
const SOCIAL={indice:null,man:{},gara:null,cat:"tutte",voce:-1,errore:null,meta:null,post:{},vista:"coda",scelta:null,codaModo:null,coda:null,cfg:null,
  /* C1: calendario, vassoio, orario scelto dal calendario */
  cal:null,drag:null,calData:null,eventi:null,eventiStag:null,eventiErr:null,vassGara:null,vassMese:null,vassGiorno:null,vassTipo:"post",slot:null,quandoPre:null,formatoPre:null,sporco:false,fotoT:0};
/* ---- FASE 5 (27/09/2026): hashtag e firma fissi, piano settimanale, storie ----
   - Hashtag e firma stanno in config (social_hashtag / social_firma), si
     cambiano da «⚙ Hashtag e firma» (rpc social_impostazioni, solo admin).
     Si applicano quando si APRE una didascalia: l'ultima riga di soli hashtag
     (quella scritta dalla resa) si sostituisce con quelli di adesso, e la
     firma va sopra. Quello che l'admin vede e' quello che esce. I post gia'
     in coda restano col testo con cui sono stati programmati.
   - Il piano settimanale (config social_piano) PROPONE: niente esce finche'
     un admin non preme «Programma».
   - Storia = la grafica dentro la cornice 1080x1920 (storie/<file> nella resa),
     una per volta, senza testo, sparisce dopo 24 h.
   - ⚠ Aprire la scheda legge config UNA volta per sessione (3 righe, <1 KB):
     prima della FASE 5 la scheda non faceva nessuna richiesta a Supabase. */
const SOC_PIANO_DI_SERIE=[
  {nome:"Risultato",giorno:0,ora:"23:30",grafiche:["02","01"],formato:"post"},
  {nome:"Storia del vincitore",giorno:0,ora:"23:35",grafiche:["02"],formato:"storia"},
  {nome:"Classifiche",giorno:1,ora:"13:00",grafiche:["03","04"],formato:"post"},
  {nome:"Storia della classifica",giorno:1,ora:"13:05",grafiche:["03"],formato:"storia"},
  {nome:"Qualifica e giro veloce",giorno:1,ora:"19:00",grafiche:["05","13","12"],formato:"post"},
  {nome:"I numeri della gara",giorno:2,ora:"19:00",grafiche:["14","18","19","20"],formato:"post"}];
async function socialCfg(forza){
  if(SOCIAL.cfg&&!forza) return SOCIAL.cfg;
  const {data,error}=await sb.from("config").select("chiave,valore").in("chiave",["social_hashtag","social_firma","social_piano","social_auto"]);
  if(error){ console.warn("social: config non letta:",error.message); SOCIAL.cfg={errore:error.message,hashtag:null,firma:null,piano:SOC_PIANO_DI_SERIE,auto:null}; return SOCIAL.cfg; }
  const v=k=>(data||[]).find(x=>x.chiave===k)?.valore;
  let piano=SOC_PIANO_DI_SERIE, pianoErr=null;
  try{ const x=v("social_piano"); if(x) piano=JSON.parse(x); if(!Array.isArray(piano)) throw new Error("non è una lista"); }
  catch(e){ pianoErr="config.social_piano illeggibile ("+e.message+"): uso il piano di serie"; console.warn("social:",pianoErr); piano=SOC_PIANO_DI_SERIE; }
  SOCIAL.cfg={hashtag:v("social_hashtag")??null,firma:v("social_firma")??"",piano,pianoErr,auto:v("social_auto")||"pausa"};
  return SOCIAL.cfg;
}
/* la didascalia della resa + firma + hashtag di adesso */
function socialApplicaFissi(t){
  const f=SOCIAL.cfg; if(!f||f.hashtag==null) return String(t||"");
  const r=String(t||"").replace(/\s+$/,"").split("\n");
  if(r.length>1&&/^\s*(#[^\s#]+\s*)+$/.test(r[r.length-1])) r.pop();
  let x=r.join("\n").replace(/\s+$/,"");
  if(f.firma&&!x.includes(f.firma)) x+=`\n\n${f.firma}`;
  if(f.hashtag) x+=`\n\n${f.hashtag}`;
  return x;
}
const socialFile=f=>String(f).split("/").map(encodeURIComponent).join("/");
const socialImgStoria=(g,m,v,min)=>`${SOCIAL_BASE}/${g.cartella}${socialFile(min?v.storia.miniatura:v.storia.file)}?v=${encodeURIComponent(m.generato||"")}`;
const socialFmt=p=>p?.formato==="storia"?"storia":"post";
const socialReel=p=>p?.formato==="reel"||p?.formato==="video";   // C4: una verticale (video) come Reel · v12 (20/10): anche i video TikTok/YouTube
const SOC_PIATT={instagram:"IG",facebook:"FB",tiktok:"TikTok",youtube:"YouTube"};   // v12
async function socialJson(path){
  const r=await fetch(`${SOCIAL_BASE}/${path}?t=${Date.now()}`,{cache:"no-store"});
  if(!r.ok) throw new Error(`${path}: GitHub risponde ${r.status}`);
  return r.json();
}
/* Una gara che finisce dopo mezzanotte (il rigiro della ROOKIE R2 alle 00:06)
   e' ancora la serata prima: la data si legge spostata indietro di 6 ore. */
const socialData=iso=>iso?new Date(Date.parse(iso)-6*3600e3).toLocaleDateString("it-IT",{timeZone:"Europe/Rome",weekday:"short",day:"2-digit",month:"2-digit"}):"";
const socialCatK=c=>/^[ÉE]/i.test(c||"")?"E":"R";
const socialBollo=s=>s==="caricate"?`<span class="soc-bollo p">📷 Caricate da te</span>`:s==="ufficiale"?`<span class="soc-bollo u">✔ Ufficiale</span>`:`<span class="soc-bollo p">● Provvisorio</span>`;
const socialImg=(g,m,v,min)=>`${SOCIAL_BASE}/${g.cartella}${min?"min/":""}${encodeURIComponent(v.file)}?v=${encodeURIComponent(m.generato||"")}`;
function socialCss(){
  if(document.getElementById("socCss")) return;
  const s=document.createElement("style"); s.id="socCss";
  s.textContent=`
  .soc-h{font-family:var(--fd);font-weight:800;font-style:italic;font-size:26px;letter-spacing:.3px;margin:0}
  .soc-bollo{font-family:var(--ft);font-size:10px;font-weight:700;letter-spacing:1.4px;padding:4px 9px;border-radius:6px;text-transform:uppercase;white-space:nowrap}
  .soc-bollo.p{color:var(--warn);border:1px solid #5a4a14;background:#f4c43014}
  .soc-bollo.u{color:var(--ok);border:1px solid #0f5a37;background:#17d97a12}
  .soc-cat{font-family:var(--ft);font-size:10px;font-weight:700;letter-spacing:1.6px;padding:4px 9px;border-radius:6px;background:#ffffff0a;border:1px solid var(--line2);text-transform:uppercase}
  .soc-cat.E{color:#ff8f33}.soc-cat.R{color:#b266ff}
  .soc-chip{font-family:var(--ft);font-size:10px;padding:5px 11px;border-radius:999px;border:1px solid var(--line2);color:var(--mut2);letter-spacing:.6px;font-weight:600;text-transform:uppercase;background:transparent;cursor:pointer;white-space:nowrap}
  .soc-chip.on{color:#fff;border-color:var(--acc);background:var(--acc-soft)}
  .soc-split{display:grid;grid-template-columns:270px 1fr;gap:16px;align-items:start}
  .soc-list{background:linear-gradient(180deg,var(--card2),var(--card));border:1px solid var(--line);border-radius:var(--r);padding:8px;position:sticky;top:78px}
  .soc-gi{padding:11px 12px;border-radius:10px;border:1px solid transparent;margin-bottom:4px;cursor:pointer}
  .soc-gi:hover{background:#ffffff06}
  .soc-gi.on{background:var(--acc-soft);border-color:var(--acc-mid)}
  .soc-gt{font-family:var(--fd);font-weight:800;font-style:italic;font-size:18px}
  .soc-meta{font-family:var(--ft);font-size:11px;color:var(--mut);letter-spacing:.3px}
  .soc-chips-tel{display:none;gap:8px;overflow-x:auto;padding-bottom:6px;margin-bottom:10px}
  .soc-head{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:12px}
  .soc-grid{display:grid;grid-template-columns:repeat(5,1fr);gap:10px}
  .soc-th{position:relative;border-radius:8px;overflow:hidden;border:1px solid var(--line);background:var(--bg3);cursor:pointer;transition:border-color .12s,transform .12s}
  .soc-th:hover{border-color:var(--acc-mid);transform:translateY(-1px)}
  .soc-th img{display:block;width:100%;aspect-ratio:4/5;object-fit:cover;background:var(--bg3)}
  .soc-th .lb{font-family:var(--ft);font-size:9.5px;font-weight:700;letter-spacing:.8px;color:var(--mut2);padding:6px 7px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;border-top:1px solid var(--line)}
  .soc-th .lb b{color:var(--acc2);margin-right:4px}
  .soc-th .warn{position:absolute;top:6px;right:6px;font-family:var(--ft);font-size:9px;font-weight:700;background:#000c;color:var(--warn);padding:2px 6px;border-radius:5px;border:1px solid #5a4a14}
  .soc-ov{position:fixed;inset:0;background:#000d;display:flex;align-items:center;justify-content:center;padding:28px;z-index:400}
  .soc-det{display:grid;grid-template-columns:auto 380px;max-width:1040px;width:100%;max-height:calc(100vh - 56px);overflow:hidden;background:linear-gradient(180deg,var(--card2),var(--card));border:1px solid var(--line2);border-radius:var(--r)}
  .soc-det .img{background:#000;display:flex;align-items:center;justify-content:center;padding:18px;position:relative}
  .soc-det .img img{max-height:calc(100vh - 92px);max-width:100%;border-radius:6px}
  .soc-det .side{padding:20px;display:flex;flex-direction:column;gap:12px;overflow:auto}
  .soc-cap{white-space:pre-wrap;font-size:13.5px;line-height:1.45;background:var(--bg3);border:1px solid var(--line);border-radius:10px;padding:12px;color:var(--txt);flex:1;min-height:120px;overflow:auto}
  .soc-arr{position:absolute;top:50%;transform:translateY(-50%);width:40px;height:40px;border-radius:50%;background:#0009;border:1px solid var(--line2);color:#fff;font-size:22px;padding:0;display:flex;align-items:center;justify-content:center}
  .soc-x{background:transparent;border:0;color:var(--mut);font-size:24px;padding:0 4px;margin-left:auto}
  .soc-btns{display:flex;gap:8px}
  .soc-cap{font-family:inherit;width:100%;resize:vertical}
  .soc-pub{border-top:1px solid var(--line);padding-top:12px;margin-top:2px}
  .soc-pub-h{font-family:var(--fd);font-weight:800;font-style:italic;font-size:18px;margin-bottom:4px}
  .soc-acc{font-size:12.5px;color:var(--mut2);line-height:1.4}
  .soc-ck{display:flex;gap:6px;align-items:center;font-size:13px;cursor:pointer}
  .soc-storia{margin-top:10px;font-size:12px;color:var(--mut2);display:flex;flex-direction:column;gap:6px}
  .soc-storia a,#socDetMsg a{color:var(--acc2)}
  .soc-err{color:var(--warn);font-size:11.5px}
  .soc-th .uscita{position:absolute;top:6px;left:6px;font-family:var(--ft);font-size:9px;font-weight:700;background:#000c;color:var(--ok);padding:2px 6px;border-radius:5px;border:1px solid #0f5a37}
  .soc-tabs{display:flex;gap:6px;margin-top:12px}
  .soc-tab{font-family:var(--ft);font-size:12px;font-weight:700;letter-spacing:.6px;padding:8px 14px;border-radius:10px;border:1px solid var(--line2);background:transparent;color:var(--mut2);cursor:pointer}
  .soc-tab.on{color:#fff;border-color:var(--acc);background:var(--acc-soft)}
  .soc-th.sel{border-color:var(--acc);box-shadow:0 0 0 2px var(--acc)}
  .soc-th .ord,.soc-sv .ord{position:absolute;top:6px;right:6px;min-width:24px;height:24px;border-radius:12px;background:var(--acc);color:#fff;font-family:var(--ft);font-weight:800;font-size:13px;display:flex;align-items:center;justify-content:center;padding:0 6px}
  .soc-th .coda{position:absolute;top:6px;left:6px;font-family:var(--ft);font-size:9px;font-weight:700;background:#000c;color:#6cc6ff;padding:2px 6px;border-radius:5px;border:1px solid #1d4a66}
  .soc-bar{position:sticky;bottom:10px;z-index:50;display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:12px;padding:10px 12px;border-radius:12px;background:var(--card2);border:1px solid var(--acc-mid);box-shadow:0 8px 30px #000a}
  .soc-bar span{flex:1;min-width:140px;font-size:13px}
  .soc-quando{margin-top:4px}
  .soc-qbox[hidden],.soc-bar[hidden]{display:none!important}
  .soc-qbox{margin-top:8px;padding:10px;border:1px solid var(--line2);border-radius:10px;background:var(--bg3);display:flex;flex-direction:column;gap:8px}
  .soc-qbox input[type=date],.soc-qbox input[type=time]{width:auto;min-width:130px}
  .soc-scorc{display:flex;gap:6px;flex-wrap:wrap}
  .soc-comp{grid-template-columns:1fr;max-width:760px;overflow:auto}
  .soc-det > .side{max-height:calc(100vh - 56px)}
  .soc-strip{display:flex;gap:8px;overflow-x:auto;padding-bottom:4px}
  .soc-sv{position:relative;flex:0 0 118px;border:1px solid var(--line);border-radius:8px;overflow:hidden;background:var(--bg3)}
  .soc-sv img{display:block;width:100%;aspect-ratio:4/5;object-fit:cover}
  .soc-sv .lb{font-family:var(--ft);font-size:9px;font-weight:700;color:var(--mut2);padding:4px 6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .soc-sv .lb b{color:var(--acc2);margin-right:4px}
  .soc-svb{display:flex;justify-content:space-between;padding:3px}
  .soc-svb button{padding:2px 8px;font-size:13px;background:#0008;border:1px solid var(--line2);color:#fff;border-radius:6px}
  .soc-sez{font-family:var(--fd);font-weight:800;font-style:italic;font-size:19px;margin:18px 0 8px}
  .soc-sez.warn{color:var(--warn)}
  .soc-dh{font-family:var(--ft);font-size:11px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:var(--acc2);margin:12px 0 6px}
  .soc-card{display:grid;grid-template-columns:64px auto 1fr;gap:12px;align-items:start;padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:linear-gradient(180deg,var(--card2),var(--card));margin-bottom:8px}
  .soc-card.st-da_ricontrollare,.soc-card.st-errore,.soc-card.st-incerto{border-color:#5a4a14}
  .soc-card.st-annullato{opacity:.6}
  .soc-cora{font-family:var(--fd);font-weight:800;font-style:italic;font-size:22px;line-height:1.1}
  .soc-cimg{display:flex;gap:4px;align-items:center}
  .soc-cimg img{width:44px;aspect-ratio:4/5;object-fit:cover;border-radius:4px;border:1px solid var(--line);background:var(--bg3)}
  .soc-cimg .piu{font-family:var(--ft);font-size:11px;color:var(--mut2);padding:0 4px}
  .soc-cinfo{min-width:0;display:flex;flex-direction:column;gap:3px}
  .soc-crow{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
  .soc-st{font-family:var(--ft);font-size:10px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:var(--mut2)}
  .st-in_attesa .soc-st{color:#6cc6ff}.st-pubblicato .soc-st{color:var(--ok)}.st-da_ricontrollare .soc-st,.st-errore .soc-st,.st-incerto .soc-st,.st-parziale .soc-st{color:var(--warn)}
  .soc-prova{font-family:var(--ft);font-size:9px;font-weight:800;letter-spacing:1px;padding:2px 6px;border-radius:5px;border:1px dashed var(--mut2);color:var(--mut2)}
  .soc-ct{font-weight:600;font-size:14px}
  .soc-cinfo a{color:var(--acc2)}
  .soc-cbtn{display:flex;gap:6px;flex-wrap:wrap;margin-top:4px}
  .soc-cbtn button{padding:6px 11px;font-size:12px}
  .soc-card.stretta{grid-template-columns:1fr;gap:6px;padding:8px}
  .soc-card.stretta .soc-cora{font-size:18px}
  .soc-card.stretta .soc-cimg img{width:34px}
  .soc-card.stretta .soc-ct{font-size:12px}
  .soc-ann summary{cursor:pointer;color:var(--mut2);font-size:13px;margin:14px 0 8px}
  .soc-storia-chip{font-family:var(--ft);font-size:9px;font-weight:800;letter-spacing:1px;padding:2px 6px;border-radius:5px;border:1px solid #6a3d8a;color:#d7a6ff}
  .soc-cimg img.st{aspect-ratio:9/16}
  .soc-pl{display:grid;grid-template-columns:auto 1fr;gap:10px 12px;align-items:start;padding:12px;border:1px solid var(--line);border-radius:12px;background:linear-gradient(180deg,var(--card2),var(--card));margin-bottom:10px}
  .soc-pl.off{opacity:.55}
  .soc-autob.on{color:var(--ok);border-color:#0f5a37}
  .soc-autob.off{color:var(--warn);border-color:#5a4a14}
  .soc-autoc{font-family:var(--ft);font-size:9px;font-weight:800;letter-spacing:.6px;padding:2px 6px;border-radius:5px;border:1px solid #2f5f86;color:#9fd3ff;white-space:nowrap}
  .soc-asw{display:flex;gap:12px;align-items:center;flex-wrap:wrap;padding:12px 14px;border-radius:12px;border:1px solid #5a4a14;background:#f4c43010}
  .soc-asw.on{border-color:#0f5a37;background:#17d97a10}
  .soc-asw b{font-family:var(--fd);font-style:italic;font-size:20px}
  .soc-asw.on b{color:var(--ok)} .soc-asw.off b{color:var(--warn)}
  .soc-asw button{margin-left:auto;min-height:44px}
  .soc-rg .soc-rgr{display:flex;gap:8px 14px;flex-wrap:wrap;align-items:center;font-size:12.5px}
  .soc-rg .soc-rgr label{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:0;text-transform:none;letter-spacing:normal;font-family:inherit;font-size:12.5px;font-weight:600;color:var(--mut2)}
  .soc-rg [hidden]{display:none!important}
  .soc-rg select,.soc-rg input{width:auto;max-width:100%}
  .soc-rg input[data-f=nome]{flex:1;min-width:150px;font-weight:700}
  .soc-rg input[data-f=grafiche]{width:120px;font-family:var(--ft);letter-spacing:.5px}
  .soc-rg input[type=number]{width:80px}
  .soc-giri{font-size:12px;color:var(--mut2);display:flex;flex-direction:column;gap:4px}
  .soc-pl .soc-cimg img{width:54px}
  .soc-pl textarea{width:100%;min-height:90px;font-size:12.5px}
  .soc-pl input[type=date],.soc-pl input[type=time]{width:auto;min-width:130px}
  .soc-pl .esito{font-size:12.5px}
  .soc-imp input,.soc-imp textarea{width:100%}
  @media (max-width:1100px){.soc-card.stretta{grid-template-columns:52px auto 1fr}}

  /* ===== C1: calendario ===== */
  .soc-leg{display:flex;gap:14px;flex-wrap:wrap;font-size:11.5px;color:var(--mut2);margin:6px 0 10px;align-items:center}
  .soc-leg span{display:inline-flex;gap:6px;align-items:center}
  .soc-leg i{width:11px;height:11px;border-radius:3px;display:inline-block}
  .soc-cal{display:grid;grid-template-columns:240px minmax(0,1fr);gap:14px;align-items:start}
  .soc-calmain{min-width:0;background:linear-gradient(180deg,var(--card2),var(--card));border:1px solid var(--line);border-radius:var(--r);padding:10px}
  .soc-vass{background:linear-gradient(180deg,var(--card2),var(--card));border:1px solid var(--line);border-radius:var(--r);padding:10px;position:sticky;top:78px;max-height:calc(100vh - 100px);overflow:auto}
  .soc-vass>summary{cursor:pointer;font-family:var(--ft);font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:var(--acc2);list-style:none}
  .soc-vass[open]>summary{display:none}
  .soc-vh{font-family:var(--ft);font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:var(--acc2);margin:0 0 8px}
  .soc-vt{display:flex;gap:6px;margin:8px 0}
  .soc-vcn{display:flex;align-items:center;justify-content:space-between;margin:8px 0 6px;font-family:var(--ft);font-size:12px;font-weight:700;letter-spacing:1px;text-transform:uppercase}
  .soc-vcn button{background:transparent;border:1px solid var(--line2);color:var(--txt);border-radius:8px;width:32px;height:30px;padding:0;cursor:pointer}
  .soc-vcn button:disabled{opacity:.3;cursor:default}
  .soc-vcg{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:2px;text-align:center}
  .soc-vcg .wd{font-size:9.5px;color:var(--mut);padding:2px 0;font-family:var(--ft)}
  .soc-cd{height:34px;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:12px;color:var(--mut);border-radius:8px;border:1px solid transparent;background:transparent;padding:0;font-family:var(--ft)}
  .soc-cd.has{color:var(--txt);font-weight:700;cursor:pointer;background:#ffffff08}
  .soc-cd.has:hover{border-color:var(--acc-mid)}
  .soc-cd.sel{border-color:var(--acc);background:var(--acc-soft)}
  .soc-cd.oggi{box-shadow:inset 0 0 0 1px var(--mut2)}
  .soc-cd .pt{display:flex;gap:3px;height:6px;margin-top:2px}
  .soc-cd .pt i{width:6px;height:6px;border-radius:50%;display:block}
  .soc-vsg{margin:8px 0;padding:8px;border:1px solid var(--line2);border-radius:10px}
  .soc-vsg .t{display:flex;gap:6px;align-items:center;flex-wrap:wrap;font-size:12px;margin-bottom:6px}
  .soc-vsg .b{display:flex;gap:6px;flex-wrap:wrap}
  .soc-vgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
  .soc-vth{border:1px solid var(--line2);border-radius:9px;overflow:hidden;background:var(--bg3);cursor:grab;touch-action:manipulation;position:relative}
  .soc-vth img{display:block;width:100%;aspect-ratio:4/5;object-fit:cover;pointer-events:none;-webkit-user-drag:none}
  .soc-vth.st img{aspect-ratio:9/16}
  .soc-vth .lb{font-size:10.5px;padding:4px 6px;line-height:1.2;color:var(--mut2)}
  .soc-vth .lb b{display:block;color:var(--txt);font-family:var(--ft);letter-spacing:.6px}
  .soc-vth:hover{border-color:var(--acc-mid)}
  .soc-vth.on{border-color:var(--acc);box-shadow:0 0 0 2px var(--acc)}
  .soc-vth .ord{position:absolute;top:6px;right:6px;min-width:24px;height:24px;border-radius:12px;background:var(--acc);color:#fff;font-family:var(--ft);font-weight:800;font-size:13px;display:flex;align-items:center;justify-content:center;padding:0 6px;z-index:2}
  .soc-fx{position:absolute;top:4px;left:4px;z-index:2;width:26px;height:26px;padding:0;border-radius:13px;background:#000a;color:#fff;border:0;font-size:13px;line-height:1;cursor:pointer}
  .soc-fx:hover{background:var(--acc)}
  .soc-fb{max-width:420px}
  .soc-fcw{display:flex;justify-content:center}
  .soc-fcanvas{touch-action:none;border:1px solid var(--line2);border-radius:8px;background:#000;cursor:grab;max-width:100%}
  .soc-frow{display:flex;gap:8px;align-items:center}.soc-frow input[type=range]{flex:1}
  .soc-fbtn{display:block;text-align:center;padding:14px;border:1px dashed var(--acc-mid);border-radius:10px;cursor:pointer}
  .soc-err{color:#ff6b6b}
  .soc-slot{background:var(--acc-soft);border:1px solid var(--acc-mid);border-radius:9px;padding:8px 10px;font-size:12.5px;margin-bottom:8px}
  .soc-toast{position:fixed;right:20px;bottom:20px;z-index:500;display:flex;gap:10px;align-items:center;padding:11px 14px;border-radius:11px;background:var(--card2);border:1px solid var(--line2);box-shadow:0 14px 40px #000a;font-size:13px;max-width:min(420px,calc(100vw - 32px))}
  .soc-toast[hidden]{display:none}
  .soc-toast.o{border-color:#0f5a37}.soc-toast.e{border-color:#7a2a2a;color:#ffb4b4}
  .soc-toast button{padding:5px 10px;font-size:12px}
  .soc-pcard{position:relative;background:var(--card);border:1px solid var(--line2);border-radius:var(--r);padding:18px 16px 16px;width:100%;max-width:720px;max-height:100%;overflow:auto}
  .soc-pcgr{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
  .soc-pcgr img{height:150px;width:auto;border-radius:8px;border:1px solid var(--line2);display:block}
  .soc-pcgr img.st{height:200px}
  /* tema FullCalendar sul tema dell'admin: le regole globali di table/th/td/button NON devono entrare */
  .soc-cal .fc{--fc-border-color:var(--line);--fc-page-bg-color:transparent;--fc-neutral-bg-color:#ffffff06;--fc-list-event-hover-bg-color:#ffffff0a;--fc-today-bg-color:#ff700012;--fc-now-indicator-color:#ff4d4d;--fc-event-border-color:transparent;font-family:var(--fb);font-size:13px;color:var(--txt)}
  .soc-cal .fc table{background:transparent;border:0;border-radius:0;overflow:visible;width:100%}
  .soc-cal .fc th,.soc-cal .fc td{padding:0;font-size:inherit;text-align:left;border-bottom:0;background:transparent;text-transform:none;letter-spacing:0;color:inherit}
  .soc-cal .fc th{font-weight:600}
  .soc-cal .fc tr:hover td,.soc-cal .fc tr:hover th{background:transparent}
  .soc-cal .fc .fc-scrollgrid,.soc-cal .fc .fc-scrollgrid td,.soc-cal .fc .fc-scrollgrid th{border-color:var(--line)}
  .soc-cal .fc th,.soc-cal .fc td{border-color:var(--line)}
  .soc-cal .fc .fc-timegrid-slot,.soc-cal .fc .fc-timegrid-slot-label{height:38px}
  .soc-cal .fc .fc-timegrid-slot{border-bottom:1px solid var(--line)}
  .soc-cal .fc .fc-timegrid-slot-lane[data-time$=":00:00"],.soc-cal .fc .fc-timegrid-slot-label[data-time$=":00:00"]{border-top:1px solid #35496e}
  .soc-cal .fc .fc-timegrid-slot-lane[data-time$=":30:00"],.soc-cal .fc .fc-timegrid-slot-label[data-time$=":30:00"]{border-top:1px dashed #1f2d46}
  .soc-cal .fc .fc-timegrid-slot-label[data-time$=":00:00"] .fc-timegrid-slot-label-cushion{font-size:12px;font-weight:800;color:var(--txt)}
  .soc-cal .fc .fc-timegrid-slot-label[data-time$=":30:00"] .fc-timegrid-slot-label-cushion{font-size:10px;font-weight:500;opacity:.6}
  .soc-cal .fc .soc-lane-hl{background:#ff700018}
  .soc-hora{position:fixed;z-index:450;pointer-events:none;background:var(--card2);border:1px solid var(--acc-mid);color:#fff;border-radius:8px;padding:4px 9px;font-family:var(--ft);font-size:12px;font-weight:700;letter-spacing:.4px;box-shadow:0 8px 24px #000a;white-space:nowrap}
  .soc-hora[hidden]{display:none}
  .soc-hora.no{border-color:#7a2a2a;color:#ffb4b4}
  .soc-cal .fc .fc-col-header-cell-cushion,.soc-cal .fc .fc-timegrid-slot-label-cushion{font-family:var(--ft);font-size:10.5px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:var(--mut2);padding:6px 4px}
  .soc-cal .fc .fc-timegrid-slot-label-cushion{font-size:10px;font-weight:600}
  .soc-cal .fc .fc-day-today .fc-col-header-cell-cushion{color:var(--acc2)}
  .soc-cal .fc .fc-toolbar{margin-bottom:10px;gap:8px;flex-wrap:wrap}
  .soc-cal .fc .fc-toolbar-title{font-family:var(--fd);font-weight:800;font-style:italic;font-size:20px;letter-spacing:.3px;text-transform:capitalize}
  .soc-cal .fc .fc-button{background:var(--card2);border:1px solid var(--line2);color:var(--txt);border-radius:9px;padding:7px 12px;font-weight:700;font-size:12px;text-transform:capitalize;box-shadow:none;filter:none}
  .soc-cal .fc .fc-button:hover{border-color:var(--acc-mid);background:#16223a}
  .soc-cal .fc .fc-button:disabled{opacity:.45}
  .soc-cal .fc .fc-button:focus{box-shadow:0 0 0 3px var(--acc-soft)}
  .soc-cal .fc .fc-button-group>.fc-button{border-radius:0}
  .soc-cal .fc .fc-button-group>.fc-button:first-child{border-radius:9px 0 0 9px}
  .soc-cal .fc .fc-button-group>.fc-button:last-child{border-radius:0 9px 9px 0}
  .soc-cal .fc .fc-daygrid-day-number{font-size:12px;color:var(--mut2);padding:4px 6px}
  .soc-cal .fc .fc-day-other .fc-daygrid-day-number{opacity:.4}
  .soc-cal .fc .fc-daygrid-more-link{font-size:11px;color:var(--acc2);font-weight:700}
  .soc-cal .fc .fc-popover{background:var(--card);border-color:var(--line2)}
  .soc-cal .fc .fc-icon{font-family:var(--fb)!important}
  .soc-cal .fc .fc-icon-x:before{content:'✕'!important;font-size:13px}
  .soc-cal .fc .fc-popover-header{background:var(--bg3);padding:6px 8px}
  .soc-cal .fc .fc-event{cursor:pointer;border-radius:7px;border:0}
  .soc-cal .fc .fc-event.fc-event-draggable{cursor:grab}
  .soc-cal .fc .fc-bg-event.soc-fascia{opacity:1;display:flex;flex-direction:column;justify-content:flex-end;border-radius:6px}
  .soc-fl{font-family:var(--ft);font-size:9.5px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:var(--mut2);padding:3px 5px}
  .soc-ev{display:flex;gap:6px;overflow:hidden;height:100%;padding:3px 5px;font-size:11px;line-height:1.25;align-items:flex-start}
  .soc-ev img{height:100%;max-height:60px;width:auto;border-radius:4px;flex:none;object-fit:cover}
  .soc-ev .t{min-width:0;overflow:hidden}
  .soc-ev .sto{font-family:var(--ft);font-size:8.5px;font-weight:800;letter-spacing:.8px;padding:1px 4px;border-radius:4px;border:1px solid #6a3d8a;color:#d7a6ff}
  .soc-ev.m{display:block;white-space:nowrap;text-overflow:ellipsis;overflow:hidden;padding:1px 4px}
  .soc-cal .fc .soc-e{background:#6cc6ff26;border-left:3px solid #6cc6ff;color:var(--txt)}
  .soc-cal .fc .soc-e-ok{background:#17d97a22;border-left-color:var(--ok)}
  .soc-cal .fc .soc-e-warn{background:#f4c43026;border-left-color:var(--warn)}
  .soc-cal .fc .soc-e-storia{border-left-color:#d7a6ff}
  .soc-cal .fc .soc-e-prom{background:#ff6fae22;border-left-color:#ff6fae}
  .soc-cal .fc .soc-e-prom-fatto{background:#17d97a22;border-left-color:var(--ok)}
  .soc-cal .fc .soc-e-prom-errore{background:#f4c43026;border-left-color:var(--warn)}
  .soc-prom{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:baseline;width:100%;text-align:left;margin:0 0 6px;padding:11px 12px;min-height:44px;background:var(--card);border:1px solid var(--line2);border-left:3px solid #ff6fae;border-radius:10px;color:var(--txt);cursor:pointer;font-size:13px}
  .soc-prom b{font-family:var(--ft);font-size:12px;letter-spacing:.6px}
  .soc-prom em{font-style:normal;color:var(--mut2);font-size:12px;margin-left:auto}
  .soc-prom.st-fatto{border-left-color:var(--ok)}
  .soc-prom.st-errore{border-left-color:var(--warn)}
  @media (max-width:820px){ #socPromNew,#socPf button,#socPf input,#socPf select,#socPm button,#socPm input{min-height:44px} }   /* C5: tasti da pollice */
  .soc-cal .fc .soc-e-prova{border-left-style:dashed;opacity:.85}
  .soc-cal .fc .soc-e-mov{outline:1px dashed var(--acc2)}
  .soc-cal .fc .fc-event-mirror{opacity:.8;box-shadow:0 8px 24px #000a}
  .soc-cal .fc .fc-list{border-color:var(--line)}
  @media (max-width:820px){
    .soc-cal{grid-template-columns:1fr}
    .soc-vass{position:static;max-height:none}
    .soc-vass[open]>summary{display:block;margin-bottom:8px}
    .soc-vgrid{grid-template-columns:repeat(3,minmax(0,1fr))}
    .soc-toast{right:12px;left:12px;bottom:76px;max-width:none}
    .soc-cal .fc .fc-toolbar-title{font-size:16px}
    .soc-pcgr img{height:110px}
  }
  @media (max-width:980px){.soc-grid{grid-template-columns:repeat(4,1fr)}}
  @media (max-width:760px){
    .soc-split{grid-template-columns:1fr}.soc-list{display:none}.soc-chips-tel{display:flex}
    .soc-grid{grid-template-columns:repeat(3,1fr);gap:8px}
    .soc-ov{padding:0;align-items:stretch}
    .soc-det{display:flex;flex-direction:column;border-radius:0;max-width:none;max-height:none;height:100%;overflow:auto}
    .soc-det .img{padding:10px}.soc-det .img img{max-height:none;width:100%}
    .soc-det .side,.soc-det > .side{overflow:visible;max-height:none}
    .soc-cap{flex:none}
    .soc-btns{position:sticky;bottom:0;background:var(--card);padding:10px 0}
    .soc-card{grid-template-columns:52px 1fr}.soc-card .soc-cimg{grid-column:2}.soc-card .soc-cinfo{grid-column:1 / -1}
    .soc-card.stretta{grid-template-columns:52px 1fr}
  }`;
  document.head.appendChild(s);
}
async function renderSocial(ricarica){
  socialCss(); socialCalSmonta();
  if(!SOCIAL.codaModo) SOCIAL.codaModo=window.innerWidth<=820?"lista":"settimana";   // C1: sul telefono parte la Lista, sul PC la settimana
  if(!SOCIAL.cfg) await socialCfg();
  const c=document.getElementById("content");
  if(ricarica||!SOCIAL.indice){
    c.innerHTML=`<div class="muted">Caricamento grafiche da GitHub…</div>`;
    try{ SOCIAL.indice=await socialJson("indice.json"); SOCIAL.man={}; SOCIAL.scelta=null; SOCIAL.errore=null; }
    catch(e){ SOCIAL.indice=null; SOCIAL.errore=e.message; }
  }
  if(SOCIAL.vista==="clip"){   // C4: le clip non dipendono dalle grafiche di dhn-social
    c.innerHTML=`<div style="display:flex;align-items:flex-end;gap:12px;flex-wrap:wrap"><div><div class="soc-h">Social</div>
      <div class="small">Le clip orizzontali e verticali delle gare: guardale, programmale come Reel, postale su TikTok e YouTube.</div></div></div>
      <div class="soc-tabs"><button class="soc-tab" data-vista="coda">🗓 Calendario</button><button class="soc-tab" data-vista="grafiche">🖼 Libreria</button><button class="soc-tab on" data-vista="clip">🎬 Clip</button></div><div id="socClip"></div>`;
    c.querySelectorAll("[data-vista]").forEach(b=>b.onclick=()=>{ SOCIAL.vista=b.dataset.vista; renderSocial(); });
    return renderClip(document.getElementById("socClip"),{applicaFissi:socialApplicaFissi,funzione:socialFunzione,toast:socialToast,
      romaParti:socialRomaParti,romaMs:socialRomaMs,giornoInput:socialGiornoInput,oraInput:socialOraInput,leggiQuando:socialLeggiQuando,
      aggiorna:()=>{ SOCIAL.coda=null; }});
  }
  if(!SOCIAL.indice&&SOCIAL.vista!=="coda"){   // il Calendario non dipende da GitHub: funziona anche senza le grafiche
    c.innerHTML=`<div class="soc-h">Social</div><div class="msg e">⚠ Grafiche non caricate da GitHub Pages: ${esc(SOCIAL.errore)}.
      <br>Se dice «Failed to fetch», il sito non ammette ancora fedecacciaf1.github.io (sito/_headers).</div>
      <button class="sec" id="socRetry">Riprova</button>`;
    document.getElementById("socRetry").onclick=()=>renderSocial(true); return;
  }
  const tabs=`<div class="soc-tabs"><button class="soc-tab ${SOCIAL.vista==="coda"?"on":""}" data-vista="coda">🗓 Calendario</button><button class="soc-tab ${SOCIAL.vista==="grafiche"?"on":""}" data-vista="grafiche">🖼 Libreria</button><button class="soc-tab ${SOCIAL.vista==="clip"?"on":""}" data-vista="clip">🎬 Clip</button></div>`;
  const legaTabs=()=>c.querySelectorAll("[data-vista]").forEach(b=>b.onclick=()=>{ SOCIAL.vista=b.dataset.vista; renderSocial(); });
  if(SOCIAL.vista==="coda"){
    c.innerHTML=`<div style="display:flex;align-items:flex-end;gap:12px;flex-wrap:wrap">
        <div><div class="soc-h">Social</div>
        <div class="small">Cosa esce, quando, chi l'ha messo. Trascina un post «in coda» per spostarlo, o una grafica dal vassoio per programmarla.</div></div>
        <span style="margin-left:auto;display:flex;gap:8px;flex-wrap:wrap">${socialAutoBtn()}<button class="ghost" id="socFotoTop" title="Carica una tua foto: ritaglio e vassoio">📷 Carica foto</button><button class="ghost" id="socImp" title="Hashtag e firma in fondo a ogni didascalia">⚙ Hashtag e firma</button>
        <button class="ghost" id="socRic" title="Rilegge la coda e le serate">↻ Aggiorna</button></span></div>
      ${tabs}
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:14px 0 4px">
        ${[["settimana",window.innerWidth<=820?"3 giorni":"Settimana"],["mese","Mese"],["lista","Lista"]].map(([k,t])=>`<button class="soc-chip ${SOCIAL.codaModo===k?"on":""}" data-modo="${k}">${t}</button>`).join("")}
        <span style="margin-left:auto" class="small">Ore di Roma · le uscite le fa il database, anche a pannello chiuso.</span></div>
      <div id="socCoda"></div>`;
    legaTabs();
    document.getElementById("socImp").onclick=()=>socialImpostazioni();
    document.getElementById("socFotoTop").onclick=socialFotoCarica;
    document.getElementById("socAuto").onclick=()=>socialAuto();
    document.getElementById("socRic").onclick=()=>socialCoda(false,true);
    c.querySelectorAll("[data-modo]").forEach(b=>b.onclick=()=>{ SOCIAL.codaModo=b.dataset.modo; c.querySelectorAll("[data-modo]").forEach(x=>x.classList.toggle("on",x===b)); socialCodaDisegna(); });
    return socialCoda();
  }
  const tutte=(SOCIAL.indice.gare||[]).filter(g=>g.stagione_id===season);
  const cats=[...new Set(tutte.map(g=>g.categoria))];
  if(SOCIAL.cat!=="tutte"&&!cats.includes(SOCIAL.cat)) SOCIAL.cat="tutte";
  const gare=tutte.filter(g=>SOCIAL.cat==="tutte"||g.categoria===SOCIAL.cat);
  if(!gare.find(g=>g.gara_id===SOCIAL.gara)) SOCIAL.gara=gare[0]?.gara_id??null;
  const g=gare.find(x=>x.gara_id===SOCIAL.gara);
  c.innerHTML=`<div style="display:flex;align-items:flex-end;gap:12px;flex-wrap:wrap">
      <div><div class="soc-h">Social</div>
      <div class="small">Grafiche pronte per ogni gara pubblicata — e la POLE appena la DG pubblica la qualifica. Tocca un'immagine per aprirla, scaricarla o copiare la didascalia.</div></div>
      <span style="margin-left:auto;display:flex;gap:8px"><button class="ghost" id="socImp" title="Hashtag e firma in fondo a ogni didascalia">⚙ Hashtag e firma</button>
      <button class="ghost" id="socRic" title="Rilegge l'elenco da GitHub">↻ Aggiorna elenco</button></span></div>
    ${tabs}
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:14px 0 16px">
      ${["tutte",...cats].map(k=>`<button class="soc-chip ${SOCIAL.cat===k?"on":""}" data-cat="${esc(k)}">${k==="tutte"?"Tutte":esc(k)}</button>`).join("")}
      <span style="margin-left:auto" class="small">Le immagini arrivano da GitHub, non dal database.</span></div>
    ${!gare.length?`<div class="muted">Nessuna gara con grafiche per questa stagione${SOCIAL.cat!=="tutte"?" e categoria":""}. Le grafiche si fanno da sole quando Direzione Gara pubblica.</div>`:`
    <div class="soc-chips-tel">${gare.map(x=>`<button class="soc-chip ${x.gara_id===SOCIAL.gara?"on":""}" data-gara="${x.gara_id}">${esc(x.categoria)} · ${esc(x.gp_nome)} R${x.round??"?"}${socialEtic(x)}</button>`).join("")}</div>
    <div class="soc-split">
      <div class="soc-list">${gare.map(x=>`<div class="soc-gi ${x.gara_id===SOCIAL.gara?"on":""}" data-gara="${x.gara_id}">
        <div style="display:flex;gap:8px;align-items:center;margin-bottom:6px;flex-wrap:wrap"><span class="soc-cat ${socialCatK(x.categoria)}">${esc(x.categoria)}</span>${socialBollo(x.stato)}</div>
        <div class="soc-gt">${esc(x.gp_nome)} · R${x.round??"?"}${socialSola(x)?` · <span style="color:var(--acc)">${SOC_SOLE[x.modo].nome}</span>`:""}</div><div class="soc-meta">${socialData(x.data_gara)} · ${socialSola(x)?SOC_SOLE[x.modo].pronta+" · ":""}${x.immagini} grafiche</div></div>`).join("")}</div>
      <div id="socGara"><div class="muted">Caricamento…</div></div>
    </div>`}`;
  document.getElementById("socRic").onclick=()=>renderSocial(true);
  document.getElementById("socImp").onclick=()=>socialImpostazioni();
  legaTabs();
  c.querySelectorAll("[data-cat]").forEach(b=>b.onclick=()=>{SOCIAL.cat=b.dataset.cat;renderSocial();});
  c.querySelectorAll("[data-gara]").forEach(b=>b.onclick=()=>{SOCIAL.gara=+b.dataset.gara;renderSocial();});
  if(g) socialGara(g);
}
async function socialGara(g){
  const box=document.getElementById("socGara"); if(!box) return;
  let m=SOCIAL.man[g.gara_id];
  if(!m){
    try{ m=SOCIAL.man[g.gara_id]=await socialJson(`${g.cartella}manifesto.json`); }
    catch(e){ box.innerHTML=`<div class="msg e">⚠ Manifesto della gara ${g.gara_id} non caricato: ${esc(e.message)}</div>`; return; }
  }
  if(SOCIAL.gara!==g.gara_id) return;   // nel frattempo si e' cliccato un'altra gara
  const voci=m.voci||[];
  box.innerHTML=`<div class="soc-head"><span class="soc-cat ${socialCatK(m.categoria)}">${esc(m.categoria)}</span>
      <span class="soc-gt" style="font-size:22px">${esc(m.gp_nome)}${m.gara_id===FOTO_GARA?"":" · Round "+(m.round??"?")}${socialEtic(m)}</span>${socialBollo(m.stato)}
      <span style="margin-left:auto;display:flex;gap:8px;flex-wrap:wrap">
        <button id="socPiano" style="padding:7px 11px;font-size:12px" title="Propone i post della settimana agli orari di serie: esce solo quello che confermi">🗓 Proponi il piano</button>
        <button class="sec" id="socCar" style="padding:7px 11px;font-size:12px" title="Scegli fino a 10 grafiche per un carosello">${SOCIAL.scelta?"✕ Esci dalla scelta":"☐ Scegli più grafiche"}</button>
        <button class="sec" id="socZip" style="padding:7px 11px;font-size:12px">⬇ Scarica tutte</button>
        <button class="ghost" id="socRifai" style="padding:7px 11px;font-size:12px" title="Rifà le grafiche di questa gara dai dati di adesso">↻ Rifai grafiche</button></span></div>
    <div class="soc-meta" style="margin:-4px 0 12px">Grafiche del ${new Date(m.generato).toLocaleString("it-IT",{timeZone:"Europe/Rome",day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})}${(m.saltate||[]).length?` · ${m.saltate.length} non fatte (dati mancanti)`:""}</div>
    <div id="socMsg" class="msg" style="margin:0 0 10px;min-height:0"></div>
    ${voci.length?`<div class="soc-grid">${voci.map((v,i)=>`<div class="soc-th" data-i="${i}">
      <img loading="lazy" src="${socialImg(g,m,v,true)}" alt="${esc(v.titolo||v.codice)}">
      ${v.didascalia_origine!=="generata dai dati"?`<span class="warn" title="Didascalia da completare">✎ testo</span>`:""}
      <div class="lb"><b>${esc(v.codice)}</b>${esc(v.titolo||"")}</div></div>`).join("")}</div>`
      :`<div class="muted">Nessuna grafica prodotta per questa gara.</div>`}
    <div class="soc-bar" id="socBar" hidden></div>`;
  box.querySelectorAll(".soc-th").forEach(t=>t.onclick=()=>{
    if(!SOCIAL.scelta) return socialDettaglio(g,m,+t.dataset.i);
    const f=voci[+t.dataset.i]?.file; if(!f) return;
    socialSelToggle(g.gara_id,f);
    socialSceltaAgg(g);
  });
  document.getElementById("socCar").onclick=()=>{ SOCIAL.scelta=SOCIAL.scelta?null:[]; document.getElementById("socCar").textContent=SOCIAL.scelta?"✕ Esci dalla scelta":"☐ Scegli più grafiche";
    socialMsg(SOCIAL.scelta?"Tocca le grafiche nell'ordine in cui devono uscire (massimo 10). Puoi cambiare gara e continuare: il carosello può mescolare ÉLITE, ROOKIE e le tue foto.":""); socialSceltaAgg(g); };
  socialSceltaAgg(g);
  socialPost(g.gara_id).then(()=>{ if(SOCIAL.gara===g.gara_id) socialSegnaUscite(g); });
  document.getElementById("socZip").onclick=()=>socialZip(g,m);
  document.getElementById("socPiano").onclick=()=>socialPiano(g,m);
  document.getElementById("socRifai").onclick=()=>socialRifai(g);
}
function socialMsg(t,ok){ const e=document.getElementById("socMsg"); if(!e) return; e.innerHTML=t; e.className="msg "+(ok===true?"o":ok===false?"e":""); e.style.minHeight=t?"18px":"0"; }
function socialNomeFile(m,v){ return `DHN_${m.categoria}_${m.gp_nome}_R${m.round??""}_${v.file}`.replace(/[^\w.\-À-ÿ]+/g,"_"); }
async function socialBlob(url){ const r=await fetch(url); if(!r.ok) throw new Error(`HTTP ${r.status}`); return r.blob(); }
function socialSalva(blob,nome){ const u=URL.createObjectURL(blob); const a=document.createElement("a"); a.href=u; a.download=nome; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(u),4000); }
/* ---- FASE 3 (27/09/2026): «Pubblica ora» su Instagram / Facebook ----------
   - La pubblicazione la fa la Edge Function `social` (token Meta nei segreti
     Supabase, mai nel browser). Qui si manda SOLO: gara, nome file, versione
     delle grafiche vista, didascalia, piattaforme, e una CHIAVE per clic.
   - La chiave resta la stessa se la rete cade a metà: premere di nuovo non fa
     un secondo post (la funzione riconosce la chiave e restituisce il primo).
   - «A chi va» si legge dalla funzione (azione stato) una volta per sessione:
     la scheda dice sempre su quale Pagina / Instagram si sta pubblicando.
   - I post già fatti si leggono da post_social (poche righe, una volta per gara). */
async function socialFunzione(corpo){
  const {data,error}=await sb.functions.invoke("social",{body:corpo});
  if(error){
    let msg=error.message, ctx=null;
    try{ ctx=await error.context.json(); if(ctx&&ctx.errore) msg=ctx.errore; }catch(_){}
    const e=new Error(msg);
    // FunctionsHttpError = la funzione ha risposto (context è la Response); Fetch/Relay = non si sa se è arrivata
    e.rete=error.name==="FunctionsFetchError"||error.name==="FunctionsRelayError";
    e.http=e.rete?0:(error.context?.status??0); e.dati=ctx; throw e;
  }
  return data;
}
async function socialMeta(forza){
  if(SOCIAL.meta&&!forza) return SOCIAL.meta;
  try{ SOCIAL.meta=await socialFunzione({azione:"stato"}); }
  catch(e){ SOCIAL.meta={collegato:false,motivo:e.message}; }
  return SOCIAL.meta;
}
async function socialPost(gara,forza){
  SOCIAL.post=SOCIAL.post||{};
  if(SOCIAL.post[gara]&&!forza) return SOCIAL.post[gara];
  const cols="id,creato_il,creato_da_email,gara_id,immagini,piattaforme,stato,ig_permalink,fb_permalink,errore,versione_grafica,programmato_per,prova,formato,regola";
  /* 17/10: anche i caroselli MISTI che contengono una grafica di questa gara (immagini[].gara) */
  const [r1,r2]=await Promise.all([
    sb.from("post_social").select(cols).eq("gara_id",gara).order("creato_il",{ascending:false}),
    sb.from("post_social").select(cols).contains("immagini",[{gara}]).order("creato_il",{ascending:false})]);
  const error=r1.error;   // la seconda ricerca (solo caroselli misti) può mancare senza rompere la prima
  const viste=new Set(); const data=[...(r1.data||[]),...(r2.error?[]:(r2.data||[]))].filter(p=>!viste.has(p.id)&&viste.add(p.id)).sort((a,b)=>String(b.creato_il).localeCompare(String(a.creato_il)));
  SOCIAL.post[gara]=error?[]:data;
  return SOCIAL.post[gara];
}
const socialPostDi=(gara,file,fmt)=>(SOCIAL.post?.[gara]||[]).filter(p=>(p.immagini||[]).some(x=>x.file===file&&Number(x.gara??p.gara_id)===Number(gara))&&(!fmt||socialFmt(p)===fmt));
const socialMisto=p=>new Set((p?.immagini||[]).map(x=>Number(x.gara??p.gara_id))).size>1;
const socialQuando=iso=>new Date(iso).toLocaleString("it-IT",{timeZone:"Europe/Rome",day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"});
function socialConta(t){
  const car=[...t].length, hash=(t.match(/(^|\s)#[^\s#]+/g)||[]).length;
  const ok=car<=2200&&hash<=30&&t.trim().length>0;
  return {ok,testo:`${car}/2200 caratteri · ${hash}/30 hashtag`};
}
function socialStoriaHtml(lista){
  if(!lista.length) return "";
  const et={pubblicato:"✔ uscita",parziale:"◐ uscita in parte",errore:"✗ non uscita",incerto:"? da verificare",in_invio:"… in invio",in_attesa:"🗓 in coda per",annullato:"annullata",da_ricontrollare:"⚠ ferma"};
  return `<div class="soc-storia">${lista.map(p=>`<div><b>${et[p.stato]||esc(p.stato)}</b>${socialFmt(p)==="storia"?" · <b>storia</b>":""}${p.prova?" (prova)":""} ${p.stato==="in_attesa"&&p.programmato_per?socialQuando(p.programmato_per):socialQuando(p.creato_il)}${(p.immagini||[]).length>1?` · carosello di ${p.immagini.length}`:""} · ${esc(p.creato_da_email||"")}
    ${p.ig_permalink?` · <a href="${esc(p.ig_permalink)}" target="_blank" rel="noopener">Instagram</a>`:""}${p.fb_permalink?` · <a href="${esc(p.fb_permalink)}" target="_blank" rel="noopener">Facebook</a>`:""}
    ${p.errore?`<div class="soc-err">${esc(p.errore)}</div>`:""}</div>`).join("")}</div>`;
}
function socialDettaglio(g,m,i){
  const voci=m.voci||[]; if(!voci.length) return;
  i=(i+voci.length)%voci.length; SOCIAL.voce=i;
  const v=voci[i];
  document.getElementById("socOv")?.remove();
  const ov=document.createElement("div"); ov.className="soc-ov"; ov.id="socOv";
  const igok=v.instagram?.ok&&v.facebook?.ok;
  const probl=[...new Set([...(v.instagram?.problemi||[]),...(v.facebook?.problemi||[])])];
  ov.innerHTML=`<div class="soc-det">
    <div class="img"><img id="socImg" src="${socialImg(g,m,v,false)}" alt="${esc(v.titolo||v.codice)}">
      <button class="soc-arr" id="socPrev" style="left:18px" title="Precedente (←)">‹</button><button class="soc-arr" id="socNext" style="right:18px" title="Successiva (→)">›</button></div>
    <div class="side">
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span class="soc-cat ${socialCatK(m.categoria)}">${esc(m.categoria)}</span>
        <span class="soc-gt">${esc(m.gp_nome)}${m.gara_id===FOTO_GARA?"":" · R"+(m.round??"?")}</span>${socialBollo(m.stato)}<button class="soc-x" id="socX" title="Chiudi (Esc)">✕</button></div>
      <div style="font-family:var(--fd);font-weight:800;font-style:italic;font-size:22px"><span style="color:var(--acc2)">${esc(v.codice)}</span> ${esc(v.titolo||"")}</div>
      <div class="soc-meta" id="socMisure">${v.larghezza}×${v.altezza} · JPEG · ${igok?`<span style="color:var(--ok)">✔ pronta per Instagram e Facebook</span>`:`<span style="color:var(--warn)">⚠ ${esc(probl.join(", ")||"da controllare")}</span>`}</div>
      <div class="soc-fmt" style="display:flex;gap:14px;flex-wrap:wrap;align-items:center">
        <label class="soc-ck"><input type="radio" name="socFmt" value="post" checked> Post</label>
        <label class="soc-ck" ${v.storia?"":`style="opacity:.5" title="Questa resa non ha la storia: premi «Rifai grafiche»"`}><input type="radio" name="socFmt" value="storia" ${v.storia?"":"disabled"}> Storia 9:16</label>
        ${v.storia?"":`<span class="soc-meta">storia non ancora fatta: «↻ Rifai grafiche»</span>`}</div>
      <div id="socTesto">
      <div class="small" style="margin-top:4px">${v.didascalia_origine==="generata dai dati"?"Didascalia (scritta dai dati — puoi modificarla)":`<span style="color:var(--warn)">Didascalia da completare</span> — c'è solo titolo, GP e categoria`}</div>
      <textarea class="soc-cap" id="socCap" spellcheck="true" style="margin-top:6px">${esc(socialApplicaFissi(v.didascalia||""))}</textarea>
      <div class="soc-meta" id="socConta"></div></div>
      <div id="socStoriaNota" class="soc-acc" hidden>La storia esce <b>senza testo</b> (Instagram non lo permette da qui), <b>sparisce dopo 24 ore</b> e non si può programmare in carosello. Il sito è scritto nella cornice. Stessa storia anche sulla Pagina Facebook.</div>
      <div class="soc-btns"><button class="sec" style="flex:1" id="socDl">⬇ Scarica</button><button class="sec" style="flex:1" id="socCp">⧉ Copia didascalia</button></div>
      <div class="soc-pub">
        <div class="soc-pub-h">Pubblica</div>
        <div class="soc-acc" id="socAcc">Controllo il collegamento con Meta…</div>
        <div style="display:flex;gap:14px;flex-wrap:wrap;margin:6px 0 8px">
          <label class="soc-ck"><input type="checkbox" id="socIg" checked> Instagram</label>
          <label class="soc-ck"><input type="checkbox" id="socFb" checked> Facebook</label></div>
        <div id="socLinkBox">${socialLinkHtml()}</div>
        ${socialQuandoHtml("socQ")}
        <button id="socPub" style="width:100%;margin-top:10px" disabled>Pubblica ora</button>
        <div id="socStoria"></div>
      </div>
      <div class="small" id="socDetMsg">${i+1} di ${voci.length}</div>
    </div></div>`;
  document.body.appendChild(ov);
  const $=id=>document.getElementById(id);
  const chiudi=()=>{ ov.remove(); document.removeEventListener("keydown",tasti); socialDopoOv(); };
  const vai=d=>{ document.removeEventListener("keydown",tasti); socialDettaglio(g,m,i+d); };
  const tasti=e=>{ if(e.target?.id==="socCap"||e.target?.tagName==="INPUT") return; if(e.key==="Escape")chiudi(); else if(e.key==="ArrowLeft")vai(-1); else if(e.key==="ArrowRight")vai(1); };
  document.addEventListener("keydown",tasti);
  ov.onclick=e=>{ if(e.target===ov) chiudi(); };
  $("socX").onclick=chiudi; $("socPrev").onclick=()=>vai(-1); $("socNext").onclick=()=>vai(1);
  const dm=t=>$("socDetMsg").textContent=t;
  const cap=$("socCap");
  const aggConta=()=>{ const c=socialContaFinale(cap.value); $("socConta").innerHTML=c.ok?c.testo:`<span style="color:var(--bad,#ff5a5a)">⚠ ${c.testo}</span>`; return c.ok; };
  cap.oninput=aggConta; aggConta();
  const fmt=()=>document.querySelector('input[name="socFmt"]:checked')?.value||"post";
  $("socDl").onclick=async()=>{
    const st=fmt()==="storia", nome=st?socialNomeFile(m,v).replace(/\.jpg$/i,"_storia.jpg"):socialNomeFile(m,v);
    try{ socialSalva(await socialBlob(st?socialImgStoria(g,m,v,false):socialImg(g,m,v,false)),nome); dm("Scaricata: "+nome); }
    catch(e){ dm("⚠ Download non riuscito ("+e.message+"): tieni premuto sull'immagine e «Salva»."); }
  };
  $("socCp").onclick=async()=>{
    const t=cap.value;
    try{ await navigator.clipboard.writeText(t); dm("Didascalia copiata ("+[...t].length+" caratteri)."); }
    catch(e){ cap.select(); dm("Copia automatica bloccata dal browser: il testo è selezionato, premi Copia."); }
  };

  /* --- Pubblica ora --- */
  let chiave=null;             // una per tentativo; sopravvive a una rete che cade
  let quando=null;
  const storia=()=>{ if($("socStoria")) $("socStoria").innerHTML=socialStoriaHtml(socialPostDi(g.gara_id,v.file)); };
  const pronto=()=>{
    const meta=SOCIAL.meta; const b=$("socPub"); if(!b) return;
    const ig=$("socIg").checked, fb=$("socFb").checked, st=fmt()==="storia";
    const q=quando?quando():{ora:true};
    if(!b.dataset.lavora) b.textContent=st?(q.ora?"Pubblica la storia ora":"Programma la storia"):(q.ora?"Pubblica ora":"Programma");
    b.disabled=!!b.dataset.lavora||!(meta?.collegato&&(ig||fb)&&(st||aggConta())&&(!ig||meta.account?.ig_id)&&!q.errore);
  };
  document.querySelectorAll('input[name="socFmt"]').forEach(r=>r.onchange=()=>{
    const st=fmt()==="storia"; chiave=null;
    $("socImg").src=st?socialImgStoria(g,m,v,false):socialImg(g,m,v,false);
    $("socTesto").hidden=st; $("socStoriaNota").hidden=!st; $("socLinkBox").hidden=st; $("socCp").disabled=st;
    if(!$("socMisure").dataset.post) $("socMisure").dataset.post=$("socMisure").innerHTML;
    $("socMisure").innerHTML=st?`${v.storia.larghezza}×${v.storia.altezza} · JPEG · storia a cornice: il post intero dentro la zona che l'app non copre`:$("socMisure").dataset.post;
    pronto();
  });
  quando=socialQuandoWire("socQ",()=>{ chiave=null; pronto(); });
  if(SOCIAL.formatoPre==="storia"&&v.storia){ const rs=document.querySelector('input[name="socFmt"][value="storia"]'); if(rs&&!rs.disabled){ rs.checked=true; rs.onchange(); } }   // C1: dal vassoio «Storie»
  $("socIg").onchange=pronto; $("socFb").onchange=pronto; cap.addEventListener("input",pronto); $("socLink").onchange=()=>{ chiave=null; pronto(); };
  socialPost(g.gara_id).then(storia);
  socialMeta().then(meta=>{
    const a=$("socAcc"); if(!a) return;
    if(!meta.collegato){ a.innerHTML=`<span style="color:var(--warn)">⚠ ${esc(meta.motivo||"Meta non collegato")}</span>`; }
    else{
      const x=meta.account;
      a.innerHTML=`Va su: <b>${x.ig_username?"@"+esc(x.ig_username):"—"}</b> (Instagram) · <b>${esc(x.pagina)}</b> (Pagina Facebook)`
        +(meta.limite?` · ${meta.limite.usati}/${meta.limite.totale} post IG nelle 24 h`:"")
        +(meta.avviso?`<div style="color:var(--warn)">⚠ ${esc(meta.avviso)}</div>`:"")+socialBioAvviso(meta);
      if(!x.ig_id){ $("socIg").checked=false; $("socIg").disabled=true; }
    }
    pronto();
  });
  $("socPub").onclick=async()=>{
    const meta=SOCIAL.meta, x=meta?.account||{};
    const piattaforme=[...($("socIg").checked?["instagram"]:[]),...($("socFb").checked?["facebook"]:[])];
    const q=quando(); if(q.errore) return;
    const st=fmt()==="storia";
    const gia=socialPostDi(g.gara_id,v.file,st?"storia":"post").filter(p=>["pubblicato","parziale","incerto","in_invio","in_attesa"].includes(p.stato));
    const dove=piattaforme.map(p=>p==="instagram"?`Instagram @${x.ig_username}`:`Facebook «${x.pagina}»`).join(" e ");
    const minima=!st&&v.didascalia_origine!=="generata dai dati"&&cap.value.trim()===socialApplicaFissi(v.didascalia||"").trim();
    if(!confirm(socialTestoConferma(q,dove,st?`la STORIA «${v.codice} ${v.titolo||""}» (senza testo, dura 24 ore)`:`«${v.codice} ${v.titolo||""}»`,m,gia,minima))) return;
    const b=$("socPub"); b.disabled=true; b.dataset.lavora="1"; b.textContent=q.ora?"Pubblico… (fino a 30 s)":"Programmo…";
    chiave=chiave||crypto.randomUUID();
    try{
      const r=await socialFunzione({azione:"pubblica",chiave,gara_id:g.gara_id,file:v.file,versione:m.generato,...(st?{formato:"storia",didascalia:"",link_sito:false}:{didascalia:cap.value,link_sito:$("socLink").checked}),piattaforme,...(q.ora?{}:{quando:q.iso})});
      chiave=null; SOCIAL.sporco=true;
      $("socDetMsg").innerHTML=socialEsitoHtml(r,q);
    }catch(e){
      if(e.rete) $("socDetMsg").textContent=`⚠ Rete interrotta: non so se è ${q.ora?"uscita":"in coda"}. Premi di nuovo: la richiesta è la stessa, non farà un doppione.`;
      else { chiave=null; $("socDetMsg").textContent="✗ Non partita: "+e.message; if(e.http===409) dm("✗ "+e.message); }
      if(e.http===503) socialMeta(true);
    }
    delete b.dataset.lavora;
    await socialPost(g.gara_id,true); storia(); socialSegnaUscite(g); pronto();
  };
}
/* sulle miniature: bollino «✔ uscita» per le grafiche già pubblicate */
function socialSegnaUscite(g){
  document.querySelectorAll("#socGara .soc-th").forEach(t=>{
    const m=SOCIAL.man[g.gara_id]; const v=m?.voci?.[+t.dataset.i]; if(!v) return;
    t.querySelector(".uscita")?.remove(); t.querySelector(".coda")?.remove();
    const pp=socialPostDi(g.gara_id,v.file,"post").filter(p=>!p.prova);
    if(pp.some(p=>p.stato==="pubblicato"||p.stato==="parziale"))
      t.insertAdjacentHTML("beforeend",`<span class="uscita" title="Già pubblicata">✔ uscita</span>`);
    else if(pp.some(p=>p.stato==="in_attesa"))
      t.insertAdjacentHTML("beforeend",`<span class="coda" title="Programmata">🗓 in coda</span>`);
  });
}
async function socialZip(g,m){
  const voci=m.voci||[]; if(!voci.length) return;
  socialMsg(`Preparo lo zip: 0/${voci.length}…`);
  try{
    const {default:JSZip}=await import("https://cdn.jsdelivr.net/npm/jszip@3.10.1/+esm");
    const zip=new JSZip(); let n=0;
    for(const v of voci){ zip.file(socialNomeFile(m,v),await socialBlob(socialImg(g,m,v,false))); socialMsg(`Preparo lo zip: ${++n}/${voci.length}…`); }
    const didasc=voci.map(v=>`===== ${v.codice} ${v.titolo||""} =====\n${socialApplicaFissi(v.didascalia||"")}\n`).join("\n");
    zip.file("didascalie.txt",didasc);
    socialSalva(await zip.generateAsync({type:"blob"}),`DHN_${m.categoria}_${m.gp_nome}_R${m.round??""}_grafiche.zip`.replace(/[^\w.\-À-ÿ]+/g,"_"));
    socialMsg(`✔ Zip scaricato: ${voci.length} grafiche + didascalie.txt`,true);
  }catch(e){ socialMsg("⚠ Zip non riuscito: "+esc(e.message),false); }
}
async function socialRifai(g){
  if(!confirm(`Rifare le grafiche di ${g.categoria} · ${g.gp_nome} R${g.round??"?"} con i dati di adesso?\nCi vogliono circa 2 minuti; le grafiche attuali restano finché le nuove non sono pronte.`)) return;
  const b=document.getElementById("socRifai"); if(b) b.disabled=true;
  socialMsg("Invio la richiesta a GitHub…");
  const {data,error}=await sb.rpc("social_rendi",{p_gara:g.gara_id});
  if(error){ if(b) b.disabled=false; return socialMsg("⚠ Richiesta non partita (database): "+esc(error.message),false); }
  if(data==="manca_token"){ if(b) b.disabled=false; return socialMsg("⚠ Manca il token GitHub di dhn-social nel Vault di Supabase (github_pat_social): la richiesta NON è partita.",false); }
  if(data==="manca_repo"){ if(b) b.disabled=false; return socialMsg("⚠ Manca config.social_repo nel database: la richiesta NON è partita.",false); }
  if(data==="non_valida"){ if(b) b.disabled=false; return socialMsg("⚠ Questa sessione non risulta una gara valida: niente da rifare.",false); }
  const req=+String(data).split(":")[1];
  for(let k=0;k<8;k++){
    await new Promise(r=>setTimeout(r,1500));
    const es=await sb.rpc("social_esito",{p_richiesta:req});
    if(es.error){ socialMsg("⚠ Richiesta partita, esito non leggibile: "+esc(es.error.message),false); break; }
    const x=es.data||{};
    if(x.stato!=="risposta") continue;
    if(x.codice===204){ socialMsg("✔ GitHub ha preso la richiesta. Le grafiche nuove saranno qui fra circa 2 minuti: poi premi «Aggiorna elenco».",true); break; }
    socialMsg(`⚠ GitHub ha rifiutato (${esc(x.codice??"nessuna risposta")}): ${esc(x.errore||x.corpo||"")}. Con 401/403/404 il token è scaduto o non ha «Contents: Read and write» su dhn-social.`,false); break;
  }
  if(b) b.disabled=false;
}



/* ---- FASE 4 (27/09/2026): Programma, carosello, Coda ------------------------
   - «Programma» scrive una riga in_attesa (Edge Function social, azione
     pubblica + quando). La sveglia la mette il DATABASE (pg_cron, una per
     post): qui non gira niente in attesa, il browser si può chiudere.
   - Carosello: fino a 10 immagini nell'ordine scelto, anche di gare diverse e foto (17/10).
   - Coda: da qui a lunedì, per giorno (Lista) o a colonne (Settimana).
     Sposta/Annulla = rpc social_sposta / social_annulla (solo il proprio post,
     il superadmin tutti). Riconferma = post fermo perché le grafiche sono
     cambiate: si guardano quelle NUOVE e si rimette in coda.
   - Le ore si scrivono e si leggono sempre in ora di ROMA, qualunque sia il
     fuso del telefono di chi programma. */
const SOC_TZ="Europe/Rome";
/* link al sito in fondo al post: stessa regola della Edge Function (logica.ts conLink).
   Facebook = link cliccabile; Instagram = «link in bio» (nelle didascalie IG i link NON si cliccano). */
const SOC_CODA_LINK={facebook:"🌐 Risultati e classifiche: https://dhn-multiverse.com",instagram:"🔗 Risultati e classifiche: link in bio · dhn-multiverse.com"};
function socialConLink(t,piatt,attivo){
  const coda=SOC_CODA_LINK[piatt]; if(!attivo||!coda||/dhn-multiverse\.com/i.test(t)) return t;
  const r=t.replace(/\s+$/,"").split("\n"), k=r.length-1;
  if(k>0&&/^\s*(#[^\s#]+\s*)+$/.test(r[k])) return `${r.slice(0,k).join("\n").replace(/\s+$/,"")}\n\n${coda}\n\n${r[k]}`;
  return `${r.join("\n")}\n\n${coda}`;
}
function socialLinkHtml(){
  return `<label class="soc-ck" style="margin-top:2px"><input type="checkbox" id="socLink" checked> Link al sito in fondo al post</label>
    <div class="soc-meta" id="socLinkInfo" style="margin:2px 0 6px">Facebook: link cliccabile · Instagram: «link in bio» (nelle didascalie di Instagram i link non si possono cliccare)</div>`;
}
function socialBioAvviso(meta){
  const s=meta?.account?.ig_sito||"";
  if(!meta?.collegato||!meta.account?.ig_id||/dhn-multiverse\.com/i.test(s)) return "";
  return `<div style="color:var(--warn)">⚠ La bio di @${esc(meta.account.ig_username)} ${s?`punta a ${esc(s)}`:"non ha un link"}: su Instagram «link in bio» porta lì, non al sito.</div>`;
}
/* conta sulla versione più lunga che uscirà (Instagram con la coda) */
const socialContaFinale=(t)=>socialConta(document.getElementById("socLink")?.checked===false?t:[socialConLink(t,"instagram",true),socialConLink(t,"facebook",true)].sort((a,b)=>[...b].length-[...a].length)[0]);
function socialRomaParti(ms){
  const p={}; new Intl.DateTimeFormat("en-GB",{timeZone:SOC_TZ,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23",weekday:"short"})
    .formatToParts(new Date(ms)).forEach(x=>p[x.type]=x.value);
  return {y:+p.year,m:+p.month,d:+p.day,h:+p.hour,mi:+p.minute,s:+p.second,wd:["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].indexOf(p.weekday)};
}
function socialRomaMs(y,m,d,h,mi){             // ora di Roma → istante vero (anche a cavallo dell'ora legale)
  const g=Date.UTC(y,m-1,d,h,mi);
  const off=ms=>{ const p=socialRomaParti(ms); return Date.UTC(p.y,p.m-1,p.d,p.h,p.mi,p.s)-ms; };
  let t=g-off(g); t=g-off(t); return t;
}
const socialPad=n=>String(n).padStart(2,"0");
const socialGiornoInput=ms=>{ const p=socialRomaParti(ms); return `${p.y}-${socialPad(p.m)}-${socialPad(p.d)}`; };
const socialOraInput=ms=>{ const p=socialRomaParti(ms); return `${socialPad(p.h)}:${socialPad(p.mi)}`; };
const socialOra=iso=>new Date(iso).toLocaleTimeString("it-IT",{timeZone:SOC_TZ,hour:"2-digit",minute:"2-digit"});
const socialGiorno=iso=>new Date(iso).toLocaleDateString("it-IT",{timeZone:SOC_TZ,weekday:"long",day:"2-digit",month:"2-digit"});
const socialChiaveGiorno=iso=>socialGiornoInput(Date.parse(iso));
function socialFineLunedi(){
  const p=socialRomaParti(Date.now()); const gg=((1-p.wd+7)%7)||7;
  const x=new Date(Date.UTC(p.y,p.m-1,p.d+gg)); return socialRomaMs(x.getUTCFullYear(),x.getUTCMonth()+1,x.getUTCDate(),23,59)+59e3;
}
function socialLeggiQuando(dataId,oraId){
  const dv=document.getElementById(dataId)?.value, ov=document.getElementById(oraId)?.value;
  if(!dv||!ov) return {errore:"scegli giorno e ora"};
  const [y,m,d]=dv.split("-").map(Number), [h,mi]=ov.split(":").map(Number);
  const ms=socialRomaMs(y,m,d,h,mi);
  if(!Number.isFinite(ms)) return {errore:"giorno o ora non validi"};
  if(ms<Date.now()+2*60e3) return {errore:"l'ora deve essere almeno fra 2 minuti"};
  if(ms>Date.now()+60*86400e3) return {errore:"si programma al massimo a 60 giorni"};
  return {iso:new Date(ms).toISOString(),ms};
}
/* il blocco «Quando»: Adesso / Programma + scorciatoie. pref = prefisso degli id */
function socialQuandoHtml(pref){
  const pre=SOCIAL.quandoPre;          // C1: scelto dal calendario (clic su un'ora o grafica trascinata) → parte già su «Programma»
  const base=Date.now()+60*60e3, tondo=pre||Math.ceil(base/(15*60e3))*15*60e3;
  return `<div class="soc-quando">
    <div style="display:flex;gap:14px;flex-wrap:wrap">
      <label class="soc-ck"><input type="radio" name="${pref}Q" value="ora" id="${pref}Ora" ${pre?"":"checked"}> Adesso</label>
      <label class="soc-ck"><input type="radio" name="${pref}Q" value="prog" id="${pref}Prog" ${pre?"checked":""}> Programma</label></div>
    <div class="soc-qbox" id="${pref}Box" ${pre?"":"hidden"}>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
        <input type="date" id="${pref}D" value="${socialGiornoInput(tondo)}" min="${socialGiornoInput(Date.now())}">
        <input type="time" id="${pref}H" value="${socialOraInput(tondo)}" step="60"></div>
      <div class="soc-scorc">${[["+1 ora",null],["Stasera 21:00",[0,21]],["Domani 13:00",[1,13]],["Domani 19:00",[1,19]]].map(([t,v],k)=>`<button type="button" class="soc-chip" data-sc="${k}" data-v="${v?v.join(","):""}">${t}</button>`).join("")}</div>
      <div class="soc-meta" id="${pref}Info">Ora di Roma. Esce da sola anche a pannello chiuso.</div></div></div>`;
}
function socialQuandoWire(pref,cambia){
  const $=id=>document.getElementById(id);
  const agg=()=>{ const prog=$(pref+"Prog").checked; $(pref+"Box").hidden=!prog;
    if(prog){ const q=socialLeggiQuando(pref+"D",pref+"H"); $(pref+"Info").innerHTML=q.errore?`<span style="color:var(--warn)">⚠ ${esc(q.errore)}</span>`:`Esce <b>${esc(socialGiorno(q.iso))} alle ${esc(socialOra(q.iso))}</b> (ora di Roma). Esce da sola anche a pannello chiuso.`; }
    cambia&&cambia(); };
  [pref+"Ora",pref+"Prog",pref+"D",pref+"H"].forEach(id=>{ $(id).onchange=agg; $(id).oninput=agg; });
  document.querySelectorAll(`#${pref}Box [data-sc]`).forEach(b=>b.onclick=()=>{
    let ms; if(!b.dataset.v){ ms=Math.ceil((Date.now()+60*60e3)/(5*60e3))*5*60e3; }
    else { const [dd,hh]=b.dataset.v.split(",").map(Number); const p=socialRomaParti(Date.now()); const x=new Date(Date.UTC(p.y,p.m-1,p.d+dd)); ms=socialRomaMs(x.getUTCFullYear(),x.getUTCMonth()+1,x.getUTCDate(),hh,0); }
    $(pref+"D").value=socialGiornoInput(ms); $(pref+"H").value=socialOraInput(ms); agg(); });
  agg();
  return ()=>$(pref+"Prog").checked?socialLeggiQuando(pref+"D",pref+"H"):{ora:true};
}
function socialEsitoHtml(r,q){
  const p=r.post||{};
  const link=[p.ig_permalink?`<a href="${esc(p.ig_permalink)}" target="_blank" rel="noopener">apri su Instagram</a>`:"",p.fb_permalink?`<a href="${esc(p.fb_permalink)}" target="_blank" rel="noopener">apri su Facebook</a>`:""].filter(Boolean).join(" · ");
  if(r.ripetuta&&p.stato==="in_attesa") return `Questa richiesta era già partita: è in coda per ${esc(socialGiorno(p.programmato_per))} ${esc(socialOra(p.programmato_per))}, nessun doppione.`;
  if(r.programmato) return `🗓 Programmata: esce <b>${esc(socialGiorno(p.programmato_per))} alle ${esc(socialOra(p.programmato_per))}</b>. La trovi in «Coda», dove si sposta o si annulla.`;
  return (r.ripetuta?"Questa richiesta era già partita: nessun post in più. ":"")+(p.stato==="pubblicato"?`✔ Pubblicata. ${link}`
    :p.stato==="parziale"?`◐ Uscita solo in parte. ${link}<br>${esc(p.errore||"")}`
    :p.stato==="incerto"?`? Meta non ha risposto in tempo: controlla sull'app prima di riprovare. ${esc(p.errore||"")}`
    :p.stato==="in_invio"?`… Già in invio da un altro clic: aspetta qualche secondo.`
    :`✗ Non pubblicata: ${esc(p.errore||"errore sconosciuto")}`);
}
function socialTestoConferma(q,dove,cosa,m,gia,minima,n=1){
  let t=q.ora?`Pubblicare ADESSO ${cosa} su ${dove}?\n\nNon si può annullare da qui: una volta uscito, il post si toglie solo dall'app.`
             :`Programmare ${cosa} su ${dove}\nper ${socialGiorno(q.iso)} alle ${socialOra(q.iso)} (ora di Roma)?\n\nFino a quell'ora si sposta o si annulla da «Coda».`;
  if(m.stato!=="ufficiale") t+=`\n\n⚠ Il risultato di questa gara è ancora PROVVISORIO.${q.ora?"":" Se le grafiche cambiano prima dell'uscita, il post si ferma e arriva un avviso."}`;
  if(gia.length) t+=`\n\n⚠ ${n>1?"Alcune di queste grafiche sono GIÀ uscite o già in coda":"Questa grafica è GIÀ uscita o già in coda"} (${gia.length} post). Così fai un post in più.`;
  if(minima) t+=`\n\n⚠ La didascalia è quella minima (solo titolo): non l'hai completata.`;
  return t;
}

/* ---- carosello: scelta nella griglia ----
   17/10/2026 — CAROSELLO MISTO. La scelta è UNA sola per tutto il pannello:
   SOCIAL.scelta = null (spenta) | [{g: gara_id, f: file}, …] nell'ordine in cui si tocca.
   Si può scegliere in Libreria o nel vassoio, cambiare gara dal menu e continuare:
   ÉLITE + ROOKIE + «Le mie foto» finiscono nello stesso carosello. */
const socialSelIdx=(gid,f)=>SOCIAL.scelta?SOCIAL.scelta.findIndex(x=>x.g===gid&&x.f===f):-1;
function socialSelToggle(gid,f){
  if(!SOCIAL.scelta) return null;
  const k=socialSelIdx(gid,f);
  if(k>=0){ SOCIAL.scelta.splice(k,1); return true; }
  if(SOCIAL.scelta.length>=10){ socialToast("Al massimo 10 immagini in un carosello.",false); return false; }
  SOCIAL.scelta.push({g:gid,f}); return true;
}
const socialEtGara=m=>m.gara_id===FOTO_GARA?"📷 foto":`${m.categoria} · ${m.gp_nome} R${m.round??"?"}${socialEtic(m)}`;
function socialSelRiassunto(){
  const sc=SOCIAL.scelta||[]; const per={};
  sc.forEach(x=>{ per[x.g]=(per[x.g]||0)+1; });
  const nomi=Object.keys(per).map(id=>{ const m=SOCIAL.man[+id]; return m?`${per[id]}× ${socialEtGara(m)}`:`${per[id]}× gara ${id}`; });
  return nomi.length>1?` · <b>${nomi.length} fonti</b>: ${nomi.map(esc).join(" + ")}`:"";
}
/* aggiorna ovunque sia visibile: griglia della Libreria, vassoio */
function socialSelRefresh(){
  const g=socialGaraDi(SOCIAL.gara); if(g&&document.getElementById("socGara")){ socialSceltaAgg(g); const b=document.getElementById("socCar"); if(b) b.textContent=SOCIAL.scelta?"✕ Esci dalla scelta":"☐ Scegli più grafiche"; }
  if(document.getElementById("socVGrid")) socialVassDisegna();
}
function socialSceltaAgg(g){
  const sc=SOCIAL.scelta; const bar=document.getElementById("socBar");
  document.querySelectorAll("#socGara .soc-th").forEach(t=>{
    t.querySelector(".ord")?.remove(); t.classList.toggle("sel",false);
    if(!sc) return;
    const v=SOCIAL.man[g.gara_id]?.voci?.[+t.dataset.i]; const k=v?socialSelIdx(g.gara_id,v.file):-1;
    if(k>=0){ t.classList.add("sel"); t.insertAdjacentHTML("beforeend",`<span class="ord">${k+1}</span>`); }
  });
  if(!bar) return;
  if(!sc){ bar.hidden=true; return; }
  bar.hidden=false;
  bar.innerHTML=`<span><b>${sc.length}</b>/10 scelte${sc.length?" · nell'ordine in cui le tocchi":""}${socialSelRiassunto()}<br><span class="soc-meta">Puoi cambiare gara (anche ÉLITE ↔ ROOKIE) o passare alle tue foto e continuare a scegliere: finiscono nello stesso carosello.</span></span>
    <button id="socBarVai" ${sc.length?"":"disabled"}>${sc.length>1?"Prepara carosello":"Prepara post"} →</button>
    <button class="ghost" id="socBarEsci">Annulla scelta</button>`;
  document.getElementById("socBarEsci").onclick=()=>{ SOCIAL.scelta=null; socialSelRefresh(); };
  document.getElementById("socBarVai").onclick=()=>socialComponiSel();
}
/* la scelta unica → elenco di {g,m,v} (gara, manifesto, voce) → compositore */
function socialComponiSel(){
  const items=(SOCIAL.scelta||[]).map(({g:gid,f})=>{ const g=socialGaraDi(gid), m=SOCIAL.man[gid]; const v=m?.voci?.find(x=>x.file===f); return v&&g?{g,m,v}:null; }).filter(Boolean);
  if(!items.length) return socialToast("Le immagini scelte non sono più disponibili: ricomincia la scelta.",false);
  if(items.length<(SOCIAL.scelta||[]).length) socialToast("Qualche immagine scelta non c'è più e non è stata inclusa.",false);
  SOCIAL.quandoPre=SOCIAL.slot||SOCIAL.quandoPre||null; SOCIAL.formatoPre=null; SOCIAL.slot=null; socialSlotAgg();
  socialComponi(items);
}
function socialComponi(items){
  items=[...items];
  if(!items.length) return;
  const gare=()=>[...new Set(items.map(i=>i.g.gara_id))];
  gare().forEach(id=>{ socialPost(id).catch(()=>{}); });   // per l'avviso «già uscita»: pronto prima del clic
  const g0=items[0].g, m0=items[0].m;
  document.getElementById("socOv")?.remove();
  const ov=document.createElement("div"); ov.className="soc-ov"; ov.id="socOv";
  const cap0=socialApplicaFissi(items[0].v.didascalia||"");
  const testa=()=>{ const ids=gare(); return ids.length>1
    ? `<span class="soc-cat">Misto</span><span class="soc-gt">${esc([...new Set(items.map(i=>socialEtGara(i.m)))].join(" + "))}</span>`
    : `<span class="soc-cat ${socialCatK(m0.categoria)}">${esc(m0.categoria)}</span><span class="soc-gt">${esc(m0.gp_nome)}${m0.gara_id===FOTO_GARA?"":" · R"+(m0.round??"?")}</span>${socialBollo(m0.stato)}`; };
  ov.innerHTML=`<div class="soc-det soc-comp">
    <div class="side" style="gap:12px">
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap" id="socTesta">${testa()}<button class="soc-x" id="socX" title="Chiudi (Esc)">✕</button></div>
      <div style="font-family:var(--fd);font-weight:800;font-style:italic;font-size:22px" id="socTit"></div>
      <div class="soc-strip" id="socStrip"></div>
      <div class="small">Didascalia (parte da quella della prima grafica — modificala)</div>
      <textarea class="soc-cap" id="socCap" spellcheck="true" style="min-height:150px">${esc(cap0)}</textarea>
      <div class="soc-meta" id="socConta"></div>
      <div class="soc-pub">
        <div class="soc-pub-h">Pubblica</div>
        <div class="soc-acc" id="socAcc">Controllo il collegamento con Meta…</div>
        <div style="display:flex;gap:14px;flex-wrap:wrap;margin:6px 0 8px">
          <label class="soc-ck"><input type="checkbox" id="socIg" checked> Instagram</label>
          <label class="soc-ck"><input type="checkbox" id="socFb" checked> Facebook</label></div>
        ${socialLinkHtml()}
        ${socialQuandoHtml("socK")}
        <button id="socPub" style="width:100%;margin-top:10px" disabled>Pubblica ora</button>
      </div>
      <div class="small" id="socDetMsg"></div>
    </div></div>`;
  document.body.appendChild(ov);
  const $=id=>document.getElementById(id);
  const disegna=()=>{
    $("socTit").textContent=items.length>1?`Carosello di ${items.length}`:"Un post";
    $("socTesta").firstElementChild&&($("socTesta").innerHTML=testa()+`<button class="soc-x" id="socX" title="Chiudi (Esc)">✕</button>`); $("socX").onclick=chiudi;
    $("socStrip").innerHTML=items.map(({g,m,v},k)=>`<div class="soc-sv"><img src="${socialImg(g,m,v,true)}" alt=""><span class="ord">${k+1}</span>
      <div class="soc-svb"><button data-mv="${k},-1" ${k?"":"disabled"} title="Prima">‹</button><button data-rm="${k}" title="Togli">✕</button><button data-mv="${k},1" ${k<items.length-1?"":"disabled"} title="Dopo">›</button></div>
      <div class="lb"><b>${esc(v.codice)}</b>${esc(v.titolo||"")}${gare().length>1?`<br><span class="soc-meta">${esc(socialEtGara(m))}</span>`:""}</div></div>`).join("");
    $("socStrip").querySelectorAll("[data-mv]").forEach(b=>b.onclick=()=>{ const [k,d]=b.dataset.mv.split(",").map(Number); [items[k],items[k+d]]=[items[k+d],items[k]]; disegna(); });
    $("socStrip").querySelectorAll("[data-rm]").forEach(b=>b.onclick=()=>{ items.splice(+b.dataset.rm,1); if(!items.length) return chiudi(); disegna(); pronto(); });
  };
  const chiudi=()=>{ ov.remove(); document.removeEventListener("keydown",tasti); socialDopoOv(); };
  const tasti=e=>{ if(e.key==="Escape"&&e.target?.tagName!=="TEXTAREA") chiudi(); };
  document.addEventListener("keydown",tasti); ov.onclick=e=>{ if(e.target===ov) chiudi(); };
  const cap=$("socCap");
  const aggConta=()=>{ const c=socialContaFinale(cap.value); $("socConta").innerHTML=c.ok?c.testo:`<span style="color:var(--bad,#ff5a5a)">⚠ ${c.testo}</span>`; return c.ok; };
  let chiave=null, quando=null;
  const pronto=()=>{ const meta=SOCIAL.meta, b=$("socPub"); if(!b) return; const ig=$("socIg").checked, fb=$("socFb").checked;
    const q=quando?quando():{ora:true};
    b.textContent=q.ora?"Pubblica ora":"Programma"; chiave=null;
    b.disabled=!(meta?.collegato&&(ig||fb)&&aggConta()&&(!ig||meta.account?.ig_id)&&!q.errore&&items.length); };
  cap.oninput=pronto; $("socIg").onchange=pronto; $("socFb").onchange=pronto; $("socLink").onchange=pronto;
  quando=socialQuandoWire("socK",pronto); disegna(); aggConta();
  socialMeta().then(meta=>{ const a=$("socAcc"); if(!a) return;
    if(!meta.collegato) a.innerHTML=`<span style="color:var(--warn)">⚠ ${esc(meta.motivo||"Meta non collegato")}</span>`;
    else { const x=meta.account; a.innerHTML=`Va su: <b>${x.ig_username?"@"+esc(x.ig_username):"—"}</b> (Instagram) · <b>${esc(x.pagina)}</b> (Pagina Facebook)`+socialBioAvviso(meta); if(!x.ig_id){ $("socIg").checked=false; $("socIg").disabled=true; } }
    pronto(); });
  $("socPub").onclick=async()=>{
    const q=quando(); if(q.errore) return;
    const x=SOCIAL.meta?.account||{};
    const piattaforme=[...($("socIg").checked?["instagram"]:[]),...($("socFb").checked?["facebook"]:[])];
    const dove=piattaforme.map(p=>p==="instagram"?`Instagram @${x.ig_username}`:`Facebook «${x.pagina}»`).join(" e ");
    await Promise.all(gare().map(id=>socialPost(id).catch(()=>{})));
    const gia=items.flatMap(({g,v})=>socialPostDi(g.gara_id,v.file,"post").filter(p=>["pubblicato","parziale","incerto","in_invio","in_attesa"].includes(p.stato)));
    const cosa=items.length>1?`un CAROSELLO di ${items.length} immagini${gare().length>1?" MISTO ("+[...new Set(items.map(i=>socialEtGara(i.m)))].join(" + ")+")":""} (${items.map(i=>i.v.codice).join(", ")})`:`«${items[0].v.codice} ${items[0].v.titolo||""}»`;
    if(!confirm(socialTestoConferma(q,dove,cosa,{stato:items.some(i=>i.m.gara_id!==FOTO_GARA&&i.m.stato!=="ufficiale")?"provvisorio":"ufficiale"},gia,false,items.length))) return;
    const b=$("socPub"); b.disabled=true; b.textContent=q.ora?"Pubblico… (fino a un minuto)":"Programmo…";
    chiave=chiave||crypto.randomUUID();
    try{
      /* una sola gara = la richiesta di sempre; più gare = `voci` (serve la funzione social v11) */
      const richiesta=gare().length>1
        ?{voci:items.map(({g,m,v})=>({gara_id:g.gara_id,file:v.file,versione:m.generato}))}
        :{gara_id:g0.gara_id,files:items.map(i=>i.v.file),versione:m0.generato};
      const r=await socialFunzione({azione:"pubblica",chiave,...richiesta,didascalia:cap.value,link_sito:$("socLink").checked,piattaforme,...(q.ora?{}:{quando:q.iso})});
      chiave=null; SOCIAL.sporco=true; $("socDetMsg").innerHTML=socialEsitoHtml(r,q);
      if(r.post&&(r.programmato||r.post.stato==="pubblicato")){ SOCIAL.scelta=null; socialSelRefresh(); }
    }catch(e){
      if(e.rete) $("socDetMsg").textContent="⚠ Rete interrotta: non so se è partita. Premi di nuovo: la richiesta è la stessa, non farà un doppione.";
      else { chiave=null; $("socDetMsg").textContent="✗ "+e.message+(gare().length>1&&/gara non valida|nessuna grafica/.test(e.message)?" (il carosello misto richiede la funzione social v11: non è ancora in linea)":""); }
      if(e.http===503) socialMeta(true);
    }
    b.textContent=q.ora?"Pubblica ora":"Programma"; b.disabled=false;
    await Promise.all(gare().map(id=>socialPost(id,true).catch(()=>{}))); gare().forEach(id=>{ const gg=socialGaraDi(id); if(gg&&SOCIAL.gara===id) socialSegnaUscite(gg); });
  };
}

/* ---- FASE 5: ⚙ Hashtag e firma ---- */
async function socialImpostazioni(){
  await socialCfg(true);
  document.getElementById("socOv")?.remove();
  const f=SOCIAL.cfg||{};
  const ov=document.createElement("div"); ov.className="soc-ov"; ov.id="socOv";
  ov.innerHTML=`<div class="soc-det soc-comp soc-imp" style="max-width:620px"><div class="side" style="gap:10px">
    <div style="display:flex;align-items:center"><div style="font-family:var(--fd);font-weight:800;font-style:italic;font-size:22px">Hashtag e firma</div><button class="soc-x" id="socX" title="Chiudi (Esc)">✕</button></div>
    ${f.errore?`<div class="msg e">⚠ Impostazioni non lette dal database: ${esc(f.errore)}. Le didascalie restano quelle della resa.</div>`:""}
    <div class="small">Valgono per <b>tutti gli admin</b> e per ogni didascalia che si apre <b>da adesso</b>. I post già in coda restano col testo con cui sono stati programmati. Le storie non hanno testo.</div>
    <label class="small">Hashtag fissi (l'ultima riga di ogni post · massimo 15)</label>
    <input id="socImpH" value="${esc(f.hashtag??"")}" placeholder="#DHNChampionship #F125 #simracing">
    <label class="small">Firma (sopra gli hashtag · facoltativa · niente hashtag qui · massimo 300 caratteri)</label>
    <textarea id="socImpF" class="soc-cap" style="min-height:60px;flex:none" rows="2" placeholder="es. DHN Championship · Stagione 2">${esc(f.firma??"")}</textarea>
    <div class="small">Anteprima della fine di un post:</div>
    <div class="soc-cap" id="socImpPrev" style="min-height:0;flex:none"></div>
    <div style="display:flex;gap:8px"><button id="socImpOk" style="flex:1">Salva</button><button class="ghost" id="socImpNo">Chiudi</button></div>
    <div class="small" id="socImpMsg"></div></div></div>`;
  document.body.appendChild(ov);
  const $=id=>document.getElementById(id);
  const chiudi=()=>{ ov.remove(); document.removeEventListener("keydown",tasti); };
  const tasti=e=>{ if(e.key==="Escape"&&e.target?.tagName!=="TEXTAREA"&&e.target?.tagName!=="INPUT") chiudi(); };
  document.addEventListener("keydown",tasti); ov.onclick=e=>{ if(e.target===ov) chiudi(); }; $("socX").onclick=chiudi; $("socImpNo").onclick=chiudi;
  const prev=()=>{ const h=$("socImpH").value.trim().replace(/\s+/g," "), fi=$("socImpF").value.trim();
    const n=h?h.split(" ").length:0, cattivi=h?h.split(" ").filter(t=>!/^#[^\s#@]+$/.test(t)):[];
    $("socImpPrev").textContent=`CLASSIFICA PILOTI — GP Belgio · Round 2\nROOKIE${fi?`\n\n${fi}`:""}${h?`\n\n${h}`:""}`;
    $("socImpMsg").innerHTML=cattivi.length?`<span class="soc-err">⚠ Non sono hashtag: ${esc(cattivi.join(", "))}</span>`:n>15?`<span class="soc-err">⚠ ${n} hashtag: massimo 15</span>`:`${n} hashtag`;
    $("socImpOk").disabled=!!cattivi.length||n>15||fi.length>300; };
  $("socImpH").oninput=prev; $("socImpF").oninput=prev; prev();
  $("socImpOk").onclick=async()=>{
    $("socImpOk").disabled=true;
    const {data,error}=await sb.rpc("social_impostazioni",{p_hashtag:$("socImpH").value,p_firma:$("socImpF").value});
    if(error){ $("socImpMsg").innerHTML=`<span class="soc-err">✗ Non salvato: ${esc(error.message)}</span>`; $("socImpOk").disabled=false; return; }
    SOCIAL.cfg={...SOCIAL.cfg,hashtag:data.hashtag,firma:data.firma};
    $("socImpH").value=data.hashtag; $("socImpF").value=data.firma; prev();
    $("socImpMsg").innerHTML=`<span style="color:var(--ok)">✔ Salvato (${data.hashtag_n} hashtag). Vale per le didascalie che apri da adesso.</span>`;
  };
}

/* ---- FASE 5: 🗓 Proponi il piano ----
   Il piano (config.social_piano) dice: giorno dopo la gara (0 = la sera stessa),
   ora di Roma, quali grafiche, post o storia. Qui diventa una lista di bozze:
   si toglie, si sposta, si ritocca la didascalia, poi «Programma». Niente
   parte senza quel clic; ogni riga ha la sua chiave (un doppio clic o una
   rete che cade non fanno doppioni, come nella FASE 4). */
function socialPianoRighe(g,m){
  const sess=socialSola(m)?m.modo:"gara";      // Q1-bis: shootout/sprint non hanno regole (nessuna corrisponde) · C3: le regole hanno la loro sessione; quelle vecchie (senza) sono della gara
  const piano=(SOCIAL.cfg?.piano||SOC_PIANO_DI_SERIE).filter(sl=>(sl.sessione||"gara")===sess);
  const base=socialRomaParti(Date.parse(m.data_gara)-6*3600e3);     // la sera della gara
  const voci=m.voci||[];
  return piano.map((sl,k)=>{
    const storia=sl.formato==="storia";
    let vv=(sl.grafiche||[]).map(c=>voci.find(v=>v.codice===String(c).padStart(2,"0"))).filter(Boolean);
    if(storia) vv=vv.filter(v=>v.storia).slice(0,1);
    const [hh,mi]=String(sl.ora||"19:00").split(":").map(Number);
    const x=new Date(Date.UTC(base.y,base.m-1,base.d+(Number(sl.giorno)||0)));
    const ms=sl.quando==="subito"||sl.quando==="dopo"?Math.ceil((Date.now()+(sl.quando==="dopo"?Math.max(5,+sl.dopo_min||0):5)*60e3)/60e3)*60e3
      :socialRomaMs(x.getUTCFullYear(),x.getUTCMonth()+1,x.getUTCDate(),hh||0,mi||0);
    const gia=vv.flatMap(v=>socialPostDi(g.gara_id,v.file,storia?"storia":"post").filter(p=>!p.prova&&["pubblicato","parziale","incerto","in_invio","in_attesa"].includes(p.stato)));
    const mancano=(sl.grafiche||[]).filter(c=>!vv.some(v=>v.codice===String(c).padStart(2,"0")));
    const perche=!vv.length?(storia?"nessuna storia in questa resa (Rifai grafiche)":"nessuna di queste grafiche c'è per questa gara")
      :gia.length?"già uscita o già in coda":ms<Date.now()+3*60e3?"ora già passata: cambia l'ora se la vuoi":null;
    return {k,nome:sl.nome||`Uscita ${k+1}`,storia,voci:vv,ms,mancano,perche,vuota:!vv.length,
            didascalia:storia?"":socialApplicaFissi(vv[0]?.didascalia||""),chiave:null,fatto:false};
  });
}
async function socialPiano(g,m){
  await socialPost(g.gara_id,true);
  const righe=socialPianoRighe(g,m);
  document.getElementById("socOv")?.remove();
  const ov=document.createElement("div"); ov.className="soc-ov"; ov.id="socOv";
  ov.innerHTML=`<div class="soc-det soc-comp" style="max-width:820px"><div class="side" style="gap:10px">
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span class="soc-cat ${socialCatK(m.categoria)}">${esc(m.categoria)}</span>
      <span class="soc-gt">${esc(m.gp_nome)}${m.gara_id===FOTO_GARA?"":" · R"+(m.round??"?")}</span>${socialBollo(m.stato)}<button class="soc-x" id="socX" title="Chiudi (Esc)">✕</button></div>
    <div style="font-family:var(--fd);font-weight:800;font-style:italic;font-size:22px">Piano della settimana</div>
    <div class="small">Proposta di serie: <b>non esce niente</b> finché non premi «Programma». Togli la spunta a quello che non vuoi, cambia giorno e ora, ritocca il testo.${m.stato!=="ufficiale"?` <span style="color:var(--warn)">⚠ Risultato ancora PROVVISORIO: se le grafiche cambiano, i post si fermano e arriva un avviso.</span>`:""}${SOCIAL.cfg?.pianoErr?`<br><span style="color:var(--warn)">⚠ ${esc(SOCIAL.cfg.pianoErr)}</span>`:""}</div>
    <div id="socPl"></div>
    <div class="soc-pub">
      <div class="soc-acc" id="socAcc">Controllo il collegamento con Meta…</div>
      <div style="display:flex;gap:14px;flex-wrap:wrap;margin:6px 0 8px">
        <label class="soc-ck"><input type="checkbox" id="socIg" checked> Instagram</label>
        <label class="soc-ck"><input type="checkbox" id="socFb" checked> Facebook</label>
        <label class="soc-ck"><input type="checkbox" id="socLink" checked> Link al sito nei post</label></div>
      <button id="socPlOk" style="width:100%" disabled>Programma</button>
      <div class="small" id="socDetMsg" style="margin-top:6px"></div></div></div></div>`;
  document.body.appendChild(ov);
  const $=id=>document.getElementById(id);
  const chiudi=()=>{ ov.remove(); document.removeEventListener("keydown",tasti); };
  const tasti=e=>{ if(e.key==="Escape"&&e.target?.tagName!=="TEXTAREA"&&e.target?.tagName!=="INPUT") chiudi(); };
  document.addEventListener("keydown",tasti); ov.onclick=e=>{ if(e.target===ov) chiudi(); }; $("socX").onclick=chiudi;
  $("socPl").innerHTML=righe.map(r=>`<div class="soc-pl ${r.perche?"off":""}" id="socPl${r.k}">
    <input type="checkbox" id="socPlC${r.k}" ${r.perche?"":"checked"} ${r.vuota?"disabled":""} style="margin-top:4px">
    <div style="display:flex;flex-direction:column;gap:6px;min-width:0">
      <div class="soc-crow"><b>${esc(r.nome)}</b>${r.storia?`<span class="soc-storia-chip">STORIA · 24 h</span>`:r.voci.length>1?`<span class="soc-meta">carosello ${r.voci.length}</span>`:""}
        ${r.perche?`<span class="soc-meta" style="color:var(--warn)">${esc(r.perche)}</span>`:""}${r.mancano.length&&!r.vuota?`<span class="soc-meta">non ci sono: ${esc(r.mancano.join(", "))}</span>`:""}</div>
      ${r.vuota?"":`<div class="soc-cimg">${r.voci.map(v=>`<img ${r.storia?'class="st" ':""}src="${r.storia?socialImgStoria(g,m,v,true):socialImg(g,m,v,true)}" alt="" title="${esc(v.codice+" "+(v.titolo||""))}">`).join("")}<span class="soc-meta" style="margin-left:6px">${esc(r.voci.map(v=>v.codice+" "+(v.titolo||"")).join(" · "))}</span></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><input type="date" id="socPlD${r.k}" value="${socialGiornoInput(r.ms)}" min="${socialGiornoInput(Date.now())}"><input type="time" id="socPlH${r.k}" value="${socialOraInput(r.ms)}" step="60"><span class="soc-meta" id="socPlI${r.k}"></span></div>
      ${r.storia?`<div class="soc-meta">Senza testo · il sito è nella cornice.</div>`:`<textarea class="soc-cap" id="socPlT${r.k}" spellcheck="true">${esc(r.didascalia)}</textarea><div class="soc-meta" id="socPlN${r.k}"></div>`}`}
      <div class="esito" id="socPlE${r.k}"></div></div></div>`).join("");
  const scelte=()=>righe.filter(r=>!r.vuota&&!r.fatto&&$("socPlC"+r.k).checked);
  const controlla=()=>{
    let ok=true;
    for(const r of righe){ if(r.vuota) continue;
      const on=$("socPlC"+r.k).checked; $("socPl"+r.k).classList.toggle("off",!on||r.fatto);
      const q=socialLeggiQuando("socPlD"+r.k,"socPlH"+r.k);
      $("socPlI"+r.k).innerHTML=q.errore?`<span class="soc-err">⚠ ${esc(q.errore)}</span>`:`${esc(socialGiorno(q.iso))} ${esc(socialOra(q.iso))}`;
      let tOk=true;
      if(!r.storia){ const t=$("socPlT"+r.k).value; const c=socialConta($("socLink").checked?[socialConLink(t,"instagram",true),socialConLink(t,"facebook",true)].sort((a,b)=>[...b].length-[...a].length)[0]:t);
        $("socPlN"+r.k).innerHTML=c.ok?c.testo:`<span class="soc-err">⚠ ${c.testo}</span>`; tOk=c.ok; }
      if(on&&!r.fatto&&(q.errore||!tOk)) ok=false;
    }
    const n=scelte().length, meta=SOCIAL.meta, ig=$("socIg").checked, fb=$("socFb").checked;
    const b=$("socPlOk"); if(!b.dataset.lavora) b.textContent=n?`Programma ${n} ${n===1?"uscita":"uscite"}`:"Niente da programmare";
    b.disabled=!!b.dataset.lavora||!n||!ok||!(meta?.collegato&&(ig||fb)&&(!ig||meta.account?.ig_id));
  };
  righe.forEach(r=>{ if(r.vuota) return; ["socPlC","socPlD","socPlH","socPlT"].forEach(p=>{ const e=$(p+r.k); if(e){ e.oninput=()=>{ r.chiave=null; controlla(); }; e.onchange=e.oninput; } }); });
  ["socIg","socFb","socLink"].forEach(id=>$(id).onchange=()=>{ righe.forEach(r=>r.chiave=null); controlla(); });
  controlla();
  socialMeta().then(meta=>{ const a=$("socAcc"); if(!a) return;
    if(!meta.collegato) a.innerHTML=`<span style="color:var(--warn)">⚠ ${esc(meta.motivo||"Meta non collegato")}</span>`;
    else { const x=meta.account; a.innerHTML=`Va su: <b>${x.ig_username?"@"+esc(x.ig_username):"—"}</b> (Instagram) · <b>${esc(x.pagina)}</b> (Pagina Facebook)`+socialBioAvviso(meta); if(!x.ig_id){ $("socIg").checked=false; $("socIg").disabled=true; } }
    controlla(); });
  $("socPlOk").onclick=async()=>{
    const lista=scelte(); if(!lista.length) return;
    const x=SOCIAL.meta?.account||{};
    const piattaforme=[...($("socIg").checked?["instagram"]:[]),...($("socFb").checked?["facebook"]:[])];
    const dove=piattaforme.map(p=>p==="instagram"?`Instagram @${x.ig_username}`:`Facebook «${x.pagina}»`).join(" e ");
    const elenco=lista.map(r=>{ const q=socialLeggiQuando("socPlD"+r.k,"socPlH"+r.k); return `• ${socialGiorno(q.iso)} ${socialOra(q.iso)} — ${r.nome}${r.storia?" (storia)":""}`; }).join("\n");
    if(!confirm(`Programmare ${lista.length} ${lista.length===1?"uscita":"uscite"} su ${dove}?\n\n${elenco}\n\nFino all'ora di uscita si spostano o si annullano da «Coda».${m.stato!=="ufficiale"?"\n\n⚠ Il risultato è ancora PROVVISORIO.":""}`)) return;
    const b=$("socPlOk"); b.dataset.lavora="1"; b.disabled=true;
    let fatti=0, falliti=0;
    for(const r of lista){
      const q=socialLeggiQuando("socPlD"+r.k,"socPlH"+r.k); const e=$("socPlE"+r.k);
      if(q.errore){ e.innerHTML=`<span class="soc-err">✗ ${esc(q.errore)}</span>`; falliti++; continue; }
      b.textContent=`Programmo ${fatti+falliti+1}/${lista.length}…`;
      r.chiave=r.chiave||crypto.randomUUID();
      try{
        const res=await socialFunzione({azione:"pubblica",chiave:r.chiave,gara_id:g.gara_id,files:r.voci.map(v=>v.file),versione:m.generato,
          ...(r.storia?{formato:"storia",didascalia:"",link_sito:false}:{didascalia:$("socPlT"+r.k).value,link_sito:$("socLink").checked}),piattaforme,quando:q.iso});
        r.fatto=true; r.chiave=null; fatti++; e.innerHTML=socialEsitoHtml(res,q); $("socPlC"+r.k).checked=false; $("socPlC"+r.k).disabled=true;
      }catch(err){
        falliti++;
        if(err.rete) e.innerHTML=`<span class="soc-err">⚠ Rete interrotta: non so se è in coda. Premi di nuovo «Programma»: la richiesta è la stessa, non fa doppioni.</span>`;
        else { r.chiave=null; e.innerHTML=`<span class="soc-err">✗ ${esc(err.message)}</span>`; }
        if(err.http===409){ $("socDetMsg").innerHTML=`<span class="soc-err">✗ Le grafiche sono state rifatte: chiudi, premi «Aggiorna elenco» e riapri il piano.</span>`; break; }
      }
    }
    delete b.dataset.lavora;
    $("socDetMsg").innerHTML+=`${fatti?`<div>🗓 ${fatti} in coda: le trovi in «Coda».</div>`:""}${falliti?`<div class="soc-err">✗ ${falliti} non programmate: guarda la riga.</div>`:""}`;
    await socialPost(g.gara_id,true); socialSegnaUscite(g); controlla();
  };
}


/* ====================== C3 (05/10/2026) — LE USCITE AUTOMATICHE ======================
   Chat C3 del PIANO_PANNELLO_ADMIN_2026-10-02. Il motore sta nel database e nella
   Edge Function (migrazioni_s2/11_UP_social_auto.sql, social/c3/funzione/auto.ts):
   la DG preme «Pubblica provvisorio» (o «Ufficializza») → dopo la resa le regole
   spuntate mettono in coda i post da sole (chiave fissa resa+regola: mai due volte),
   avviso nel canale staff con le ore. Qui c'è solo il comando:
   - l'interruttore «🤖 Automatiche» sempre visibile nella testata del Calendario
     (rpc social_auto_imposta: in PAUSA ferma anche i post automatici già in coda);
   - le regole (config.social_piano, rpc social_regole_salva: controlli nel database);
   - «Cosa uscirebbe» su una gara vera (funzione social, azione piano_anteprima: non scrive);
   - gli ultimi giri (social_auto_coda, sola lettura).
   Costo: aprire la finestra = 1 lettura di social_auto_coda (5 righe) + 1 manifesto da
   GitHub per i nomi delle grafiche. Il Calendario non legge niente in più. */
const SOC_GIORNI=["la sera della gara","il giorno dopo","dopo 2 giorni","dopo 3 giorni","dopo 4 giorni","dopo 5 giorni","dopo 6 giorni"];
const socialAutoOn=()=>SOCIAL.cfg?.auto==="accesa";
const socialRegolaNome=id=>((SOCIAL.cfg?.piano||[]).find(r=>r.id===id)?.nome)||id;
function socialAutoBtn(){ const on=socialAutoOn(); return `<button class="ghost soc-autob ${on?"on":"off"}" id="socAuto" title="Le uscite automatiche dopo il clic della Direzione Gara: interruttore e regole">🤖 Automatiche: ${on?"ACCESE":"IN PAUSA"}</button>`; }
function socialRegolaVuota(){ return {id:"r-"+Array.from(crypto.getRandomValues(new Uint8Array(3)),b=>b.toString(16).padStart(2,"0")).join(""),nome:"Nuova uscita",attiva:false,sessione:"gara",grafiche:["03"],formato:"post",quando:"giorno",giorno:1,ora:"19:00",piattaforme:["instagram","facebook"],serve:"provvisorio"}; }
function socialRegolaHtml(r,k,tit){
  const g=(r.grafiche||[]).join(" "), q=r.quando||"giorno";
  return `<div class="soc-pl soc-rg ${r.attiva?"":"off"}" data-k="${k}" data-id="${esc(r.id)}">
    <input type="checkbox" data-f="attiva" ${r.attiva?"checked":""} title="Spunta = la regola lavora" style="margin-top:8px;width:20px;height:20px">
    <div style="display:flex;flex-direction:column;gap:8px;min-width:0">
      <div class="soc-crow"><input data-f="nome" value="${esc(r.nome||"")}" maxlength="60" aria-label="Nome della regola"><button class="ghost" data-del title="Togli questa regola" style="padding:6px 10px">✕</button></div>
      <div class="soc-rgr">
        <label>Dopo la <select data-f="sessione"><option value="gara" ${r.sessione!=="qualifica"?"selected":""}>gara</option><option value="qualifica" ${r.sessione==="qualifica"?"selected":""}>qualifica sola (prima della gara)</option></select></label>
        <label><select data-f="formato"><option value="post" ${r.formato!=="storia"?"selected":""}>Post</option><option value="storia" ${r.formato==="storia"?"selected":""}>Storia 24 h</option></select></label>
        <label>Grafiche <input data-f="grafiche" value="${esc(g)}" placeholder="es. 02 01" inputmode="numeric"></label></div>
      <div class="soc-meta" data-tit>${esc(tit(r.grafiche))}</div>
      <div class="soc-rgr">
        <label>Quando <select data-f="quando"><option value="subito" ${q==="subito"?"selected":""}>subito (fra 5 minuti)</option><option value="dopo" ${q==="dopo"?"selected":""}>dopo … minuti</option><option value="giorno" ${q==="giorno"?"selected":""}>giorno e ora</option></select></label>
        <label data-q="dopo" ${q==="dopo"?"":"hidden"}><input type="number" data-f="dopo_min" min="5" max="1440" step="5" value="${esc(String(r.dopo_min||30))}"> minuti</label>
        <label data-q="giorno" ${q==="giorno"?"":"hidden"}><select data-f="giorno">${SOC_GIORNI.map((t,i)=>`<option value="${i}" ${Number(r.giorno||0)===i?"selected":""}>${t}</option>`).join("")}</select> alle <input type="time" data-f="ora" value="${esc(r.ora||"19:00")}" step="300"></label></div>
      <div class="soc-rgr">
        <label class="soc-ck"><input type="checkbox" data-p="instagram" ${(r.piattaforme||[]).includes("instagram")?"checked":""}> Instagram</label>
        <label class="soc-ck"><input type="checkbox" data-p="facebook" ${(r.piattaforme||[]).includes("facebook")?"checked":""}> Facebook</label>
        <label class="soc-ck" title="Senza spunta basta «Pubblica provvisorio»"><input type="checkbox" data-f="uff" ${r.serve==="ufficiale"?"checked":""}> aspetta l'Ufficializza</label></div>
    </div></div>`;
}
function socialRegolaLeggi(el){
  const v=f=>el.querySelector(`[data-f="${f}"]`);
  const q=v("quando").value, formato=v("formato").value;
  const r={id:el.dataset.id,nome:v("nome").value.trim(),attiva:v("attiva").checked,sessione:v("sessione").value,
    grafiche:v("grafiche").value.split(/[\s,;+]+/).filter(Boolean).map(c=>c.replace(/\D/g,"").padStart(2,"0").slice(-2)),
    formato,quando:q,piattaforme:[...el.querySelectorAll("[data-p]")].filter(x=>x.checked).map(x=>x.dataset.p),
    serve:v("uff").checked?"ufficiale":"provvisorio"};
  if(q==="dopo") r.dopo_min=Math.round(Number(v("dopo_min").value)||0);
  if(q==="giorno"){ r.giorno=Number(v("giorno").value)||0; r.ora=v("ora").value||"19:00"; }
  return r;
}
async function socialAuto(){
  await socialCfg(true);
  document.getElementById("socOv")?.remove();
  const ov=document.createElement("div"); ov.className="soc-ov"; ov.id="socOv";
  let regole=JSON.parse(JSON.stringify((SOCIAL.cfg?.piano||[]).filter(r=>r&&r.id)));
  const vecchie=(SOCIAL.cfg?.piano||[]).length-regole.length;
  let titoli={}; let sporco=false;
  const tit=cs=>(cs||[]).map(c=>`${c} ${titoli[c]||"?"}`).join(" · ");
  const gare=(SOCIAL.indice?.gare||[]).filter(g=>g.gara_id!==FOTO_GARA&&g.stagione_id===season);
  ov.innerHTML=`<div class="soc-det soc-comp" style="max-width:860px"><div class="side" style="gap:12px">
    <div style="display:flex;gap:8px;align-items:center"><div style="font-family:var(--fd);font-weight:800;font-style:italic;font-size:22px">🤖 Uscite automatiche</div><button class="soc-x" id="socX" title="Chiudi (Esc)">✕</button></div>
    <div id="socAsw"></div>
    <div class="small">Partono <b>solo</b> dal clic della Direzione Gara: «Pubblica provvisorio» (o «Ufficializza», se la regola lo chiede). Dopo la resa delle grafiche (~5 minuti) i post entrano nel Calendario col 🤖 e arriva un avviso nel canale staff con le ore. Ogni regola esce <b>una volta sola</b> per gara, anche se la DG ripubblica; un post annullato non torna; se le stesse grafiche le hai già programmate a mano, la regola si salta. Un'ora già passata da meno di 12 ore = esce fra 5 minuti; da più di 12 ore = saltata.${vecchie?`<br><span style="color:var(--warn)">⚠ ${vecchie} righe del piano vecchio (senza id) non sono regole automatiche: salvando spariscono.</span>`:""}</div>
    <div id="socRg"></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="ghost" id="socRgAdd">+ Aggiungi una regola</button><button id="socRgOk" style="margin-left:auto">Salva le regole</button></div>
    <div class="small" id="socRgMsg"></div>
    <div class="soc-pub"><div class="soc-pub-h">Cosa uscirebbe</div>
      <div class="small">Con le regole <b>salvate</b> e l'ora di adesso, su una resa vera. Non scrive niente.</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px"><select id="socAnG">${gare.map(g=>`<option value="${g.gara_id}">${esc(g.categoria)} · ${esc(g.gp_nome)} R${g.round??"?"}${socialEtic(g,true)} (${esc(g.stato||"")})</option>`).join("")||`<option value="">nessuna resa in questa stagione</option>`}</select><button class="sec" id="socAnOk" ${gare.length?"":"disabled"}>Mostra</button></div>
      <div id="socAn" class="soc-giri" style="margin-top:8px"></div></div>
    <div class="soc-pub"><div class="soc-pub-h">Ultimi giri</div><div id="socGiri" class="soc-giri">Leggo…</div></div>
  </div></div>`;
  document.body.appendChild(ov);
  const $=id=>document.getElementById(id);
  const chiudi=()=>{ if(sporco&&!confirm("Hai cambiato le regole senza salvarle. Chiudere lo stesso?")) return; ov.remove(); document.removeEventListener("keydown",tasti); };
  const tasti=e=>{ if(e.key==="Escape"&&!e.target?.matches?.("input,textarea,select")) chiudi(); };
  document.addEventListener("keydown",tasti); ov.onclick=e=>{ if(e.target===ov) chiudi(); }; $("socX").onclick=chiudi;
  const sw=()=>{ const on=socialAutoOn();
    $("socAsw").innerHTML=`<div class="soc-asw ${on?"on":"off"}"><div><b>${on?"ACCESE":"IN PAUSA"}</b><div class="small">${on?"Al prossimo «Pubblica provvisorio» le regole spuntate mettono in coda i post da sole.":"Non si mette in coda niente da solo. I post automatici già in coda restano fermi finché non riaccendi. Le pubblicazioni della DG fatte in pausa non si recuperano: quelle uscite programmale a mano."}</div></div><button id="socAswB" class="${on?"ghost":""}">${on?"Metti in pausa":"Accendi"}</button></div>`;
    $("socAswB").onclick=async()=>{
      const nuovo=socialAutoOn()?"pausa":"accesa";
      if(!confirm(nuovo==="accesa"?"Accendere le uscite automatiche?\n\nDal prossimo «Pubblica provvisorio» della DG le regole spuntate mettono in coda i post da sole. Arriva un avviso nel canale staff con le ore; si annullano dal Calendario.":"Mettere in pausa le uscite automatiche?\n\nNiente di nuovo in coda, e i post automatici già in coda si FERMANO (restano nel Calendario come «ferma»). Riaccendendo tornano in coda quelli con l'ora ancora davanti.")) return;
      $("socAswB").disabled=true;
      const {data,error}=await sb.rpc("social_auto_imposta",{p_stato:nuovo});
      if(error){ $("socAswB").disabled=false; return $("socRgMsg").innerHTML=`<span class="soc-err">✗ ${esc(error.message)}</span>`; }
      SOCIAL.cfg={...SOCIAL.cfg,auto:data.stato}; sw();
      const b=document.getElementById("socAuto"); if(b) b.outerHTML=socialAutoBtn(), document.getElementById("socAuto").onclick=()=>socialAuto();
      $("socRgMsg").innerHTML=`<span style="color:var(--ok)">✔ ${data.stato==="accesa"?"Accese":"In pausa"}.${data.post_toccati?` ${data.post_toccati} post automatici ${data.stato==="accesa"?"tornati in coda":"fermati"}.`:""}${data.restano_fermi?` ${data.restano_fermi} restano fermi (ora già passata): annullali dalla Lista, o li riconferma il superadmin.`:""}</span>`;
      SOCIAL.sporco=true;
    };
  };
  const disegna=()=>{
    $("socRg").innerHTML=regole.length?regole.map((r,k)=>socialRegolaHtml(r,k,tit)).join(""):`<div class="muted">Nessuna regola: aggiungine una.</div>`;
    $("socRg").querySelectorAll(".soc-rg").forEach(el=>{
      const k=+el.dataset.k;
      const agg=()=>{ regole[k]=socialRegolaLeggi(el); sporco=true; el.classList.toggle("off",!regole[k].attiva);
        el.querySelector("[data-tit]").textContent=tit(regole[k].grafiche);
        el.querySelectorAll("[data-q]").forEach(x=>x.hidden=x.dataset.q!==regole[k].quando); };
      el.querySelectorAll("input,select").forEach(x=>{ x.oninput=agg; x.onchange=agg; });
      el.querySelector("[data-del]").onclick=()=>{ if(!confirm(`Togliere la regola «${regole[k].nome}»?\nI post che ha già messo in coda restano.`)) return; regole.splice(k,1); sporco=true; disegna(); };
    });
  };
  $("socRgAdd").onclick=()=>{ regole.push(socialRegolaVuota()); sporco=true; disegna(); $("socRg").lastElementChild?.scrollIntoView({block:"nearest"}); };
  $("socRgOk").onclick=async()=>{
    $("socRgOk").disabled=true; $("socRgMsg").textContent="Salvo…";
    const {data,error}=await sb.rpc("social_regole_salva",{p_regole:regole});
    $("socRgOk").disabled=false;
    if(error) return $("socRgMsg").innerHTML=`<span class="soc-err">✗ Non salvate: ${esc(error.message)}</span>`;
    sporco=false; SOCIAL.cfg={...SOCIAL.cfg,piano:regole,pianoErr:null};
    $("socRgMsg").innerHTML=`<span style="color:var(--ok)">✔ Salvate (${data.n} regole, ${regole.filter(r=>r.attiva).length} spuntate). Valgono dalla prossima pubblicazione della DG.</span>`;
  };
  $("socAnOk").onclick=async()=>{
    const g=+$("socAnG").value; if(!g) return;
    if(sporco) $("socAn").innerHTML=`<div style="color:var(--warn)">⚠ Hai modifiche non salvate: l'anteprima usa le regole salvate.</div>`; else $("socAn").innerHTML="";
    $("socAn").innerHTML+=`<div class="muted">Calcolo…</div>`;
    try{
      const r=await socialFunzione({azione:"piano_anteprima",gara_id:g});
      $("socAn").innerHTML=(sporco?`<div style="color:var(--warn)">⚠ Regole non salvate: questa è l'anteprima di quelle salvate.</div>`:"")+
        `<div>Resa ${r.resa} · ${r.modo==="qualifica"?"qualifica":"gara"} · grafiche ${r.bollo==="ufficiale"?"ufficiali":"provvisorie"}</div>`+
        ((r.piano||[]).map(x=>x.quando?`<div>• <b>${esc(socialGiorno(x.quando))} ${esc(socialOra(x.quando))}</b> — ${esc(x.nome)}${x.formato==="storia"?" (storia)":""} [${esc((x.codici||[]).join("+"))}]${x.nota?` · <span style="color:var(--warn)">${esc(x.nota)}</span>`:""}${x.mancano?.length?` · mancano ${esc(x.mancano.join(", "))}`:""}</div>`
          :`<div style="opacity:.75">↷ ${esc(x.nome)} — ${esc(x.salta)}</div>`).join("")||`<div class="muted">Nessuna regola per questa sessione.</div>`);
    }catch(e){ $("socAn").innerHTML=`<span class="soc-err">✗ ${esc(e.message)}</span>`; }
  };
  sw(); disegna();
  /* i nomi delle grafiche: dal manifesto della gara più recente (GitHub, non Supabase) */
  const ug=gare.find(g=>!socialSola(g))||(SOCIAL.indice?.gare||[]).find(g=>g.gara_id!==FOTO_GARA&&!socialSola(g));
  if(ug) socialJson(`${ug.cartella}manifesto.json`).then(m=>{ (m.voci||[]).forEach(v=>titoli[v.codice]=v.titolo); ["05","06","07","08"].forEach(c=>titoli[c]=titoli[c]||{"05":"POLE","06":"PRIMA FILA","07":"GRIGLIA","08":"SCHIERAMENTO"}[c]);
    document.querySelectorAll("#socRg .soc-rg").forEach(el=>{ const r=regole[+el.dataset.k]; if(r) el.querySelector("[data-tit]").textContent=tit(r.grafiche); }); }).catch(()=>{});
  const {data:giri,error:eg}=await sb.from("social_auto_coda").select("id,resa_id,modo,fase,stato,creato_il,aggiornato_il,esito").order("id",{ascending:false}).limit(5);
  if($("socGiri")) $("socGiri").innerHTML=eg?`<span class="soc-err">✗ ${esc(eg.message)}</span>`:(giri||[]).length?(giri||[]).map(x=>{ const e=x.esito||{};
    return `<div>${esc(socialQuando(x.creato_il))} · resa ${x.resa_id} (${x.modo==="qualifica"?"qualifica":"gara"}, ${esc(x.fase)}) · <b>${esc(x.stato)}</b>${e.nuovi?` · ${e.nuovi.length} in coda`:""}${e.saltate?.length?` · ${e.saltate.length} saltate`:""}${e.errori?.length?` · <span class="soc-err">${e.errori.length} errori</span>`:""}${e.motivo?` · ${esc(e.motivo)}`:""}${e.prova?" · PROVA":""}</div>`; }).join(""):`<div class="muted">Ancora nessuna pubblicazione della DG da quando esistono.</div>`;
}

/* ---- la Coda ---- */
const SOC_ET={in_attesa:"🗓 in coda",in_invio:"… in invio",pubblicato:"✔ uscita",parziale:"◐ in parte",errore:"✗ non uscita",incerto:"? da verificare",annullato:"annullata",da_ricontrollare:"⚠ ferma"};
const socialPuo=p=>me&&(me.ruolo==="superadmin"||p.creato_da===me.user_id);
/* C3: un post messo da una regola automatica non ha autore → lo spostano e lo annullano tutti gli admin
   (social_sposta / social_annulla lo permettono dal 05/10). «Riconferma» resta del superadmin (logica.ts). */
const socialPuoMuovi=p=>socialPuo(p)||(!!p.regola&&!!me&&["superadmin","admin"].includes(me.ruolo));
const socialChi=e=>esc(String(e||"?").split("@")[0]);
/* Q1 (02/10/2026): una cartella resa SOLO dalla qualifica (05-08, prima della
   gara) ha modo "qualifica" nell'indice e nel manifesto; le vecchie non ce l'hanno = gara. */
function socialQuali(x){ return x?.modo==="qualifica"; }
/* Q1-bis (06/10/2026): le rese «da sole» prima della gara — qualifica, sprint
   shootout (05-08 «POLE SPRINT») e sprint (10). Le vecchie senza modo = gara. */
const SOC_SOLE={qualifica:{nome:"Qualifica",pronta:"🅿️ POLE pronta"},sprint_qualifica:{nome:"Qualifica Sprint",pronta:"🅿️ POLE SPRINT pronta"},sprint:{nome:"Sprint",pronta:"🏁 SPRINT pronta"}};
function socialSola(x){ return !!SOC_SOLE[x?.modo]; }
function socialEtic(x,minuscolo){ const s=SOC_SOLE[x?.modo]; return s?" · "+(minuscolo?s.nome.toLowerCase():s.nome):""; }
function socialGaraDi(id){ return id===FOTO_GARA?FOTO_G:(SOCIAL.indice?.gare||[]).find(x=>x.gara_id===id); }
function socialMin(p,f,ver){ if(socialReel(p)){ const v=(p.immagini||[]).find(x=>x.file===(f&&f.file||f))||(p.immagini||[])[0]; return v?.copertina||""; }
  /* f può essere l'immagine stessa (carosello misto: ogni immagine ha la sua gara) o solo il nome file */
  const x=typeof f==="object"&&f?f:(p.immagini||[]).find(i=>i.file===f); const file=x?.file??f;
  return `${SOCIAL_BASE}/gare/${x?.gara??p.gara_id}/${socialFmt(p)==="storia"?"storie/min":"min"}/${encodeURIComponent(file)}?v=${encodeURIComponent(ver||x?.versione||p.versione_grafica||"")}`; }
async function socialCoda(silenzio,forzaEventi){
  const box=document.getElementById("socCoda"); if(!box) return;
  if(!silenzio){ socialCalSmonta(); box.innerHTML=`<div class="muted">Leggo la coda…</div>`; }
  /* C1: 60 giorni invece di 7 (il calendario guarda indietro); la Lista filtra da sé gli ultimi 7 */
  const da7=new Date(Date.now()-60*86400e3).toISOString();
  const [{data,error}]=await Promise.all([sb.from("post_social")
    .select("id,creato_il,aggiornato_il,creato_da,creato_da_email,gara_id,immagini,piattaforme,stato,programmato_per,prossimo_tentativo,uscito_il,ig_permalink,fb_permalink,errore,nota,prova,tentativi,versione_grafica,annullato_da_email,spostato_da_email,formato,regola,esiti")
    .or(`stato.in.(in_attesa,in_invio,da_ricontrollare),aggiornato_il.gte.${da7}`)
    .order("id",{ascending:false}).limit(500),socialEventiLeggi(forzaEventi),socialPromLeggi()]);
  if(error){ if(document.getElementById("socCoda")) document.getElementById("socCoda").innerHTML=`<div class="msg e">⚠ Coda non letta: ${esc(error.message)}</div>`; return; }
  SOCIAL.coda=data||[]; socialCodaDisegna();
}
function socialCodaDisegna(){
  const box=document.getElementById("socCoda"); if(!box) return;
  const tutti=SOCIAL.coda||[], ora=Date.now(), fine=socialFineLunedi();
  const quando=p=>Date.parse(p.prossimo_tentativo||p.programmato_per||p.creato_il);
  const guardare=tutti.filter(p=>["da_ricontrollare","errore","incerto","parziale"].includes(p.stato)&&Date.parse(p.aggiornato_il)>=ora-7*86400e3).sort((a,b)=>Date.parse(b.aggiornato_il)-Date.parse(a.aggiornato_il));
  const coda=tutti.filter(p=>p.stato==="in_attesa"||p.stato==="in_invio").sort((a,b)=>quando(a)-quando(b));
  const entro=coda.filter(p=>quando(p)<=fine), dopo=coda.filter(p=>quando(p)>fine);
  const uscite=tutti.filter(p=>p.stato==="pubblicato"&&Date.parse(p.uscito_il||p.aggiornato_il)>=ora-48*3600e3).sort((a,b)=>Date.parse(b.uscito_il||b.aggiornato_il)-Date.parse(a.uscito_il||a.aggiornato_il));
  const annullati=tutti.filter(p=>p.stato==="annullato"&&Date.parse(p.aggiornato_il)>=ora-48*3600e3);
  const modo=SOCIAL.codaModo||"lista";
  let corpo;
  if(modo!=="lista"){
    socialCalSmonta();
    const stretto=window.innerWidth<=820;
    const serateErr=SOCIAL.eventiErr?`<span style="color:var(--warn)">⚠ serate non lette: ${esc(SOCIAL.eventiErr)}</span>`:"";
    box.innerHTML=`<div class="soc-leg"><span><i style="background:#6cc6ff"></i>In coda</span><span><i style="background:var(--ok)"></i>Uscita</span><span><i style="background:var(--warn)"></i>Da guardare</span><span><i style="background:#d7a6ff"></i>Storia</span><span><i style="background:#ff6fae"></i>Promemoria TikTok/YouTube</span><span><i style="background:rgba(255,143,51,.5)"></i>Serata ÉLITE</span><span><i style="background:rgba(108,198,255,.5)"></i>Serata ROOKIE</span>${serateErr}</div>
      <div class="soc-cal"><details class="soc-vass" id="socVass" ${stretto?"":"open"}><summary>Da programmare</summary>${socialVassHtml()}</details>
      <div class="soc-calmain"><div id="socFC"></div></div></div>`;
    box.insertAdjacentHTML("afterbegin",`<div style="margin:0 0 8px"><button class="sec" id="socPromNew">＋ Promemoria TikTok / YouTube</button></div>`);
    socialPromWire(box);
    socialVassWire(); socialSlotAgg();
    socialCalMonta();
    const pc=document.getElementById("socPc"); if(pc) socialSchedaPost(+pc.dataset.id);
    return;
  } else {
    const perGiorno=l=>{ const gr={}; l.forEach(p=>{ const k=socialChiaveGiorno(new Date(quando(p)).toISOString()); (gr[k]=gr[k]||[]).push(p); });
      return Object.keys(gr).sort().map(k=>`<div class="soc-dh">${esc(socialGiorno(new Date(quando(gr[k][0])).toISOString()))}</div>${gr[k].map(p=>socialCard(p)).join("")}`).join(""); };
    corpo=`<div class="soc-sez">Da qui a lunedì ${esc(new Date(fine-60e3).toLocaleDateString("it-IT",{timeZone:SOC_TZ,day:"2-digit",month:"2-digit"}))} · ${entro.length} ${entro.length===1?"post":"post"}</div>
      ${entro.length?perGiorno(entro):`<div class="muted" style="margin:6px 0 14px">Niente in programma. Si programma dalla scheda di una grafica («Programma») o scegliendone più d'una (carosello).</div>`}
      ${dopo.length?`<div class="soc-sez">Più avanti</div>${perGiorno(dopo)}`:""}`;
  }
  box.innerHTML=`${guardare.length?`<div class="soc-sez warn">⚠ Da guardare (${guardare.length})</div>${guardare.map(p=>socialCard(p)).join("")}`:""}
    ${corpo}
    ${socialPromSezione()}
    ${uscite.length?`<div class="soc-sez">Uscite nelle ultime 48 ore</div>${uscite.map(p=>socialCard(p)).join("")}`:""}
    ${annullati.length?`<details class="soc-ann"><summary>Annullate nelle ultime 48 ore (${annullati.length})</summary>${annullati.map(p=>socialCard(p)).join("")}</details>`:""}`;
  box.querySelectorAll("[data-azione]").forEach(b=>b.onclick=()=>socialAzione(b.dataset.azione,+b.dataset.id,b));
  socialPromWire(box);
}
function socialCard(p,stretta){
  const gi=socialGaraDi(p.gara_id); const q=p.prossimo_tentativo||p.programmato_per;
  const imm=p.immagini||[]; const vis=imm.slice(0,stretta?3:5);
  const ora=q&&["in_attesa","in_invio"].includes(p.stato)?socialOra(q):p.uscito_il?socialOra(p.uscito_il):"";
  const puo=socialPuo(p), muovi=socialPuoMuovi(p);
  const bott=[];
  if(muovi&&p.stato==="in_attesa") bott.push(`<button class="sec" data-azione="sposta" data-id="${p.id}">Sposta</button>`,`<button class="ghost" data-azione="annulla" data-id="${p.id}">Annulla</button>`);
  if(puo&&["da_ricontrollare","errore"].includes(p.stato)) bott.push(`<button data-azione="riconferma" data-id="${p.id}">Riconferma…</button>`,`<button class="ghost" data-azione="annulla" data-id="${p.id}">Annulla</button>`);
  else if(muovi&&["da_ricontrollare","errore"].includes(p.stato)) bott.push(`<button class="ghost" data-azione="annulla" data-id="${p.id}">Annulla</button>`);
  const link=[p.ig_permalink?`<a href="${esc(p.ig_permalink)}" target="_blank" rel="noopener">Instagram</a>`:"",p.fb_permalink?`<a href="${esc(p.fb_permalink)}" target="_blank" rel="noopener">Facebook</a>`:"",
    p.esiti?.youtube?.link?`<a href="${esc(p.esiti.youtube.link)}" target="_blank" rel="noopener">YouTube</a>`:"",p.esiti?.tiktok?.url?`<a href="${esc(p.esiti.tiktok.url)}" target="_blank" rel="noopener">TikTok</a>`:p.esiti?.tiktok?.posta?`<span>TikTok: bozza nella posta</span>`:""].filter(Boolean).join(" · ");
  return `<div class="soc-card ${stretta?"stretta":""} st-${esc(p.stato)}" id="socCard${p.id}">
    <div class="soc-cora">${esc(ora)}</div>
    <div class="soc-cimg">${vis.map(x=>`<img loading="lazy" ${socialFmt(p)==="storia"||socialReel(p)?'class="st" ':""}src="${socialMin(p,x)}" alt="">`).join("")}${imm.length>vis.length?`<span class="piu">+${imm.length-vis.length}</span>`:""}</div>
    <div class="soc-cinfo">
      <div class="soc-crow"><span class="soc-st">${esc(SOC_ET[p.stato]||p.stato)}</span>${socialFmt(p)==="storia"?`<span class="soc-storia-chip">STORIA · 24 h</span>`:""}${socialReel(p)?`<span class="soc-storia-chip">🎬 ${p.formato==="video"?"VIDEO":"REEL"}</span>`:""}${p.prova?`<span class="soc-prova">PROVA</span>`:""}${p.regola?`<span class="soc-autoc" title="Messo in coda da una regola automatica">🤖 ${esc(socialRegolaNome(p.regola))}</span>`:""}${imm.length>1?`<span class="soc-meta">carosello ${imm.length}</span>`:""}</div>
      <div class="soc-ct">${socialReel(p)?esc(imm[0]?.titolo||imm[0]?.file||"Reel"):`${socialMisto(p)?"Carosello misto":gi?`${esc(gi.categoria)} · ${esc(gi.gp_nome)}${gi.gara_id===FOTO_GARA?"":" R"+(gi.round??"?")}${socialEtic(gi)}`:`gara ${p.gara_id}`} — ${esc(imm.map(x=>x.codice||x.file).join(", "))}`}</div>
      <div class="soc-meta">${(p.piattaforme||[]).map(x=>SOC_PIATT[x]||x).join(" + ")} · messo da ${socialChi(p.creato_da_email)}${p.spostato_da_email?` · spostato da ${socialChi(p.spostato_da_email)}`:""}${p.annullato_da_email?` · annullato da ${socialChi(p.annullato_da_email)}`:""}${link?` · ${link}`:""}</div>
      ${p.errore?`<div class="soc-err">${esc(p.errore)}</div>`:""}${p.nota&&(p.prova||/rifatte|riconfermato/.test(p.nota))?`<div class="soc-meta">${esc(p.nota)}</div>`:""}
      ${bott.length?`<div class="soc-cbtn">${bott.join("")}</div>`:""}<div class="soc-cedit" id="socEd${p.id}"></div>
    </div></div>`;
}
/* ====================== C1 (04/10/2026) — IL CALENDARIO ======================
   Chat C1 del PIANO_PANNELLO_ADMIN_2026-10-02: la «Coda» diventa un calendario
   (settimana con le ore, mese) accanto alla Lista di prima, che resta com'era.
   - FullCalendar 6.1.21 (licenza MIT, bundle standard) è DENTRO il sito:
     sito/vendor/fullcalendar-6.1.21/ — niente CDN, niente SRI, la CSP 'self' basta.
     Si carica solo quando apri Settimana o Mese.
   - ⚠ ORA DI ROMA: il calendario gira con timeZone "UTC" e gli diamo l'ORA DI
     ROMA scritta come orologio (socialMuroIso). Così il fuso del telefono o del PC
     non conta e l'ora legale la risolve socialRomaMs, la stessa funzione di
     «Sposta». Al ritorno (trascino un post) si fa il percorso inverso (socialMuroMs).
   - Trascinare un post «in coda» = rpc social_sposta (le stesse regole di «Sposta»:
     almeno fra 2 minuti, al massimo 60 giorni, solo il tuo se non sei superadmin).
     Se il database dice no, il post torna dov'era e c'è il perché. Se dice sì, un
     avviso con «Annulla» rimette l'ora di prima.
   - Un clic su un'ora vuota sceglie QUANDO; poi tocchi una grafica del vassoio e si
     apre la stessa scheda di sempre già su «Programma» a quell'ora. Trascinare una
     grafica dal vassoio sull'ora fa la stessa cosa in un gesto solo. Niente esce
     senza il conferma di sempre.
   - Le serate di gara (tabella evento) sono fasce colorate di 2 ore: ÉLITE arancio,
     ROOKIE azzurro. È una scelta mia: la durata vera della serata non sta nel database.
   - I post ANNULLATI non si disegnano nel calendario (restano in Lista, 48 ore).
   Costo all'apertura: la stessa query di prima su post_social (ora 60 giorni invece
   di 7) + UNA lettura di evento per stagione (~25 righe). Le immagini restano su GitHub. */
const FC_URL=new URL("../../vendor/fullcalendar-6.1.21/index.global.min.js",import.meta.url).href;
let FCP=null;
function socialCaricaFC(){
  if(window.FullCalendar) return Promise.resolve(window.FullCalendar);
  return FCP||(FCP=new Promise((ok,ko)=>{
    const s=document.createElement("script"); s.src=FC_URL;
    s.onload=()=>{
      if(!window.FullCalendar){ FCP=null; return ko(new Error("il file del calendario si è caricato ma è vuoto")); }
      /* il bundle porta con sé un font di icone in data: che la CSP del sito (font-src) rifiuta: le frecce sono testo (buttonIcons:false), quindi la regola si toglie */
      try{ for(const fo of document.styleSheets){ let r; try{ r=fo.cssRules; }catch(_){ continue; } for(let i=r.length-1;i>=0;i--) if(r[i].type===CSSRule.FONT_FACE_RULE&&/fcicons/.test(r[i].cssText)) fo.deleteRule(i); } }
      catch(e){ console.warn("[social] font di FullCalendar non tolto:",e); }
      ok(window.FullCalendar);
    };
    s.onerror=()=>{ FCP=null; ko(new Error("il file del calendario non si carica (vendor/fullcalendar-6.1.21)")); };
    document.head.appendChild(s);
  }));
}
const socialMuroIso=ms=>{ const p=socialRomaParti(ms); return `${p.y}-${socialPad(p.m)}-${socialPad(p.d)}T${socialPad(p.h)}:${socialPad(p.mi)}:00`; };
const socialMuroMs=d=>socialRomaMs(d.getUTCFullYear(),d.getUTCMonth()+1,d.getUTCDate(),d.getUTCHours(),d.getUTCMinutes());
const socialMuroOra=()=>{ const p=socialRomaParti(Date.now()); return new Date(Date.UTC(p.y,p.m-1,p.d,p.h,p.mi,p.s)); };
/* fine di un evento di 45 minuti, ma mai oltre la mezzanotte dello stesso giorno (così non si spezza in due colonne) */
function socialMuroFine(ms,minuti){
  const p=socialRomaParti(ms), fin=Math.min(p.h*60+p.mi+minuti,1439);
  return `${p.y}-${socialPad(p.m)}-${socialPad(p.d)}T${socialPad(Math.floor(fin/60))}:${socialPad(fin%60)}:00`;
}
const socialTempoPost=p=>Date.parse(p.stato==="pubblicato"?(p.uscito_il||p.programmato_per||p.aggiornato_il)
  :socialReel(p)&&p.programmato_per&&!(p.prossimo_tentativo&&Date.parse(p.prossimo_tentativo)>Date.parse(p.programmato_per))?p.programmato_per
  :(p.prossimo_tentativo||p.programmato_per||p.aggiornato_il));
const SOC_CLS={in_attesa:"att",in_invio:"att",pubblicato:"ok",parziale:"warn",errore:"warn",incerto:"warn",da_ricontrollare:"warn"};
const socialCirc=c=>String(c||"").replace(/^./,x=>x.toUpperCase());
async function socialEventiLeggi(forza){
  if(!forza&&SOCIAL.eventi&&SOCIAL.eventiStag===season) return;
  const {data,error}=await sb.from("evento").select("id,round,circuito,tipo_sessione,data_ora_inizio,categoria(nome)").eq("stagione_id",season).order("data_ora_inizio");
  SOCIAL.eventiStag=season; SOCIAL.eventiErr=error?error.message:null; SOCIAL.eventi=error?[]:(data||[]);
}
function socialEventiCal(){
  const ev=[];
  for(const p of SOCIAL.coda||[]){
    if(p.stato==="annullato") continue;
    const ms=socialTempoPost(p); if(!Number.isFinite(ms)) continue;
    const gi=socialGaraDi(p.gara_id), mov=p.stato==="in_attesa"&&socialPuoMuovi(p);
    ev.push({id:"p"+p.id,start:socialMuroIso(ms),end:socialMuroFine(ms,45),
      title:`${p.regola?"🤖 ":""}${gi?`${gi.categoria} R${gi.round??"?"}`:`gara ${p.gara_id}`} · ${(p.immagini||[]).map(x=>x.codice||x.file).join(", ")}`,
      editable:mov,durationEditable:false,
      classNames:["soc-e","soc-e-"+(SOC_CLS[p.stato]||"att"),...(socialFmt(p)==="storia"?["soc-e-storia"]:[]),...(p.prova?["soc-e-prova"]:[]),...(mov?["soc-e-mov"]:[])],
      extendedProps:{post:p}});
  }
  for(const m of SOCIAL.prom||[]){
    if(m.stato==="annullato") continue;
    const ms=promMs(m); if(!Number.isFinite(ms)) continue;
    const mov=m.stato==="in_attesa";
    ev.push({id:"m"+m.id,start:socialMuroIso(ms),end:socialMuroFine(ms,45),title:socialPromTitolo(m),editable:mov,durationEditable:false,
      classNames:["soc-e","soc-e-prom","soc-e-prom-"+m.stato,...(m.prova?["soc-e-prova"]:[]),...(mov?["soc-e-mov"]:[])],extendedProps:{prom:m}});
  }
  for(const e of SOCIAL.eventi||[]){
    const ms=Date.parse(e.data_ora_inizio); if(!Number.isFinite(ms)) continue;
    const k=socialCatK(e.categoria?.nome);
    ev.push({id:"e"+e.id,start:socialMuroIso(ms),end:socialMuroFine(ms,120),display:"background",
      color:k==="E"?"rgba(255,143,51,.17)":"rgba(108,198,255,.17)",classNames:["soc-fascia"],
      title:`${e.categoria?.nome||"?"} R${e.round??"?"} · ${socialCirc(e.circuito)}${e.tipo_sessione&&e.tipo_sessione!=="gara"?" · "+e.tipo_sessione:""} · ${socialOra(e.data_ora_inizio)}`,
      extendedProps:{evento:e}});
  }
  return ev;
}
/* guida dell'ora: col mouse sulla griglia un'etichetta dice giorno e ora (inizio riga) che darebbe un clic o un rilascio, e la riga si accende */
function socialHoraGuida(el){
  let tag=document.getElementById("socHora");
  if(!tag){ tag=document.createElement("div"); tag.id="socHora"; tag.className="soc-hora"; tag.hidden=true; document.body.appendChild(tag); }
  let hl=null;
  const fuori=()=>{ tag.hidden=true; if(hl){ hl.classList.remove("soc-lane-hl"); hl=null; } };
  el.addEventListener("mouseleave",fuori);
  el.addEventListener("mousemove",e=>{
    let col=null; for(const c of el.querySelectorAll(".fc-timegrid-col[data-date]")){ const r=c.getBoundingClientRect(); if(e.clientX>=r.left&&e.clientX<r.right){ col=c; break; } }   // le righe stanno sopra le colonne: la colonna si trova dalla x
    if(!col) return fuori();
    let ln=null; for(const l of el.querySelectorAll(".fc-timegrid-slot-lane")){ const r=l.getBoundingClientRect(); if(e.clientY>=r.top&&e.clientY<r.bottom){ ln=l; break; } }
    if(!ln||!ln.dataset.time) return fuori();
    if(hl!==ln){ if(hl) hl.classList.remove("soc-lane-hl"); ln.classList.add("soc-lane-hl"); hl=ln; }
    const [y,m,d]=col.dataset.date.split("-").map(Number), [h,mi]=ln.dataset.time.split(":").map(Number);
    const gg=new Date(Date.UTC(y,m-1,d,12)).toLocaleDateString("it-IT",{timeZone:"UTC",weekday:"short",day:"2-digit",month:"2-digit"});
    const passata=socialRomaMs(y,m,d,h,mi)<Date.now()+2*60e3;
    tag.className="soc-hora"+(passata?" no":""); tag.textContent=`${gg} · ${socialPad(h)}:${socialPad(mi)}${passata?" · già passata":""}`;
    tag.hidden=false; const w=tag.offsetWidth||140;
    tag.style.left=(e.clientX+16+w>window.innerWidth?e.clientX-w-12:e.clientX+16)+"px"; tag.style.top=(e.clientY+16)+"px";
  });
}
function socialCalSmonta(){
  document.getElementById("socHora")?.remove();
  try{ if(SOCIAL.cal){ SOCIAL.calData=SOCIAL.cal.getDate().toISOString(); SOCIAL.cal.destroy(); } }
  catch(e){ console.error("[social] calendario non smontato:",e); }
  SOCIAL.cal=null;
  try{ SOCIAL.drag?.destroy(); }catch(e){ console.error("[social] vassoio non smontato:",e); }
  SOCIAL.drag=null;
}
function socialToast(t,ok,undo){
  let e=document.getElementById("socToast");
  if(!e){ e=document.createElement("div"); e.id="socToast"; document.body.appendChild(e); }
  e.className="soc-toast "+(ok===false?"e":"o");
  e.innerHTML=`<span>${t}</span>${undo?`<button class="sec" id="socToastU">Annulla</button>`:""}<button class="ghost" id="socToastX" title="Chiudi">✕</button>`;
  e.hidden=false; clearTimeout(e._t); e._t=setTimeout(()=>{ e.hidden=true; },undo?12000:8000);
  e.querySelector("#socToastX").onclick=()=>{ e.hidden=true; };
  if(undo) e.querySelector("#socToastU").onclick=async()=>{ e.hidden=true; await undo(); };
}
/* dal clic o dal rilascio sul calendario all'istante vero (o null + avviso) */
function socialMsDaClic(d,tuttoGiorno){
  const minimo=Date.now()+2*60e3;
  let ms=tuttoGiorno?socialRomaMs(d.getUTCFullYear(),d.getUTCMonth()+1,d.getUTCDate(),13,0):socialMuroMs(d);
  if(!tuttoGiorno){ const riga=Math.floor(ms/(30*60e3))*30*60e3; if(riga>=minimo) ms=riga; }   // un clic nella riga = l'inizio della riga (:00 o :30), come si vede sulla griglia
  if(tuttoGiorno&&ms<minimo&&socialGiornoInput(ms)===socialGiornoInput(Date.now())) ms=Math.ceil((Date.now()+60*60e3)/(5*60e3))*5*60e3;
  if(ms<minimo){ socialToast("Quell'ora è già passata: scegline una dopo adesso.",false); return null; }
  if(ms>Date.now()+60*86400e3){ socialToast("Si programma al massimo a 60 giorni da oggi.",false); return null; }
  return ms;
}
function socialSlotAgg(){
  const e=document.getElementById("socSlot"); if(!e) return;
  if(!SOCIAL.slot){ e.hidden=true; e.innerHTML=""; return; }
  const iso=new Date(SOCIAL.slot).toISOString();
  e.hidden=false;
  e.innerHTML=`<b>${esc(socialGiorno(iso))} alle ${esc(socialOra(iso))}</b> (ora di Roma)<br><span class="soc-meta">Ora tocca una grafica qui sotto.</span> <button class="ghost" id="socSlotX" style="padding:3px 8px;font-size:11px">Togli</button>`;
  e.querySelector("#socSlotX").onclick=()=>{ SOCIAL.slot=null; socialSlotAgg(); };
  document.getElementById("socVass")?.setAttribute("open","");
}
/* ---- il vassoio: grafiche e storie delle ultime gare ---- */
function socialVassHtml(){
  if(!SOCIAL.indice) return `<div class="soc-vh">Da programmare</div><div class="msg e" style="font-size:12.5px">⚠ Grafiche non caricate da GitHub Pages: ${esc(SOCIAL.errore||"nessuna risposta")}.</div><button class="sec" id="socVassRetry">Riprova</button>`;
  socialVassInizio();
  return `<div class="soc-vh">Da programmare</div>
    <div class="soc-slot" id="socSlot" hidden></div>
    <button class="sec" id="socFotoNew" style="width:100%;margin-bottom:8px">📷 Carica una foto</button>
    <div id="socVCal" class="soc-vcal">${socialVassCalInner()}</div>
    <div class="soc-vt">${[["post","Post"],["storia","Storie"]].map(([k,t])=>`<button class="soc-chip ${SOCIAL.vassTipo===k?"on":""}" data-vt="${k}">${t}</button>`).join("")}</div>
    <div class="soc-vgrid" id="socVGrid"><div class="muted" style="grid-column:1/-1">Carico…</div></div>
    <div id="socFotoBar">${socialFotoBarraHtml()}</div>
    <div class="soc-meta" style="margin-top:8px"><b>Tocca</b> una grafica: la pubblichi adesso. <b>Trascinala</b> su un'ora (o clicca prima un'ora vuota): la programmi.</div>`;
}
/* ---- 17/10/2026: IL CALENDARIO DELLE GARE nel vassoio (al posto del menu a tendina) ----
   Un puntino nel colore della categoria (ÉLITE arancio, ROOKIE viola) sul giorno di ogni gara;
   si tocca il giorno e si sceglie Gara / Qualifica / Sprint. Ci stanno SOLO le sessioni che vanno sul
   sito (provvisorie o ufficiali): niente prove, niente gara finta delle foto (quelle sono «Le mie foto»).
   La selezione del carosello (SOCIAL.scelta) NON cambia: si può cambiare giorno e continuare. */
const SOC_COL={E:"#ff5a00",R:"#a541f4"};
function socialSessioni(){
  return (SOCIAL.indice?.gare||[]).filter(x=>x.stagione_id===season&&x.gara_id!==FOTO_GARA&&(x.stato==="provvisorio"||x.stato==="ufficiale")&&Number.isFinite(Date.parse(x.data_gara)));
}
const socialChiaveMs=ms=>{ const p=socialRomaParti(ms); return `${p.y}-${String(p.m).padStart(2,"0")}-${String(p.d).padStart(2,"0")}`; };
/* il giorno di una gara = la sera in cui si è corsa (come il piano: data − 6 ore, ora di Roma) */
const socialGiornoDi=x=>socialChiaveMs(Date.parse(x.data_gara)-6*3600e3);
const socialNomeSess=x=>(!x.modo||x.modo==="gara")?"Gara":(SOC_SOLE[x.modo]?.nome||x.modo);
const SOC_ORD_SESS={gara:0,sprint:1,qualifica:2,sprint_qualifica:3};
const socialOrdSess=x=>SOC_ORD_SESS[x.modo||"gara"]??9;
function socialVassInizio(){
  const ss=socialSessioni();
  if(SOCIAL.vassGara!==FOTO_GARA&&!ss.find(x=>x.gara_id===SOCIAL.vassGara)){
    const ult=[...ss].sort((a,b)=>Date.parse(b.data_gara)-Date.parse(a.data_gara))[0];
    const stessoGiorno=ult?ss.filter(x=>socialGiornoDi(x)===socialGiornoDi(ult)&&x.categoria===ult.categoria):[];
    const pick=stessoGiorno.sort((a,b)=>socialOrdSess(a)-socialOrdSess(b))[0]||ult;
    SOCIAL.vassGara=pick?pick.gara_id:FOTO_GARA;
    SOCIAL.vassGiorno=pick?socialGiornoDi(pick):null;
    if(pick) SOCIAL.vassMese=SOCIAL.vassMese||{y:+socialGiornoDi(pick).slice(0,4),m:+socialGiornoDi(pick).slice(5,7)};
  }
  if(!SOCIAL.vassMese){ const o=socialRomaParti(Date.now()); SOCIAL.vassMese={y:o.y,m:o.m}; }
}
function socialVassCalInner(){
  const ss=socialSessioni(), per={};
  ss.forEach(x=>{ (per[socialGiornoDi(x)]=per[socialGiornoDi(x)]||[]).push(x); });
  const {y,m}=SOCIAL.vassMese, fo=SOCIAL.vassGara===FOTO_GARA;
  const off=(new Date(Date.UTC(y,m-1,1)).getUTCDay()+6)%7, n=new Date(Date.UTC(y,m,0)).getUTCDate();
  const o=socialRomaParti(Date.now()), oggi=`${o.y}-${String(o.m).padStart(2,"0")}-${String(o.d).padStart(2,"0")}`;
  const mk=(yy,mm)=>yy*12+mm-1, ora=mk(o.y,o.m);
  const mesi=ss.map(x=>{ const k=socialGiornoDi(x); return mk(+k.slice(0,4),+k.slice(5,7)); });
  const minM=Math.min(ora,...mesi), maxM=Math.max(ora,...mesi), cur=mk(y,m);
  const nome=new Intl.DateTimeFormat("it-IT",{month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(Date.UTC(y,m-1,1)));
  let celle="";
  for(let i=0;i<off;i++) celle+=`<div></div>`;
  for(let d=1;d<=n;d++){
    const k=`${y}-${String(m).padStart(2,"0")}-${String(d).padStart(2,"0")}`, li=per[k]||[];
    if(!li.length){ celle+=`<div class="soc-cd ${k===oggi?"oggi":""}">${d}</div>`; continue; }
    const cats=[...new Set(li.map(x=>socialCatK(x.categoria)))];
    const tip=cats.map(c=>{ const l=li.filter(x=>socialCatK(x.categoria)===c); const x=l[0]; return `${x.categoria} · ${x.gp_nome} R${x.round??"?"} — ${l.map(socialNomeSess).join(", ")}`; }).join("\n");
    celle+=`<button class="soc-cd has ${k===SOCIAL.vassGiorno&&!fo?"sel":""} ${k===oggi?"oggi":""}" data-g="${k}" title="${esc(tip)}">${d}<span class="pt">${cats.map(c=>`<i style="background:${SOC_COL[c]}"></i>`).join("")}</span></button>`;
  }
  const delGiorno=(SOCIAL.vassGiorno&&!fo)?ss.filter(x=>socialGiornoDi(x)===SOCIAL.vassGiorno):[];
  const gruppi=[...new Set(delGiorno.map(x=>x.categoria))].map(cat=>{
    const l=delGiorno.filter(x=>x.categoria===cat).sort((a,b)=>socialOrdSess(a)-socialOrdSess(b)), x=l[0];
    return `<div class="soc-vsg"><div class="t"><span class="soc-cat ${socialCatK(cat)}">${esc(cat)}</span><b>${esc(x.gp_nome)} · R${x.round??"?"}</b>${socialBollo(x.stato)}</div>
      <div class="b">${l.map(s2=>`<button class="soc-chip ${s2.gara_id===SOCIAL.vassGara?"on":""}" data-vs="${s2.gara_id}">${esc(socialNomeSess(s2))}</button>`).join("")}</div></div>`;
  }).join("");
  return `<button class="soc-chip ${fo?"on":""}" id="socVFoto" style="width:100%;padding:8px 11px">📷 Le mie foto</button>
    <div class="soc-vcn"><button data-vm="-1" ${cur<=minM?"disabled":""} aria-label="Mese prima">‹</button><span>${esc(nome)}</span><button data-vm="1" ${cur>=maxM?"disabled":""} aria-label="Mese dopo">›</button></div>
    <div class="soc-vcg">${["L","M","M","G","V","S","D"].map(w=>`<div class="wd">${w}</div>`).join("")}${celle}</div>
    ${ss.length?"":`<div class="soc-meta" style="margin-top:6px">Nessuna gara pubblicata sul sito per questa stagione.</div>`}${gruppi}`;
}
function socialVassCalRedisegna(){
  const b=document.getElementById("socVCal"); if(!b) return;
  b.innerHTML=socialVassCalInner(); socialVassCalWire();
}
function socialVassCalWire(){
  const b=document.getElementById("socVCal"); if(!b) return;
  b.querySelectorAll("[data-vm]").forEach(x=>x.onclick=()=>{
    const d=SOCIAL.vassMese.y*12+SOCIAL.vassMese.m-1+(+x.dataset.vm); SOCIAL.vassMese={y:Math.floor(d/12),m:d%12+1}; socialVassCalRedisegna(); });
  b.querySelectorAll(".soc-cd.has").forEach(x=>x.onclick=()=>{
    const k=x.dataset.g, li=socialSessioni().filter(s2=>socialGiornoDi(s2)===k);
    SOCIAL.vassGiorno=k;
    if(!li.find(s2=>s2.gara_id===SOCIAL.vassGara)){   // si apre da solo la Gara (o la prima sessione del giorno)
      const pick=[...li].sort((a,b)=>socialOrdSess(a)-socialOrdSess(b))[0]; if(pick) SOCIAL.vassGara=pick.gara_id; }
    socialVassCalRedisegna(); socialVassDisegna(); });
  b.querySelectorAll("[data-vs]").forEach(x=>x.onclick=()=>{ SOCIAL.vassGara=+x.dataset.vs; socialVassCalRedisegna(); socialVassDisegna(); });
  const f=b.querySelector("#socVFoto"); if(f) f.onclick=()=>{ SOCIAL.vassGara=FOTO_GARA; socialVassCalRedisegna(); socialVassDisegna(); };
}
async function socialVassDisegna(){
  const grid=document.getElementById("socVGrid"); if(!grid) return;
  const g=socialGaraDi(SOCIAL.vassGara); if(!g) return;
  const fo=g.gara_id===FOTO_GARA, bar=document.getElementById("socFotoBar"); if(bar){ bar.innerHTML=socialFotoBarraHtml(); socialFotoBarraWire(); }
  let m=SOCIAL.man[g.gara_id];
  if(fo&&!m){ try{ m=await socialFotoManifesto(); }catch(e){ grid.innerHTML=`<div class="msg e" style="grid-column:1/-1">⚠ Foto non lette da GitHub: ${esc(e.message)}</div>`; return; } }
  if(!m){
    try{ m=SOCIAL.man[g.gara_id]=await socialJson(`${g.cartella}manifesto.json`); }
    catch(e){ if(document.getElementById("socVGrid")) document.getElementById("socVGrid").innerHTML=`<div class="msg e" style="grid-column:1/-1">⚠ Manifesto della gara ${g.gara_id} non caricato: ${esc(e.message)}</div>`; return; }
  }
  const gr=document.getElementById("socVGrid"); if(!gr||SOCIAL.vassGara!==g.gara_id) return;
  const st=SOCIAL.vassTipo==="storia", sc=st?null:SOCIAL.scelta;
  const voci=(m.voci||[]).map((v,i)=>({v,i})).filter(x=>!st||x.v.storia);
  gr.innerHTML=voci.length?voci.map(({v,i})=>{ const k=sc?socialSelIdx(g.gara_id,v.file):-1; return `<div class="soc-vth ${st?"st":""} ${k>=0?"on":""}" data-i="${i}" title="${esc(v.codice+" "+(v.titolo||""))}">${k>=0?`<span class="ord">${k+1}</span>`:""}${fo&&!sc?`<button class="soc-fx" data-x="${i}" title="Togli la foto" aria-label="Togli la foto">✕</button>`:""}<img loading="lazy" draggable="false" src="${esc(st?socialImgStoria(g,m,v,true):socialImg(g,m,v,true))}" alt=""><div class="lb"><b>${esc(v.codice)}</b>${esc(v.titolo||"")}</div></div>`; }).join("")
    :`<div class="muted" style="grid-column:1/-1;font-size:12.5px">${fo?"Nessuna foto: premi «Carica una foto».":st?"Nessuna storia in questa resa (nella Libreria: «Rifai grafiche»).":"Nessuna grafica per questa gara."}</div>`;
  gr.onclick=e=>{
    const x=e.target.closest(".soc-fx"); if(x){ e.stopPropagation(); return socialFotoTogli(+x.dataset.x); }
    const t=e.target.closest(".soc-vth"); if(!t) return;
    if(SOCIAL.scelta&&SOCIAL.vassTipo!=="storia") return socialVassScegli(+t.dataset.i);
    socialVassApri(+t.dataset.i);
  };
}
function socialVassApri(i,ms){
  const g=socialGaraDi(SOCIAL.vassGara), m=SOCIAL.man[SOCIAL.vassGara]; if(!g||!m) return;
  SOCIAL.quandoPre=ms||SOCIAL.slot||null;   // niente ora scelta = «Adesso» (pubblica subito, niente coda); con un'ora scelta o un rilascio sul calendario = «Programma»
  SOCIAL.formatoPre=SOCIAL.vassTipo==="storia"?"storia":null;
  SOCIAL.slot=null; socialSlotAgg();
  socialDettaglio(g,m,i);
}
function socialVassWire(){
  const rt=document.getElementById("socVassRetry"); if(rt) rt.onclick=()=>renderSocial(true);
  if(!document.getElementById("socVCal")) return;
  socialVassCalWire();   // la scelta del carosello resta cambiando giorno: si può mescolare gare e foto
  const nf=document.getElementById("socFotoNew"); if(nf) nf.onclick=socialFotoCarica;
  document.querySelectorAll("#socVass [data-vt]").forEach(b=>b.onclick=()=>{ SOCIAL.vassTipo=b.dataset.vt; document.querySelectorAll("#socVass [data-vt]").forEach(x=>x.classList.toggle("on",x===b)); socialVassDisegna(); });
  socialVassDisegna();
}

/* ====================== C2 — LE FOTO CARICATE (05/10/2026) ====================
   Chat C2 del PIANO_PANNELLO_ADMIN_2026-10-02. Una foto caricata a mano è una
   «GARA FINTA» (gare/990000/) sul ramo `uscite` di dhn-social, con un manifesto
   uguale a quello di una resa: programmazione, storia, carosello e riconferma
   funzionano come per le grafiche, senza toccare la logica dei post (funzione
   `social` v6, foto.ts). Qui: il ritaglio nel browser (4:5 post, 9:16 storia),
   l'invio, l'attesa di GitHub Pages e le foto dentro il vassoio.
   ⚠ I media NON vanno su Supabase (D5): la funzione scrive su GitHub; il pannello
   legge da GitHub Pages. Una chiamata alla funzione per foto, zero egress Supabase.
   17/10/2026: il carosello PUÒ mescolare foto, ÉLITE e ROOKIE (scelta unica
   SOCIAL.scelta = [{g,f}], funzione social v11 con `voci`). */
const FOTO_VUOTO={generato:"2026-10-05T00:00:00.000Z",modo:"caricate",categoria:"Foto",gp_nome:"Le tue foto",round:null,stato:"caricate",gara_id:FOTO_GARA,voci:[],saltate:[]};
async function socialFotoManifesto(forza){
  if(!forza&&SOCIAL.man[FOTO_GARA]&&Date.now()-(SOCIAL.fotoT||0)<20000) return SOCIAL.man[FOTO_GARA];
  let m;
  try{ m=await socialJson(`gare/${FOTO_GARA}/manifesto.json`); }
  catch(e){ if(/risponde 404/.test(e.message)) m={...FOTO_VUOTO,voci:[]}; else throw e; }
  SOCIAL.man[FOTO_GARA]=m; SOCIAL.fotoT=Date.now(); return m;
}
function socialFotoBarraHtml(){
  if(SOCIAL.vassTipo==="storia") return "";   // una storia è una sola immagine: niente carosello
  const sc=SOCIAL.scelta;
  return `<button class="ghost" id="socFotoCar" style="width:100%;margin-top:8px" title="Scegli fino a 10 immagini: puoi mescolare ÉLITE, ROOKIE e le tue foto">${sc?"✕ Esci dal carosello":"☐ Carosello (anche misto)"}</button>`
    +(sc?`<div class="soc-qbox" style="margin-top:8px"><div class="small"><b>${sc.length}</b>/10 · tocca le immagini nell'ordine in cui devono uscire${socialSelRiassunto()}</div>
      <div class="soc-meta" style="margin-top:4px">Cambia giorno dal calendario qui sopra (o «Le mie foto») e continua: finiscono nello stesso carosello.</div>
      <button id="socFotoVai" style="width:100%;margin-top:6px" ${sc.length?"":"disabled"}>${sc.length>1?"Prepara carosello":"Prepara post"} →</button></div>`:"");
}
function socialFotoBarraWire(){
  const c=document.getElementById("socFotoCar"); if(c) c.onclick=()=>{ SOCIAL.scelta=SOCIAL.scelta?null:[]; socialSelRefresh(); };
  const v=document.getElementById("socFotoVai");
  if(v) v.onclick=()=>{ if(!SOCIAL.scelta?.length) return; socialComponiSel(); };
}
function socialVassScegli(i){
  const m=SOCIAL.man[SOCIAL.vassGara]; const v=m?.voci?.[i]; if(!v||!SOCIAL.scelta) return;
  if(socialSelToggle(SOCIAL.vassGara,v.file)===false) return;
  socialSelRefresh();
}
async function socialFotoTogli(i){
  const m=SOCIAL.man[FOTO_GARA]; const v=m?.voci?.[i]; if(!v) return;
  if(!confirm(`Togliere la foto «${v.codice} ${v.titolo||""}» dal vassoio?\n\nSi cancella da GitHub. Se è dentro un post (anche già uscito) non si toglie: prima si annulla il post dalla Coda.`)) return;
  try{
    const r=await socialFunzione({azione:"foto_togli",file:v.file});
    SOCIAL.man[FOTO_GARA]=r.manifesto; SOCIAL.fotoT=Date.now();
    if(SOCIAL.scelta) SOCIAL.scelta=SOCIAL.scelta.filter(x=>!(x.g===FOTO_GARA&&x.f===v.file));
    socialToast(`Foto ${esc(v.codice)} tolta.`,true);
  }catch(e){ socialToast(`✗ Non tolta: ${esc(e.message)}`,false); }
  socialVassDisegna();
}
function socialVassVaiFoto(tipo){
  SOCIAL.vassGara=FOTO_GARA; SOCIAL.vassTipo=tipo;
  socialVassCalRedisegna();
  document.querySelectorAll("#socVass [data-vt]").forEach(x=>x.classList.toggle("on",x.dataset.vt===tipo));
  document.getElementById("socVass")?.setAttribute("open","");
  socialVassDisegna();
}
/* aspetta che GitHub Pages serva la foto: la funzione ha già fatto il commit, ma Pages ricostruisce (di solito < 1 minuto) */
async function socialFotoAttendi(voce,msg){
  const base=`${SOCIAL_BASE}/gare/${FOTO_GARA}/`, prova=voce.solo_storia?`storie/min/${voce.file}`:`min/${voce.file}`, t0=Date.now();
  while(Date.now()-t0<180e3){
    try{
      const [a,b]=await Promise.all([fetch(`${base}${prova}?t=${Date.now()}`,{method:"HEAD",cache:"no-store"}),fetch(`${base}manifesto.json?t=${Date.now()}`,{cache:"no-store"})]);
      if(a.ok&&b.ok){ const mj=await b.json(); if((mj.voci||[]).some(v=>v.file===voce.file)) return true; }
    }catch(_){ /* Pages non ancora pronta: si riprova */ }
    msg(`⏳ GitHub sta pubblicando la foto (${Math.round((Date.now()-t0)/1000)} s, di solito meno di un minuto)…`);
    await new Promise(r=>setTimeout(r,4000));
  }
  return false;
}
const socialBlobB64=b=>new Promise((ok,ko)=>{ const r=new FileReader(); r.onload=()=>ok(String(r.result).split(",")[1]); r.onerror=()=>ko(new Error("lettura dell'immagine non riuscita")); r.readAsDataURL(b); });
const socialCanvasBlob=(c,q)=>new Promise((ok,ko)=>c.toBlob(b=>b?ok(b):ko(new Error("il browser non ha prodotto il JPEG")),"image/jpeg",q));

function socialFotoCarica(){
  document.getElementById("socFotoOv")?.remove();
  const FM={post:{W:1080,H:1350,dw:320,dh:400,nome:"Post 4:5",st:null,usa:true},storia:{W:1080,H:1920,dw:225,dh:400,nome:"Storia 9:16",st:null,usa:false}};
  const ov=document.createElement("div"); ov.className="soc-ov"; ov.id="socFotoOv";
  ov.innerHTML=`<div class="soc-det soc-comp soc-fb"><div class="side" style="gap:12px">
    <div style="display:flex;gap:8px;align-items:center"><div class="soc-gt" style="font-size:22px">📷 Carica una foto</div><button class="soc-x" id="socFX" title="Chiudi (Esc)">✕</button></div>
    <div id="socFS"><label class="sec soc-fbtn" for="socFIn">Scegli una foto dal telefono o dal PC</label><input type="file" id="socFIn" accept="image/*" hidden>
      <div class="soc-meta" style="margin-top:8px">Poi la ritagli qui: 4:5 per il post, 9:16 per la storia. La foto va su GitHub (non su Supabase) e compare nel vassoio, pronta da programmare come una grafica.</div></div>
    <div id="socFE" hidden>
      <div class="soc-vt"><button class="soc-chip on" data-f="post">Post 4:5</button><button class="soc-chip" data-f="storia">Storia 9:16</button></div>
      <label class="soc-ck"><input type="checkbox" id="socFUsa" checked> <span id="socFUsaT">Usa questo ritaglio</span></label>
      <div class="soc-fcw"><canvas id="socFCv" class="soc-fcanvas"></canvas></div>
      <div class="soc-frow"><span>−</span><input type="range" id="socFZ" min="0" max="1000" step="1" aria-label="Zoom"><span>+</span>
        <button class="ghost" id="socFRiempi" title="Riempie tutto il riquadro">Riempi</button><button class="ghost" id="socFIntera" title="Mostra la foto intera, con bande nere">Intera</button></div>
      <div class="soc-meta">Trascina per spostare · rotella o due dita per ingrandire. <span id="socFGuida"></span></div>
      <input id="socFT" type="text" maxlength="80" placeholder="Titolo (per riconoscerla nel vassoio)" style="width:100%">
      <textarea class="soc-cap" id="socFD" placeholder="Didascalia (puoi scriverla anche dopo, quando programmi)" style="min-height:84px"></textarea>
      <div class="small" id="socFM"></div>
      <button id="socFGo" style="width:100%">Carica</button>
    </div></div></div>`;
  document.body.appendChild(ov);
  const $=id=>document.getElementById(id);
  let img=null, iw=0, ih=0, cur="post", occupato=false, chiave=crypto.randomUUID();
  const msg=(t,err)=>{ const e=$("socFM"); if(e) e.innerHTML=err?`<span class="soc-err">${t}</span>`:t; };
  const chiudi=()=>{ if(occupato&&!confirm("Il caricamento è in corso: chiudere lo interrompe a metà. Chiudere lo stesso?")) return; ov.remove(); document.removeEventListener("keydown",tasti); try{ img?.close?.(); }catch(_){} };
  const tasti=e=>{ if(e.key==="Escape"&&!e.target?.matches?.("input,textarea")) chiudi(); };
  document.addEventListener("keydown",tasti); ov.onclick=e=>{ if(e.target===ov) chiudi(); }; $("socFX").onclick=chiudi;
  /* --- il riquadro --- */
  const lim=f=>{ const o=FM[f]; const cover=Math.max(o.W/iw,o.H/ih), min=Math.min(o.W/iw,o.H/ih); return {cover,min:Math.min(min,cover),max:cover*5}; };
  const fissa=f=>{ const o=FM[f],s=o.st; if(iw*s.s>=o.W) s.ox=Math.min(0,Math.max(o.W-iw*s.s,s.ox)); else s.ox=(o.W-iw*s.s)/2; if(ih*s.s>=o.H) s.oy=Math.min(0,Math.max(o.H-ih*s.s,s.oy)); else s.oy=(o.H-ih*s.s)/2; };
  const parti=f=>{ const o=FM[f],l=lim(f); o.st={s:l.cover,ox:(o.W-iw*l.cover)/2,oy:(o.H-ih*l.cover)/2}; };
  const disegna=(ctx,f,k,guide)=>{
    const o=FM[f],s=o.st; ctx.setTransform(k,0,0,k,0,0); ctx.imageSmoothingEnabled=true; ctx.imageSmoothingQuality="high";
    ctx.fillStyle="#000"; ctx.fillRect(0,0,o.W,o.H); ctx.drawImage(img,s.ox,s.oy,iw*s.s,ih*s.s);
    if(guide&&f==="storia"){ ctx.fillStyle="#0007"; ctx.fillRect(0,0,o.W,250); ctx.fillRect(0,o.H-340,o.W,340); ctx.strokeStyle="#fff8"; ctx.setLineDash([14,10]); ctx.lineWidth=3; ctx.strokeRect(0,250,o.W,o.H-590); ctx.setLineDash([]); }
  };
  const cv=$("socFCv");
  const mostra=()=>{
    const o=FM[cur],dpr=window.devicePixelRatio||1; cv.width=Math.round(o.dw*dpr); cv.height=Math.round(o.dh*dpr); cv.style.width=o.dw+"px"; cv.style.height=o.dh+"px";
    if(!o.st) parti(cur); fissa(cur); disegna(cv.getContext("2d"),cur,dpr*o.dw/o.W,true);
    const l=lim(cur); $("socFZ").value=String(Math.round(1000*Math.log(o.st.s/l.min)/Math.log(l.max/l.min)));
    $("socFUsa").checked=o.usa; $("socFUsaT").textContent=`Fai anche il ritaglio ${o.nome}`.replace("anche ","")+(cur==="post"?" (consigliato)":"");
    $("socFGuida").textContent=cur==="storia"?"Le zone scure in alto e in basso sono coperte dall'app: lì niente di importante.":"";
    cv.style.opacity=o.usa?"1":".45";
  };
  const zoomA=(px,py,fattore)=>{ const o=FM[cur],s=o.st,l=lim(cur); const s2=Math.min(l.max,Math.max(l.min,s.s*fattore)); s.ox=px-(px-s.ox)*(s2/s.s); s.oy=py-(py-s.oy)*(s2/s.s); s.s=s2; mostra(); };
  document.querySelectorAll("#socFE [data-f]").forEach(b=>b.onclick=()=>{ cur=b.dataset.f; document.querySelectorAll("#socFE [data-f]").forEach(x=>x.classList.toggle("on",x===b)); mostra(); });
  $("socFUsa").onchange=()=>{ FM[cur].usa=$("socFUsa").checked; mostra(); };
  $("socFZ").oninput=()=>{ const o=FM[cur],l=lim(cur),t=+$("socFZ").value/1000; const s2=l.min*Math.pow(l.max/l.min,t); zoomA(o.W/2,o.H/2,s2/o.st.s); };
  $("socFRiempi").onclick=()=>{ parti(cur); mostra(); };
  $("socFIntera").onclick=()=>{ const o=FM[cur],l=lim(cur); o.st={s:l.min,ox:0,oy:0}; fissa(cur); mostra(); };
  const pun=new Map(); let dist0=0;
  cv.onpointerdown=e=>{ cv.setPointerCapture(e.pointerId); pun.set(e.pointerId,{x:e.clientX,y:e.clientY}); if(pun.size===2){ const [a,b]=[...pun.values()]; dist0=Math.hypot(a.x-b.x,a.y-b.y); } };
  cv.onpointermove=e=>{
    const p=pun.get(e.pointerId); if(!p||!img) return; const o=FM[cur],k=o.dw/o.W;
    if(pun.size===1){ o.st.ox+=(e.clientX-p.x)/k; o.st.oy+=(e.clientY-p.y)/k; p.x=e.clientX; p.y=e.clientY; fissa(cur); mostra(); }
    else if(pun.size===2){ p.x=e.clientX; p.y=e.clientY; const [a,b]=[...pun.values()]; const d=Math.hypot(a.x-b.x,a.y-b.y); if(dist0>0){ const r=cv.getBoundingClientRect(); zoomA(((a.x+b.x)/2-r.left)/k,((a.y+b.y)/2-r.top)/k,d/dist0); } dist0=d; }
  };
  cv.onpointerup=cv.onpointercancel=e=>{ pun.delete(e.pointerId); dist0=0; };
  cv.onwheel=e=>{ e.preventDefault(); const o=FM[cur],r=cv.getBoundingClientRect(),k=o.dw/o.W; zoomA((e.clientX-r.left)/k,(e.clientY-r.top)/k,Math.exp(-e.deltaY*0.0015)); };
  /* --- la scelta del file --- */
  $("socFIn").onchange=async()=>{
    const f=$("socFIn").files?.[0]; if(!f) return;
    if(f.size>40*1048576) return msg("Il file pesa oltre 40 MB: scegli una foto più leggera.",true);
    try{ img=await createImageBitmap(f,{imageOrientation:"from-image"}); }
    catch(e){
      try{ img=await new Promise((ok,ko)=>{ const i=new Image(); i.onload=()=>ok(i); i.onerror=()=>ko(new Error("x")); i.src=URL.createObjectURL(f); }); }
      catch(_){ $("socFE").hidden=false; return msg("Il browser non riesce ad aprire questa foto (HEIC?). Usa un JPEG o un PNG: dal telefono, «Più compatibile» nelle impostazioni della fotocamera.",true); }
    }
    iw=img.naturalWidth||img.width; ih=img.naturalHeight||img.height;
    if(iw<540||ih<540){ img=null; return msg(`La foto è piccola (${iw}×${ih}): serve almeno 540 px di lato, altrimenti esce sgranata.`,true); }
    FM.post.st=null; FM.storia.st=null; FM.post.usa=true; FM.storia.usa=false; cur="post";
    $("socFS").hidden=true; $("socFE").hidden=false;
    $("socFT").value=f.name.replace(/\.[^.]+$/,"").replace(/[_\-]+/g," ").trim().slice(0,80)||"Foto";
    document.querySelectorAll("#socFE [data-f]").forEach(x=>x.classList.toggle("on",x.dataset.f==="post"));
    msg(`Foto ${iw}×${ih}. ${Math.min(iw,ih)<1080?"⚠ È più piccola di 1080 px: verrà ingrandita e può uscire morbida.":"Dimensioni ok."}`);
    mostra();
  };
  /* --- l'invio --- */
  const esporta=async f=>{
    const o=FM[f]; if(!o.st) parti(f); fissa(f);
    const c=document.createElement("canvas"); c.width=o.W; c.height=o.H; disegna(c.getContext("2d"),f,1,false);
    let q=0.9, jpg=await socialCanvasBlob(c,q);
    while(jpg.size>2.8*1048576&&q>0.5){ q-=0.1; jpg=await socialCanvasBlob(c,q); }
    const m=document.createElement("canvas"); m.width=360; m.height=Math.round(360*o.H/o.W); const x=m.getContext("2d"); x.imageSmoothingQuality="high"; x.drawImage(c,0,0,m.width,m.height);
    const min=await socialCanvasBlob(m,0.78);
    return {jpg:await socialBlobB64(jpg),min:await socialBlobB64(min),kb:Math.round(jpg.size/1024)};
  };
  $("socFGo").onclick=async()=>{
    if(!img) return;
    if(!FM.post.usa&&!FM.storia.usa) return msg("Scegli almeno un ritaglio: Post 4:5 o Storia 9:16 (spunta «Fai il ritaglio» sul formato).",true);
    const b=$("socFGo"); b.disabled=true; occupato=true;
    try{
      msg("Preparo le immagini…");
      const corpo={azione:"foto_carica",chiave,titolo:$("socFT").value,didascalia:$("socFD").value};
      if(FM.post.usa) corpo.post=await esporta("post");
      if(FM.storia.usa) corpo.storia=await esporta("storia");
      msg(`Carico su GitHub… (${[corpo.post&&`post ${corpo.post.kb} KB`,corpo.storia&&`storia ${corpo.storia.kb} KB`].filter(Boolean).join(" · ")})`);
      const r=await socialFunzione(corpo);
      SOCIAL.man[FOTO_GARA]=r.manifesto; SOCIAL.fotoT=Date.now();
      const pronta=await socialFotoAttendi(r.voce,msg);
      occupato=false; ov.remove(); document.removeEventListener("keydown",tasti);
      if(!document.getElementById("socVGrid")){   // vista Lista (telefono): il vassoio sta nel calendario, ci si porta
        SOCIAL.codaModo="settimana"; document.querySelectorAll("[data-modo]").forEach(x=>x.classList.toggle("on",x.dataset.modo==="settimana")); await socialCodaDisegna();
      }
      socialVassVaiFoto(corpo.post?"post":"storia");
      socialToast(pronta?`📷 Foto <b>${esc(r.voce.codice)}</b> nel vassoio${r.ripetuta?" (era già stata caricata: nessun doppione)":""}.`
        :`📷 Foto <b>${esc(r.voce.codice)}</b> caricata, ma GitHub Pages non l'ha ancora pubblicata: se le miniature restano vuote, premi «↻ Aggiorna» fra un minuto.`,pronta);
    }catch(e){
      occupato=false; b.disabled=false;
      msg(e.rete?"⚠ Rete interrotta: non so se è arrivata. Premi di nuovo «Carica»: la richiesta è la stessa, non farà un doppione.":"✗ "+esc(e.message),true);
    }
  };
}

/* ---- la scheda di un post (clic su un evento) ---- */
function socialSchedaPost(id){
  const p=(SOCIAL.coda||[]).find(x=>x.id===id); let ov=document.getElementById("socPc");
  if(!p){ ov?.remove(); return; }
  if(!ov){
    ov=document.createElement("div"); ov.className="soc-ov"; ov.id="socPc"; document.body.appendChild(ov);
    const chiudi=()=>{ ov.remove(); document.removeEventListener("keydown",esc_); };
    const esc_=e=>{ if(e.key==="Escape"&&!e.target?.matches?.("input,textarea,select")) chiudi(); };
    document.addEventListener("keydown",esc_); ov.onclick=e=>{ if(e.target===ov) chiudi(); }; ov._chiudi=chiudi;
  }
  ov.dataset.id=id;
  const st=socialFmt(p)==="storia";
  ov.innerHTML=`<div class="soc-pcard"><button class="soc-x" id="socPcX" title="Chiudi (Esc)" style="position:absolute;right:12px;top:8px">✕</button>
    <div class="soc-meta" style="margin-bottom:6px">Post n. ${p.id}${p.stato==="in_attesa"?" · si sposta anche trascinandolo nel calendario":""}</div>
    ${socialCard(p)}
    <div class="soc-pcgr">${(p.immagini||[]).map(x=>socialReel(p)?`<a href="${esc(x.url||"")}" target="_blank" rel="noopener" title="Apri il video"><img class="st" src="${esc(socialMin(p,x.file))}" alt=""></a>`:`<a href="${esc(`${SOCIAL_BASE}/gare/${x.gara??p.gara_id}/${st?"storie/":""}${encodeURIComponent(x.file)}?v=${encodeURIComponent(x.versione||p.versione_grafica||"")}`)}" target="_blank" rel="noopener" title="Apri la grafica intera"><img ${st?'class="st" ':""}src="${esc(socialMin(p,x))}" alt=""></a>`).join("")}</div>${socialReel(p)&&p.nota?`<div class="soc-meta" style="margin-top:6px">${esc(p.nota)}</div>`:""}</div>`;
  ov.querySelector("#socPcX").onclick=()=>ov._chiudi();
  ov.querySelectorAll("[data-azione]").forEach(b=>b.onclick=()=>socialAzione(b.dataset.azione,+b.dataset.id,b));
}
/* dopo una scheda di programmazione chiusa: se qualcosa è stato programmato, rilegge la coda */
function socialDopoOv(){
  SOCIAL.quandoPre=null; SOCIAL.formatoPre=null;
  if(SOCIAL.sporco){ SOCIAL.sporco=false; if(SOCIAL.vista==="coda"&&document.getElementById("socCoda")) socialCoda(true); }
}
async function socialCalMonta(){
  const el=document.getElementById("socFC"); if(!el) return;
  let FC; try{ FC=await socialCaricaFC(); }
  catch(e){ if(document.getElementById("socFC")) document.getElementById("socFC").innerHTML=`<div class="msg e">⚠ Calendario non disponibile: ${esc(e.message)}. «Lista» funziona lo stesso.</div>`; return; }
  const el2=document.getElementById("socFC"); if(!el2||SOCIAL.codaModo==="lista") return;     // nel frattempo si è cambiata vista
  socialCalSmonta();
  const stretto=window.innerWidth<=820, mese=SOCIAL.codaModo==="mese";
  const ora=socialRomaParti(Date.now());
  const cal=new FC.Calendar(el2,{
    timeZone:"UTC",locale:"it",firstDay:1,now:socialMuroOra,
    initialView:mese?"dayGridMonth":(stretto?"timeGridTre":"timeGridWeek"),initialDate:SOCIAL.calData||undefined,
    headerToolbar:{left:"prev,next today",center:"title",right:""},buttonText:{today:"Oggi",prev:"‹",next:"›"},buttonIcons:false,   // niente font delle icone: la CSP del sito blocca il font in data:
    height:stretto?Math.max(420,Math.round(window.innerHeight*0.7)):"max(560px, calc(100vh - 300px))",   // telefono: altezza fissa, così «adesso» è già in vista e si scorre dentro
    allDaySlot:false,slotDuration:"00:30:00",slotLabelInterval:"00:30:00",snapDuration:"00:05:00",
    slotLabelFormat:{hour:"2-digit",minute:"2-digit",hour12:false},eventTimeFormat:{hour:"2-digit",minute:"2-digit",hour12:false},
    dayHeaderFormat:{weekday:"short",day:"2-digit",month:"2-digit"},
    views:{dayGridMonth:{dayHeaderFormat:{weekday:"short"}},timeGridTre:{type:"timeGrid",duration:{days:3}}},   // telefono: 3 giorni (7 colonne in 390 px sono illeggibili; dayMinWidth è del plugin a pagamento)
    nowIndicator:true,scrollTime:`${socialPad(Math.max(0,ora.h-2))}:00:00`,scrollTimeReset:false,
    dayMaxEvents:3,moreLinkText:n=>"+"+n,
    editable:false,eventDurationEditable:false,droppable:true,longPressDelay:300,eventLongPressDelay:300,
    events:socialEventiCal(),
    eventContent:(arg)=>{
      const ev=arg.event;
      if(ev.display==="background") return {html:`<div class="soc-fl">${esc(ev.title)}</div>`};
      const mp=ev.extendedProps.prom;
      if(mp){ const hp=socialOra(new Date(promMs(mp)).toISOString()), ic=mp.stato==="fatto"?"✔":mp.stato==="errore"?"⚠":mp.tipo==="link"?"🔗":"🔔";
        return {html:`<div class="soc-ev${arg.view.type==="dayGridMonth"?" m":""}"><div class="t"><b>${esc(hp)}</b> ${ic} ${esc(ev.title)}</div></div>`}; }
      const p=ev.extendedProps.post; if(!p) return undefined;
      const vis=(p.immagini||[])[0], st=socialFmt(p)==="storia"||socialReel(p), hh=socialOra(new Date(socialTempoPost(p)).toISOString());
      const ico=p.stato==="pubblicato"?"✔":["da_ricontrollare","errore","incerto","parziale"].includes(p.stato)?"⚠":"🗓";
      if(arg.view.type==="dayGridMonth") return {html:`<div class="soc-ev m"><b>${esc(hh)}</b> ${ico} ${st?"▮ ":""}${esc(ev.title)}</div>`};
      return {html:`<div class="soc-ev">${vis?`<img ${st?'class="st" ':""}draggable="false" src="${esc(socialMin(p,vis))}" alt="">`:""}<div class="t"><b>${esc(hh)}</b> ${ico}${st?` <span class="sto">${socialReel(p)?(p.formato==="video"?"VIDEO":"REEL"):"STORIA"}</span>`:""}<br>${esc(ev.title)}</div></div>`};
    },
    eventDidMount:(i)=>{ if(i.event.extendedProps.prom){ const mp=i.event.extendedProps.prom; i.el.title=`${PROM_ET[mp.stato]||mp.stato} — clic per aprire${i.event.startEditable?", trascina per spostare":""}`; } if(i.event.extendedProps.post) i.el.dataset.pid=i.event.extendedProps.post.id; if(i.event.extendedProps.post) i.el.title=`${SOC_ET[i.event.extendedProps.post.stato]||i.event.extendedProps.post.stato} — clic per aprire${i.event.startEditable?", trascina per spostare":""}`; },
    eventClick:(i)=>{ i.jsEvent.preventDefault(); if(i.event.extendedProps.prom){ socialSchedaProm(i.event.extendedProps.prom.id); return; } const p=i.event.extendedProps.post; if(p) socialSchedaPost(p.id); },
    dateClick:(i)=>{ const ms=socialMsDaClic(i.date,i.allDay); if(ms==null) return; SOCIAL.slot=ms; socialSlotAgg(); },
    eventAllow:(d)=>{ const ms=socialMuroMs(d.start); return ms>=Date.now()+2*60e3&&ms<=Date.now()+60*86400e3; },
    eventDrop:async(info)=>{
      const mp=info.event.extendedProps.prom;
      if(mp){
        const nuovo=new Date(socialMuroMs(info.event.start)).toISOString(), vecchio=new Date(socialMuroMs(info.oldEvent.start)).toISOString();
        try{ const {error}=await sb.rpc("promemoria_sposta",{p_id:mp.id,p_quando:nuovo}); if(error) throw error; }
        catch(e){ info.revert(); console.error("[social] promemoria non spostato:",e); return socialToast(`✗ Non spostato: ${esc(e.message||e)}`,false); }
        mp.quando=nuovo;
        socialToast(`🔔 Promemoria spostato a <b>${esc(socialGiorno(nuovo))} alle ${esc(socialOra(nuovo))}</b> (ora di Roma)`,true,async()=>{
          try{ const {error}=await sb.rpc("promemoria_sposta",{p_id:mp.id,p_quando:vecchio}); if(error) throw error; mp.quando=vecchio; socialToast(`Rimesso alle ${esc(socialOra(vecchio))}.`,true); }
          catch(e){ console.error("[social] promemoria non rimesso:",e); socialToast(`✗ Non rimesso com'era: ${esc(e.message||e)}. Usa «Sposta» dalla scheda.`,false); }
          socialCoda(true);
        });
        return;
      }
      const p=info.event.extendedProps.post; if(!p){ info.revert(); return; }
      const nuovo=new Date(socialMuroMs(info.event.start)).toISOString(), vecchio=new Date(socialMuroMs(info.oldEvent.start)).toISOString();
      try{
        const {error}=await sb.rpc("social_sposta",{p_id:p.id,p_quando:nuovo});
        if(error) throw error;
      }catch(e){ info.revert(); return socialToast(`✗ Non spostato: ${esc(e.message||e)}`,false); }
      p.programmato_per=nuovo; p.prossimo_tentativo=null; p.spostato_da_email=me?.email||p.spostato_da_email;
      socialToast(`🗓 Post ${p.id} spostato a <b>${esc(socialGiorno(nuovo))} alle ${esc(socialOra(nuovo))}</b> (ora di Roma)`,true,async()=>{
        try{
          const {error}=await sb.rpc("social_sposta",{p_id:p.id,p_quando:vecchio});
          if(error) throw error;
          p.programmato_per=vecchio; socialToast(`Rimesso alle ${esc(socialOra(vecchio))}.`,true);
        }catch(e){ socialToast(`✗ Non rimesso com'era: ${esc(e.message||e)}. Usa «Sposta» dalla scheda del post.`,false); }
        socialCoda(true);
      });
    },
    drop:(info)=>{ const i=+info.draggedEl.dataset.i; const ms=socialMsDaClic(info.date,info.allDay); if(ms==null||!Number.isFinite(i)) return; socialVassApri(i,ms); },
    datesSet:(i)=>{ SOCIAL.calData=i.view.currentStart.toISOString(); },
  });
  SOCIAL.cal=cal; cal.render(); socialHoraGuida(el2);
  const grid=document.getElementById("socVGrid");
  if(grid&&FC.Draggable) SOCIAL.drag=new FC.Draggable(grid,{itemSelector:".soc-vth",eventData:()=>({create:false})});
}

async function socialAzione(az,id,btn){
  const p=(SOCIAL.coda||[]).find(x=>x.id===id); if(!p) return;
  const ed=document.getElementById("socEd"+id); const msg=t=>{ if(ed) ed.innerHTML=t; };
  if(az==="annulla"){
    if(!confirm(`Annullare il post n. ${id} (${(p.immagini||[]).map(x=>x.codice).join(", ")})?\nNon uscirà.`)) return;
    btn.disabled=true;
    const {error}=await sb.rpc("social_annulla",{p_id:id});
    if(error){ btn.disabled=false; return msg(`<span class="soc-err">✗ ${esc(error.message)}</span>`); }
    return socialCoda();
  }
  if(az==="sposta"){
    const q=Date.parse(p.programmato_per);
    ed.innerHTML=`<div class="soc-qbox">${""}<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
      <input type="date" id="socSD${id}" value="${socialGiornoInput(q)}" min="${socialGiornoInput(Date.now())}"><input type="time" id="socSH${id}" value="${socialOraInput(q)}" step="60">
      <button id="socSOk${id}">Salva</button><button class="ghost" id="socSNo${id}">Lascia</button></div><div class="soc-meta" id="socSI${id}">Ora di Roma.</div></div>`;
    document.getElementById("socSNo"+id).onclick=()=>{ ed.innerHTML=""; };
    document.getElementById("socSOk"+id).onclick=async()=>{
      const x=socialLeggiQuando("socSD"+id,"socSH"+id); if(x.errore) return document.getElementById("socSI"+id).innerHTML=`<span class="soc-err">⚠ ${esc(x.errore)}</span>`;
      const {error}=await sb.rpc("social_sposta",{p_id:id,p_quando:x.iso});
      if(error) return document.getElementById("socSI"+id).innerHTML=`<span class="soc-err">✗ ${esc(error.message)}</span>`;
      socialCoda();
    };
    return;
  }
  if(az==="riconferma"&&socialReel(p)){   // C4: il Reel non ha grafiche da ricontrollare, solo una nuova ora
    const pref="socR"+id, base=Math.ceil((Date.now()+30*60e3)/(5*60e3))*5*60e3;
    ed.innerHTML=`<div class="soc-qbox"><div class="small">Il Reel si rimette in coda con lo stesso video e la stessa didascalia.</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><input type="date" id="${pref}D" value="${socialGiornoInput(base)}"><input type="time" id="${pref}H" value="${socialOraInput(base)}" step="60">
        <button id="${pref}Ok">Rimetti in coda</button><button class="ghost" id="${pref}No">Lascia</button></div><div class="soc-meta" id="${pref}I">Ora di Roma.</div></div>`;
    document.getElementById(pref+"No").onclick=()=>{ ed.innerHTML=""; };
    document.getElementById(pref+"Ok").onclick=async()=>{
      const x=socialLeggiQuando(pref+"D",pref+"H"); if(x.errore) return document.getElementById(pref+"I").innerHTML=`<span class="soc-err">⚠ ${esc(x.errore)}</span>`;
      try{ await socialFunzione({azione:"riconferma",id,versione:"reel",quando:x.iso}); socialCoda(); }
      catch(e){ document.getElementById(pref+"I").innerHTML=`<span class="soc-err">✗ ${esc(e.message)}</span>`; }
    };
    return;
  }
  if(az==="riconferma"){
    msg(`<div class="muted">Carico le grafiche di adesso…</div>`);
    /* 17/10: un carosello misto ha immagini di gare diverse: si caricano i manifesti di TUTTE */
    const gid=x=>Number(x.gara??p.gara_id), idsG=[...new Set((p.immagini||[]).map(gid))], mani={};
    try{ for(const id of idsG) mani[id]=await socialJson(`gare/${id}/manifesto.json`); }catch(e){ return msg(`<span class="soc-err">✗ Manifesto non caricato: ${esc(e.message)}</span>`); }
    const mancano=(p.immagini||[]).filter(x=>!(mani[gid(x)].voci||[]).some(v=>v.file===x.file));
    if(mancano.length) return msg(`<span class="soc-err">✗ Nelle grafiche di adesso non ci sono più: ${esc(mancano.map(x=>x.file).join(", "))}. Annulla questo post e rifallo dalla galleria.</span>`);
    const m=mani[idsG[0]];
    const pref="socR"+id;
    ed.innerHTML=`<div class="soc-qbox"><div class="small">Le grafiche <b>di adesso</b> (${idsG.length>1?idsG.map(i=>`gara ${i}: ${esc(socialQuando(mani[i].generato))}`).join(" · "):`del ${esc(socialQuando(m.generato))}${m.stato==="ufficiale"?", ufficiali":", provvisorie"}`}): guardale prima di riconfermare.</div>
      <div class="soc-cimg" style="margin:6px 0">${(p.immagini||[]).map(x=>`<a href="${SOCIAL_BASE}/gare/${gid(x)}/${socialFmt(p)==="storia"?"storie/":""}${encodeURIComponent(x.file)}?v=${encodeURIComponent(mani[gid(x)].generato)}" target="_blank" rel="noopener"><img src="${socialMin(p,x,mani[gid(x)].generato)}" alt=""></a>`).join("")}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
        <input type="date" id="${pref}D" value="${socialGiornoInput(Math.ceil((Date.now()+30*60e3)/(5*60e3))*5*60e3)}"><input type="time" id="${pref}H" value="${socialOraInput(Math.ceil((Date.now()+30*60e3)/(5*60e3))*5*60e3)}" step="60">
        <button id="${pref}Ok">Rimetti in coda</button><button class="ghost" id="${pref}No">Lascia</button></div><div class="soc-meta" id="${pref}I">Ora di Roma.</div></div>`;
    document.getElementById(pref+"No").onclick=()=>{ ed.innerHTML=""; };
    document.getElementById(pref+"Ok").onclick=async()=>{
      const x=socialLeggiQuando(pref+"D",pref+"H"); if(x.errore) return document.getElementById(pref+"I").innerHTML=`<span class="soc-err">⚠ ${esc(x.errore)}</span>`;
      try{ await socialFunzione({azione:"riconferma",id,versione:"reel",quando:x.iso}); socialCoda(); }
      catch(e){ document.getElementById(pref+"I").innerHTML=`<span class="soc-err">✗ ${esc(e.message)}</span>`; }
    };
    return;
  }
  if(az==="riconferma"){
    msg(`<div class="muted">Carico le grafiche di adesso…</div>`);
    let m; try{ m=await socialJson(`gare/${p.gara_id}/manifesto.json`); }catch(e){ return msg(`<span class="soc-err">✗ Manifesto non caricato: ${esc(e.message)}</span>`); }
    const mancano=(p.immagini||[]).filter(x=>!(m.voci||[]).some(v=>v.file===x.file));
    if(mancano.length) return msg(`<span class="soc-err">✗ Nelle grafiche di adesso non ci sono più: ${esc(mancano.map(x=>x.file).join(", "))}. Annulla questo post e rifallo dalla galleria.</span>`);
    const pref="socR"+id;
    ed.innerHTML=`<div class="soc-qbox"><div class="small">Le grafiche <b>di adesso</b> (del ${esc(socialQuando(m.generato))}${m.stato==="ufficiale"?", ufficiali":", provvisorie"}): guardale prima di riconfermare.</div>
      <div class="soc-cimg" style="margin:6px 0">${(p.immagini||[]).map(x=>`<a href="${SOCIAL_BASE}/gare/${p.gara_id}/${socialFmt(p)==="storia"?"storie/":""}${encodeURIComponent(x.file)}?v=${encodeURIComponent(m.generato)}" target="_blank" rel="noopener"><img src="${socialMin(p,x.file,m.generato)}" alt=""></a>`).join("")}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
        <input type="date" id="${pref}D" value="${socialGiornoInput(Math.ceil((Date.now()+30*60e3)/(5*60e3))*5*60e3)}"><input type="time" id="${pref}H" value="${socialOraInput(Math.ceil((Date.now()+30*60e3)/(5*60e3))*5*60e3)}" step="60">
        <button id="${pref}Ok">Rimetti in coda</button><button class="ghost" id="${pref}No">Lascia</button></div><div class="soc-meta" id="${pref}I">Ora di Roma.</div></div>`;
    document.getElementById(pref+"No").onclick=()=>{ ed.innerHTML=""; };
    document.getElementById(pref+"Ok").onclick=async()=>{
      const x=socialLeggiQuando(pref+"D",pref+"H"); if(x.errore) return document.getElementById(pref+"I").innerHTML=`<span class="soc-err">⚠ ${esc(x.errore)}</span>`;
      try{ await socialFunzione({azione:"riconferma",id,versione:m.generato,...(idsG.length>1?{versioni:Object.fromEntries(idsG.map(i=>[i,mani[i].generato]))}:{}),quando:x.iso}); socialCoda(); }
      catch(e){ document.getElementById(pref+"I").innerHTML=`<span class="soc-err">✗ ${esc(e.message)}</span>`; }
    };
  }
}

/* ---- C5 (06/10): promemoria TikTok / YouTube + note «link». Tutto passa da promemoria_* (RPC): la tabella è chiusa al pubblico ---- */
const PROM_PIATT={tiktok:"TikTok",youtube_shorts:"YouTube Shorts",youtube:"YouTube",altro:"Altro"};
const PROM_ICO={tiktok:"🎵",youtube_shorts:"▶",youtube:"▶",altro:"📱"};
const PROM_ET={in_attesa:"🗓 da ricordare",inviato:"🔔 inviato: da postare",fatto:"✔ fatto a mano",errore:"✗ non partito",annullato:"annullato"};
const promMs=m=>Date.parse(m.quando);
async function socialPromLeggi(){
  try{ const {data,error}=await sb.rpc("promemoria_lista"); if(error) throw error; SOCIAL.prom=data||[]; SOCIAL.promErr=null; }
  catch(e){ SOCIAL.prom=SOCIAL.prom||[]; SOCIAL.promErr=e.message||String(e); console.error("[social] promemoria non letti:",e); }
}
function socialPromTitolo(m){ return `${PROM_ICO[m.piattaforma]||"📱"} ${PROM_PIATT[m.piattaforma]||""} · ${m.titolo}`; }
function socialPromSezione(){
  const l=(SOCIAL.prom||[]).filter(m=>["in_attesa","inviato","errore"].includes(m.stato)||(m.stato==="fatto"&&Date.parse(m.aggiornato_il)>=Date.now()-48*3600e3)).sort((a,b)=>promMs(a)-promMs(b));
  return `<div class="soc-sez">📱 TikTok e YouTube · si postano a mano</div>
    <div style="margin-bottom:8px"><button class="sec" id="socPromNew">＋ Promemoria o link</button></div>
    ${SOCIAL.promErr?`<div class="msg e" style="font-size:12.5px">⚠ Promemoria non letti: ${esc(SOCIAL.promErr)}</div>`:""}
    ${l.length?l.map(m=>`<button class="soc-prom st-${esc(m.stato)}" data-prom="${m.id}"><b>${esc(socialGiorno(new Date(promMs(m)).toISOString()))} · ${esc(socialOra(new Date(promMs(m)).toISOString()))}</b><span>${esc(socialPromTitolo(m))}</span><em>${esc(m.tipo==="link"?"🔗 link":(PROM_ET[m.stato]||m.stato))}${m.prova?" · PROVA":""}</em></button>`).join("")
      :`<div class="muted" style="margin:6px 0 14px">Nessun promemoria. Serve per le verticali di TikTok e YouTube Shorts: all'ora scelta ti arriva su Discord il testo pronto e il link al file.</div>`}`;
}
function socialPromWire(box){
  const n=document.getElementById("socPromNew"); if(n) n.onclick=()=>socialPromForm();
  (box||document).querySelectorAll("[data-prom]").forEach(b=>b.onclick=()=>socialSchedaProm(+b.dataset.prom));
}
function socialPromChiudi(id){ const o=document.getElementById(id); if(o?._chiudi) o._chiudi(); else o?.remove(); }
function socialPromOv(id){
  document.getElementById(id)?.remove();
  const ov=document.createElement("div"); ov.className="soc-ov"; ov.id=id; document.body.appendChild(ov);
  const chiudi=()=>{ ov.remove(); document.removeEventListener("keydown",esc_); };
  const esc_=e=>{ if(e.key==="Escape"&&!e.target?.matches?.("input,textarea,select")) chiudi(); };
  document.addEventListener("keydown",esc_); ov.onclick=e=>{ if(e.target===ov) chiudi(); }; ov._chiudi=chiudi;
  return ov;
}
function socialPromForm(){
  const ov=socialPromOv("socPf");
  const base=SOCIAL.slot||Math.ceil((Date.now()+60*60e3)/(15*60e3))*15*60e3;
  ov.innerHTML=`<div class="soc-pcard"><button class="soc-x" id="socPfX" title="Chiudi (Esc)" style="position:absolute;right:12px;top:8px">✕</button>
    <div class="soc-sez" style="margin-top:0">Promemoria o link</div>
    <div class="soc-qbox">
      <label class="soc-meta">Cosa</label>
      <select id="socPfTipo"><option value="promemoria">🔔 Promemoria: mi scrivi su Discord all'ora scelta (TikTok, Shorts…)</option><option value="link">🔗 Nota «link»: un video già uscito (es. riassunto lungo YouTube)</option></select>
      <label class="soc-meta">Dove</label>
      <select id="socPfPiatt">${Object.entries(PROM_PIATT).map(([k,v])=>`<option value="${k}">${v}</option>`).join("")}</select>
      <label class="soc-meta">Titolo (breve, lo vedi nel calendario)</label>
      <input id="socPfTit" maxlength="120" placeholder="es. Verticale — nuovo leader R6 Brasile">
      <label class="soc-meta" id="socPfTestoL">Testo pronto da incollare (didascalia + hashtag)</label>
      <textarea id="socPfTesto" rows="4" maxlength="1500" placeholder="#DHNChampionship #F126 #simracing"></textarea>
      <label class="soc-meta" id="socPfLinkL">Link al file da postare (https://… — Drive, WeTransfer, GitHub: si apre dal telefono con un tocco)</label>
      <input id="socPfLink" inputmode="url" placeholder="https://">
      <label class="soc-meta">Quando (ora di Roma)</label>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><input type="date" id="socPfD" value="${socialGiornoInput(base)}"><input type="time" id="socPfH" value="${socialOraInput(base)}" step="60"></div>
      <div class="soc-meta" id="socPfRit">⏱ Il messaggio su Discord arriva fino a ~15 minuti dopo l'ora scelta (il bot consegna a quarti d'ora): mettila un quarto d'ora prima di quando vuoi postare.</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px"><button id="socPfOk">Salva</button><button class="ghost" id="socPfNo">Lascia</button></div>
      <div class="soc-meta" id="socPfMsg"></div>
    </div></div>`;
  const q=s=>ov.querySelector(s);
  const adatta=()=>{ const l=q("#socPfTipo").value==="link"; q("#socPfTestoL").hidden=l; q("#socPfTesto").hidden=l; q("#socPfRit").hidden=l;
    q("#socPfLinkL").textContent=l?"Link del video già uscito (https://…)":"Link al file da postare (https://… — Drive, WeTransfer, GitHub: si apre dal telefono con un tocco)"; };
  q("#socPfTipo").onchange=adatta; adatta();
  q("#socPfX").onclick=q("#socPfNo").onclick=()=>ov._chiudi();
  q("#socPfOk").onclick=async()=>{
    const msg=t=>{ q("#socPfMsg").innerHTML=t; };
    const tipo=q("#socPfTipo").value, tit=q("#socPfTit").value.trim(), link=q("#socPfLink").value.trim();
    if(!tit) return msg(`<span class="soc-err">⚠ scrivi un titolo</span>`);
    if(link&&!/^https:\/\/\S+$/.test(link)) return msg(`<span class="soc-err">⚠ il link deve cominciare con https://</span>`);
    if(tipo==="link"&&!link) return msg(`<span class="soc-err">⚠ una nota «link» ha bisogno del link</span>`);
    const dv=q("#socPfD").value, ov2=q("#socPfH").value; if(!dv||!ov2) return msg(`<span class="soc-err">⚠ scegli giorno e ora</span>`);
    const [y,m,d]=dv.split("-").map(Number), [h,mi]=ov2.split(":").map(Number), ms=socialRomaMs(y,m,d,h,mi);
    if(!Number.isFinite(ms)) return msg(`<span class="soc-err">⚠ giorno o ora non validi</span>`);
    if(tipo==="promemoria"&&ms<Date.now()+2*60e3) return msg(`<span class="soc-err">⚠ l'ora deve essere almeno fra 2 minuti</span>`);
    q("#socPfOk").disabled=true; msg("Salvo…");
    try{
      const {error}=await sb.rpc("promemoria_crea",{p_tipo:tipo,p_piattaforma:q("#socPfPiatt").value,p_titolo:tit,p_testo:tipo==="promemoria"?q("#socPfTesto").value:null,p_link:link||null,p_quando:new Date(ms).toISOString()});
      if(error) throw error;
    }catch(e){ q("#socPfOk").disabled=false; console.error("[social] promemoria non salvato:",e); return msg(`<span class="soc-err">✗ ${esc(e.message||e)}</span>`); }
    SOCIAL.slot=null; ov._chiudi(); socialToast(tipo==="promemoria"?`🔔 Promemoria messo per <b>${esc(socialGiorno(new Date(ms).toISOString()))} alle ${esc(socialOra(new Date(ms).toISOString()))}</b>`:"🔗 Link segnato nel calendario.",true);
    socialCoda(true);
  };
}
function socialSchedaProm(id){
  const m=(SOCIAL.prom||[]).find(x=>x.id===id); if(!m) return;
  const ov=socialPromOv("socPm"); const iso=new Date(promMs(m)).toISOString();
  const apri=["in_attesa","inviato","errore"].includes(m.stato);
  const lk=u=>u?`<a href="${esc(u)}" target="_blank" rel="noopener">${esc(u.length>70?u.slice(0,67)+"…":u)}</a>`:"—";
  ov.innerHTML=`<div class="soc-pcard"><button class="soc-x" id="socPmX" title="Chiudi (Esc)" style="position:absolute;right:12px;top:8px">✕</button>
    <div class="soc-meta" style="margin-bottom:6px">Promemoria n. ${m.id}${m.stato==="in_attesa"?" · si sposta anche trascinandolo nel calendario":""}${m.prova?" · PROVA":""}</div>
    <div class="soc-sez" style="margin:0 0 6px">${esc(socialPromTitolo(m))}</div>
    <div class="soc-meta">${esc(socialGiorno(iso))} alle ${esc(socialOra(iso))} (Roma) · ${esc(m.tipo==="link"?"🔗 nota link":(PROM_ET[m.stato]||m.stato))}${m.fatto_da_email?` · ${esc(m.fatto_da_email)}`:""}</div>
    ${m.errore?`<div class="msg e" style="font-size:12.5px;margin-top:6px">⚠ ${esc(m.errore)}</div>`:""}
    <div style="margin-top:8px"><b>${m.tipo==="link"?"Video":"File da postare"}:</b> ${lk(m.tipo==="link"?m.link_uscito:m.link_file)}</div>
    ${m.tipo==="promemoria"&&m.link_uscito?`<div><b>Post uscito:</b> ${lk(m.link_uscito)}</div>`:""}
    ${m.testo?`<div class="soc-qbox" style="margin-top:8px"><div style="white-space:pre-wrap">${esc(m.testo)}</div><div><button class="sec" id="socPmCopia">Copia il testo</button></div></div>`:""}
    <div id="socPmEd"></div>
    ${apri?`<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button id="socPmFatto">✔ Fatto a mano</button>${m.stato==="in_attesa"?`<button class="sec" id="socPmSposta">Sposta</button>`:""}<button class="ghost" id="socPmAnnulla">Annulla</button></div>`:""}</div>`;
  const q=s=>ov.querySelector(s), ed=q("#socPmEd");
  q("#socPmX").onclick=()=>ov._chiudi();
  const dopo=async(chiama,ok)=>{ try{ const {error}=await chiama(); if(error) throw error; }catch(e){ console.error("[social] promemoria:",e); ed.innerHTML=`<div class="soc-err" style="margin-top:8px">✗ ${esc(e.message||e)}</div>`; return; } ov._chiudi(); if(ok) socialToast(ok,true); socialCoda(true); };
  q("#socPmCopia")&&(q("#socPmCopia").onclick=async()=>{ try{ await navigator.clipboard.writeText(m.testo); q("#socPmCopia").textContent="Copiato ✔"; }catch(e){ console.error("[social] appunti non disponibili:",e); q("#socPmCopia").textContent="Selezionalo a mano"; } });
  q("#socPmFatto")&&(q("#socPmFatto").onclick=()=>{
    ed.innerHTML=`<div class="soc-qbox" style="margin-top:8px"><label class="soc-meta">Link del post uscito (facoltativo, https://…)</label><input id="socPmLU" inputmode="url" placeholder="https://"><div style="display:flex;gap:8px"><button id="socPmFOk">Segna fatto</button><button class="ghost" id="socPmFNo">Lascia</button></div></div>`;
    ed.querySelector("#socPmFNo").onclick=()=>{ ed.innerHTML=""; };
    ed.querySelector("#socPmFOk").onclick=()=>dopo(()=>sb.rpc("promemoria_fatto",{p_id:m.id,p_link_uscito:ed.querySelector("#socPmLU").value.trim()||null}),"✔ Segnato come fatto a mano.");
  });
  q("#socPmSposta")&&(q("#socPmSposta").onclick=()=>{
    const qm=promMs(m);
    ed.innerHTML=`<div class="soc-qbox" style="margin-top:8px"><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><input type="date" id="socPmD" value="${socialGiornoInput(qm)}" min="${socialGiornoInput(Date.now())}"><input type="time" id="socPmH" value="${socialOraInput(qm)}" step="60"><button id="socPmSOk">Salva</button><button class="ghost" id="socPmSNo">Lascia</button></div><div class="soc-meta">Ora di Roma.</div></div>`;
    ed.querySelector("#socPmSNo").onclick=()=>{ ed.innerHTML=""; };
    ed.querySelector("#socPmSOk").onclick=()=>{ const x=socialLeggiQuando("socPmD","socPmH"); if(x.errore) return ed.insertAdjacentHTML("beforeend",`<div class="soc-err">⚠ ${esc(x.errore)}</div>`); dopo(()=>sb.rpc("promemoria_sposta",{p_id:m.id,p_quando:x.iso}),"🗓 Promemoria spostato."); };
  });
  q("#socPmAnnulla")&&(q("#socPmAnnulla").onclick=()=>{ if(!confirm(`Annullare il promemoria «${m.titolo}»?\nNon ti scriverà.`)) return; dopo(()=>sb.rpc("promemoria_annulla",{p_id:m.id}),"Promemoria annullato."); });
}

export { renderSocial };
