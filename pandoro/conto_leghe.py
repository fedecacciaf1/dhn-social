"""
CONTO DELLE LEGHE — Pandoro Gate (L46, 14/12/2026)
==================================================
Conta i punti di ogni lega in tempo reale: punti DHN dei piloti + missione
+ Babbo Natale segreto. Regole: `cantieri/_lavoro/MULTILEGA/formato/
CARTE_DEFINITIVE.md` (approvate da Fede 14/12 00:49) e il regolamento per le
leghe (tabella punti 25..1 ai primi 14, ultima gara carte doppie, piloti no;
pari nel torneo = piu' gare vinte, poi piu' punti piloti senza carte).

Due strati:
  · `conta(piloti, sorpassi, serata, sessione)` — conti puri su dizionari,
    nessun motore dentro: lo prova il banco con casi scritti a mano.
  · `messaggio(state, leghe, serata)` — legge il SessionState del motore e
    torna il messaggio `leghe_punti` per il feed (overlay + regia).

Le carte della serata NON le decide questo file: arrivano da `serata`
(oggi il file `multilega_carte_serata.json`, domani il database della pesca):
  {
    "gara": 1, "ultima": false,
    "carte": {"LN": {"missione": "011", "dove": "gara", "rivale": "CFS",
                      "babbo": {"carta": "017", "copia": {"lega": "VDA", "rivale": "PRL"}}}},
    "torneo_prima": {"LN": {"punti": 0, "vittorie": 0, "punti_piloti": 0}},
    "meta_punti_piloti": false
  }
Una carta senza rivale (duelli) o senza copia (Spygate) vale 0 e lo dice
(`stato: "manca la rivale"`): mai un numero inventato.

Esiti carta, visti dalla diretta:
  riuscita / fallita  — come starebbe ADESSO (in gara cambia fino all'arrivo)
  attesa              — carta di gara mentre si corre la qualifica
  manca …             — dato che deve dare la regia (rivale, copia)
`definitivo` dice se la sessione e' chiusa (classifica finale del gioco).
"""
from __future__ import annotations

import json
import os
import time
from typing import Any, Dict, List, Optional

try:                                   # nel motore: dhn_telemetry/session/sorpassi_pista.py
    from dhn_telemetry.session.sorpassi_pista import SorpassiInPista
except ImportError:                    # nel banco L46: accanto a questo file
    from sorpassi_pista import SorpassiInPista

PUNTI_DHN = [25, 22, 19, 17, 15, 13, 11, 9, 7, 5, 4, 3, 2, 1]
BONUS_GIRO_VELOCE = 1
PILOTI_PER_LEGA = 4

NOMI = {
    "001": "Champagne per due", "002": "Simply lovely", "003": "Aria di podio",
    "004": "Pandoro e panettone", "005": "Cenone al completo", "006": "Fate largo",
    "007": "Rimonta di squadra", "008": "Scattante come un go-kart",
    "009": "Lista dei buoni", "010": "Universo specchio", "011": "Testa a testa",
    "012": "Gli ultimi saranno i primi", "013": "Resa dei conti",
    "014": "Dalle stalle alle stelle", "015": "Ministro della difesa",
    "016": "A casa per Natale", "017": "Spygate", "018": "Stella cometa",
    "019": "Sacco pieno", "020": "Giu' dal trono", "021": "Tutti sul carro",
    "022": "Party mode",
}
QUALIFICA_OK = {"002", "004", "005", "011", "012"}
DUELLI = {"011", "012", "013"}
# Punti della taratura v7, approvati da Fede il 14/12 alle 21:54 (MULTILEGA/formato/CARTE_DEFINITIVE.md)
# missione -> (bonus, malus) quando l'esito e' si'/no
SI_NO = {
    "001": {"gara": (20, -1)}, "002": {"qualifica": (10, -2), "gara": (14, -1)},
    "003": {"gara": (10, -2)}, "004": {"qualifica": (10, -3), "gara": (12, -2)},
    "007": {"gara": (12, -3)}, "008": {"gara": (8, -4)},
}
CENONE = {"qualifica": {4: 12, 3: 8, 2: 3, 1: -3, 0: -6},
          "gara": {4: 15, 3: 10, 2: 4, 1: -2, 0: -5}}
PIU_SORPASSI = (12, -2)      # 006, pari merito 0
MENO_PENALITA = (10, -2)     # 009, pari merito 0
STALLE_MAX, STALLE_MIN, STALLE_RITIRO = 8, -6, -6   # 014: +1/-1 a posizione, da +8 a -6, ritirato -6
DIFESA = (9, 3, -6)          # 015: 0 perse +9, 3 in meno a posizione persa, minimo -6 (anche ritirato)


# ── piloti di una lega in ordine ───────────────────────────────────────
def _arrivato(p: Dict[str, Any]) -> bool:
    return not p.get("ritiro")


def _ordine(p: Dict[str, Any], campo: str = "pos") -> tuple:
    """Chiave d'arrivo: chi non e' arrivato conta come ultimo (regolamento)."""
    pos = p.get(campo)
    return (0 if (campo == "griglia" or _arrivato(p)) else 1,
            pos if isinstance(pos, int) and pos > 0 else 999)


def _duello(a: Optional[Dict[str, Any]], b: Optional[Dict[str, Any]]) -> int:
    """★ 18/12/2026 (L48): +1 se `a` arriva davanti a `b`, −1 se dietro, 0 se pari.
    None = pilota assente. Regolamento: ritirato, squalificato o assente «conta come ultimo»;
    due ultimi sono pari (012 con i due peggiori ritirati = 0 a 0, deciso il 16/12 e confermato
    da Fede il 18/12; stessa lettura per 011, 013 e 020, scelta in L48/DOMANDE_E_SCELTE.md)."""
    fa = a is not None and _arrivato(a)
    fb = b is not None and _arrivato(b)
    if not fa and not fb:
        return 0
    if fa != fb:
        return 1 if fa else -1
    ka, kb = _ordine(a), _ordine(b)
    return 0 if ka == kb else (1 if ka < kb else -1)


def punti_pilota(p: Dict[str, Any]) -> int:
    pos = p.get("pos")
    if not _arrivato(p) or not isinstance(pos, int) or not 1 <= pos <= len(PUNTI_DHN):
        return 0
    return PUNTI_DHN[pos - 1]


def _netto_senza_compagni(p: Dict[str, Any], mie: List[Dict[str, Any]]) -> Optional[int]:
    """★ 15/12/2026 (regola di Fede): posizioni guadagnate in gara (negativo = perse)
    SOLO contro i piloti delle altre leghe. Un compagno che si fa passare, o che passa,
    non conta: griglia − arrivo, tolto quello che è successo fra compagni.
    None se griglia o arrivo mancano."""
    g, a = p.get("griglia"), p.get("pos_arrivo")
    if not isinstance(g, int) or not isinstance(a, int):
        return None
    tot = g - a
    for q in mie:
        if q is p:
            continue
        qg, qa = q.get("griglia"), q.get("pos_arrivo")
        if not isinstance(qg, int) or not isinstance(qa, int):
            continue
        if qg < g and qa > a:      # partiva davanti un compagno, arriva dietro
            tot -= 1
        elif qg > g and qa < a:    # partiva dietro un compagno, arriva davanti
            tot += 1
    return tot


ULTIMA_010_FISSO = 12


def _ultima_010(e: Dict[str, Any]) -> Dict[str, Any]:
    """★ 15/12/2026 (Fede 16:03): 010 Universo specchio nell'ultima gara NON raddoppia:
    12 fissi più la differenza (max 12) → max 24, solo se arrivano tutti. Se un pilota
    non arriva resta il malus (−2, raddoppiato come le altre: −4). Così rallentare
    l'ultimo apposta non rende: i punti che perde li ridà la carta una volta sola."""
    if e.get("dettaglio") == "un pilota non arriva":
        return e
    return dict(e, punti=ULTIMA_010_FISSO + max(0, e.get("punti") or 0), riuscita=True, no_doppio=True,
                dettaglio="%s · ultima gara: 12 + differenza" % e.get("dettaglio", ""))


def _vista(piloti: List[Dict[str, Any]], sessione: str) -> List[Dict[str, Any]]:
    """In qualifica le carte guardano l'ordine della qualifica: in gara la
    griglia (che e' l'ordine della qualifica). Ritorna righe con `pos`."""
    if sessione == "qualifica":
        return [dict(p, ritiro=False) for p in piloti]
    return [dict(p, pos=p.get("griglia"), ritiro=False) for p in piloti]


# ── esito di UNA missione per UNA lega ────────────────────────────────
def esito_missione(carta: str, mie: List[Dict], tutte: Dict[str, List[Dict]],
                   lega: str, rivale: Optional[str], momento: str,
                   sorpassi: Dict[str, int], pen: Dict[str, float],
                   giro_veloce: Optional[Dict]) -> Dict[str, Any]:
    """Ritorna {punti, riuscita (True/False/None), dettaglio, rivale_punti}.
    `mie`/`tutte` sono gia' nella vista del momento (qualifica o gara)."""
    ordm = sorted(mie, key=_ordine)
    mancano = max(0, PILOTI_PER_LEGA - len(mie))   # ★ 18/12 (L48): con 5 piloti era −1 (010 e 016 sbagliate)
    arr = [p for p in ordm if _arrivato(p)]
    pos = [p["pos"] for p in arr if isinstance(p.get("pos"), int)]

    def sn(ok: bool, det: str) -> Dict[str, Any]:
        b, m = SI_NO[carta][momento]
        return {"punti": b if ok else m, "riuscita": ok, "dettaglio": det}

    if carta == "001":
        n = sum(1 for x in pos if x <= 3)
        return sn(n >= 2, "%d sul podio" % n)
    if carta == "002":
        ok = 1 in pos
        return sn(ok, "pole" if momento == "qualifica" else "vittoria") if ok else sn(False, "nessun primo")
    if carta == "003":
        n = sum(1 for x in pos if x <= 3)
        return sn(n >= 1, "%d sul podio" % n)
    if carta == "004":
        n = sum(1 for x in pos if x <= 5)
        return sn(n >= 2, "%d nei primi 5" % n)
    if carta == "005":
        n = sum(1 for x in pos if x <= 10)
        v = CENONE[momento][min(n, 4)]
        return {"punti": v, "riuscita": v > 0 if v else None, "dettaglio": "%d nei primi 10" % n}
    if carta == "006":
        s = {k: sorpassi.get(k, 0) for k in tutte}
        m = max(s.values()) if s else 0
        if s.get(lega, 0) == m and list(s.values()).count(m) > 1:
            return {"punti": 0, "riuscita": None, "dettaglio": "%d sorpassi, pari merito" % s.get(lega, 0)}
        ok = s.get(lega, 0) == m and m > 0
        return {"punti": PIU_SORPASSI[0] if ok else PIU_SORPASSI[1], "riuscita": ok,
                "dettaglio": "%d sorpassi" % s.get(lega, 0)}
    if carta == "007":
        tot = sum((p["griglia"] - p["pos_arrivo"]) for p in mie
                  if isinstance(p.get("griglia"), int) and isinstance(p.get("pos_arrivo"), int))
        return sn(tot >= 8, "%+d posizioni" % tot)
    if carta == "008":
        gv = giro_veloce
        ok = bool(gv and gv.get("lega") == lega and punti_pilota(gv) > 0)
        return sn(ok, ("giro veloce " + gv["nome"]) if gv and gv.get("lega") == lega else "giro veloce di un'altra lega")
    if carta == "009":
        m = min(pen.values()) if pen else 0
        mio = pen.get(lega, 0)
        if mio == m and list(pen.values()).count(m) > 1:
            return {"punti": 0, "riuscita": None, "dettaglio": "%g s, pari merito" % mio}
        ok = mio == m
        return {"punti": MENO_PENALITA[0] if ok else MENO_PENALITA[1], "riuscita": ok,
                "dettaglio": "%g s di penalita'" % mio}
    if carta == "010":
        if mancano or len(arr) < len(mie):
            return {"punti": -2, "riuscita": False, "dettaglio": "un pilota non arriva"}
        pp = [punti_pilota(p) for p in ordm]
        v = min(12, pp[0] - pp[-1]) if pp else 0
        return {"punti": v, "riuscita": v > 0, "dettaglio": "%d contro %d" % (pp[0], pp[-1]) if pp else ""}
    if carta in DUELLI:
        if not rivale or rivale not in tutte:
            return {"punti": 0, "riuscita": None, "dettaglio": "manca la rivale", "manca": "rivale"}
        loro = sorted(tutte[rivale], key=_ordine)
        if carta in ("011", "012"):
            if carta == "011":
                a, b = (ordm[0] if ordm else None), (loro[0] if loro else None)
            else:   # il peggiore: se manca un pilota, il peggiore è l'assente (conta come ultimo)
                a = ordm[-1] if len(ordm) >= PILOTI_PER_LEGA else None
                b = loro[-1] if len(loro) >= PILOTI_PER_LEGA else None
            d = _duello(a, b)
            v = (4 if momento == "qualifica" else 6) * d
            return {"punti": v, "riuscita": (d > 0) if d else None,
                    "dettaglio": "contro " + rivale + (", pari" if not d else ""), "rivale_punti": -v}
        v = 0
        for i in range(PILOTI_PER_LEGA):
            a = ordm[i] if i < len(ordm) else None
            b = loro[i] if i < len(loro) else None
            if a is None and b is None:
                continue
            v += 3 * _duello(a, b)
        return {"punti": v, "riuscita": v > 0 if v else None, "dettaglio": "contro " + rivale, "rivale_punti": -v}
    if carta == "014":
        conGri = [p for p in mie if isinstance(p.get("griglia"), int)]
        if not conGri:
            return {"punti": 0, "riuscita": None, "dettaglio": "griglia non arrivata"}
        p = max(conGri, key=lambda x: x["griglia"])
        if p.get("ritiro"):
            return {"punti": STALLE_RITIRO, "riuscita": False, "dettaglio": p["nome"] + " ritirato"}
        g = _netto_senza_compagni(p, mie) or 0     # 15/12: solo contro le altre leghe
        v = max(STALLE_MIN, min(STALLE_MAX, g))
        return {"punti": v, "riuscita": v > 0 if v else None, "dettaglio": "%s %+d" % (p["nome"], g)}
    if carta == "015":
        conGri = [p for p in mie if isinstance(p.get("griglia"), int)]
        if not conGri:
            return {"punti": 0, "riuscita": None, "dettaglio": "griglia non arrivata"}
        p = min(conGri, key=lambda x: x["griglia"])
        if p.get("ritiro"):
            return {"punti": DIFESA[2], "riuscita": False, "dettaglio": p["nome"] + " ritirato"}
        perse = max(0, -(_netto_senza_compagni(p, mie) or 0))   # 15/12: solo contro le altre leghe
        v = max(DIFESA[2], DIFESA[0] - DIFESA[1] * perse)
        return {"punti": v, "riuscita": v > 0 if v else None, "dettaglio": "%s, %d perse" % (p["nome"], perse)}
    if carta == "016":
        rit = mancano + sum(1 for p in mie if p.get("ritiro"))
        v = {0: 7, 1: 2, 2: -3}.get(rit, -8)
        return {"punti": v, "riuscita": v > 0, "dettaglio": "%d ritirati" % rit}
    return {"punti": 0, "riuscita": None, "dettaglio": "carta sconosciuta"}


# ── il conto della serata ──────────────────────────────────────────────
def conta(piloti: List[Dict[str, Any]], sorpassi: Dict[str, int],
          serata: Dict[str, Any], sessione: str,
          leghe: Optional[List[Dict[str, Any]]] = None,
          definitivo: bool = False) -> Dict[str, Any]:
    """piloti: [{nome, lega, pos, griglia, ritiro, pen_s, best_ms}] della
    sessione in corso (solo chi ha una lega). sessione: 'qualifica' | 'gara'."""
    sigle = [l["sigla"] for l in (leghe or [])] or sorted({p["lega"] for p in piloti if p.get("lega")})
    carte = serata.get("carte") or {}
    ultima = bool(serata.get("ultima"))
    molt = 2 if ultima else 1
    torneo_prima = serata.get("torneo_prima") or {}

    in_gara = sessione == "gara"
    per = {s: [] for s in sigle}
    # chi non arriva conta come ultimo: ultimo posto = auto in classifica
    n_auto = max([len(piloti)] + [p["pos"] for p in piloti if isinstance(p.get("pos"), int)])
    n_auto = max(n_auto, int(serata.get("auto_in_gara") or 0))
    for p in piloti:
        if p.get("lega") in per:
            q = dict(p)
            q["pos_arrivo"] = (p.get("pos") if _arrivato(p) else n_auto) if in_gara else None
            per[p["lega"]].append(q)

    # viste per le carte: in gara l'arrivo, in qualifica l'ordine della qualifica
    vista_gara = per
    vista_qual = {s: _vista(v, "qualifica" if not in_gara else "griglia") for s, v in per.items()}

    pen = {s: sum(float(p.get("pen_s") or 0) for p in v) for s, v in per.items()}
    tutti = [p for v in per.values() for p in v]
    gv_cand = [p for p in piloti if p.get("best_ms")]
    # ★ 18/12 (L48, Fede): a pari tempo al millesimo sta davanti chi l'ha fatto prima, come in qualifica.
    gv_tutti = min(gv_cand, key=lambda p: (p["best_ms"], p.get("best_quando_ms") if isinstance(p.get("best_quando_ms"), int) else float("inf"))) if gv_cand else None

    # ★ 23/12 (lavoro 01): il punto del giro veloce, regolamento DHN 3.4: +1 in gara a chi lo segna, se chiude nei primi 14.
    # Sta nei punti del pilota; le carte (010, 018) guardano solo i punti della posizione.
    gv_punto = gv_tutti if in_gara and gv_tutti is not None and punti_pilota(gv_tutti) > 0 else None

    def _punti(p: Dict[str, Any]) -> int:
        return punti_pilota(p) + (BONUS_GIRO_VELOCE if gv_punto is not None and p.get("nome") == gv_punto.get("nome")
                                  and p.get("car_idx") == gv_punto.get("car_idx") else 0)

    righe: Dict[str, Dict[str, Any]] = {}
    rivali_punti: Dict[str, int] = {s: 0 for s in sigle}
    for s in sigle:
        c = carte.get(s) or {}
        m = c.get("missione")
        dove = c.get("dove") if c.get("dove") in ("qualifica", "gara") else "gara"
        if m not in QUALIFICA_OK:
            dove = "gara"
        riga = {"sigla": s, "piloti": len(per[s]),
                "elenco": [{"nome": p.get("nome"), "car_idx": p.get("car_idx"),
                            "pos": p.get("pos"), "griglia": p.get("griglia"),
                            "ritiro": bool(p.get("ritiro")), "punti": _punti(p) if in_gara else 0,
                            "stato": p.get("stato")}
                           for p in sorted(per[s], key=_ordine)],
                "punti_piloti": (sum(_punti(p) for p in per[s]) if in_gara else 0),
                "missione": None, "babbo": None}
        if m:
            if dove == "gara" and not in_gara:
                e = {"punti": 0, "riuscita": None, "dettaglio": "si gioca in gara", "stato": "attesa"}
            else:
                vista = vista_gara if (in_gara and dove == "gara") else vista_qual
                e = esito_missione(m, vista[s], vista, s, c.get("rivale"), dove,
                                   sorpassi, pen, gv_tutti if in_gara else None)
                if m == "010" and ultima:
                    e = _ultima_010(e)
            e.update({"carta": m, "nome": NOMI.get(m, m), "dove": dove})
            riga["missione"] = e
        righe[s] = riga

    # Babbo Natale segreto (dalla seconda gara) — dopo le missioni
    # ★ 18/12 (L48): le prime due come la classifica del torneo (punti, vittorie, punti piloti)
    top2 = [k for k, _ in sorted(torneo_prima.items(), key=lambda kv: (-kv[1].get("punti", 0), -int(kv[1].get("vittorie", 0)),
                                                                       -kv[1].get("punti_piloti", 0), kv[0]))][:2]
    for s in sigle:
        c = carte.get(s) or {}
        b = (c.get("babbo") or {}).get("carta")
        if not b:
            continue
        riga, mis = righe[s], righe[s]["missione"]
        e: Dict[str, Any] = {"carta": b, "nome": NOMI.get(b, b), "punti": 0, "riuscita": None, "dettaglio": ""}
        if not in_gara:
            e.update(stato="attesa", dettaglio="si gioca in gara")
            if b == "019" and mis and mis.get("dove") == "qualifica":
                e.pop("stato")
        mie = per[s]
        ordm = sorted(mie, key=_ordine)
        if b == "018" and in_gara and ordm:
            v = min(12, punti_pilota(ordm[0])); e.update(punti=v, riuscita=v > 0, dettaglio=ordm[0]["nome"])
        elif b == "021" and in_gara:
            n = sum(1 for p in mie if _arrivato(p) and isinstance(p.get("pos"), int) and p["pos"] <= 10)
            e.update(punti=min(16, 4 * n), riuscita=n > 0, dettaglio="%d nei primi 10" % n)
        elif b == "022" and in_gara:
            # 15/12: solo contro le altre leghe (un compagno che si fa passare non dà punti)
            g = sum(max(0, _netto_senza_compagni(p, mie) or 0) for p in mie if _arrivato(p))
            e.update(punti=min(12, g), riuscita=g > 0, dettaglio="%d posizioni" % g)
        elif b == "020" and in_gara:
            sfidate = [x for x in top2 if x != s and x in per]
            v = 0
            for o in sfidate:
                loro = sorted(per[o], key=_ordine)
                for i in range(PILOTI_PER_LEGA):
                    a = ordm[i] if i < len(ordm) else None
                    bb = loro[i] if i < len(loro) else None
                    if (a is not None or bb is not None) and _duello(a, bb) > 0:
                        v += 3
            e.update(punti=min(15, v), riuscita=v > 0, dettaglio="contro " + " e ".join(sfidate) if sfidate else "classifica del torneo mancante")
        elif b == "019" and mis and mis.get("stato") != "attesa":
            # bonus della missione x2 (ultima: x3 e non si raddoppia), niente malus
            mp = mis["punti"]
            # totale missione+Sacco: 2x il bonus (ultima 3x, MAI 4x), fallita 0.
            # ★ 18/12 (L48, Fede): sopra la 010 dell'ultima gara (che non raddoppia) = 3 × (12 + differenza).
            gia = 1 if mis.get("no_doppio") else molt          # quante volte la missione è già contata
            extra = mp * (molt + 1 - gia) if mp > 0 else -mp * gia
            e.update(punti=extra, riuscita=mp > 0, dettaglio="missione " + ("riuscita" if mp > 0 else "fallita: niente malus"), no_doppio=True)
        elif b == "017":
            cp = c.get("babbo", {}).get("copia") or {}
            mc = (carte.get(cp.get("lega")) or {}).get("missione") if cp.get("lega") else None
            if not mc:
                e.update(dettaglio="manca la copia", manca="copia")
            elif in_gara or (mc in QUALIFICA_OK and (carte.get(cp["lega"]) or {}).get("dove") == "qualifica"):
                dv = (carte.get(cp["lega"]) or {}).get("dove", "gara") if mc in QUALIFICA_OK else "gara"
                vista = vista_gara if (in_gara and dv == "gara") else vista_qual
                r = esito_missione(mc, vista[s], vista, s, cp.get("rivale"), dv, sorpassi, pen,
                                   gv_tutti if in_gara else None)
                if mc == "010" and ultima:
                    r = _ultima_010(r)
                v = r["punti"] if r["punti"] > 0 else 0     # niente malus, la rivale non perde
                e.update(punti=v, riuscita=r["punti"] > 0, dettaglio="copia %s (%s)" % (NOMI.get(mc, mc), cp["lega"]))
                if r.get("no_doppio"):
                    e["no_doppio"] = True
        riga["babbo"] = e

    # duelli: la rivale prende il punteggio opposto (le copie di Spygate no)
    for s in sigle:
        righe[s]["da_rivale"] = []
    for s in sigle:
        mis = righe[s]["missione"]
        r = (carte.get(s) or {}).get("rivale")
        if mis and "rivale_punti" in mis and r in rivali_punti:
            mis["rivale"] = r     # 18/12 (L48): la colonna carte mostra contro chi è il testa a testa (additivo)
            rivali_punti[r] += mis["rivale_punti"]
            # per la grafica: quale carta di quale lega gli ha tolto (o dato) i punti
            righe[r]["da_rivale"].append({"carta": mis["carta"], "nome": mis["nome"], "da": s,
                                          "punti": mis["rivale_punti"], "riuscita": mis["rivale_punti"] > 0
                                          if mis["rivale_punti"] else None})

    for s in sigle:
        riga = righe[s]
        mis, bab = riga["missione"], riga["babbo"]
        pm = (mis["punti"] if mis else 0) * (1 if (mis and mis.get("no_doppio")) else molt)
        pb = (bab["punti"] * (1 if bab.get("no_doppio") else molt)) if bab else 0
        pr = rivali_punti[s] * molt
        pp = riga["punti_piloti"]
        if serata.get("meta_punti_piloti"):
            pp = pp / 2.0
        riga.update(punti_missione=pm, punti_babbo=pb, punti_da_rivale=pr, punti_piloti=pp,
                    totale=pp + pm + pb + pr)

    gp = sorted(righe.values(), key=lambda r: (-r["totale"], -r["punti_piloti"], r["sigla"]))
    for i, r in enumerate(gp, 1):
        r["pos"] = i
    # torneo: prima + questa gara (vittoria alla prima della gara, solo in gara)
    tor = []
    for r in gp:
        t = torneo_prima.get(r["sigla"]) or {}
        vinte = int(t.get("vittorie", 0)) + (1 if in_gara and r["pos"] == 1 and r["totale"] > 0 else 0)
        tor.append({"sigla": r["sigla"], "punti": t.get("punti", 0) + r["totale"], "vittorie": vinte,
                    "punti_piloti": t.get("punti_piloti", 0) + r["punti_piloti"]})
    tor.sort(key=lambda t: (-t["punti"], -t["vittorie"], -t["punti_piloti"], t["sigla"]))
    for i, t in enumerate(tor, 1):
        t["pos"] = i
    # ★ 16/12/2026 (lavoro 03, schermata delle carte in SC/VSC): i numeri di TUTTE le leghe per le carte
    #   «gara fra leghe» (006 sorpassi, 009 penalità). Prima il messaggio portava solo quelli della lega
    #   con la carta (nel dettaglio). Additivo: chi non lo legge non se ne accorge; i punti non cambiano.
    confronto = {"sorpassi": {s: int(sorpassi.get(s, 0) or 0) for s in sigle} if in_gara else {},
                 "penalita_s": {s: round(pen.get(s, 0.0), 1) for s in sigle}}
    return {"type": "leghe_punti", "sessione": sessione, "gara": serata.get("gara"),
            "ultima": ultima, "definitivo": bool(definitivo), "leghe": gp, "torneo": tor,
            "confronto": confronto}


# ── adattatore dal motore ──────────────────────────────────────────────
_NON_ARRIVATO = {4, 5, 6, 7}   # dnf, dsq, non classificato, ritirato (resultStatus)


class OsservatoreGara:
    """Quello che il conto legge DIRETTAMENTE dai pacchetti del gioco, accanto al manager:
    · i sorpassi in pista della carta 006 (sorpassi_pista.py, regola di Fede del 14/12);
    · il giro migliore di ogni auto come lo tiene il gioco (SessionHistory.bestLapTimeLapNum).
      MISURATO 14/12 sulle 6 gare ÉLITE R06-R09 in cattura: l'evento FTLP non è MAI arrivato;
      il «giro migliore» del gioco coincide 5 su 5 col giro veloce ufficiale DHN (risultato)
      e con la classifica finale; il best_lap_ms del motore in R09 valeva 34 s (giro dopo la
      bandiera) e nella SessionHistory c'era un giro da 34 s segnato valido: si usa SOLO il
      puntatore del gioco, mai il minimo dei giri.
    Il motore lo chiama con ogni pacchetto (on_packet); non alza mai eccezioni verso fuori."""

    def __init__(self) -> None:
        self.sorpassi = SorpassiInPista()
        self.giri: Dict[Any, Dict[int, int]] = {}
        # ★ 18/12 (L48, Fede): a pari tempo davanti chi l'ha fatto PRIMA. L'istante del giro migliore =
        # somma dei tempi dei giri fino a quello compreso (dalla partenza), dalla stessa SessionHistory.
        self.quando: Dict[Any, Dict[int, int]] = {}

    def on_packet(self, name: str, payload: Dict[str, Any]) -> None:
        self.sorpassi.on_packet(name, payload)
        if name == "session_history" and payload:
            uid = (payload.get("header") or {}).get("sessionUID")
            n = payload.get("bestLapTimeLapNum") or 0
            laps = payload.get("laps") or []
            if uid and 0 < n <= len(laps) and (laps[n - 1].get("lapTimeInMS") or 0) > 0:
                uid = str(uid)
                if uid not in self.giri and len(self.giri) >= 6:
                    vecchio = next(iter(self.giri))
                    del self.giri[vecchio]
                    self.quando.pop(vecchio, None)
                self.giri.setdefault(uid, {})[payload.get("carIdx")] = laps[n - 1]["lapTimeInMS"]
                self.quando.setdefault(uid, {})[payload.get("carIdx")] = sum(
                    int(l.get("lapTimeInMS") or 0) for l in laps[:n])

    def giro_migliore(self, uid, car_idx) -> Optional[int]:
        return (self.giri.get(str(uid)) or {}).get(car_idx)

    def quando_migliore(self, uid, car_idx) -> Optional[int]:
        return (self.quando.get(str(uid)) or {}).get(car_idx)

    def chiudi(self, uid) -> None:
        self.sorpassi.chiudi(uid)


def _giro_migliore(d) -> Optional[int]:
    """Ripiego senza osservatore: miglior giro valido lungo almeno il 70 % della mediana."""
    t, _ = _giro_migliore_e_quando(d)
    return t


def _giro_migliore_e_quando(d):
    """(tempo, istante) del ripiego: l'istante è la somma dei giri fino al primo che fa quel tempo."""
    giri = list(getattr(d, "laps", None) or [])
    v = sorted(l.time_ms for l in giri if l.is_valid and l.time_ms and l.time_ms > 0)
    if not v:
        return None, None
    soglia = 0.7 * v[len(v) // 2]
    buoni = [t for t in v if t >= soglia]
    if not buoni:
        return None, None
    t, somma = buoni[0], 0
    for l in giri:
        somma += int(l.time_ms or 0)
        if l.is_valid and l.time_ms == t:
            return t, somma
    return t, None


def piloti_da_stato(state, oss: Optional[OsservatoreGara] = None) -> List[Dict[str, Any]]:
    """Righe per il conto. A sessione chiusa, se il gioco ha mandato la classifica finale
    (pacchetto 8), arrivo, griglia, penalità, ritiro e giro migliore vengono da lì. Prima,
    il giro migliore è quello del gioco (SessionHistory) letto dall'osservatore."""
    fc = {}
    if getattr(state, "final_class_seen", False):
        fc = {r.get("car_idx"): r for r in (state.final_classification or []) if r.get("car_idx") is not None}
    uid = getattr(state, "session_uid", None)
    out = []
    for d in state.drivers.values():
        lega = getattr(d, "lega", None)
        if not lega:
            continue
        gioco = oss.giro_migliore(uid, d.car_idx) if oss is not None else None
        quando = oss.quando_migliore(uid, d.car_idx) if oss is not None else None
        r = fc.get(d.car_idx)
        if r is not None and r.get("pos_arrivo"):
            out.append({"nome": getattr(d, "nome_torneo", None) or d.name, "nome_dhn": d.name,
                        "lega": lega, "car_idx": d.car_idx,
                        "pos": r.get("pos_arrivo"), "griglia": r.get("pos_partenza") or d.grid_position,
                        "ritiro": bool(r.get("ritiro")), "pen_s": r.get("penalita_secondi") or 0,
                        "best_ms": r.get("best_lap_ms") or gioco or None, "stato": r.get("result_status"),
                        # l'istante vale solo se il tempo è lo stesso del gioco (il pacchetto 8 non lo manda)
                        "best_quando_ms": quando if (not r.get("best_lap_ms") or r.get("best_lap_ms") == gioco) else None})
            continue
        out.append({"nome": getattr(d, "nome_torneo", None) or d.name, "nome_dhn": d.name,
                    "lega": lega, "car_idx": d.car_idx,
                    "pos": d.position, "griglia": d.grid_position,
                    "ritiro": bool(getattr(d, "dnf", False)) or d.result_status in _NON_ARRIVATO,
                    "pen_s": d.penalties_s or 0,
                    "best_ms": gioco if oss is not None else _giro_migliore(d),
                    "best_quando_ms": quando if oss is not None else _giro_migliore_e_quando(d)[1],
                    "stato": d.result_status})
    return out


def elenco_sorpassi(state, oss: OsservatoreGara) -> List[Dict[str, Any]]:
    """Tutti i sorpassi decisi della sessione, coi nomi e le leghe: per la regia e per i reclami."""
    nomi = {d.car_idx: (getattr(d, "nome_torneo", None) or d.name) for d in state.drivers.values()}
    lega_di = {d.car_idx: getattr(d, "lega", None) for d in state.drivers.values()}
    out = []
    for sp in oss.sorpassi.sorpassi(getattr(state, "session_uid", None)):
        la, lb = lega_di.get(sp["A"]), lega_di.get(sp["B"])
        motivo = sp["motivo"]
        if motivo is None and la and la == lb:
            motivo = "stessa lega"
        out.append(dict(sp, chi=nomi.get(sp["A"]), su=nomi.get(sp["B"]), lega=la, lega_su=lb,
                        conta=bool(la) and motivo is None, motivo=motivo))
    return out


def sorpassi_leghe(state, oss: Optional[OsservatoreGara] = None) -> Dict[str, int]:
    """Carta 006: sorpassi in pista per lega (regola di Fede 14/12, vedi sorpassi_pista.py).
    Senza osservatore (prove vecchie) zero per tutti: il conto a fine giro non è più valido."""
    if state.tipo_sessione not in ("gara", "sprint") or oss is None:
        return {}
    out: Dict[str, int] = {}
    for sp in elenco_sorpassi(state, oss):
        if sp["conta"]:
            out[sp["lega"]] = out.get(sp["lega"], 0) + 1
    return out


def ingresso(state, leghe: List[Dict[str, Any]], serata: Dict[str, Any],
             oss: Optional[OsservatoreGara] = None) -> Optional[Dict[str, Any]]:
    """★ 15/12/2026 (L47, richiesta del ricalcolo dopo un reclamo): QUELLO da cui
    il conto parte, così com'è, per rifarlo uguale con la stessa conta().
    {"sessione", "piloti" (con pen_s e best_ms), "sorpassi", "serata", "leghe"}.
    None fuori da qualifica/gara o senza leghe (serata di campionato)."""
    if not leghe:
        return None
    t = state.tipo_sessione
    if t in ("gara", "sprint"):
        sess = "gara"
    elif t in ("qualifica", "sprint_qualifica"):
        sess = "qualifica"
    else:
        return None
    return {"sessione": sess, "piloti": piloti_da_stato(state, oss),
            "sorpassi": sorpassi_leghe(state, oss) if sess == "gara" else {},
            "serata": serata, "leghe": leghe}


def conto_e_ingresso(state, leghe: List[Dict[str, Any]], serata: Dict[str, Any],
                     oss: Optional[OsservatoreGara] = None) -> tuple:
    """(messaggio, ingresso): il conto e i dati da cui è partito, calcolati UNA volta
    sola (così il file di fine gara non può avere un ingresso diverso dal conto)."""
    ing = ingresso(state, leghe, serata, oss)
    if ing is None:
        return None, None
    m = conta(ing["piloti"], ing["sorpassi"], ing["serata"], ing["sessione"], ing["leghe"],
              definitivo=bool(getattr(state, "finalized", False)))
    m["colori"] = {l["sigla"]: l.get("colore") for l in leghe}
    m["nomi"] = {l["sigla"]: l.get("nome") or l["sigla"] for l in leghe}
    m["session_uid"] = state.session_uid
    return m, ing


def messaggio(state, leghe: List[Dict[str, Any]], serata: Dict[str, Any],
              oss: Optional[OsservatoreGara] = None) -> Optional[Dict[str, Any]]:
    """Messaggio `leghe_punti` per il feed (senza l'ingresso: va agli overlay 1 volta
    al secondo). None fuori da qualifica/gara o senza leghe (serata di campionato)."""
    return conto_e_ingresso(state, leghe, serata, oss)[0]


# ── dalla pesca (L43) al file delle carte ──────────────────────────────
def _sigla_pesca(lega: Dict[str, Any], leghe: List[Dict[str, Any]]) -> Optional[str]:
    """La sigla del torneo di una lega della pesca: campo sigla, id, nome del logo
    (img/leghe/CFS.png), nome uguale a quello dell'evento o prima parola del nome."""
    sigle = {l["sigla"].upper(): l["sigla"] for l in leghe}
    nomi = {str(l.get("nome") or "").strip().lower(): l["sigla"] for l in leghe if l.get("nome")}
    prove = [lega.get("sigla"), lega.get("id"),
             os.path.splitext(os.path.basename(str(lega.get("logo") or "")))[0],
             (str(lega.get("nome") or "").split() or [""])[0]]
    for p in prove:
        if p and str(p).upper() in sigle:
            return sigle[str(p).upper()]
    return nomi.get(str(lega.get("nome") or "").strip().lower())


def serata_da_pesca(stato: Dict[str, Any], leghe: List[Dict[str, Any]],
                    ultima_gara: int = 3) -> tuple:
    """Stato della pesca (servizio L43: leghe, mani, babbo, rivali, gp) → carte della serata
    per conta(). Torna (serata, errori). Una carta conta solo quando la lega l'ha tenuta
    (decisione chiusa); Q o G come l'ha giocata la lega (default gara)."""
    errori = []
    pesca_leghe = stato.get("leghe") or {}
    if isinstance(pesca_leghe, dict):
        pesca_leghe = list(pesca_leghe.values())
    sigla_di = {}
    for l in pesca_leghe:
        sg = _sigla_pesca(l, leghe)
        if sg is None:
            errori.append("lega della pesca non riconosciuta: %s" % (l.get("nome") or l.get("id")))
        else:
            sigla_di[l.get("id")] = sg
    mani = stato.get("mani") or {}
    babbo = stato.get("babbo") or {}
    rivali = stato.get("rivali") or {}
    carte: Dict[str, Any] = {}
    for lid, sg in sigla_di.items():
        m = mani.get(lid) or {}
        c: Dict[str, Any] = {}
        if m.get("d_chiusa") and m.get("carta"):
            c["missione"] = m["carta"]
            if m["carta"] in QUALIFICA_OK:
                g = m.get("giocata") or m.get("dove")
                c["dove"] = "qualifica" if g == "qualifica" else "gara"
            if m["carta"] in DUELLI and rivali.get(lid):
                c["rivale"] = sigla_di.get(rivali[lid])
        b = babbo.get(lid) or {}
        if b.get("carta"):
            c["babbo"] = {"carta": b["carta"]}
            cp = b.get("copia") or {}
            if cp.get("lega"):
                c["babbo"]["copia"] = {"lega": sigla_di.get(cp["lega"]),
                                       "rivale": sigla_di.get(cp.get("rivale")) if cp.get("rivale") else None}
        if c:
            carte[sg] = c
    gp = int(stato.get("gp") or 1)
    return ({"gara": gp, "ultima": gp >= ultima_gara, "carte": carte, "fonte": "pesca"}, errori)


def salva_da_pesca(stato: Dict[str, Any], leghe: List[Dict[str, Any]], file_carte: str,
                   ultima_gara: int = 3) -> tuple:
    """Scrive il file delle carte dalla pesca. Tiene quello che la regia ha scritto a mano
    (torneo_prima, meta_punti_piloti, auto_in_gara). Torna (cambiato, testo)."""
    serata, errori = serata_da_pesca(stato, leghe, ultima_gara)
    if errori:
        return False, "; ".join(errori)
    vecchio: Dict[str, Any] = {}
    if os.path.isfile(file_carte):
        try:
            with open(file_carte, encoding="utf-8") as fh:
                vecchio = json.load(fh)
        except Exception:                   # noqa: BLE001 — file rovinato: si riscrive
            vecchio = {}
    for k in ("torneo_prima", "meta_punti_piloti", "auto_in_gara"):
        if k in vecchio and not (k == "torneo_prima" and vecchio.get("gara") != serata["gara"]):
            serata[k] = vecchio[k]
    confronto = {k: v for k, v in vecchio.items() if k != "aggiornato"}
    if confronto == serata:
        return False, "carte già aggiornate"
    serata["aggiornato"] = time.strftime("%Y-%m-%d %H:%M:%S")
    tmp = file_carte + ".tmp"
    with open(tmp, "w", encoding="utf-8") as fh:
        json.dump(serata, fh, ensure_ascii=False, indent=1)
    os.replace(tmp, file_carte)
    n = sum(1 for c in serata["carte"].values() if c.get("missione"))
    return True, "carte della gara %d scritte: %d leghe con la missione" % (serata["gara"], n)


# ── torneo: le gare già corse ──────────────────────────────────────────
def segna_gara(file_torneo: str, m: Dict[str, Any]) -> None:
    """A fine gara (definitivo) scrive il risultato della gara nel file del torneo.
    La stessa gara rifatta (reclamo, ricalcolo) sostituisce quella di prima."""
    if m.get("sessione") != "gara" or not m.get("gara"):
        return
    t: Dict[str, Any] = {}
    if os.path.isfile(file_torneo):
        with open(file_torneo, encoding="utf-8") as fh:
            t = json.load(fh)
    t[str(m["gara"])] = {r["sigla"]: {"punti": r["totale"], "vittoria": 1 if (r["pos"] == 1 and r["totale"] > 0) else 0,
                                      "punti_piloti": r["punti_piloti"]} for r in m["leghe"]}
    tmp = file_torneo + ".tmp"
    with open(tmp, "w", encoding="utf-8") as fh:
        json.dump(t, fh, ensure_ascii=False, indent=1)
    os.replace(tmp, file_torneo)


def torneo_prima(file_torneo: str, gara: int) -> Dict[str, Any]:
    """Punti, gare vinte e punti piloti di ogni lega nelle gare PRIMA di `gara`."""
    if not os.path.isfile(file_torneo):
        return {}
    with open(file_torneo, encoding="utf-8") as fh:
        t = json.load(fh)
    out: Dict[str, Dict[str, Any]] = {}
    for g, righe in t.items():
        if not str(g).isdigit() or int(g) >= int(gara or 0):
            continue
        for sg, r in righe.items():
            o = out.setdefault(sg, {"punti": 0, "vittorie": 0, "punti_piloti": 0})
            o["punti"] += r.get("punti", 0)
            o["vittorie"] += r.get("vittoria", 0)
            o["punti_piloti"] += r.get("punti_piloti", 0)
    return out


# ── lavoro 04 (15/12): il controllo a posteriori di ABBINA ─────────────
def abbinati_a_mano(state, abbinamenti) -> List[Dict[str, Any]]:
    """Le auto che la regia ha abbinato a mano in questa sessione, con l'esito:
    «mano» (il gioco manda ancora un segnaposto), «confermato» (il gioco ha poi mandato
    lo stesso nome), «contraddetto» (il gioco manda un altro nome: l'abbinamento a mano
    NON vale, lega dal nome vero). Per il file di fine sessione; mai eccezioni."""
    out = []
    try:
        mano = getattr(abbinamenti, "mano", {}) or {}
        for d in state.drivers.values():
            st = getattr(d, "abbinato", None)
            if st not in ("mano", "confermato", "contraddetto", "simile"):   # 20/12 L50: anche i somiglianti
                continue
            ch = getattr(d, "chiave_rete", None)
            m = mano.get(ch) or {}
            out.append({"car_idx": d.car_idx, "esito": st, "nome_gioco": getattr(d, "nome_gioco", None),
                        "nome": d.name, "lega": getattr(d, "lega", None),
                        "a_mano_nome": m.get("nome_in_gioco"), "a_mano_lega": m.get("lega"),
                        "simile_a": getattr(d, "simile_a", None),
                        "id_rete": ch[0] if ch else None, "numero": ch[2] if ch else None})
    except Exception:                          # noqa: BLE001 — il file si scrive lo stesso
        import logging
        logging.getLogger(__name__).warning("abbinati_a_mano: non calcolati", exc_info=True)
    return out


# ── lavoro 04 (15/12): il controllo a posteriori di ABBINA ─────────────
def abbinati_a_mano(state, abbinamenti) -> List[Dict[str, Any]]:
    """Le auto che la regia ha abbinato a mano in questa sessione, con l'esito:
    «mano» (il gioco manda ancora un segnaposto), «confermato» (il gioco ha poi mandato
    lo stesso nome), «contraddetto» (il gioco manda un altro nome: l'abbinamento a mano
    NON vale, lega dal nome vero). Per il file di fine sessione; mai eccezioni."""
    out = []
    try:
        mano = getattr(abbinamenti, "mano", {}) or {}
        for d in state.drivers.values():
            st = getattr(d, "abbinato", None)
            if st not in ("mano", "confermato", "contraddetto", "simile"):   # 20/12 L50: anche i somiglianti
                continue
            ch = getattr(d, "chiave_rete", None)
            m = mano.get(ch) or {}
            out.append({"car_idx": d.car_idx, "esito": st, "nome_gioco": getattr(d, "nome_gioco", None),
                        "nome": d.name, "lega": getattr(d, "lega", None),
                        "a_mano_nome": m.get("nome_in_gioco"), "a_mano_lega": m.get("lega"),
                        "simile_a": getattr(d, "simile_a", None),
                        "id_rete": ch[0] if ch else None, "numero": ch[2] if ch else None})
    except Exception:                          # noqa: BLE001 — il file si scrive lo stesso
        import logging
        logging.getLogger(__name__).warning("abbinati_a_mano: non calcolati", exc_info=True)
    return out
