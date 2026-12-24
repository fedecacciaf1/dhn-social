"""Le grafiche di una gara del Pandoro Gate, partendo solo da quello che manda il database. Gira su GitHub (pandoro.yml).

    py su_github.py                          legge il messaggio del database (GITHUB_EVENT_PATH), fa le immagini, le mette nel pannello
    py su_github.py --messaggio m.json --prova     fa tutto ma non manda niente

Funziona come per Élite e Rookie: esce il provvisorio, il database sveglia GitHub, GitHub disegna. Se il conto cambia dopo
un reclamo si rifa', quando la gara e' ufficiale cambia il bollo. Nessun PC acceso, nessun orologio.
Il messaggio lo scrive ml_sveglia_grafiche (migrazione 101): gara, pista, data, stato, conto, qualifica, originale, punti."""
import json, os, re, subprocess, sys
from pathlib import Path
import fai_grafiche as F

QUI = Path(__file__).resolve().parent; LAV = QUI / "_dal_database"
def scrivi(n, d): LAV.mkdir(exist_ok=True); p = LAV / n; p.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding="utf8"); return str(p)
def tondo(x): return int(x) if float(x) == int(float(x)) else float(x)
def tempo(ms): return "%d:%06.3f" % (ms // 60000, ms % 60000 / 1000) if ms else None


def lancia(*a):
    r = subprocess.run([sys.executable, "-X", "utf8", *a], capture_output=True, text=True, encoding="utf8", errors="replace", cwd=QUI, timeout=1500)
    t = (r.stdout + r.stderr).strip(); print(t, flush=True); return r.returncode, t


def sessione(conto, tipo, quando):
    """Il conto porta la stessa classifica del file che il motore salva sul PC: qui si rimette in quella forma."""
    righe = [dict(nome=p.get("nome_dhn") or p["nome"], lega=p["lega"], pos_arrivo=p["pos"], ritiro=bool(p["ritiro"]), car_idx=p["car_idx"], best_lap_str=tempo(p.get("best_ms"))) for p in conto["ingresso"]["piloti"]]
    return dict(sessione=dict(tipo=tipo, circuito=None, track_id=None, session_uid=conto["session_uid"]), generato_il=quando, classifica=righe)


def completa(quali, conto):
    """Chi il motore ha riconosciuto solo in gara manca dalla qualifica: il suo posto e' quello di partenza, se in qualifica e' vuoto."""
    chi = lambda p: F.chiave(p.get("nome_dhn") or p["nome"]); q = quali["ingresso"]["piloti"]; ci = {chi(p) for p in q}; presi = {p["pos"] for p in q}
    for p in conto["ingresso"]["piloti"]:
        if chi(p) in ci: continue
        if not p.get("griglia") or p["griglia"] in presi: print("  attenzione: %s non è nel conto della qualifica e il suo posto non si ricava" % chi(p)); continue
        q.append(dict(p, pos=p["griglia"], ritiro=False, best_ms=None)); presi.add(p["griglia"]); print("  in qualifica %s è %d°, dalla griglia di partenza" % (chi(p), p["griglia"]))


def prepara(M):
    """Scrive i file che fai_grafiche.py si aspetta. Se il messaggio non torna con se stesso si ferma qui."""
    N, c = int(M["gara"]), M["conto"]; uff = M["stato"] == "ufficiale"; punti = [dict(r, totale=tondo(r["totale"]), punti_piloti=tondo(r["punti_piloti"])) for r in M["punti"]]
    if c.get("gara") != N or c.get("sessione") != "gara": raise F.Manca("il conto della gara %d: quello arrivato è di un'altra sessione" % N)
    if not M.get("qualifica"): raise F.Manca("il conto della qualifica della gara %d nel database" % N)
    if not M.get("pista"): raise F.Manca("la pista della gara %d in ml_gara" % N)
    miei = {r["lega"]: r["totale"] for r in punti if r["gara"] == N}
    if miei != {l["sigla"]: l["totale"] for l in c["leghe"]}: raise F.Manca("punti uguali fra il database (%s) e il suo conto" % miei)
    completa(M["qualifica"], c)
    # la classifica del torneo e' la somma delle gare nel database: il conto puo' essere nato prima di un reclamo sulla gara prima
    T = {str(g): {r["lega"]: dict(punti=r["totale"], vittoria=int(r["vinta"]), punti_piloti=r["punti_piloti"]) for r in punti if r["gara"] == g} for g in sorted({r["gara"] for r in punti}) if g <= N}
    ft = scrivi("torneo_g%d.json" % N, T); ing = c["ingresso"]; prima = F.CL.torneo_prima(ft, N) if N > 1 else ing["serata"].get("torneo_prima") or {}
    nuova = F.CL.conta(ing["piloti"], ing["sorpassi"], dict(ing["serata"], carte=c.get("carte") or ing["serata"]["carte"], torneo_prima=prima), "gara", ing["leghe"], True)["torneo"]
    if [(t["sigla"], t["punti"]) for t in nuova] != [(t["sigla"], t["punti"]) for t in c["torneo"]]: print("  la classifica del torneo è quella del database, quella del conto era vecchia"); c["torneo"] = nuova
    posti = lambda pp: {p["nome"]: (p["pos"], bool(p["ritiro"])) for p in pp}
    quanti = {s: sum(p["lega"] == s for p in ing["piloti"]) for s in F.LEGHE}
    foto = (F.leggi(QUI / "gare.json").get(str(N)) or {}).get("foto")
    I = dict(pista=M["pista"].upper(), track_id=None, data=M["data"], ufficiale=uff, verdetti=bool(uff and M.get("originale") and posti(M["originale"]) != posti(ing["piloti"])),
             in_meno=[s for s, n in quanti.items() if n < 4], conto=scrivi("conto_g%d.json" % N, c), torneo=ft,
             report_qualifica=scrivi("qualifica_g%d.json" % N, sessione(M["qualifica"], "qualifica", M["data"] + "T21:00:00")), report_gara=scrivi("gara_g%d.json" % N, sessione(c, "gara", M["data"] + "T23:00:00")))
    if foto: I["foto"] = foto
    return N, I


def main():
    f = sys.argv[sys.argv.index("--messaggio") + 1] if "--messaggio" in sys.argv else os.environ["GITHUB_EVENT_PATH"]
    M = F.leggi(f); M = M.get("client_payload", M); prova = "--prova" in sys.argv or bool(M.get("prova")); N, I = prepara(M); fg = scrivi("gare_g%d.json" % N, {str(N): I}); base = ["fai_grafiche.py", str(N), "--gare", fg]; senza = []
    cod, t = lancia(*base); m = re.search(r"--salta ([\w ]+)$", t)
    if cod == 2 and m:                                       # a una carta manca un dato: escono le altre
        senza = [x for x in m[1].split() if re.fullmatch(r"(%s)(_\d|_BABBO)?" % "|".join(F.LEGHE), x)]
        if senza: cod, t = lancia(*base, "--salta", *senza)
    if cod not in (0, 1) or "MI FERMO" in t: return 2
    fuori = sorted(set(re.findall(r"^ROSSO (\S+) ", t, re.M)) | set(re.findall(r"^MANCA la grafica (\w+)", t, re.M)))
    if fuori: I["escludi"] = fuori; scrivi("gare_g%d.json" % N, {str(N): I})
    cod, t = lancia("manda_al_pannello.py", str(N), "--gare", fg, *(["--prova"] if prova else []))
    if cod: return 2
    if not prova and os.environ.get("TMPDIR"): Path(os.environ["TMPDIR"], "mandate").touch()      # per l'avviso «grafiche pronte»
    if senza + fuori: print("::error::mandate, ma mancano: " + ", ".join(senza + fuori)); return 3
    return 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf8", errors="replace")
    try: sys.exit(main())
    except F.Manca as e: print("::error::MI FERMO, MANCA: %s" % e); sys.exit(2)
