/* Edge Function `social` — Piano social FASE 3 + FASE 4 + FASE 5 (27/09/2026) + C2 + C3 (05/10/2026) + C4 (06/10/2026) + C6 (17/10/2026) + v12 (20/10/2026) + v13 (20/10 notte: doppioni, TikTok non confermato, link Shorts).
   v12 («Officina social e grafica»): formato "video" = una clip su TikTok (via Zernio) e/o YouTube
   (nostro progetto Google), video.ts. {azione:"pubblica", formato:"video", chiave, clip_id, didascalia,
   piattaforme:["tiktok"|"youtube"], opzioni:{tiktok:{modo,consenso}, youtube:{titolo,visibilita}}, quando?, prova?}
   · {azione:"video_stato"} · {azione:"video_aggiorna", id}. Segreti: ZERNIO_API_KEY, YOUTUBE_CLIENT_ID,
   YOUTUBE_CLIENT_SECRET, YOUTUBE_REFRESH_TOKEN. reel.ts, foto.ts, auto.ts INTATTI (md5 della v11);
   logica.ts: solo lo smistamento «reel» → «reel o video» (3 righe + un commento).
   v11 (C6): CAROSELLO MISTO — {azione:"pubblica", voci:[{gara_id,file,versione}], …} mette nello stesso carosello
   grafiche di gare diverse e foto (logica.ts: preparaMisto); riconferma con `versioni`; una foto dentro un carosello
   misto non si toglie (inUso). Senza `voci` tutto come la v10.
   v10 (C4): formato "reel" = una verticale di clip_social come Reel su Instagram + Pagina FB
   (reel.ts); {azione:"pubblica", formato:"reel", chiave, clip_id, didascalia, piattaforme, quando?, prova?}.
   logica.ts: solo `export` su graph, il campo `reel` nelle dipendenze e tre rami «se è un reel».
   fetch: accetta timeoutMs (il caricamento su Facebook ne vuole di più).
   v8 (C3): {azione:"piano_auto", id} dalla sveglia del database (segreto social_cron) = le
   USCITE AUTOMATICHE dopo il clic della DG (auto.ts); {azione:"piano_anteprima", gara_id}
   per gli admin = cosa uscirebbe adesso con le regole salvate (non scrive niente).
   logica.ts e foto.ts INTATTI (md5 come la v7).
   v9 (C3, stesso giorno): niente doppioni coi post messi a mano (postDellaResa), resa nuova
   giudicata dall'inizio, eccezioni che riprovano invece di lasciare la riga muta.
   v6: {azione:"foto_carica"} e {azione:"foto_togli"} = le foto caricate dagli admin (foto.ts),
   scritte sul ramo `uscite` di dhn-social con il token github_pat_social del Vault
   (rpc social_gh_token, solo service_role). La logica dei post (logica.ts) è la v5, INTATTA.
   v5: {azione:"pubblica", …, formato:"storia"} = storia Instagram + Pagina FB
   (una grafica, 1080x1920 da storie/, senza testo). Senza `formato` = post.
   Collega logica.ts a fetch, a Supabase e al segreto META_PAGE_TOKEN.
   Due porte:
   - admin (superadmin/admin ATTIVI, non «regia»), col loro login:
       {azione:"stato"} · {azione:"pubblica", chiave, gara_id, file|files, versione, didascalia, piattaforme, quando?}
       {azione:"riconferma", id, versione, quando}
   - la sveglia del database (pg_cron → social_chiama), con l'header
     x-social-cron = segreto `social_cron` del Vault, controllato da social_cron_ok:
       {azione:"scatta", id|null}
   Sorgente: pipeline post gara/social/c3/funzione/ (v7 in c2/funzione/, v5 in fase5/, v4 in fase4/) */
import { createClient } from "jsr:@supabase/supabase-js@2";
import { leggiAccount, pubblicaOra, riconferma, scatta, type Dipendenze } from "./logica.ts";
import { caricaFoto, togliFoto, ErroreFoto, FOTO_GARA, type DipFoto } from "./foto.ts";
import { pianoAuto, anteprimaPiano, type DipAuto } from "./auto.ts";
import { creaReel } from "./reel.ts";
import { creaVideo } from "./video.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ errore: "solo POST" }, 405);
  try {
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

    const d: Dipendenze = {
      fetch: (u, i) => { const { timeoutMs, ...resto } = (i || {}) as any; return fetch(u, { ...resto, signal: AbortSignal.timeout(timeoutMs || 25000) }); },
      token: Deno.env.get("META_PAGE_TOKEN") || null,
      db: {
        async inserisci(riga) {
          const { data, error } = await sb.from("post_social").insert(riga).select().single();
          if (error) return error.code === "23505" ? { doppia: true } : { errore: error.message };
          return { riga: data };
        },
        async perChiave(chiave) {
          const { data } = await sb.from("post_social").select("*").eq("chiave", chiave).maybeSingle();
          return data;
        },
        async perId(id) {
          const { data } = await sb.from("post_social").select("*").eq("id", id).maybeSingle();
          return data;
        },
        async aggiorna(id, campi) {
          const { error } = await sb.from("post_social").update(campi).eq("id", id);
          if (error) console.error(`post_social ${id}: aggiornamento non riuscito: ${error.message}`);
        },
        async aggiornaSe(id, stati, campi) {
          const { data, error } = await sb.from("post_social").update(campi).eq("id", id).in("stato", stati).select("id");
          if (error) { console.error(`post_social ${id}: aggiornamento condizionato non riuscito: ${error.message}`); return false; }
          return (data || []).length === 1;
        },
        async prenota(id) {
          const { data, error } = await sb.rpc("social_prenota", { p_id: id });
          if (error) { console.error(`social_prenota ${id}: ${error.message}`); return { esito: "errore_db" }; }
          return data;
        },
        async dovuti() {
          const { data, error } = await sb.from("post_social").select("id,programmato_per,prossimo_tentativo")
            .eq("stato", "in_attesa").order("programmato_per").limit(50);
          if (error) { console.error(`dovuti: ${error.message}`); return []; }
          const ora = Date.now() + 60e3;
          return (data || []).filter((r: any) => Date.parse(r.prossimo_tentativo || r.programmato_per) <= ora).slice(0, 10).map((r: any) => r.id);
        },
        async avvisa(id, testo) {
          const { error } = await sb.rpc("social_avvisa", { p_id: id, p_testo: testo });
          if (error) console.error(`social_avvisa ${id}: ${error.message}`);
        },
      },
    };
    /* C4 (v10): i Reel — la clip si legge da clip_social, mai dal browser */
    const leggiClip = async (id: number) => {
      const { data, error } = await sb.from("clip_social").select("*").eq("id", id).maybeSingle();
      if (error) throw new Error(`clip ${id} non letta: ${error.message}`);
      return data;
    };
    const reel = creaReel(d, { clip: leggiClip });
    /* v12: i video TikTok / YouTube (video.ts). Le righe «video» vanno lì, tutte le altre a reel.ts come prima */
    const video = creaVideo(d, {
      clip: leggiClip,
      /* v13: le righe video già fatte su una clip (blocco doppioni). Se non si leggono, ci si ferma: meglio che un doppione */
      uscite: async (clipId: number) => {
        const { data, error } = await sb.from("post_social").select("id,stato,piattaforme,esiti,prova").eq("clip_id", clipId).eq("formato", "video").neq("stato", "annullato");
        if (error) throw new Error(`uscite della clip ${clipId} non lette: ${error.message}`);
        return data || [];
      },
      zernioKey: Deno.env.get("ZERNIO_API_KEY") || null,
      yt: { id: Deno.env.get("YOUTUBE_CLIENT_ID") || null, segreto: Deno.env.get("YOUTUBE_CLIENT_SECRET") || null, refresh: Deno.env.get("YOUTUBE_REFRESH_TOKEN") || null },
    });
    d.reel = {
      pubblica: (c, u) => (c?.formato === "video" ? video.pubblica(c, u) : reel.pubblica(c, u)),
      scatta: (r, ch, ri) => (r?.formato === "video" ? video.scatta(r, ch, ri) : reel.scatta(r, ch, ri)),
      riconferma: (r, c, u) => (r?.formato === "video" ? video.riconferma(r, c, u) : reel.riconferma(r, c, u)),
    };
    const corpo = await req.json().catch(() => ({}));

    /* la sveglia del database */
    if (corpo.azione === "scatta") {
      const seg = req.headers.get("x-social-cron") || "";
      const { data: ok, error } = await sb.rpc("social_cron_ok", { p: seg });
      if (error || ok !== true) return json({ errore: "sveglia non autorizzata" }, 401);
      const id = corpo.id == null ? null : Number(corpo.id);
      const r = await scatta(d, Number.isInteger(id) && id! > 0 ? id : null);
      console.log("social scatta:", JSON.stringify(r));
      return json(r);
    }

    /* C3: le uscite automatiche (sveglia del database, stesso segreto) */
    if (corpo.azione === "piano_auto") {
      const seg = req.headers.get("x-social-cron") || "";
      const { data: ok, error } = await sb.rpc("social_cron_ok", { p: seg });
      if (error || ok !== true) return json({ errore: "sveglia non autorizzata" }, 401);
      const id = Number(corpo.id);
      if (!Number.isInteger(id) || id <= 0) return json({ errore: "id non valido" }, 400);
      const dep: DipAuto = {
        d,
        async prendi(x) {
          const { data, error } = await sb.rpc("social_auto_prendi", { p_id: x });
          if (error) { console.error(`social_auto_prendi ${x}: ${error.message}`); return { esito: "errore_db" }; }
          return data;
        },
        async chiudi(x, stato, esito, riprovaMin) {
          const { data, error } = await sb.rpc("social_auto_chiudi", { p_id: x, p_stato: stato, p_esito: esito, p_riprova_min: riprovaMin ?? null });
          if (error) console.error(`social_auto_chiudi ${x}: ${error.message}`);
          return data;
        },
        async avvisa(testo, chiave) {
          const { data, error } = await sb.rpc("social_auto_avvisa", { p_testo: testo, p_chiave: chiave });
          if (error) console.error(`social_auto_avvisa: ${error.message}`);
          return data;
        },
        async postDellaResa(resa) {
          const { data, error } = await sb.from("post_social").select("id,stato,formato,immagini,regola,prova").eq("gara_id", resa);
          if (error) throw new Error(`post della resa ${resa} non letti: ${error.message}`);   // meglio riprovare che fare un doppione
          return data || [];
        },
      };
      const r = await pianoAuto(dep, id);
      console.log("social piano_auto:", JSON.stringify(r));
      return json(r);
    }

    /* gli admin */
    const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: ud, error: uErr } = await sb.auth.getUser(jwt);
    if (uErr || !ud?.user) return json({ errore: "non autenticato" }, 401);
    const { data: au } = await sb.from("admin_users").select("ruolo,attivo,email").eq("user_id", ud.user.id).maybeSingle();
    if (!au || !au.attivo || !["superadmin", "admin"].includes(au.ruolo)) return json({ errore: "pubblicare sui social è riservato agli admin" }, 403);
    const utente = { id: ud.user.id, email: au.email || ud.user.email || "", ruolo: au.ruolo };

    if (corpo.azione === "stato") { const a: any = await leggiAccount(d); delete a.errore; return json(a); }
    if (corpo.azione === "video_stato") return json(await video.stato());
    if (corpo.azione === "video_aggiorna") {
      const id = Number(corpo.id);
      if (!Number.isInteger(id) || id <= 0) return json({ errore: "id non valido" }, 400);
      const riga = await d.db.perId!(id);
      if (!riga || riga.formato !== "video") return json({ errore: "video non trovato" }, 404);
      const r = await video.aggiornaTikTok(riga);
      return json(r.esito, r.http);
    }
    if (corpo.azione === "pubblica") { const r = await pubblicaOra(d, corpo, utente); return json(r.esito, r.http); }
    if (corpo.azione === "riconferma") { const r = await riconferma(d, corpo, utente); return json(r.esito, r.http); }
    if (corpo.azione === "piano_anteprima") {
      const g = Number(corpo.gara_id);
      if (!Number.isInteger(g) || g <= 0 || g === FOTO_GARA) return json({ errore: "gara non valida" }, 400);
      const { data: ls } = await sb.from("live_storico").select("stato").eq("id", g).maybeSingle();
      const { data: cf } = await sb.from("config").select("chiave,valore").in("chiave", ["social_piano", "social_hashtag", "social_firma"]);
      const cfg = Object.fromEntries((cf || []).map((x: any) => [x.chiave, x.valore]));
      const r = await anteprimaPiano(d, g, null, ls?.stato === "ufficiale", cfg);
      return json(r.esito, r.http);
    }
    if (corpo.azione === "foto_carica" || corpo.azione === "foto_togli") {
      const { data: tk } = await sb.rpc("social_gh_token");
      const df: DipFoto = {
        fetch: (u, i) => fetch(u, { ...(i || {}), signal: AbortSignal.timeout(25000) }),
        token: typeof tk === "string" && tk ? tk : null,
        db: {
          async inUso(file) {
            /* v11: anche i caroselli MISTI (riga di un'altra gara, immagini[].gara = FOTO_GARA) tengono la foto in uso */
            const cols = "id,stato,gara_id,immagini";
            const [r1, r2] = await Promise.all([
              sb.from("post_social").select(cols).eq("gara_id", FOTO_GARA),
              sb.from("post_social").select(cols).contains("immagini", [{ gara: FOTO_GARA }]),
            ]);
            const err = r1.error || r2.error;
            if (err) throw new Error(`post che usano la foto non letti: ${err.message}`);   // meglio fermarsi che cancellare una foto in uso
            const viste = new Set<number>();
            return [...(r1.data || []), ...(r2.data || [])]
              .filter((r: any) => !viste.has(r.id) && viste.add(r.id) && (r.immagini || []).some((x: any) => x.file === file && Number(x.gara ?? r.gara_id) === FOTO_GARA))
              .map((r: any) => ({ id: r.id, stato: r.stato }));
          },
        },
      };
      try {
        const r = corpo.azione === "foto_carica" ? await caricaFoto(df, corpo, utente) : await togliFoto(df, corpo, utente);
        console.log(`social ${corpo.azione}: ${utente.email} → commit ${r.esito.commit || "-"}`);
        return json(r.esito, r.http);
      } catch (e) {
        if (e instanceof ErroreFoto) { console.error(`social ${corpo.azione}: ${e.message}`); return json({ errore: e.message }, e.http); }
        throw e;
      }
    }
    return json({ errore: "azione sconosciuta" }, 400);
  } catch (e) {
    console.error("social:", e);
    return json({ errore: String((e as Error)?.message || e) }, 500);
  }
});
