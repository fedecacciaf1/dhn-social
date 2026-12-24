"""I titoli dei post per lega: una regola per OGNI carta del Pandoro Gate (001-022), riuscita, fallita o pari.
Entra il conto della gara, escono il titolo, la riga sotto e che cosa si accende a destra. Nessun numero e' scritto
a mano: o viene dai dati, o Manca() ferma il comando. Ogni regola rifa' il suo conto e lo confronta coi punti veri.

Per cambiare una frase si cambia qui, e basta. t = titolo grande, f = riga bianca sotto (facoltativa)."""
PUNTI = [25, 22, 19, 17, 15, 13, 11, 9, 7, 5, 4, 3, 2, 1]
VIOLA, VERDE, BLU, ORO, ROSSO = "#a35cff", "#2fd07a", "#3f8cff", "#ffb52e", "#ff4a52"   # epica, comune, rara, leggendaria, Babbo Natale segreto
ALONE = {"001": ORO, "002": ORO, "003": VERDE, "004": BLU, "005": VIOLA, "006": VIOLA, "007": BLU, "008": VERDE,
         "009": BLU, "010": VIOLA, "011": VERDE, "012": VERDE, "013": BLU, "014": VERDE, "015": VERDE, "016": VERDE,
         "017": ROSSO, "018": ROSSO, "019": ROSSO, "020": ROSSO, "021": ROSSO, "022": ROSSO}
QUANTI = {0: "NESSUNO", 1: "UNO SOLO", 2: "DUE", 3: "TRE", 4: "QUATTRO"}


class Manca(Exception):
    """Un dato che serve non c'e', o due dati si contraddicono: il comando si ferma e lo dice."""


def plur(n, uno, tanti): return "%d %s" % (n, uno if n == 1 else tanti)
def segno(n): return "+%d" % n if n > 0 else "\u2212%d" % -n if n < 0 else "0"
def verso(n): return (n > 0) - (n < 0)
def arriva(p): return p is not None and not p["ritiro"]
def nome(p): return p["nome"].upper()
def in_ordine(l): return sorted(l, key=lambda p: (p["ritiro"], p["pos"]))
def rit(l): return {str(p["pos"]): "RIT" for p in l if p and p["ritiro"]}


def duello(a, b):
    """Come il conto: chi non arriva e' ultimo, due che non arrivano sono pari."""
    if not arriva(a) and not arriva(b): return 0
    if arriva(a) != arriva(b): return 1 if arriva(a) else -1
    return 1 if a["pos"] < b["pos"] else -1


def coppie(mie, sue):
    return [(mie[i] if i < len(mie) else None, sue[i] if i < len(sue) else None) for i in range(4)]


class Gara:
    """Quello che serve per spiegare una carta. gara e quali: {lega: [{nome, pos, griglia, ritiro}]}.
    netto(pilota, compagni) = posizioni guadagnate; coi compagni toglie quelle fatte fra loro."""
    def __init__(self, numero, pista, gara, quali, sorpassi, penalita, netto, giro_veloce):
        self.numero, self.pista, self.gara, self.quali = numero, pista, gara, quali
        self.sorpassi, self.penalita, self.netto, self.gv = sorpassi, penalita, netto, giro_veloce


def spiega(G, carta, lega, dove, punti, rivale=None, sfidate=(), missione=None):
    """Il post di UNA carta per UNA lega. `punti` sono quelli del conto, gia' coi raddoppi dell'ultima gara."""
    if carta not in ALONE: raise Manca("la carta %s non è nell'elenco dei titoli" % carta)
    q = dove == "qualifica"
    T = G.quali if q else G.gara
    if not T.get(lega): raise Manca("nessun pilota di %s %s" % (lega, "in qualifica" if q else "in gara"))
    mie = in_ordine(T[lega]); arr = [p for p in mie if arriva(p)]; bene = punti > 0
    P = {"lega": lega, "carta": carta, "punti": punti, "a": ALONE[carta], "torre": "Q" if q else "G",
         "ok": [], "no": [], "altri": [], "segni": {}, "e": "%s // %s" % ("QUALIFICA" if q else "GARA %d" % G.numero, G.pista)}

    def torna(vero, detto):
        if not vero: raise Manca("carta %s di %s: %s punti nel conto, ma dalla classifica viene «%s»" % (carta, lega, segno(punti), detto))
    def griglia():
        senza = [p["nome"] for p in mie if not p["griglia"]]
        if senza: raise Manca("posto in griglia di " + ", ".join(senza))
    def accendi(coppie_viste):
        for a, b, d in coppie_viste:
            if a: P["ok" if d > 0 else "no" if d < 0 else "altri"].append(a["pos"])
            if b: P["altri"].append(b["pos"])
        P["segni"] = rit([x for c in coppie_viste for x in c[:2]])

    if carta in ("001", "003", "004", "005", "021"):
        limite = {"001": 3, "003": 3, "004": 5}.get(carta, 10); dentro = "SUL PODIO" if limite == 3 else "NEI PRIMI %d" % limite
        P["ok"] = [p["pos"] for p in arr if p["pos"] <= limite]; n = len(P["ok"])
        torna((n >= {"003": 1, "021": 1}.get(carta, 2)) == bene, "%d %s" % (n, dentro.lower()))
        if carta == "005": P["t"] = "%d SU 4 %s" % (n, dentro) if n else "NESSUNO " + dentro
        elif carta == "021": P["t"] = "TUTTI SUL CARRO"; P["f"] = (plur(n, "PILOTA", "PILOTI") if n else "NESSUN PILOTA") + " " + dentro
        else: P["t"] = "SUL PODIO" if carta == "003" and n == 1 else "%s %s" % (QUANTI[n], dentro)
    elif carta == "002":
        P["ok"] = [p["pos"] for p in arr if p["pos"] == 1]; torna(bool(P["ok"]) == bene, "il migliore è %d°" % mie[0]["pos"])
        P["t"] = ("POLE POSITION" if q else "VITTORIA") if bene else ("NIENTE POLE" if q else "NIENTE VITTORIA")
        if not bene: P["no"] = [mie[0]["pos"]]
    elif carta in ("006", "009"):
        sei = carta == "006"; S = {k: round(v, 1) for k, v in (G.sorpassi if sei else G.penalita).items()}
        if set(S) != set(G.gara): raise Manca("%s in gara di: %s" % ("sorpassi" if sei else "penalità", ", ".join(sorted(set(G.gara) ^ set(S)))))
        mio = S[lega]; meglio = (max if sei else min)(S.values()); primi = [k for k in S if S[k] == meglio]
        pari = mio == meglio and len(primi) > 1
        torna(punti == 0 if pari else (mio == meglio) == bene and punti != 0, "%s %g, il migliore %g" % (lega, mio, meglio))
        del P["torre"]
        P.update(conta="SORPASSI" if sei else "PENALITA", verso=-1 if sei else 1, um="" if sei else "s", vivi=[lega])
        if sei:
            P["e"] = "SORPASSI IN GARA // " + G.pista; P["vivi"] += [k for k in primi if k != lega]
            P["t"] = ("PIÙ SORPASSI DI TUTTI" if bene else "PARI NEI SORPASSI" if pari else "BATTUTI PER UN SORPASSO" if meglio - mio == 1
                      else "NON BASTANO %d SORPASSI" % mio if mio > 1 else "UN SOLO SORPASSO" if mio else "NESSUN SORPASSO")
        else:
            if pari: P["vivi"] = primi
            P["t"] = "MENO PENALITÀ DI TUTTI" if bene else "PARI NELLE PENALITÀ" if pari else ("%g %s DI PENALITÀ" % (mio, "SECONDO" if mio == 1 else "SECONDI")).replace(".", ",")
    elif carta in ("007", "022"):
        griglia(); d = {p["pos"]: G.netto(p, None) if carta == "007" else max(0, G.netto(p, mie)) for p in (mie if carta == "007" else arr)}
        n = sum(d.values()); torna((n >= 8 if carta == "007" else n > 0) == bene, "%s posizioni" % segno(n))
        if carta == "007":
            P["t"] = (plur(n, "POSIZIONE GUADAGNATA", "POSIZIONI GUADAGNATE") if bene else "NESSUNA POSIZIONE GUADAGNATA" if not n
                      else plur(-n, "POSIZIONE PERSA", "POSIZIONI PERSE") if n < 0 else plur(n, "POSIZIONE", "POSIZIONI") + " SU 8")
        else: P["t"] = "PARTY MODE"; P["f"] = (plur(n, "POSIZIONE GUADAGNATA", "POSIZIONI GUADAGNATE") if n else "NESSUNA POSIZIONE GUADAGNATA") + " SULLE ALTRE LEGHE"
        P["ok"] = [k for k, x in d.items() if x > 0]; P["no"] = [k for k, x in d.items() if x < 0]
        P["segni"] = {**{str(k): segno(x) for k, x in d.items()}, **(rit(mie) if carta == "022" else {})}
    elif carta == "008":
        v = G.gv
        if not v: raise Manca("il giro veloce della gara")
        mio = v["lega"] == lega; torna((mio and arriva(v) and v["pos"] <= len(PUNTI)) == bene, "giro veloce di %s (%s)" % (v["nome"], v["lega"]))
        P["t"] = "GIRO VELOCE" if bene else "GIRO VELOCE SENZA PUNTI" if mio else "GIRO VELOCE MANCATO"
        P["f"] = "%s DI %s" % (v["tempo"], nome(v)); P["ok" if bene else "no" if mio else "altri"] = [v["pos"]]
    elif carta == "010":
        P["t"] = "UNIVERSO SPECCHIO"; torna((len(arr) == 4) == (punti >= 0), "%d al traguardo" % len(arr))
        if len(arr) < 4: P["f"] = "%d SU 4 AL TRAGUARDO" % len(arr); P["no"] = [p["pos"] for p in mie if p["ritiro"]]; P["segni"] = rit(mie)
        else:
            a, b = (PUNTI[p["pos"] - 1] if p["pos"] <= len(PUNTI) else 0 for p in (mie[0], mie[-1])); P["ok"] = [mie[0]["pos"], mie[-1]["pos"]]
            P["f"] = "IL PRIMO PRENDE %s, L’ULTIMO %s" % (plur(a, "PUNTO", "PUNTI") if a else "ZERO PUNTI", b or "ZERO")
    elif carta in ("011", "012", "013"):
        if not T.get(rivale): raise Manca("la lega rivale della carta %s di %s" % (carta, lega))
        sue = in_ordine(T[rivale])
        if carta == "013":
            viste = [(a, b, duello(a, b)) for a, b in coppie(mie, sue)]; vinti = sum(d > 0 for *_, d in viste); persi = sum(d < 0 for *_, d in viste)
            torna(verso(vinti - persi) == verso(punti), "%d duelli vinti e %d persi" % (vinti, persi)); accendi(viste)
            P["t"] = "RESA DEI CONTI"; P["f"] = "CONTRO %s: %s, %s" % (rivale, plur(vinti, "DUELLO VINTO", "DUELLI VINTI"), plur(persi, "PERSO", "PERSI"))
        else:
            migliore = carta == "011"; chi = "IL MIGLIORE" if migliore else "L’ULTIMO"
            a, b = (l[0] if migliore else l[-1] if len(l) >= 4 else None for l in (mie, sue)); d = duello(a, b)
            torna(d == verso(punti), "%s contro %s" % (a["pos"] if a else "assente", b["pos"] if b else "assente")); accendi([(a, b, d)])
            def frase(p, s, primo):
                return "%s HA UN PILOTA IN MENO" % s if p is None else "%s DI %s %s" % (chi, s, "SI RITIRA" if p["ritiro"] else ("È " if primo else "") + "%d°" % p["pos"])
            P["t"] = "TESTA A TESTA" if migliore else "GLI ULTIMI SARANNO I PRIMI"
            P["f"] = "%s %s, %s" % ("IN QUALIFICA" if q else "IN GARA", frase(a, lega, True), frase(b, rivale, not arriva(a)))
    elif carta in ("014", "015"):
        griglia(); peggiore = carta == "014"; p = (max if peggiore else min)(mie, key=lambda x: x["griglia"]); n = G.netto(p, mie)
        torna(punti < 0 if p["ritiro"] else verso(n) == verso(punti) if peggiore else verso(3 + min(0, n)) == verso(punti), "%s %s" % (p["nome"], segno(n)))
        P["ok" if bene else "no" if punti < 0 else "altri"] = [p["pos"]]; P["segni"] = rit([p])
        if p["ritiro"]: P["t"] = "RITIRATO"; P["f"] = "%s PARTIVA %d°" % (nome(p), p["griglia"])
        else:
            P["t"] = (plur(n, "POSIZIONE GUADAGNATA", "POSIZIONI GUADAGNATE") if peggiore and n > 0 else plur(-n, "POSIZIONE PERSA", "POSIZIONI PERSE") if n < 0
                      else "NESSUNA POSIZIONE " + ("GUADAGNATA" if peggiore else "PERSA"))
            # le posizioni fra compagni di lega non contano: quando cambia il numero, la riga lo dice
            P["f"] = "%s PARTE %d° E ARRIVA %d°%s" % (nome(p), p["griglia"], p["pos"], "" if n == p["griglia"] - p["pos"] else ", I COMPAGNI NON CONTANO")
    elif carta == "016":
        n = len(arr); torna((n >= 3) == bene, "%d al traguardo" % n)
        P["ok"] = [p["pos"] for p in arr]; P["no"] = [p["pos"] for p in mie if p["ritiro"]]; P["segni"] = rit(mie)
        P["t"] = "TUTTI AL TRAGUARDO" if n == 4 else "%d SU 4 AL TRAGUARDO" % n if n else "NESSUNO AL TRAGUARDO"
    elif carta == "018":
        a = mie[0]; torna((arriva(a) and a["pos"] <= len(PUNTI)) == bene, "%s %d°" % (a["nome"], a["pos"]))
        P["t"] = "STELLA COMETA"; P["ok" if bene else "no"] = [a["pos"]]; P["segni"] = rit([a])
        P["f"] = "%s ARRIVA %d°" % (nome(a), a["pos"]) if arriva(a) else "NESSUNO AL TRAGUARDO"
    elif carta == "020":
        if len(sfidate) != 2: raise Manca("le prime due leghe del torneo per la carta 020 di " + lega)
        vinti = 0; ok = set(); altri = set()
        for o in sfidate:
            for a, b in coppie(mie, in_ordine(G.gara[o])):
                if duello(a, b) > 0: vinti += 1; ok.add(a["pos"])
                if b: altri.add(b["pos"])
        torna((vinti > 0) == bene, "%d duelli vinti" % vinti); P["ok"], P["altri"] = sorted(ok), sorted(altri)
        P["t"] = "GIÙ DAL TRONO"; P["f"] = "%s CONTRO %s E %s" % (plur(vinti, "DUELLO VINTO", "DUELLI VINTI") if vinti else "NESSUN DUELLO VINTO", *sfidate)
    else:                                       # 017 e 019 vivono sopra un'altra missione: a destra c'e' la sua
        if not missione: raise Manca("la missione %s di %s" % ("copiata" if carta == "017" else "raddoppiata", lega))
        del P["torre"]; P.update({k: missione[k] for k in ("torre", "ok", "no", "altri", "segni", "conta", "verso", "um", "vivi") if k in missione})
        m = missione["punti"]; torna(punti == max(0, m) if carta == "017" else (m == 0) == (punti == 0), "missione da %s" % segno(m))
        if carta == "017": P["t"] = "SPYGATE"; P["f"] = "COPIA LA CARTA DI %s: %s" % (missione["di"], missione["nome"].upper())
        else: P["t"] = "SACCO PIENO"; P["f"] = "MISSIONE RIUSCITA, IL BONUS CRESCE" if m > 0 else "MISSIONE FALLITA, IL MALUS NON CONTA" if m < 0 else "LA MISSIONE VALE ZERO"
    return P
