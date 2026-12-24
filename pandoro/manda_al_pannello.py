"""Porta le grafiche di una gara del Pandoro Gate nel pannello admin (Social), pronte da programmare.

    py manda_al_pannello.py 1            le manda
    py manda_al_pannello.py 1 --prova    prepara tutto in una cartella temporanea e non manda niente

Il pannello mostra le cartelle gare/<numero>/ del ramo `uscite` di dhn-social: il torneo ci entra come una gara in piu',
numero 990101 per gara 1, 990102 per gara 2. Le storie sono quelle disegnate, non la cornice del campionato.
Rilanciato, sostituisce le immagini di prima. Il bollo e' «provvisorio» finche' in gare.json non c'e' "ufficiale": true."""
import argparse, datetime, hashlib, json, os, re, subprocess, sys, tempfile
import fai_grafiche as F
from PIL import Image

QUI, R = F.QUI, F.R
REPO = "https://github.com/fedecacciaf1/dhn-social.git"; PAGINE = "https://fedecacciaf1.github.io/dhn-social"
CONSEGNA = next((f for f in (os.path.join(x, "pipeline post gara", "social", "consegna.mjs") for x in (os.path.dirname(QUI), R)) if os.path.exists(f)), "consegna.mjs")      # nel deposito su GitHub, o qui
STAGIONE = 10                 # la stagione scelta di serie nel pannello: con un'altra le grafiche non si vedono
CODA = "#PandoroGate #F125 #simracing"
TITOLI = dict(pole="POLE", vincitore="VINCITORE", arrivo="ORDINE D’ARRIVO", leghe="CLASSIFICA LEGHE", carte="CARTE GIOCATE", sorpasso="PER UN SORPASSO")


class Fermo(Exception): pass
def git(dove, *a):
    r = subprocess.run(["git", "-c", "core.autocrlf=false", "-C", dove, *a], capture_output=True, text=True, encoding="utf8", errors="replace")
    if r.returncode: raise Fermo("git %s: %s" % (a[0], (r.stderr or r.stdout).strip()[-600:]))
    return r.stdout.strip()


def leggi_dati(f):
    """dati_gN.js, scritto da fai_grafiche.py: una voce per riga."""
    D = {}
    for r in open(f, encoding="utf8"):
        m = re.match(r"(\w+):(.*?),?\s*$", r)
        if m: D[m[1]] = json.loads(m[2])
    return D


def frase(t):
    """Dal MAIUSCOLO della grafica a una frase; le sigle delle leghe restano maiuscole."""
    t = t.lower(); t = t[:1].upper() + t[1:]
    return re.sub(r"\b(%s)\b" % "|".join(F.LEGHE), lambda m: m[0].upper(), t, flags=re.I)
def segno(n): return "%s punti" % ("0" if not n else ("+%d" % n if n > 0 else "−%d" % -n))
def numero(n): return str(n) if n >= 0 else "−%d" % -n


def didascalie(D, c, I):
    veri = {}
    for p in c["ingresso"]["piloti"]:
        for n in (p["nome"], p.get("nome_dhn")): veri[F.pulito(n).upper()] = F.pulito(n)
    v = lambda n: veri.get(n, n)
    leghe = {l["sigla"]: l for l in c["leghe"]}; pista = I["pista"].title(); N = D["gara"]
    carta = {x["carta"]: x["nome"] for l in c["leghe"] for x in [l["missione"], l.get("babbo")] + l["da_rivale"] if x}
    A = D["arrivo"]; T = D["torneo"]; o = {}
    o["pole"] = "%s in pole a %s con %s." % (v(D["pole"]["nome"]), pista, D["pole"]["sotto"])
    o["vincitore"] = "%s vince a %s." % (v(D["vincitore"]["nome"]), pista)
    o["arrivo"] = "%s vince a %s davanti a %s e %s.%s" % (v(A[0][0]), pista, v(A[1][0]), v(A[2][0]), " Ordine d’arrivo dopo le decisioni della direzione gara." if I.get("verdetti") else "")
    o["leghe"] = "%s in testa al Pandoro Gate con %s punti. Poi %s." % (T[0][0], numero(T[0][1]), ", ".join("%s %s" % (s, numero(p)) for s, p in T[1:]))
    o["carte"] = "Le carte giocate a %s: %s." % (pista, ", ".join("%s con «%s» %s" % (s, carta[k], "0" if not p else ("+%d" % p if p > 0 else numero(p))) for s, k, p, _ in D["carte"]))
    if D.get("sorpasso"): o["sorpasso"] = "%s %d sorpassi, %s %d." % (*D["sorpasso"][1], *D["sorpasso"][0])
    for k, p in D["post"].items():
        s = p["lega"]; nome = carta[p["carta"]]; fatto = frase(p["f"] if p.get("f") else p["t"]); x = re.fullmatch(r"[A-Z]+_(\d)", k)
        if x: testa = "%s ha sfidato %s con «%s»." % (leghe[s]["da_rivale"][int(x[1]) - 2]["da"], s, nome)
        elif k.endswith("_BABBO"): testa = "%s ha aperto il Babbo Natale segreto: «%s»." % (s, nome)
        else: testa = "%s ha giocato «%s»." % (s, nome)
        o[k] = "%s %s: %s." % (testa, fatto, segno(p["punti"]))
    return {k: "%s\nPandoro Gate, gara %d.\n\n%s" % (t, N, CODA) for k, t in o.items()}, carta, leghe


def titolo(k, D, carta, leghe):
    if k in TITOLI: return TITOLI[k]
    p = D["post"][k]; x = re.fullmatch(r"[A-Z]+_(\d)", k)
    if x: return "%s · SFIDA DI %s" % (p["lega"], leghe[p["lega"]]["da_rivale"][int(x[1]) - 2]["da"])
    return "%s · %s" % (p["lega"], carta[p["carta"]].upper())


def jpeg(da, a, misura, largo=None, q=90):
    im = Image.open(da).convert("RGB")
    if im.size != misura: raise Fermo("%s è %dx%d, deve essere %dx%d" % ((os.path.basename(da),) + im.size + misura))
    if largo: im = im.resize((largo, round(im.height * largo / im.width)), Image.LANCZOS)
    os.makedirs(os.path.dirname(a), exist_ok=True); im.save(a, quality=q, subsampling=0 if q >= 90 else 2, optimize=True)
    return os.path.getsize(a)


def prepara(N, I, staging):
    nome = I.get("uscita") or "g%d" % N; dove = os.path.join(QUI, "uscita_" + nome); fd = os.path.join(QUI, "dati_%s.js" % nome)
    if not os.path.exists(fd): raise Fermo("le grafiche della gara %d non ci sono: prima FAI_GRAFICHE.bat" % N)
    D = leggi_dati(fd); fc = F.trova_conto(N, I); c = F.leggi(fc); nomi = [g for g in F.elenco(D) if g not in I.get("escludi", [])]
    # le immagini devono essere di QUESTO conto: il 24/12 quelle di gara 1 erano ancora di prima dei verdetti
    if D["torneo"] != [[t["sigla"], t["punti"]] for t in c["torneo"]]: raise Fermo("le grafiche non hanno la classifica del conto di adesso: si rifanno con FAI_GRAFICHE.bat")
    png = {(g, f): os.path.join(dove, "PG_G%d_%s_%s.png" % (N, g, f)) for g in nomi for f in ("post", "storia")}
    manca = [os.path.basename(p) for p in png.values() if not os.path.exists(p)]
    if manca: raise Fermo("mancano le immagini: " + ", ".join(manca))
    vecchie = [os.path.basename(p) for p in png.values() if os.path.getmtime(p) < os.path.getmtime(fc)]
    if vecchie: raise Fermo("queste immagini sono di prima dell'ultimo conto, si rifanno con FAI_GRAFICHE.bat: " + ", ".join(vecchie))
    testi, carta, leghe = didascalie(D, c, I); gid = 990100 + N; base = "%s/gare/%d/" % (PAGINE, gid); dest = os.path.join(staging, "gare", str(gid)); voci = []
    for i, g in enumerate(nomi, 1):
        f = "%02d-%s.jpg" % (i, g.lower().replace("_", "-")); d = lambda *x: os.path.join(dest, *x)
        b = jpeg(png[g, "post"], d(f), (1080, 1350)); jpeg(png[g, "post"], d("min", f), (1080, 1350), 360, 78)
        bs = jpeg(png[g, "storia"], d("storie", f), (1080, 1920)); jpeg(png[g, "storia"], d("storie", "min", f), (1080, 1920), 360, 78)
        if max(b, bs) > 8e6: raise Fermo("%s pesa più di 8 MB: Instagram la rifiuta" % f)
        voci.append(dict(codice="PG%02d" % i, titolo=titolo(g, D, carta, leghe), file=f, miniatura="min/" + f, url=base + f, url_miniatura=base + "min/" + f, sessione=None,
                         larghezza=1080, altezza=1350, byte=b, miniatura_misure="360x450", didascalia=testi[g], didascalia_origine="generata dai dati",
                         instagram=dict(ok=True, problemi=[]), facebook=dict(ok=True, problemi=[]),
                         storia=dict(file="storie/" + f, miniatura="storie/min/" + f, larghezza=1080, altezza=1920, byte=bs, url=base + "storie/" + f)))
    M = dict(schema=1, generato=datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z"), modo="gara", sessione_tipo="gara", gara_id=gid,
             qualifica_id=None, sprint_id=None, stagione_id=STAGIONE, categoria_id=None, categoria="PANDORO GATE", gp_nome=I["pista"].title(), gp_cc=None, round=N,
             data_gara=I["data"] + "T22:00:00+00:00", stato="ufficiale" if I.get("ufficiale") else "provvisorio",
             impronta_dati=hashlib.sha256(json.dumps(D, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16], base_url=base,
             supabase=dict(byte=0, richieste=0), voci=voci, saltate=[], storie=len(voci), storie_errore=None)
    with open(os.path.join(dest, "manifesto.json"), "w", encoding="utf8", newline="\n") as h: json.dump(M, h, ensure_ascii=False, indent=1)
    return gid, M


def manda(gid, M, staging, tmp, spingi):
    for giro in range(3):                                    # se intanto scrive GitHub o un admin, si riparte dal ramo nuovo: niente --force
        u = os.path.join(tmp, "uscite%d" % giro); os.makedirs(u)
        git(u, "init", "-q"); git(u, "remote", "add", "origin", REPO); git(u, "config", "core.autocrlf", "false")
        git(u, "sparse-checkout", "set", "--no-cone", "/indice.json", "/gare/*/manifesto.json")      # solo i manifesti: le immagini delle altre gare non si scaricano
        git(u, "fetch", "-q", "--depth", "1", "--filter=blob:none", "origin", "uscite"); git(u, "checkout", "-q", "-B", "uscite", "FETCH_HEAD")
        prima = json.load(open(os.path.join(u, "indice.json"), encoding="utf8"))["gare"]
        git(u, "rm", "-r", "-q", "--cached", "--sparse", "--ignore-unmatch", "gare/%d" % gid)
        r = subprocess.run(["node", CONSEGNA, "--da", staging, "--in", u], capture_output=True, text=True, encoding="utf8")
        if r.returncode: raise Fermo("consegna.mjs: " + r.stderr[-500:])
        dopo = json.load(open(os.path.join(u, "indice.json"), encoding="utf8"))["gare"]
        if [g for g in prima if g["gara_id"] != gid] != [g for g in dopo if g["gara_id"] != gid]: raise Fermo("l'elenco delle altre gare cambierebbe: non mando niente")
        git(u, "add", "--sparse", "indice.json", "gare/%d" % gid)
        tocca = [x.split("\t")[-1] for x in git(u, "diff", "--cached", "--name-status").splitlines()]
        altri = [x for x in tocca if x != "indice.json" and not x.startswith("gare/%d/" % gid)]
        if altri: raise Fermo("cambierebbero file che non c'entrano: " + ", ".join(altri[:5]))
        print("  file nuovi o cambiati: %d, tutti in gare/%d più l'indice" % (len(tocca), gid))
        if not spingi: return u
        git(u, "-c", "user.name=dhn-social", "-c", "user.email=dhn-social@users.noreply.github.com", "commit", "-q", "-m", "Grafiche: Pandoro Gate gara %d (%s)" % (M["round"], M["stato"]))
        try: git(u, "push", "-q", "origin", "HEAD:uscite"); return u
        except Fermo as e:
            if giro == 2 or not re.search("rejected|fetch first|non-fast-forward", str(e)): raise
            print("  il ramo è cambiato intanto: riparto")


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument("gara", type=int); a.add_argument("--prova", action="store_true"); a.add_argument("--gare", default="gare.json"); o = a.parse_args()
    I = F.leggi(o.gare).get(str(o.gara))
    if not I: raise Fermo("la gara %d non è in %s" % (o.gara, o.gare))
    if I.get("uscita") and not o.prova: raise Fermo("questa è una gara finta: solo con --prova")
    tmp = tempfile.mkdtemp(prefix="dhn_pandoro_"); staging = os.path.join(tmp, "resa")
    gid, M = prepara(o.gara, I, staging)
    print("PANDORO GATE, GARA %d (%s): %d immagini, post e storia" % (o.gara, M["stato"], len(M["voci"])))
    for v in M["voci"]: print("  %s %-34s %s" % (v["codice"], v["titolo"], v["didascalia"].split("\n")[0]))
    u = manda(gid, M, staging, tmp, not o.prova)
    print("PROVA, niente mandato: " + u if o.prova else "MANDATE. Fra un minuto o due nel pannello: Social, Libreria, «Pandoro Gate» (o «Aggiorna elenco»).")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf8", errors="replace")
    try: main()
    except (Fermo, F.Manca) as e: print("\nMI FERMO, NIENTE MANDATO:\n%s" % e); sys.exit(2)
