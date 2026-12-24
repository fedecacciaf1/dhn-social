"""UN comando per tutte le grafiche social di una gara del Pandoro Gate.

    py fai_grafiche.py 2                              tutto: dati, titoli, foto, immagini in uscita_g2/
    py fai_grafiche.py 2 --solo pole vincitore        rifa' solo quelle
    py fai_grafiche.py 2 --salta LN pole              va avanti senza quelle a cui manca un dato
    py fai_grafiche.py 2 --video <diretta.mp4>        da dove prendere le due foto (se no la cerca in Video/DHN VOD)
    py fai_grafiche.py 2 --pole 3 --vincitore 7155.8  la foto: numero della tavola uscita_g2/foto/, o secondo del video

I numeri vengono dal conto delle leghe e dai file che il motore salva a fine sessione; quello che cambia da una gara
all'altra sta in gare.json. Se un dato manca, o due file si contraddicono, si ferma PRIMA di fare immagini e dice quale.
Legge soltanto: scrive solo in questa cartella (dati_gN.js e uscita_gN/)."""
import argparse, datetime, glob, json, os, re, shutil, subprocess, sys, time

QUI = os.path.dirname(os.path.abspath(__file__)); os.chdir(QUI)
R = os.path.abspath(os.path.join(QUI, *[".."] * 5)); MOTORE = os.path.join(R, "dhn_telemetry")
sys.path[:0] = [QUI, os.path.join(MOTORE, "session")]
import conto_leghe as CL                                     # le regole delle carte stanno li', in un posto solo
from titoli import Manca, Gara, spiega, ALONE, PUNTI, in_ordine

LEGHE = ("CFS", "DHN", "VDA", "PRL", "LN")


def leggi(f):
    with open(f, encoding="utf8") as h: return json.load(h)
def dalla_radice(f): return f if os.path.isabs(f) else os.path.join(R, f)
def corto(f): return os.path.relpath(f, R).replace("\\", "/") if f.lower().startswith(R.lower()) else f
def pulito(n): return re.sub(r"^\[.*?\]", "", n or "").strip()
def chiave(n): return (n or "").strip().casefold()


# ── trovare i file della gara ───────────────────────────────────────────
def del_giorno(quando, giorno):
    """La sera della gara, o dopo mezzanotte."""
    d = datetime.datetime.fromisoformat(quando) - datetime.datetime.fromisoformat(giorno)
    return datetime.timedelta(0) <= d < datetime.timedelta(hours=30)


def trova_conto(N, I):
    if I.get("conto"): return dalla_radice(I["conto"])
    giusti = glob.glob(os.path.join(R, "cantieri", "_lavoro", "*", "conto_giusto_gara%d.json" % N))
    if giusti: return max(giusti, key=os.path.getmtime)      # corretto dopo un reclamo: vale questo
    buoni, scartati = [], []
    for f in glob.glob(os.path.join(MOTORE, "conto_leghe_gara_*.json")):
        c = leggi(f); q = datetime.datetime.fromtimestamp(os.path.getmtime(f)).isoformat()
        if c.get("gara") != N: continue
        (buoni if c.get("definitivo") and del_giorno(q, I["data"]) else scartati).append((q, f))
    if not buoni:
        raise Manca("il conto della gara %d del %s: in dhn_telemetry/ non c'è un conto_leghe_gara_*.json definitivo di quel giorno%s"
                    % (N, I["data"], " (ce ne sono %d di altri giorni o non finiti)" % len(scartati) if scartati else ""))
    if len(buoni) > 1: print("  attenzione: %d conti della gara %d quel giorno, uso l'ultimo" % (len(buoni), N))
    return max(buoni)[1]


def trova_sessioni(I, uid):
    """(qualifica, gara): i due session_*.json del motore. La gara ha lo stesso session_uid del conto, la qualifica e' l'ultima prima."""
    if I.get("report_gara"): return leggi(dalla_radice(I["report_qualifica"])), leggi(dalla_radice(I["report_gara"]))
    g0 = datetime.date.fromisoformat(I["data"]); viste = []
    for g in (g0, g0 + datetime.timedelta(1)):
        for f in glob.glob(os.path.join(MOTORE, "reports_out", "session_*_%s_*.json" % g.strftime("%Y%m%d"))): viste.append(leggi(f))
    gara = [d for d in viste if str(d["sessione"]["session_uid"]) == str(uid)]
    if not gara: raise Manca("la classifica della gara: in dhn_telemetry/reports_out/ non c'è la sessione %s del conto" % uid)
    gara = max(gara, key=lambda d: d["generato_il"])
    quali = [d for d in viste if d["sessione"]["tipo"] == "qualifica" and d["sessione"]["track_id"] == gara["sessione"]["track_id"]
             and d["generato_il"] < gara["generato_il"] and len(d["classifica"]) >= 10]
    if not quali: raise Manca("la classifica della qualifica: in dhn_telemetry/reports_out/ non c'è, prima della gara, sulla stessa pista")
    return max(quali, key=lambda d: d["generato_il"]), gara


# ── i dati ──────────────────────────────────────────────────────────────
def prepara(N, I, salta):
    guai = []
    fc = trova_conto(N, I); c = leggi(fc); ing = c.get("ingresso")
    if not ing: raise Manca("i dati di partenza («ingresso») nel conto " + corto(fc))
    if c.get("gara") != N or c.get("sessione") != "gara" or not c.get("definitivo"): raise Manca("un conto definitivo della gara %d: %s non lo è" % (N, corto(fc)))
    quali, gara = trova_sessioni(I, c["session_uid"])
    if not I.get("pista"): raise Manca("il nome della pista della gara %d in gare.json" % N)
    attesa = I.get("track_id")
    if attesa and gara["sessione"]["track_id"] not in (attesa if isinstance(attesa, list) else [attesa]):
        raise Manca("la pista giusta: i dati sono di «%s», in gare.json la gara %d è %s" % (gara["sessione"].get("circuito"), N, I["pista"]))
    print("  conto      %s\n  qualifica  %s, finita %s\n  gara       %s, finita %s" % (corto(fc), quali["sessione"]["circuito"], quali["generato_il"], gara["sessione"]["circuito"], gara["generato_il"]))

    # il conto torna con se stesso?
    molt = 2 if c.get("ultima") else 1; carte = c.get("carte") or ing["serata"]["carte"]; leghe = {l["sigla"]: l for l in c["leghe"]}
    if set(leghe) != set(LEGHE): raise Manca("le cinque leghe nel conto: ci sono " + ", ".join(leghe))
    serata = dict(ing["serata"], carte=carte)
    prima = serata.get("torneo_prima") or {}
    if N > 1:
        ft = dalla_radice(I.get("torneo") or os.path.join(MOTORE, "multilega_torneo.json")); prima = CL.torneo_prima(ft, N); t = leggi(ft)
        senza = [str(g) for g in range(1, N) if str(g) not in t]
        if senza: raise Manca("i punti della gara %s in %s" % (", ".join(senza), corto(ft)))
        if str(N) in t and {k: v["punti"] for k, v in t[str(N)].items()} != {k: l["totale"] for k, l in leghe.items()}:
            guai.append("i punti della gara %d: %s dice %s, il conto dice %s" % (N, corto(ft), {k: v["punti"] for k, v in t[str(N)].items()}, {k: l["totale"] for k, l in leghe.items()}))
        serata["torneo_prima"] = prima
    rifatto = CL.conta(ing["piloti"], ing["sorpassi"], serata, "gara", ing["leghe"], True)
    for l in rifatto["leghe"]:
        if l["totale"] != leghe[l["sigla"]]["totale"]: guai.append("i punti di %s: il conto dice %s, rifacendolo dai suoi dati viene %s" % (l["sigla"], leghe[l["sigla"]]["totale"], l["totale"]))
    mio = {l["sigla"]: l["punti"] for l in rifatto["torneo"]}; suo = {l["sigla"]: l["punti"] for l in c["torneo"]}
    if mio != suo: guai.append("la classifica del torneo: il conto dice %s, sommando le gare viene %s" % (suo, mio))
    for s in LEGHE:
        if not (carte.get(s) or {}).get("missione") or not leghe[s].get("missione"): guai.append("la carta di " + s)
        elif leghe[s]["missione"].get("manca"): guai.append("%s della carta %s di %s" % (leghe[s]["missione"]["manca"], leghe[s]["missione"]["carta"], s))
        if (leghe[s].get("babbo") or {}).get("manca"): guai.append("la lega copiata da %s con lo Spygate" % s)
    if N > 1:      # regolamento: dalla seconda gara il Babbo Natale segreto va alle ultime due leghe del torneo
        ultime = sorted(LEGHE, key=lambda s: (prima[s]["punti"], prima[s]["vittorie"], prima[s]["punti_piloti"]))[:2] if set(prima) >= set(LEGHE) else []
        con = {s for s in LEGHE if (carte.get(s) or {}).get("babbo")}
        if con != set(ultime): guai.append("il Babbo Natale segreto va a %s, ultime due del torneo: nel conto ce l'ha %s" % (" e ".join(ultime), " e ".join(sorted(con)) or "nessuno"))

    # chi e' di chi: la lega viene dal conto, col nome vero nel gioco
    di = {}
    for p in ing["piloti"]:
        for n in (p["nome"], p.get("nome_dhn")): di[chiave(n)] = p["lega"]
    a_mano = {chiave(k): v for k, v in (I.get("nomi") or {}).items()}
    nel_conto = {chiave(p.get("nome_dhn") or p["nome"]) for p in ing["piloti"]}
    def righe(d, sessione):
        o = []
        for r in d["classifica"]:
            k = chiave(r["nome"])
            if sessione == "gara" and k not in nel_conto and k not in a_mano:
                if not r.get("lega"): guai.append("«%s», %d° in gara, non ha una lega e non è nel conto: il conto va rifatto con lui dentro (o, se non è del torneo, in gare.json \"nomi\": {\"%s\": \"fuori\"})" % (r["nome"], r["pos_arrivo"], r["nome"]))
                else: print("  fuori dal conto, non compare: %s (%s)" % (r["nome"], r["lega"]))
                continue
            l = a_mano.get(k) or di.get(k) or r.get("lega")
            if l == "fuori": continue
            if l not in LEGHE: guai.append("la lega di «%s», %d° in %s: si scrive in gare.json, \"nomi\": {\"%s\": \"PRL\"}" % (r["nome"], r["pos_arrivo"], sessione, r["nome"])); continue
            o.append(dict(nome=pulito(r["nome"]), lega=l, pos=r["pos_arrivo"], griglia=None, ritiro=bool(r["ritiro"]) and sessione == "gara", car_idx=r["car_idx"], tempo=r.get("best_lap_str")))
        return sorted(o, key=lambda p: p["pos"])
    Q, G = righe(quali, "qualifica"), righe(gara, "gara")
    da = {chiave(pulito(p.get("nome_dhn") or p["nome"])): p for p in ing["piloti"]}
    # dopo un reclamo l'ordine d'arrivo giusto e' quello del conto, non quello del gioco
    n_auto = max([len(ing["piloti"]), int(serata.get("auto_in_gara") or 0)] + [p["pos"] for p in ing["piloti"]])
    for p in G:
        v = da.get(chiave(p["nome"]))
        if not v: guai.append("%s: è nella classifica della gara ma non nel conto" % p["nome"]); continue
        if v["pos"] != p["pos"]: print("  posizione dal conto: %s %d° (nel gioco %d°)" % (p["nome"], v["pos"], p["pos"]))
        p.update(pos=v["pos"], griglia=v["griglia"], ritiro=bool(v["ritiro"]), pos_arrivo=v["pos"] if not v["ritiro"] else n_auto)
    G.sort(key=lambda p: p["pos"])
    manca_in_gara = {chiave(pulito(p.get("nome_dhn") or p["nome"])) for p in ing["piloti"]} - {chiave(p["nome"]) for p in G}
    if manca_in_gara: guai.append("nella classifica della gara: " + ", ".join(sorted(manca_in_gara)))
    # il giro veloce vale +1 se chi lo segna chiude nei primi 14 (deciso il 23/12, regolamento DHN 3.4)
    veloci = [p for p in ing["piloti"] if p.get("best_ms")]
    gv = min(veloci, key=lambda p: (p["best_ms"], p["best_quando_ms"] if isinstance(p.get("best_quando_ms"), int) else float("inf"))) if veloci else None
    punti = lambda p: 0 if p["ritiro"] or p["pos"] > len(PUNTI) else PUNTI[p["pos"] - 1] + (1 if gv and chiave(pulito(gv.get("nome_dhn") or gv["nome"])) == chiave(p["nome"]) else 0)
    for s in LEGHE:
        n, nq = sum(p["lega"] == s for p in G), sum(p["lega"] == s for p in Q)
        if n > 4: guai.append("%s ha %d piloti nel conto invece di 4: uno non doveva contare, il conto va rifatto" % (s, n))
        if n < 4 and s not in I.get("in_meno", []): guai.append("%s ha %d piloti in gara invece di 4 (se ha corso davvero così, in gare.json si scrive \"in_meno\": [\"%s\"])" % (s, n, s))
        if nq != 4: print("  attenzione: %s ha %d piloti in qualifica" % (s, nq))
        if [p["punti"] for p in leghe[s]["elenco"]] != [punti(p) for p in in_ordine([p for p in G if p["lega"] == s])]:
            guai.append("i punti dei piloti di %s non tornano con la classifica" % s)
    for nome, T in (("qualifica", Q), ("gara", G)):
        if len({p["pos"] for p in T}) != len(T): guai.append("due piloti nella stessa posizione in " + nome)
    if guai: raise Manca("\n".join("· " + g for g in guai))

    # le carte, una per una
    per = lambda T: {s: [p for p in T if p["lega"] == s] for s in LEGHE}
    if gv: gv = dict(nome=pulito(gv.get("nome_dhn") or gv["nome"]), lega=gv["lega"], pos=gv["pos"], ritiro=bool(gv["ritiro"]), tempo="%d:%06.3f" % (gv["best_ms"] // 60000, gv["best_ms"] % 60000 / 1000))
    netto = lambda p, mie: p["griglia"] - p["pos_arrivo"] if mie is None else CL._netto_senza_compagni(p, mie)
    S = Gara(N, I["pista"], per(G), per(Q), c["confronto"]["sorpassi"], c["confronto"]["penalita_s"], netto, gv)
    prime2 = [s for s, _ in sorted(prima.items(), key=lambda kv: (-kv[1]["punti"], -kv[1]["vittorie"], -kv[1]["punti_piloti"], kv[0]))][:2]
    post, esiti, giocate = {}, {}, []
    def fai(k, *a, **b):
        if k in salta: return
        try: post[k] = spiega(S, *a, **b)
        except Manca as e: guai.append("%s: %s" % (k, e))
    for s in LEGHE:
        l, m, b = leghe[s], leghe[s]["missione"], leghe[s].get("babbo"); pm = l["punti_missione"]; dove = m["dove"]
        esiti[s] = [[m["carta"], pm]]; giocate.append([s, m["carta"], pm, ALONE[m["carta"]]])
        fai(s, m["carta"], s, dove, pm, rivale=(carte[s] or {}).get("rivale"))
        if b:
            pb = l["punti_babbo"]; esiti[s].append([b["carta"], pb]); giocate.append([s, b["carta"], pb, ALONE[b["carta"]]]); sotto = None
            if b["carta"] == "019": sotto = dict(post.get(s) or {}, punti=pm)
            elif b["carta"] == "017":
                cp = carte[s]["babbo"]["copia"]; o = carte[cp["lega"]]
                # la stessa carta, giocata da questa lega: la rifa' il conto vero, non noi
                e = CL.conta(ing["piloti"], ing["sorpassi"], dict(serata, carte={s: dict(missione=o["missione"], dove=o.get("dove"), rivale=cp.get("rivale"))}), "gara", ing["leghe"], True)
                e = next(x for x in e["leghe"] if x["sigla"] == s)
                try: sotto = dict(spiega(S, o["missione"], s, e["missione"]["dove"], e["punti_missione"], rivale=cp.get("rivale")), punti=e["punti_missione"], di=cp["lega"], nome=e["missione"]["nome"])
                except Manca as x: guai.append("%s_BABBO: %s" % (s, x))
            fai(s + "_BABBO", b["carta"], s, "gara", pb, sfidate=prime2, missione=sotto)
        for i, x in enumerate(l["da_rivale"], 2):
            esiti[s].append([x["carta"], x["punti"] * molt]); fai("%s_%d" % (s, i), x["carta"], s, leghe[x["da"]]["missione"]["dove"], x["punti"] * molt, rivale=x["da"])
    giocate.sort(key=lambda x: -x[2])
    for k in sorted({x[1] for x in giocate}):
        if not os.path.exists(os.path.join(QUI, "img", k + ".webp")): guai.append("l'immagine della carta %s: va copiata da dhn_telemetry/overlay/multilega/carte/ in img/" % k)
    if guai: raise Manca("\n".join("· " + g for g in guai) + "\nSi può andare avanti senza: --salta " + " ".join(sorted({g.split(":")[0].lstrip("· ") for g in guai})))

    riga = lambda T: [[p["pos"], p["nome"].upper(), p["lega"]] for p in T]
    arr = [p for p in G if not p["ritiro"]]
    D = dict(gara=N, pista=I["pista"], pole=dict(nome=Q[0]["nome"].upper(), lega=Q[0]["lega"], sotto=Q[0]["tempo"], car_idx=G and next((p["car_idx"] for p in G if chiave(p["nome"]) == chiave(Q[0]["nome"])), None)),
             vincitore=dict(nome=arr[0]["nome"].upper(), lega=arr[0]["lega"], sotto="", car_idx=arr[0]["car_idx"]),
             arrivo=[[p["nome"].upper(), p["lega"], punti(p), p["pos"]] for p in arr if p["pos"] <= 10],
             torneo=[[t["sigla"], t["punti"]] for t in rifatto["torneo"]], carte=giocate, esiti=esiti, Q=riga(Q), G=riga(G),
             sorpassi=c["confronto"]["sorpassi"], penalita=c["confronto"]["penalita_s"], sorpasso=None, post=post)
    if Q[0]["pos"] != 1 or not Q[0]["tempo"]: raise Manca("il tempo della pole")
    if arr[0]["pos"] != 1: raise Manca("chi è arrivato primo")
    so = sorted(c["confronto"]["sorpassi"].items(), key=lambda x: -x[1])      # «per un sorpasso» esce solo se e' vero: un sorpasso di differenza, e la carta 006 di mezzo
    if so[0][1] - so[1][1] == 1 and any((carte[s] or {}).get("missione") == "006" for s in (so[0][0], so[1][0])): D["sorpasso"] = [list(so[1]), list(so[0])]
    return D


def elenco(D):
    return ["pole", "vincitore", "arrivo", "leghe", "carte"] + (["sorpasso"] if D["sorpasso"] else []) + [k + x for k in LEGHE for x in ("", "_2", "_3", "_BABBO") if k + x in D["post"]]


# ── le immagini ─────────────────────────────────────────────────────────
def browser():
    for m in (os.path.join(QUI, "..", "montaggio", "node_modules"), os.path.join(R, "cantieri", "_lavoro", "L44_video", "video56", "progetto", "node_modules")):
        f = glob.glob(os.path.join(m, ".remotion", "chrome-headless-shell", "*", "*", "chrome-headless-shell.exe"))
        if f: return os.path.realpath(f[0])
    for f in (r"C:\Program Files\Google\Chrome\Application\chrome.exe", r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"):
        if os.path.exists(f): return f
    for n in ("google-chrome", "chromium", "chromium-browser"):      # su GitHub
        if shutil.which(n): return shutil.which(n)
    raise Manca("un browser per fare le immagini (chrome-headless-shell di Remotion, Chrome o Edge)")


def rendi(N, nomi, dati, dove, insieme=4):
    """Quattro grafiche per volta in un foglio solo, poi si taglia. Un foglio alla volta: sul PC puo' esserci un video in resa."""
    from PIL import Image
    C = browser(); rossi = []; u = "file:///" + QUI.replace("\\", "/").replace(" ", "%20") + "/foglio.html"; tmp = os.path.join(dove, "_foglio.png")
    for i in range(0, len(nomi), insieme):
        gr = nomi[i:i + insieme]
        if os.path.exists(tmp): os.remove(tmp)
        for _ in range(3):                                   # il browser ogni tanto esce senza scrivere il foglio (24/12, 1 su 3): si richiede
            r = subprocess.run([C, "--headless", "--no-sandbox", "--hide-scrollbars", "--allow-file-access-from-files", "--enable-logging=stderr", "--window-size=%d,3270" % (1080 * len(gr)), "--virtual-time-budget=2500",
                                "--screenshot=" + tmp, "%s?d=%s&l=%s" % (u, dati, ",".join(gr))], capture_output=True, text=True, encoding="utf8", errors="replace", timeout=300)
            if os.path.exists(tmp): break
        detto = re.findall(r"CONTROLLO (\S+) (\S+) (ok|ROSSO .*?)\"?, source", r.stderr); F = Image.open(tmp).convert("RGB") if os.path.exists(tmp) else None
        for j, g in enumerate(gr):
            for f, y, h in (("post", 0, 1350), ("storia", 1350, 1920)):
                v = [x[2] for x in detto if x[:2] == (g, f)]; v = v[0] if v else "ROSSO la pagina non ha risposto"
                if F is None: v = "ROSSO immagine non scritta"
                else: F.crop((j * 1080, y, j * 1080 + 1080, y + h)).save(os.path.join(dove, "PG_G%d_%s_%s.png" % (N, g, f)))
                if v != "ok": rossi.append("%s %s: %s" % (g, f, v[6:]))
        print("  fatte: " + ", ".join(gr), flush=True)
    if os.path.exists(tmp): os.remove(tmp)
    return rossi


def tavole(N, nomi, dove):
    """Due fogli per guardarle tutte insieme."""
    from PIL import Image
    for f, w, h in (("post", 540, 675), ("storia", 405, 720)):
        c = 5 if f == "post" else 7; F = Image.new("RGB", (w * c, h * ((len(nomi) + c - 1) // c)))
        for i, g in enumerate(nomi): F.paste(Image.open(os.path.join(dove, "PG_G%d_%s_%s.png" % (N, g, f))).convert("RGB").resize((w, h), Image.LANCZOS), (i % c * w, i // c * h))
        F.save(os.path.join(dove, "TAVOLA_%s.jpg" % f), quality=88)


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument("gara", type=int); a.add_argument("--solo", nargs="+", default=[]); a.add_argument("--salta", nargs="+", default=[])
    a.add_argument("--gare", default="gare.json"); a.add_argument("--video"); a.add_argument("--cattura"); a.add_argument("--pole"); a.add_argument("--vincitore"); a.add_argument("--solo-dati", action="store_true")
    o = a.parse_args(); N = o.gara; t0 = time.time()
    I = leggi(o.gare).get(str(N))
    if not I: raise Manca("la gara %d in %s" % (N, o.gare))
    nome = I.get("uscita") or "g%d" % N; dove = os.path.join(QUI, "uscita_" + nome); os.makedirs(dove, exist_ok=True)
    print("PANDORO GATE, GARA %d" % N); D = prepara(N, I, set(o.salta))
    senza_foto = []
    if not o.solo_dati:
        import foto
        for q in ("pole", "vincitore"):
            if q in o.salta: continue
            try: D[q]["foto"] = foto.prendi(q, D, I, dove, scelta=getattr(o, q), video=o.video, cattura=o.cattura)
            except foto.SenzaFoto as e: senza_foto.append((q, str(e)))
    with open("dati_%s.js" % nome, "w", encoding="utf8", newline="\n") as h:
        h.write("// scritto da fai_grafiche.py: non si tocca a mano\nconst D={\n" + ",\n".join("%s:%s" % (k, json.dumps(v, ensure_ascii=False)) for k, v in D.items()) + "\n};\n")
    print("  leghe      " + "  ".join("%s %d" % tuple(x) for x in D["torneo"]))
    tutte = [g for g in elenco(D) if g not in o.salta]
    for k in tutte:
        if k in D["post"]: p = D["post"][k]; print("  %-10s %s  %+3d  %s%s" % (k, p["carta"], p["punti"], p["t"], " / " + p["f"] if p.get("f") else ""))
    if o.solo_dati: return 0
    sbagliate = [g for g in o.solo if g not in tutte]
    if sbagliate: raise Manca("queste grafiche non esistono: %s. Ci sono: %s" % (", ".join(sbagliate), ", ".join(tutte)))
    nomi = [g for g in (o.solo or tutte) if g not in [q for q, _ in senza_foto]]
    rossi = rendi(N, nomi, "dati_%s.js" % nome, dove)
    fatte = [g for g in tutte if all(os.path.exists(os.path.join(dove, "PG_G%d_%s_%s.png" % (N, g, f))) for f in ("post", "storia"))]
    if fatte: tavole(N, fatte, dove)
    print("\n%d grafiche in %s (%d secondi)" % (len(nomi), corto(dove), time.time() - t0))
    if not D["sorpasso"]: print("«Per un sorpasso» non esce: vale solo con la carta 006 e un sorpasso di differenza.")
    for q, e in senza_foto: print("MANCA la grafica %s: %s" % (q, e))
    for r in rossi: print("ROSSO " + r)
    return 1 if rossi or senza_foto else 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf8", errors="replace")
    try: sys.exit(main())
    except Manca as e: print("\nMI FERMO, MANCA:\n%s" % e); sys.exit(2)
