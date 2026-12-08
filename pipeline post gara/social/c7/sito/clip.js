/* ============================================================================
   sito/admin/moduli/clip.js — linguetta «🎬 Clip» di Social (C4, 06/10/2026).
   Piano: PIANO_PANNELLO_ADMIN_2026-10-02.md §9, riga C4 «Clip nel pannello».

   COSA FA
   - Mostra le clip di ogni gara (verticali, qualifica, orizzontali, riassunto) che il PC di
     regia ha mandato col ponte (MANDA_CLIP_AL_PANNELLO.bat → dhn_telemetry/ponte_clip.py):
     anteprima che si guarda subito, testo pronto, dove è già uscita.
   - Verticale → «📲 Reel» su Instagram + Pagina Facebook: programmato (si prepara 15′ prima,
     esce al minuto) o subito. Passa dalla Edge Function `social` (formato "reel", v10).
   - v12 (20/10/2026) «🚀 TikTok + YouTube»: la clip esce DA SOLA su TikTok (via Zernio: bozza nella
     posta o diretto) e/o YouTube (nostro progetto Google), programmata o subito. Passa dalla funzione
     `social` v12 (formato "video", video.ts). Anteprima del video nella finestra + spunta di consenso VERA
     (la chiede TikTok). Provato sul vero il 20/10: controlli/youtube_prova, controlli/tiktok_prova.
   - TikTok / YouTube A MANO (com'era prima, resta come ripiego): si apre il video, si copia il testo,
     si apre lo Studio e si segna «Fatto»; oppure «🔔 Promemoria» = il promemoria di C5.
   - Il riassunto lungo resta SUL PC (scelta di Fede 06/10): titolo, descrizione, miniatura,
     YouTube Studio.

   COSTI
   - Aprire la linguetta = UNA chiamata (rpc clip_lista, admin). I video arrivano da GitHub
     Pages (repo dhn-video), mai da Supabase; si caricano solo quando premi ▶ (preload="none").
   - ⚠ Serve fedecacciaf1.github.io in media-src di sito/_headers (aggiunto il 06/10).

   OFFICINA (06/10/2026, scelta di Fede dopo C4) — strumenti/officina/ sul PC di regia
   - «🛠 Apri l'Officina»: chiede al PC dove sei (http://127.0.0.1:8783/ping) se l'Officina è accesa
     → la apre in una scheda. Se no la avvia col collegamento dhn-officina:// (lo registra
     INSTALLA_OFFICINA.bat, una volta per PC) e aspetta che risponda. Se non risponde: dice come
     installarla. ⚠ Serve http://127.0.0.1:8783 in connect-src di sito/_headers.
   - «Lavorazioni»: quale gara è stata lavorata, su quale PC, a che punto, dove stanno i file
     (rpc officina_lista, admin; la scrive officina.py col segreto del ponte). +1 chiamata
     all'apertura della linguetta, in parallelo a clip_lista.
   ========================================================================== */
import { esc, me, sb } from "../comune.js";

export const VIDEO_BASE = "https://fedecacciaf1.github.io/dhn-video/";
const STUDIO = {
  tiktok: { nome: "TikTok", ico: "🎵", url: "https://www.tiktok.com/tiktokstudio/upload", nota: "Dallo Studio puoi anche programmarlo (fino a 10 giorni)." },
  youtube_shorts: { nome: "YouTube Shorts", ico: "▶", url: "https://www.youtube.com/upload", nota: "Una verticale sotto i 3 minuti diventa da sola uno Short. Dallo Studio puoi programmarlo («Programma»)." },
  youtube: { nome: "YouTube", ico: "▶", url: "https://www.youtube.com/upload", nota: "Carica il file dal PC. Dallo Studio puoi programmarlo («Programma»)." },
};
const VIS_YT = { public: "Pubblico", unlisted: "Non in elenco (solo col link)", private: "Privato" };
const CLIP_VIDEO_STATO = { dati: null, quando: 0 };    // stato dei collegamenti TikTok/YouTube: letto aprendo la finestra, tenuto 5 minuti
const TIPO = { verticale: "Verticale", qualifica: "Qualifica · verticale", orizzontale: "Orizzontale", riassunto: "Riassunto" };
const CLIP = { righe: null, errore: null, filtro: "tutte", tolte: false, H: null, lav: null, lavErr: null, lavTutte: false, off: null };
export const OFFICINA = "http://127.0.0.1:8783/";
const INSTALLA = "strumenti\\officina\\INSTALLA_OFFICINA.bat";
const FASE_OFF = { in_corso: ["sta lavorando", "att"], revisione: ["aspetta la revisione", "att"], produzione: ["fa i video", "att"], fatto: ["fatto", "ok"], errore: ["errore", "ko"], fermato: ["fermato a mano", "ko"] };
const vurl = (p) => (p ? VIDEO_BASE + String(p).split("/").map(encodeURIComponent).join("/") : null);
const durata = (s) => (s == null ? "" : s >= 60 ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}` : `${Math.round(s)} s`);
const ora = (iso) => new Date(iso).toLocaleString("it-IT", { timeZone: "Europe/Rome", weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const verticale = (c) => c.altezza && c.larghezza ? c.altezza > c.larghezza : ["verticale", "qualifica"].includes(c.tipo);
const superadmin = () => me?.ruolo === "superadmin";

function css() {
  if (document.getElementById("clipCss")) return;
  const s = document.createElement("style"); s.id = "clipCss";
  s.textContent = `
  .clp-gara{margin:22px 0 10px;display:flex;gap:10px;align-items:baseline;flex-wrap:wrap}
  .clp-gara .t{font-family:var(--fd);font-weight:800;font-style:italic;font-size:20px}
  .clp-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px;align-items:start}
  .clp-card{background:linear-gradient(180deg,var(--card2),var(--card));border:1px solid var(--line);border-radius:var(--r);overflow:hidden;display:flex;flex-direction:column}
  .clp-card.oriz{grid-column:span 2}
  .clp-card.tolta{opacity:.55}
  .clp-vid{background:#000;position:relative}
  .clp-vid video,.clp-vid img{display:block;width:100%;background:#000;object-fit:contain}
  .clp-card.vert .clp-vid video,.clp-card.vert .clp-vid img{aspect-ratio:9/16;max-height:420px}
  .clp-card.oriz .clp-vid video,.clp-card.oriz .clp-vid img{aspect-ratio:16/9}
  .clp-pc{aspect-ratio:16/9;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:6px;color:var(--mut2);font-family:var(--ft);font-size:11px;text-align:center;padding:10px}
  .clp-tag{position:absolute;top:8px;left:8px;font-family:var(--ft);font-size:9.5px;font-weight:700;letter-spacing:1px;text-transform:uppercase;background:#000c;color:#fff;padding:3px 7px;border-radius:5px;border:1px solid var(--line2)}
  .clp-dur{position:absolute;top:8px;right:8px;font-family:var(--ft);font-size:10px;background:#000c;color:#fff;padding:3px 7px;border-radius:5px}
  .clp-b{padding:10px 12px;display:flex;flex-direction:column;gap:8px}
  .clp-tit{font-weight:700;font-size:13.5px;line-height:1.3}
  .clp-usc{display:flex;flex-wrap:wrap;gap:5px}
  .clp-usc span,.clp-usc a{font-family:var(--ft);font-size:10px;padding:3px 7px;border-radius:5px;border:1px solid var(--line2);color:var(--mut2);text-decoration:none;white-space:nowrap}
  .clp-usc .ok{color:var(--ok);border-color:#0f5a37}
  .clp-usc .att{color:var(--warn);border-color:#5a4a14}
  .clp-usc .ko{color:#ff6b6b;border-color:#5a1f1f}
  .clp-btn{display:flex;flex-wrap:wrap;gap:6px}
  .clp-btn button{min-height:44px;flex:1 1 auto;font-size:12.5px;padding:8px 10px}
  .clp-no{font-family:var(--ft);font-size:10.5px;color:var(--warn)}
  .clp-a{display:flex;align-items:center;justify-content:center;min-height:44px;flex:1 1 auto;border-radius:10px;background:var(--acc);color:#fff;text-decoration:none;font-weight:700;font-size:12.5px;padding:8px 12px}
  .clp-ov .soc-pcard{max-width:560px}
  .clp-ov button:not(.soc-x){min-height:44px}
  .clp-ov input{min-height:40px}
  .clp-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
  .clp-txt{width:100%;min-height:150px;font-family:inherit;font-size:13.5px;line-height:1.45;resize:vertical}
  .clp-mini{width:100%;border-radius:8px;border:1px solid var(--line)}
  .clp-vuoto{background:linear-gradient(180deg,var(--card2),var(--card));border:1px dashed var(--line2);border-radius:var(--r);padding:22px;line-height:1.55}
  .clp-vuoto ol{margin:8px 0 0 18px;padding:0}
  .clp-off{background:linear-gradient(180deg,var(--card2),var(--card));border:1px solid var(--line2);border-radius:var(--r);padding:12px 14px;margin:8px 0 10px;display:flex;flex-direction:column;gap:8px}
  .clp-off-r{display:flex;gap:12px;align-items:center;flex-wrap:wrap}
  .clp-off-r button{min-height:44px;font-size:14px}
  .clp-off-r .small{flex:1 1 260px}
  .clp-off-no{border:1px solid #5a4a14;background:#1c180b;border-radius:10px;padding:10px 12px;line-height:1.5}
  .clp-off-no ol{margin:6px 0 6px 18px;padding:0}
  .clp-off-no button{min-height:32px;padding:3px 9px;font-size:11.5px}
  .clp-lav{border:1px solid var(--line);border-radius:var(--r);padding:10px 14px;margin:0 0 6px;display:flex;flex-direction:column;gap:2px}
  .clp-lr{padding:7px 0;border-top:1px solid var(--line)}
  .clp-lr:first-of-type{border-top:0}
  .clp-lr-t{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
  .clp-pc{font-family:var(--ft);font-size:10.5px;padding:2px 7px;border-radius:5px;border:1px solid var(--line2);color:var(--txt)}
  .clp-lr-f{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:4px;font-size:12px;color:var(--mut2)}
  .clp-lr-f button{min-height:30px;padding:2px 9px;font-size:11px}
  .clp-path{font-family:var(--ft);font-size:11px;word-break:break-all}
  #offTutte{align-self:flex-start;margin-top:4px}
  /* v12: la finestra TikTok/YouTube — le etichette del pannello sono maiuscole e a blocco: qui servono frasi leggibili */
  .cv-op{display:flex;gap:9px;align-items:flex-start;margin:6px 0;font-family:var(--fb);font-size:13.5px;text-transform:none;letter-spacing:0;font-weight:500;color:var(--txt);line-height:1.4;cursor:pointer;text-align:left}
  .cv-op input[type=radio],.cv-op input[type=checkbox]{width:18px;height:18px;min-height:0;flex:0 0 18px;margin:1px 0 0;padding:0;accent-color:var(--acc)}
  .cv-op .soc-meta{font-size:11.5px}
  .cv-cons{border:1px solid #5a4a14;background:#1c180b;border-radius:10px;padding:8px 10px}
  .cv-cons.ok{border-color:#0f5a37;background:#0c1f16}
  .cv-sez{border-top:1px solid var(--line);padding-top:10px;margin-top:4px}
  .cv-sez > b{display:block;margin-bottom:2px}
  @media (max-width:820px){ .clp-grid{grid-template-columns:repeat(2,1fr);gap:8px} .clp-card.oriz{grid-column:span 2} .clp-btn button{flex:1 1 100%} }
  @media (max-width:420px){ .clp-grid{grid-template-columns:1fr} .clp-card.oriz{grid-column:auto} }`;
  document.head.appendChild(s);
}

async function leggi() {
  const lav = leggiLavori();
  try {
    const { data, error } = await sb.rpc("clip_lista", { p_giorni: 45 });
    if (error) throw error;
    CLIP.righe = data || []; CLIP.errore = null;
  } catch (e) { CLIP.righe = CLIP.righe || []; CLIP.errore = e.message || String(e); console.error("[clip] lista non letta:", e); }
  await lav;
}

async function leggiLavori() {
  try {
    const { data, error } = await sb.rpc("officina_lista", { p_giorni: 45 });
    if (error) throw error;
    CLIP.lav = data || []; CLIP.lavErr = null;
  } catch (e) { CLIP.lav = CLIP.lav || []; CLIP.lavErr = e.message || String(e); console.error("[clip] lavorazioni dell'Officina non lette:", e); }
}

/* ------------------------------------------------------------ l'Officina (pagina locale sul PC di regia) */
const fra = (iso) => { const m = Math.round((Date.now() - new Date(iso)) / 60e3); return m < 1 ? "adesso" : m < 60 ? `${m} min fa` : m < 1440 ? `${Math.round(m / 60)} h fa` : ora(iso); };
async function ping(ms) {
  try {
    const r = await fetch(OFFICINA + "ping", { cache: "no-store", signal: AbortSignal.timeout(ms) });
    const j = await r.json(); return j && j.officina ? j : null;
  } catch (e) { return null; }      // spenta, non installata o permesso «rete locale» negato: lo spiega boxOfficina()
}
function boxOfficina() {
  const o = CLIP.off;
  const stato = !o ? "" : o.stato === "cerca" ? `<div class="soc-meta">Cerco l'Officina su questo PC… (se il browser chiede di collegarsi ai dispositivi della <b>rete locale</b>, premi <b>Consenti</b>)</div>`
    : o.stato === "avvio" ? `<div class="soc-meta">Avvio l'Officina… se Chrome chiede <b>«Aprire DHN Officina?»</b> spunta «Consenti sempre» e premi <b>Apri</b>. Aspetto ancora ${o.resta} s.</div>`
    : o.stato === "aperta" ? `<div class="soc-meta" style="color:var(--ok)">✔ Officina aperta sul PC ${esc(o.pc || "")}${o.da === "protocollo" ? " (si è aperta da sola in una scheda nuova)" : ""}. Non la vedi? <a href="${OFFICINA}" target="_blank" rel="noopener">apri qui ↗</a></div>`
    : `<div class="clp-off-no"><b>L'Officina non risponde su questo PC.</b>
        <ol><li><b>Prima volta su questo PC?</b> Nella cartella RJDHN apri <b>strumenti → officina</b> e fai doppio clic su <b>INSTALLA_OFFICINA.bat</b> (una volta sola). <button class="ghost" id="offCopia">📋 Copia il percorso</button></li>
        <li>Se Chrome ha chiesto «Aprire DHN Officina?» e hai detto no: riprova e premi <b>Apri</b>.</li>
        <li>Se l'Officina si è aperta lo stesso in un'altra scheda, va tutto bene: il browser non lascia al pannello controllarla (permesso «rete locale»).</li>
        <li>Non hai la cartella RJDHN (altri admin)? Chiedi a Fede il pacchetto dell'Officina: si estrae dentro la tua cartella e si installa allo stesso modo.</li></ol>
        <div class="soc-meta">Il telefono non può: l'Officina gira sul PC dove ci sono il VOD e la cattura.</div></div>`;
  return `<div class="clp-off"><div class="clp-off-r"><button id="offApri" ${o && ["cerca", "avvio"].includes(o.stato) ? "disabled" : ""}>🛠 Apri l'Officina</button>
      <div class="small">Sul PC dove sei: trova da sola il VOD e la cattura, fa referto → voce → candidate → revisione → verticali, qualifica, riassunto e le manda qui.</div></div>${stato}</div>`;
}
async function apriOfficina(box) {
  const H = CLIP.H, rid = () => renderClip(box, H);
  CLIP.off = { stato: "cerca" }; rid();
  let p = await ping(20000);                  // lungo: la prima volta il browser può chiedere il permesso «rete locale»
  if (p) { const w = window.open(OFFICINA, "_blank"); CLIP.off = { stato: "aperta", pc: p.pc, da: w ? "pannello" : "link" }; return rid(); }
  const a = document.createElement("a"); a.href = "dhn-officina://apri"; a.rel = "noopener";   // la registra INSTALLA_OFFICINA.bat;
  document.body.appendChild(a); a.click(); a.remove();                                         // se non c'e', il browser non fa niente
  for (let i = 25; i > 0; i--) {
    CLIP.off = { stato: "avvio", resta: i }; rid();
    if ((p = await ping(900))) { CLIP.off = { stato: "aperta", pc: p.pc, da: "protocollo" }; leggiLavori().then(rid); return rid(); }
    await new Promise((r) => setTimeout(r, 1000));
  }
  CLIP.off = { stato: "no" }; rid();
}
function lavori() {
  const L = CLIP.lav || [];
  if (CLIP.lavErr) return `<div class="msg e">⚠ Lavorazioni dell'Officina non lette: ${esc(CLIP.lavErr)}</div>`;
  if (!L.length) return "";
  const vis = CLIP.lavTutte ? L : L.slice(0, 4);
  return `<div class="clp-lav"><div class="soc-sez" style="margin:0 0 6px">🛠 Lavorazioni dell'Officina</div>${vis.map((l) => {
    const [f, cls] = l.muta ? ["muta da " + fra(l.aggiornato_il) + ": PC spento o pagina chiusa?", "ko"] : FASE_OFF[l.fase] || [l.fase, "att"];
    const gara = l.gp_nome ? `${l.categoria ? esc(l.categoria) + " · " : ""}${esc(l.gp_nome)} · R${esc(l.round ?? "?")}` : esc(l.gara_nome || l.cattura);
    const file = Object.entries(l.file || {}).filter(([k]) => !["vod", "cattura", "cartella"].includes(k)).map(([k]) => k);
    return `<div class="clp-lr"><div class="clp-lr-t"><b>${gara}</b><span class="clp-pc">💻 ${esc(l.pc)}</span><span class="clp-usc"><span class="${cls}">${esc(f)}</span></span>
        <span class="soc-meta">${l.fase === "fatto" || l.fase === "errore" || l.fase === "fermato" ? esc(fra(l.finito_il || l.aggiornato_il)) : esc(l.passo || "")} ${l.clip_n != null ? "· " + esc(l.clip_n) + " clip" : ""}</span></div>
      ${l.esito ? `<div class="soc-meta">${esc(l.esito)}</div>` : ""}
      ${l.cartella ? `<div class="clp-lr-f"><span title="Cartella della gara sul PC ${esc(l.pc)}">📁 <span class="clp-path">${esc(l.cartella)}</span></span><button class="ghost" data-off-copia="${esc(l.cartella)}">📋 Copia</button>${file.length ? `<span class="soc-meta">dentro: ${esc(file.join(", "))}</span>` : ""}</div>` : ""}</div>`;
  }).join("")}${L.length > 4 ? `<button class="soc-chip" id="offTutte">${CLIP.lavTutte ? "Mostra meno" : `Tutte (${L.length})`}</button>` : ""}</div>`;
}

function uscite(c) {
  const r = (c.reel || []).map((p) => {
    const cls = p.stato === "pubblicato" ? "ok" : ["errore", "incerto", "parziale", "da_ricontrollare"].includes(p.stato) ? "ko" : "att";
    if (p.formato === "video") return usciteVideo(p, cls, verticale(c));     // v12
    const dove = (p.piattaforme || []).map((x) => (x === "instagram" ? "IG" : "FB")).join("+");
    const et = p.prova ? `🧪 prova ${p.stato === "pubblicato" ? "ok" : p.stato}` : p.stato === "pubblicato" ? `✔ Reel ${dove}` : p.stato === "in_attesa" ? `🗓 Reel ${dove} ${ora(p.quando)}` : `⚠ Reel ${dove}: ${p.stato}`;
    const link = p.ig || p.fb;
    return link ? `<a class="${cls}" href="${esc(link)}" target="_blank" rel="noopener">${esc(et)}</a>` : `<span class="${cls}">${esc(et)}</span>`;
  });
  const m = (c.promemoria || []).map((x) => {
    const s = STUDIO[x.piattaforma] || { ico: "📱", nome: x.piattaforma };
    const et = x.stato === "fatto" ? `✔ ${s.nome}` : x.stato === "in_attesa" ? `🔔 ${s.nome} ${ora(x.quando)}` : `${s.nome}: ${x.stato}`;
    return x.link_uscito ? `<a class="ok" href="${esc(x.link_uscito)}" target="_blank" rel="noopener">${esc(et)}</a>` : `<span class="${x.stato === "fatto" ? "ok" : "att"}">${esc(et)}</span>`;
  });
  return [...r, ...m].join("");
}

/* v12: un video TikTok/YouTube = un'etichetta per piattaforma, col link quando c'è */
const linkShort = (l, v) => (v && l ? l.replace(/^https:\/\/youtu\.be\//, "https://youtube.com/shorts/") : l);   // v13: youtu.be apre sempre il lettore normale
function usciteVideo(p, cls, v) {
  const q = p.quando ? ora(p.quando) : "";
  p = { ...p, yt: linkShort(p.yt, v) };
  const pz = [];
  if ((p.piattaforme || []).includes("youtube")) {
    const et = p.prova ? "🧪 YouTube prova" : p.yt ? `✔ YouTube${p.yt_vis === "unlisted" ? " (non in elenco)" : p.yt_vis === "private" ? " (privato)" : ""}`
      : p.stato === "in_attesa" ? `🗓 YouTube ${q}` : p.stato === "in_invio" ? "… YouTube" : `⚠ YouTube: ${p.stato}`;
    pz.push(p.yt ? `<a class="ok" href="${esc(p.yt)}" target="_blank" rel="noopener">${esc(et)}</a>` : `<span class="${p.yt ? "ok" : cls}" title="${esc(p.errore || "")}">${esc(et)}</span>`);
  }
  if ((p.piattaforme || []).includes("tiktok")) {
    const ok = p.tt_stato === "published";
    const et = p.prova ? "🧪 TikTok prova" : ok ? (p.tt_posta ? "✔ TikTok: bozza nella posta" : "✔ TikTok") : p.tt_stato ? `… TikTok ${p.tt_stato}`
      : p.stato === "in_attesa" ? `🗓 TikTok ${p.tt_modo === "diretto" ? "" : "bozza "}${q}` : p.stato === "in_invio" ? "… TikTok" : `⚠ TikTok: ${p.stato}`;
    pz.push(p.tt_url ? `<a class="ok" href="${esc(p.tt_url)}" target="_blank" rel="noopener">${esc(et)}</a>`
      : `<span class="${ok ? "ok" : p.tt_stato ? "att" : cls}" title="${esc(p.errore || p.nota || "")}">${esc(et)}</span>`);
    if (p.tt_stato && !ok && !["failed", "error"].includes(p.tt_stato)) pz.push(`<button class="ghost" data-clip-tt="${p.id}" style="min-height:24px;padding:1px 7px;font-size:10px">↻ controlla</button>`);
  }
  return pz.join("");
}

function card(c) {
  const v = verticale(c), url = vurl(c.percorso), cop = vurl(c.copertina);
  const online = c.stato === "online" && url;
  const reelOk = online && c.controlli?.reel_ok;
  const media = online
    ? `<video controls playsinline preload="none" ${cop ? `poster="${esc(cop)}"` : ""} src="${esc(url)}"></video>`
    : c.tipo === "riassunto" && cop ? `<img src="${esc(cop)}" alt="miniatura">`
    : `<div class="clp-pc">${c.stato === "tolta" ? "🗑 tolta dal repo<br>(14 giorni)" : "💻 sul PC"}${c.sul_pc ? `<br><span style="word-break:break-all">${esc(c.sul_pc)}</span>` : ""}</div>`;
  const b = [];
  if (reelOk) b.push(`<button data-clip-az="reel" data-id="${c.id}">📲 Reel IG + FB</button>`);
  if (online) b.push(`<button data-clip-az="video" data-id="${c.id}">${v ? "🚀 TikTok + YouTube" : "🚀 YouTube"}</button>`);   // v12: da soli
  if (online || c.stato === "sul_pc") {
    if (v) b.push(`<button class="sec" data-clip-az="tiktok" data-id="${c.id}" title="Il modo di prima: file + testo + TikTok Studio">🎵 a mano</button>`, `<button class="sec" data-clip-az="youtube_shorts" data-id="${c.id}" title="Il modo di prima: file + testo + YouTube Studio">▶ a mano</button>`);
    else b.push(`<button class="sec" data-clip-az="youtube" data-id="${c.id}" title="Il modo di prima: file + testo + YouTube Studio">▶ YouTube a mano</button>`);
  }
  const no = online && v && !c.controlli?.reel_ok && (c.controlli?.problemi || []).length ? `<div class="clp-no">Reel: no — ${esc(c.controlli.problemi.join("; "))}</div>` : "";
  return `<div class="clp-card ${v ? "vert" : "oriz"} ${c.stato === "tolta" ? "tolta" : ""}">
    <div class="clp-vid">${media}<span class="clp-tag">${esc(TIPO[c.tipo] || c.tipo)}</span>${c.durata_s ? `<span class="clp-dur">${esc(durata(c.durata_s))}</span>` : ""}</div>
    <div class="clp-b"><div class="clp-tit">${esc((c.titolo || c.file).replace(/^R\d+\s+[^·]+·\s*/, ""))}</div>
      ${uscite(c) ? `<div class="clp-usc">${uscite(c)}</div>` : ""}${no}
      ${b.length ? `<div class="clp-btn">${b.join("")}</div>` : ""}</div></div>`;
}

function titoloGara(g) {
  const c = g[0];
  if (c.gp_nome) return `${c.categoria ? `<span class="soc-cat ${/^[ÉE]/i.test(c.categoria) ? "E" : "R"}">${esc(c.categoria)}</span> ` : ""}<span class="t">${esc(c.gp_nome)} · R${esc(c.round ?? "?")}</span>`;
  return `<span class="t">${esc(c.gara_nome || c.cattura)}</span>${c.gara_id ? "" : ` <span class="soc-meta">gara non trovata nel database</span>`}`;
}

function vuoto() {
  return `<div class="clp-vuoto"><b>Ancora nessuna clip.</b> Le clip arrivano dal PC di regia (il tuo o quello di Cava):
    <ol><li>scarica il VOD da Twitch (finisce in Download)</li>
    <li>qui sopra <b>🛠 Apri l'Officina</b> → sulla gara <b>▶ Fai tutto</b> (a metà ti chiede la revisione: tieni / scarta)</li>
    <li>alla fine le manda lei: le trovi qui</li></ol>
    <div class="soc-meta">Senza Officina vanno ancora i .bat: HIGHLIGHTS_GARA.bat → VERTICALI_GARA.bat → MANDA_CLIP_AL_PANNELLO.bat.</div></div>`;
}

export async function renderClip(box, H) {
  css(); CLIP.H = H;
  if (!CLIP.righe) { box.innerHTML = `<div class="muted">Caricamento clip…</div>`; await leggi(); }
  const tutte = CLIP.righe || [];
  const vis = tutte.filter((c) => (CLIP.tolte || c.stato !== "tolta")
    && (CLIP.filtro === "tutte" || (CLIP.filtro === "vert" ? verticale(c) : !verticale(c))));
  const gruppi = new Map();
  for (const c of vis) { const k = c.gara_id ? "g" + c.gara_id : "c" + c.cattura; if (!gruppi.has(k)) gruppi.set(k, []); gruppi.get(k).push(c); }
  const ordine = { verticale: 0, qualifica: 1, orizzontale: 2, riassunto: 3 };
  box.innerHTML = `
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:14px 0 4px">
      ${[["tutte", "Tutte"], ["vert", "Verticali"], ["oriz", "Orizzontali"]].map(([k, t]) => `<button class="soc-chip ${CLIP.filtro === k ? "on" : ""}" data-clip-f="${k}">${t}</button>`).join("")}
      <button class="soc-chip ${CLIP.tolte ? "on" : ""}" data-clip-tolte="1" title="Le clip tolte dal repo dopo 14 giorni">Anche le tolte</button>
      <button class="ghost" id="clipRic" style="margin-left:auto">↻ Aggiorna</button></div>
    <div class="small" style="margin-bottom:6px">Le fa l'Officina sul PC di regia (o <b>MANDA_CLIP_AL_PANNELLO.bat</b>). Reel su Instagram e Facebook, e TikTok + YouTube (🚀): da qui, anche programmati. «a mano» = il modo di prima (file + testo + Studio).</div>
    ${boxOfficina()}${lavori()}
    ${CLIP.errore ? `<div class="msg e">⚠ Clip non lette: ${esc(CLIP.errore)}</div>` : ""}
    ${!tutte.length && !CLIP.errore ? vuoto() : !vis.length ? `<div class="muted">Nessuna clip con questo filtro.</div>` : ""}
    ${[...gruppi.values()].map((g) => `<div class="clp-gara">${titoloGara(g)}<span class="soc-meta">${g.length} clip · mandate da ${esc((g[0].mandata_da || "?").split("@")[0])}</span></div>
      <div class="clp-grid">${g.sort((a, b) => (ordine[a.tipo] ?? 9) - (ordine[b.tipo] ?? 9) || a.file.localeCompare(b.file)).map(card).join("")}</div>`).join("")}`;
  box.querySelectorAll("[data-clip-f]").forEach((b) => (b.onclick = () => { CLIP.filtro = b.dataset.clipF; renderClip(box, H); }));
  box.querySelector("[data-clip-tolte]").onclick = () => { CLIP.tolte = !CLIP.tolte; renderClip(box, H); };
  box.querySelector("#clipRic").onclick = async () => { await leggi(); renderClip(box, H); };
  box.querySelector("#offApri").onclick = () => apriOfficina(box).catch((e) => { console.error("[clip] Officina:", e); CLIP.off = { stato: "no" }; renderClip(box, H); });
  const oc = box.querySelector("#offCopia"); if (oc) oc.onclick = () => copia(oc, INSTALLA);
  box.querySelectorAll("[data-off-copia]").forEach((b) => (b.onclick = () => copia(b, b.dataset.offCopia)));
  const ot = box.querySelector("#offTutte"); if (ot) ot.onclick = () => { CLIP.lavTutte = !CLIP.lavTutte; renderClip(box, H); };
  box.querySelectorAll("[data-clip-az]").forEach((b) => (b.onclick = () => {
    const c = tutte.find((x) => x.id === +b.dataset.id); if (!c) return;
    if (b.dataset.clipAz === "reel") schedaReel(c, box);
    else if (b.dataset.clipAz === "video") schedaVideo(c, box);
    else schedaStudio(c, b.dataset.clipAz, box);
  }));
  box.querySelectorAll("[data-clip-tt]").forEach((b) => (b.onclick = async () => {    // v12: rilegge su Zernio lo stato del video
    b.disabled = true; b.textContent = "…";
    try { await H.funzione({ azione: "video_aggiorna", id: +b.dataset.clipTt }); await leggi(); renderClip(box, H); }
    catch (e) { console.error("[clip] stato TikTok non letto:", e); b.textContent = "✗ " + (e.message || e); }
  }));
}

/* ------------------------------------------------------------ finestre */
function finestra(id) {
  document.getElementById(id)?.remove();
  const ov = document.createElement("div"); ov.className = "soc-ov clp-ov"; ov.id = id; document.body.appendChild(ov);
  const chiudi = () => { ov.remove(); document.removeEventListener("keydown", tasto); };
  const tasto = (e) => { if (e.key === "Escape" && !e.target?.matches?.("input,textarea,select")) chiudi(); };
  document.addEventListener("keydown", tasto); ov.onclick = (e) => { if (e.target === ov) chiudi(); }; ov._chiudi = chiudi;
  return ov;
}
const testoPronto = (c) => CLIP.H.applicaFissi(c.testo || "");
async function copia(btn, testo) {
  try { await navigator.clipboard.writeText(testo); btn.textContent = "Copiato ✔"; }
  catch (e) { console.error("[clip] appunti non disponibili:", e); btn.textContent = "Selezionalo a mano"; }
}
function proposta() {     // il prossimo 19:00 di Roma ad almeno 30 minuti, se no fra un'ora tonda
  const H = CLIP.H, p = H.romaParti(Date.now());
  let ms = H.romaMs(p.y, p.m, p.d, 19, 0);
  if (ms < Date.now() + 30 * 60e3) ms = Math.ceil((Date.now() + 60 * 60e3) / (15 * 60e3)) * 15 * 60e3;
  return ms;
}

function schedaReel(c, box) {
  const H = CLIP.H, ov = finestra("clipReel"), chiave = crypto.randomUUID(), ms = proposta();
  ov.innerHTML = `<div class="soc-pcard"><button class="soc-x" id="crX" title="Chiudi (Esc)" style="position:absolute;right:12px;top:8px">✕</button>
    <div class="soc-sez" style="margin-top:0">📲 Reel su Instagram + Facebook</div>
    <div class="soc-meta" style="margin-bottom:8px">${esc(c.titolo || c.file)} · ${esc(durata(c.durata_s))}</div>
    <div class="soc-qbox">
      <label class="soc-meta">Didascalia (la stessa su tutti e due; il link al sito lo aggiungo io: in bio su Instagram, cliccabile su Facebook)</label>
      <textarea id="crTesto" class="clp-txt" maxlength="2200">${esc(testoPronto(c))}</textarea>
      <div class="clp-row"><label><input type="checkbox" id="crIG" checked> Instagram</label><label><input type="checkbox" id="crFB" checked> Pagina Facebook</label></div>
      <label class="soc-meta">Quando (ora di Roma)</label>
      <div class="clp-row"><input type="date" id="crD" value="${H.giornoInput(ms)}" min="${H.giornoInput(Date.now())}"><input type="time" id="crH" value="${H.oraInput(ms)}" step="60"></div>
      <div class="soc-meta">Il video si prepara su Instagram 15 minuti prima e esce al minuto scelto. Se Instagram lo rifiuta, ti arriva subito un avviso su Discord.</div>
      <div class="clp-btn"><button id="crProg">🗓 Programma</button><button class="sec" id="crOra">Pubblica adesso</button>${superadmin() ? `<button class="ghost" id="crProva" title="Meta prepara il Reel ma NON lo pubblica: serve a vedere che accetta il video da GitHub">🧪 Prova (non pubblica)</button>` : ""}</div>
      <div class="soc-meta" id="crMsg"></div></div></div>`;
  const q = (s) => ov.querySelector(s), msg = (t) => (q("#crMsg").innerHTML = t);
  q("#crX").onclick = () => ov._chiudi();
  const manda = async (modo, btn) => {
    const piatt = [q("#crIG").checked && "instagram", q("#crFB").checked && "facebook"].filter(Boolean);
    if (!piatt.length) return msg(`<span class="soc-err">⚠ scegli Instagram e/o Facebook</span>`);
    const corpo = { azione: "pubblica", formato: "reel", chiave, clip_id: c.id, didascalia: q("#crTesto").value, piattaforme: piatt };
    if (modo === "programma") {
      const x = H.leggiQuando("crD", "crH"); if (x.errore) return msg(`<span class="soc-err">⚠ ${esc(x.errore)}</span>`);
      corpo.quando = x.iso;
    } else if (modo === "ora") {
      if (!confirm(`Pubblicare ADESSO il Reel su ${piatt.map((p) => (p === "instagram" ? "Instagram" : "Facebook")).join(" e ")}?\nInstagram ci mette fino a un minuto a elaborare il video.`)) return;
    } else corpo.prova = true;
    ov.querySelectorAll(".clp-btn button").forEach((b) => (b.disabled = true));
    msg(modo === "programma" ? "Controllo il video e metto in coda…" : "Mando a Meta e aspetto che elabori il video (fino a un minuto)…");
    try {
      const r = await H.funzione(corpo);
      const p = r.post || {};
      ov._chiudi();
      H.toast(modo === "programma" ? `🗓 Reel in coda per <b>${esc(ora(p.programmato_per || corpo.quando))}</b>${r.ripetuta ? " (era già in coda)" : ""}`
        : modo === "prova" ? (p.stato === "pubblicato" ? `🧪 Prova riuscita: ${esc(p.nota || "")}` : `🧪 Prova NON riuscita: ${esc(p.errore || p.stato)}`)
        : p.stato === "pubblicato" ? "✔ Reel uscito." : `⚠ Reel: ${esc(p.stato)} — ${esc(p.errore || "")}`, p.stato !== "errore");
      await leggi(); renderClip(box, H); H.aggiorna?.();
    } catch (e) {
      ov.querySelectorAll(".clp-btn button").forEach((b) => (b.disabled = false));
      console.error("[clip] reel non messo:", e);
      msg(`<span class="soc-err">✗ ${esc(e.message || e)}${e.rete ? " — la rete è caduta: ricarica e guarda nel Calendario se il Reel c'è prima di riprovare" : ""}</span>`);
    }
  };
  q("#crProg").onclick = (e) => manda("programma", e.target);
  q("#crOra").onclick = (e) => manda("ora", e.target);
  if (q("#crProva")) q("#crProva").onclick = (e) => manda("prova", e.target);
}

function schedaStudio(c, piatt, box) {
  const H = CLIP.H, s = STUDIO[piatt], ov = finestra("clipStudio"), url = vurl(c.percorso), ms = proposta();
  const yt = c.youtube || null, riass = c.tipo === "riassunto";
  const testo = riass && yt ? [yt.descrizione, yt.hashtag].filter(Boolean).join("\n\n") : testoPronto(c);
  ov.innerHTML = `<div class="soc-pcard"><button class="soc-x" id="csX" title="Chiudi (Esc)" style="position:absolute;right:12px;top:8px">✕</button>
    <div class="soc-sez" style="margin-top:0">${s.ico} ${esc(s.nome)} · si posta a mano</div>
    <div class="soc-meta" style="margin-bottom:8px">${esc(c.titolo || c.file)}</div>
    <div class="soc-qbox">
      <div><b>1.</b> ${url ? `<a href="${esc(url)}" target="_blank" rel="noopener" download="${esc(c.file)}">⬇ Apri il video</a> <span class="soc-meta">(sul telefono: tienilo premuto → Salva / Scarica)</span>`
        : `Il file è <b>sul PC</b>: <span style="word-break:break-all">${esc(c.sul_pc || c.file)}</span>`}</div>
      ${riass && vurl(c.copertina) ? `<div><b>Miniatura:</b> <a href="${esc(vurl(c.copertina))}" target="_blank" rel="noopener">apri e salva</a><img class="clp-mini" src="${esc(vurl(c.copertina))}" alt=""></div>` : ""}
      ${riass && yt?.titolo ? `<div><b>2. Titolo</b><div class="clp-row"><input id="csTit" value="${esc(yt.titolo)}" style="flex:1"><button class="sec" id="csCopiaTit">Copia</button></div></div>` : ""}
      <div><b>${riass ? "3. Descrizione" : "2. Testo"}</b></div>
      <textarea id="csTesto" class="clp-txt" maxlength="5000">${esc(testo)}</textarea>
      <div class="clp-btn"><button class="sec" id="csCopia">Copia il testo</button><a class="clp-a" href="${esc(s.url)}" target="_blank" rel="noopener">${riass ? "4" : "3"}. Apri ${esc(piatt === "tiktok" ? "TikTok Studio" : "YouTube Studio")} ↗</a></div>
      <div class="soc-meta">${esc(s.nota)}</div>
      <div style="border-top:1px solid var(--line);padding-top:10px;margin-top:4px"><b>Fatto?</b> Segnalo qui, così la clip risulta uscita (e la pagina di revisione la segna in grigio).</div>
      <div class="clp-row"><input id="csLink" inputmode="url" placeholder="link del post uscito (facoltativo) https://" style="flex:1"><button id="csFatto">✔ Fatto</button></div>
      ${url ? `<div style="border-top:1px solid var(--line);padding-top:10px;margin-top:4px"><b>Non adesso?</b> Un promemoria su Discord all'ora scelta, col testo e il link al video.</div>
      <div class="clp-row"><input type="date" id="csD" value="${H.giornoInput(ms)}" min="${H.giornoInput(Date.now())}"><input type="time" id="csH" value="${H.oraInput(ms)}" step="60"><button class="sec" id="csProm">🔔 Promemoria</button></div>
      <div class="soc-meta">⏱ Il messaggio arriva fino a ~15 minuti dopo l'ora scelta (il bot consegna a quarti d'ora).</div>` : ""}
      <div class="soc-meta" id="csMsg"></div></div></div>`;
  const q = (x) => ov.querySelector(x), msg = (t) => (q("#csMsg").innerHTML = t);
  q("#csX").onclick = () => ov._chiudi();
  q("#csCopia").onclick = (e) => copia(e.target, q("#csTesto").value);
  if (q("#csCopiaTit")) q("#csCopiaTit").onclick = (e) => copia(e.target, q("#csTit").value);
  const dopo = async (chiama, ok) => {
    ov.querySelectorAll("button").forEach((b) => (b.disabled = true));
    try { const { error } = await chiama(); if (error) throw error; }
    catch (e) { ov.querySelectorAll("button").forEach((b) => (b.disabled = false)); console.error("[clip]", e); return msg(`<span class="soc-err">✗ ${esc(e.message || e)}</span>`); }
    ov._chiudi(); H.toast(ok, true); await leggi(); renderClip(box, H); H.aggiorna?.();
  };
  q("#csFatto").onclick = () => {
    const l = q("#csLink").value.trim();
    if (l && !/^https:\/\/\S+$/.test(l)) return msg(`<span class="soc-err">⚠ il link deve cominciare con https://</span>`);
    dopo(() => sb.rpc("clip_fatta_a_mano", { p_clip: c.id, p_piattaforma: piatt, p_link: l || null }), `✔ Segnata come uscita su ${esc(s.nome)}.`);
  };
  if (q("#csProm")) q("#csProm").onclick = () => {
    const x = H.leggiQuando("csD", "csH"); if (x.errore) return msg(`<span class="soc-err">⚠ ${esc(x.errore)}</span>`);
    dopo(() => sb.rpc("clip_promemoria", { p_clip: c.id, p_piattaforma: piatt, p_titolo: (c.titolo || c.file).slice(0, 120), p_testo: q("#csTesto").value.slice(0, 1500), p_quando: x.iso }),
      `🔔 Promemoria ${esc(s.nome)} per <b>${esc(ora(x.iso))}</b>`);
  };
}

/* ------------------------------------------------------------ v12 (20/10/2026): TikTok + YouTube DA SOLI */
const titoloYouTube = (c) => {
  const t = (c.youtube?.titolo || c.titolo || c.file || "").replace(/[<>]/g, "").trim();
  const s = /DHN/i.test(t) ? t : `${t} | DHN Championship`;
  return [...s].length <= 100 ? s : [...t].slice(0, 100).join("");
};
async function statoCollegamenti(H) {
  if (CLIP_VIDEO_STATO.dati && Date.now() - CLIP_VIDEO_STATO.quando < 5 * 60e3) return CLIP_VIDEO_STATO.dati;
  const d = await H.funzione({ azione: "video_stato" });
  CLIP_VIDEO_STATO.dati = d; CLIP_VIDEO_STATO.quando = Date.now();
  return d;
}
function schedaVideo(c, box) {
  const H = CLIP.H, ov = finestra("clipVideo"), chiave = crypto.randomUUID(), ms = proposta(), url = vurl(c.percorso), cop = vurl(c.copertina);
  const v = verticale(c), tikOk = v && (c.durata_s == null || (c.durata_s >= 3 && c.durata_s <= 600));
  /* v13: la stessa clip già mandata (il 20/10 la qualifica R6 è finita DUE volte su YouTube, pubblica) */
  const vid = (c.reel || []).filter((p) => p.formato === "video" && !p.prova);
  const giaYT = vid.filter((p) => (p.piattaforme || []).includes("youtube") && (p.yt || ["in_attesa", "in_invio", "incerto"].includes(p.stato)));
  const giaTT = vid.filter((p) => (p.piattaforme || []).includes("tiktok") && ((p.tt_stato && !["failed", "error"].includes(p.tt_stato)) || ["in_attesa", "in_invio", "incerto"].includes(p.stato)));
  const giaRiga = (p) => `riga ${p.id}${p.stato === "in_attesa" ? ` (in coda ${esc(ora(p.quando))})` : ""}`;
  const giaRigaYT = (p) => `riga ${p.id}${p.yt ? ` <a href="${esc(linkShort(p.yt, v))}" target="_blank" rel="noopener">${esc(linkShort(p.yt, v).replace(/^https:\/\//, ""))}</a>` : p.stato === "in_attesa" ? ` (in coda ${esc(ora(p.quando))})` : ""}`;
  const giaTxt = [giaYT.length ? `▶ YouTube: ${giaYT.map(giaRigaYT).join(", ")}` : "", giaTT.length && tikOk ? `🎵 TikTok: ${giaTT.map((p) => giaRiga(p) + (p.tt_posta ? " (bozza nella posta)" : p.tt_stato && p.tt_stato !== "published" ? ` (${esc(p.tt_stato)})` : "")).join(", ")}` : ""].filter(Boolean);
  ov.innerHTML = `<div class="soc-pcard"><button class="soc-x" id="cvX" title="Chiudi (Esc)" style="position:absolute;right:12px;top:8px">✕</button>
    <div class="soc-sez" style="margin-top:0">🚀 ${tikOk ? "TikTok + YouTube" : "YouTube"} · esce da solo</div>
    <div class="soc-meta" style="margin-bottom:8px">${esc(c.titolo || c.file)} · ${esc(durata(c.durata_s))}</div>
    <div class="soc-qbox">
      <div class="clp-vid" style="border-radius:8px;overflow:hidden"><video id="cvVid" controls playsinline preload="metadata" ${cop ? `poster="${esc(cop)}"` : ""} src="${esc(url)}"
        style="display:block;width:100%;max-height:360px;${v ? "aspect-ratio:9/16;" : "aspect-ratio:16/9;"}background:#000;object-fit:contain"></video></div>
      <div class="soc-meta" id="cvColl">Controllo i collegamenti a TikTok e YouTube…</div>
      ${giaTxt.length ? `<div class="soc-err" id="cvGia" style="line-height:1.5">⚠ Questa clip è GIÀ uscita — ${giaTxt.join(" · ")}. L'ho tolta dalle scelte: se la vuoi mandare un'altra volta, spuntala e ti chiedo conferma.</div>` : ""}
      <div class="clp-row" style="gap:18px"><label class="cv-op"><input type="checkbox" id="cvTT" ${tikOk ? (giaTT.length ? "" : "checked") : "disabled"}> <span>🎵 TikTok${tikOk ? "" : v ? " <span class=\"soc-meta\">(serve un video da 3 s a 10 min)</span>" : " <span class=\"soc-meta\">(solo per le verticali)</span>"}</span></label>
        <label class="cv-op"><input type="checkbox" id="cvYT" ${giaYT.length ? "" : "checked"}> <span>▶ YouTube${v ? " (Short)" : ""}</span></label></div>
      <div id="cvBoxTT" class="cv-sez" style="${tikOk ? "" : "display:none"}">
        <b>TikTok</b>
        <label class="cv-op"><input type="radio" name="cvModo" value="bozza" checked> <span><b>Bozza</b> nella posta di TikTok <span class="soc-meta">— la pubblichi tu dall'app</span></span></label>
        <label class="cv-op"><input type="radio" name="cvModo" value="diretto"> <span><b>Diretto</b>: esce <b>pubblico</b> all'ora scelta</span></label>
        <label class="cv-op cv-cons" id="cvConsBox"><input type="checkbox" id="cvConsenso">
          <span>Ho guardato il video qui sopra e <b>acconsento a pubblicarlo su TikTok</b> col testo qui sotto. <span class="soc-meta">TikTok lo chiede a ogni video: senza questa spunta non parte.</span></span></label>
      </div>
      <div id="cvBoxYT" class="cv-sez">
        <b>YouTube</b>
        <div class="clp-row"><input id="cvTit" maxlength="100" value="${esc(titoloYouTube(c))}" style="flex:1" placeholder="titolo (massimo 100 caratteri)"><span class="soc-meta" id="cvTitN"></span></div>
        <div class="clp-row"><label class="soc-meta">Visibilità</label><select id="cvVis">${Object.entries(VIS_YT).map(([k, t]) => `<option value="${k}" ${k === "unlisted" ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></div>
      </div>
      <label class="soc-meta cv-sez">Testo (didascalia su TikTok, descrizione su YouTube)</label>
      <textarea id="cvTesto" class="clp-txt" maxlength="2200">${esc(testoPronto(c))}</textarea><div class="soc-meta" id="cvTestoN"></div>
      <label class="soc-meta">Quando (ora di Roma)</label>
      <div class="clp-row"><input type="date" id="cvD" value="${H.giornoInput(ms)}" min="${H.giornoInput(Date.now())}"><input type="time" id="cvH" value="${H.oraInput(ms)}" step="60"></div>
      <div class="soc-meta">All'ora scelta YouTube carica il video e TikTok lo riceve (ci mette circa un minuto). Se qualcosa va storto riprova da solo fra 15 minuti, e se non ce la fa arriva un avviso su Discord.</div>
      <div class="clp-btn"><button id="cvProg">🗓 Programma</button><button class="sec" id="cvOra">Pubblica adesso</button>${superadmin() ? `<button class="ghost" id="cvProva" title="Controlla chiavi, account e video SENZA pubblicare niente">🧪 Prova (non pubblica)</button>` : ""}</div>
      <div class="soc-meta" id="cvMsg"></div></div></div>`;
  const q = (s) => ov.querySelector(s), msg = (t) => (q("#cvMsg").innerHTML = t);
  q("#cvX").onclick = () => ov._chiudi();
  const conta = () => {
    q("#cvTitN").textContent = `${[...q("#cvTit").value].length}/100`;
    const n = [...q("#cvTesto").value].length; q("#cvTestoN").textContent = `${n}/2200`;
  };
  q("#cvTit").oninput = conta; q("#cvTesto").oninput = conta; conta();
  q("#cvConsenso").onchange = () => q("#cvConsBox").classList.toggle("ok", q("#cvConsenso").checked);
  const mostra = () => { q("#cvBoxTT").style.display = q("#cvTT").checked ? "" : "none"; q("#cvBoxYT").style.display = q("#cvYT").checked ? "" : "none"; };
  q("#cvTT").onchange = mostra; q("#cvYT").onchange = mostra; mostra();
  statoCollegamenti(H).then((s) => {
    const r = (nome, x, chi) => !x?.chiave ? `<span class="soc-err">✗ ${nome}: chiave mancante nei segreti della funzione</span>`
      : x.ok ? `<span style="color:var(--ok)">✔ ${nome}: ${esc(chi || "")}</span>` : `<span class="soc-err">✗ ${nome}: ${esc(x.errore || "non collegato")}</span>`;
    q("#cvColl").innerHTML = [tikOk ? r("TikTok", s.tiktok, "@" + (s.tiktok?.account || "?")) : "", r("YouTube", s.youtube, "«" + (s.youtube?.canale || "?") + "»")].filter(Boolean).join(" · ");
  }).catch((e) => { console.error("[clip] collegamenti TikTok/YouTube non letti:", e); q("#cvColl").innerHTML = `<span class="soc-err">✗ collegamenti non letti: ${esc(e.message || e)}</span>`; });
  const manda = async (modo) => {
    const piatt = [q("#cvTT").checked && !q("#cvTT").disabled && "tiktok", q("#cvYT").checked && "youtube"].filter(Boolean);
    if (!piatt.length) return msg(`<span class="soc-err">⚠ scegli TikTok e/o YouTube</span>`);
    const tmodo = ov.querySelector('input[name="cvModo"]:checked')?.value || "bozza";
    if (piatt.includes("tiktok") && !q("#cvConsenso").checked) return msg(`<span class="soc-err">⚠ per TikTok spunta «ho guardato il video e acconsento»</span>`);
    if (piatt.includes("youtube") && !q("#cvTit").value.trim()) return msg(`<span class="soc-err">⚠ manca il titolo YouTube</span>`);
    const corpo = { azione: "pubblica", formato: "video", chiave, clip_id: c.id, didascalia: q("#cvTesto").value, piattaforme: piatt,
      opzioni: { ...(piatt.includes("tiktok") ? { tiktok: { modo: tmodo, consenso: true } } : {}), ...(piatt.includes("youtube") ? { youtube: { titolo: q("#cvTit").value, visibilita: q("#cvVis").value } } : {}) } };
    const di_nuovo = [];
    if (piatt.includes("youtube") && giaYT.length) {
      if (!confirm(`Questa clip è GIÀ su YouTube (riga ${giaYT.map((p) => p.id).join(", ")}).\nYouTube non blocca i doppioni: caricarla un'altra volta fa DUE video uguali sul canale.\n\nCaricarla di nuovo?`)) return;
      di_nuovo.push("youtube");
    }
    if (piatt.includes("tiktok") && giaTT.length) {
      if (!confirm(`Questa clip è GIÀ stata mandata a TikTok (riga ${giaTT.map((p) => p.id).join(", ")}).\nMandarla di nuovo?`)) return;
      di_nuovo.push("tiktok");
    }
    if (di_nuovo.length) corpo.di_nuovo = di_nuovo;
    const dove = piatt.map((p) => (p === "tiktok" ? (tmodo === "bozza" ? "TikTok (bozza)" : "TikTok (PUBBLICO)") : `YouTube (${VIS_YT[q("#cvVis").value]})`)).join(" e ");
    if (modo === "programma") {
      const x = H.leggiQuando("cvD", "cvH"); if (x.errore) return msg(`<span class="soc-err">⚠ ${esc(x.errore)}</span>`);
      corpo.quando = x.iso;
    } else if (modo === "ora") {
      if (!confirm(`Mandare ADESSO su ${dove}?\nYouTube carica il video, TikTok ci mette circa un minuto.`)) return;
    } else corpo.prova = true;
    ov.querySelectorAll(".clp-btn button").forEach((b) => (b.disabled = true));
    msg(modo === "programma" ? "Controllo il video e metto in coda…" : modo === "prova" ? "Controllo chiavi, account e video (non pubblico niente)…" : "Carico su YouTube e mando a TikTok (fino a due minuti)…");
    try {
      const r = await H.funzione(corpo);
      const p = r.post || {};
      ov._chiudi();
      H.toast(modo === "programma" ? (p.stato === "in_attesa" ? `🗓 ${esc(dove)} in coda per <b>${esc(ora(p.programmato_per || corpo.quando))}</b>${r.ripetuta ? " (era già in coda)" : ""}` : `⚠ ${esc(p.stato)}`)
        : modo === "prova" ? (p.stato === "pubblicato" ? `🧪 Prova riuscita: ${esc(p.nota || "")}` : `🧪 Prova NON riuscita: ${esc(p.errore || p.stato)}`)
        : p.stato === "pubblicato" ? `✔ Mandato su ${esc(dove)}${p.nota ? ` · ${esc(p.nota)}` : ""}`
        : p.stato === "in_attesa" ? `◐ ${esc(p.errore || "riprovo fra 15 minuti")}` : `⚠ ${esc(p.stato)} — ${esc(p.errore || "")}`, !["errore", "incerto"].includes(p.stato));
      await leggi(); renderClip(box, H); H.aggiorna?.();
    } catch (e) {
      ov.querySelectorAll(".clp-btn button").forEach((b) => (b.disabled = false));
      console.error("[clip] video non mandato:", e);
      msg(`<span class="soc-err">✗ ${esc(e.message || e)}${e.rete ? " — la rete è caduta: ricarica e guarda qui sulla clip se è partito prima di riprovare" : ""}</span>`);
    }
  };
  q("#cvProg").onclick = () => manda("programma");
  q("#cvOra").onclick = () => manda("ora");
  if (q("#cvProva")) q("#cvProva").onclick = () => manda("prova");
}
