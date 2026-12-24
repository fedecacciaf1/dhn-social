"""L46 · SORPASSI IN PISTA (carta 006 «Fate largo») — 14/12/2026.

Regola di Fede (14/12 15:32): contano solo i sorpassi in pista. Non contano le posizioni guadagnate per
un passaggio ai box (di chi passa o di chi è passato), per un incidente, per un ritiro, né con safety car
o virtual safety car; e mai fra piloti della stessa lega (questo lo guarda conto_leghe).

Come si conta (misurato sulle gare ÉLITE R06-R09):
- Il gioco manda la posizione di ogni auto ~20 volte al secondo (LapData). Un sorpasso è A che passa
  davanti a B e ci RESTA almeno TENUTA secondi: due auto affiancate che si scambiano per un attimo non
  sono un sorpasso. L'evento OVTK del gioco da solo non basta: lo manda anche per chi è ai box e per gli
  scambi di un attimo (R09: 94 OVTK su 542 senza un sorpasso tenuto).
- Il sorpasso vale l'istante in cui A passa davanti (t0) e si decide BOX_DOPO secondi dopo. Non conta se:
  · in t0 c'è la safety car, la virtual safety car o il giro di formazione (safetyCarStatus 1, 2, 3);
  · A o B sono in corsia box in un momento qualunque fra t0 − FINESTRA_BOX e t0 + BOX_DOPO (chi esce
    dai box, chi rallenta per entrarci: R09, superati a 120 km/h 6 e 10 s prima della corsia box);
  · in t0 B (o A) non è più in gara: ritirato, squalificato, arrivato, fermo (resultStatus diverso da 2);
  · B si ritira entro RITIRO_DOPO secondi (il sorpasso, già contato, si toglie);
  · B è nei guai fra t0 − FINESTRA_GUAIO e t0 + DOPO_GUAIO: testacoda, urto, uscita di pista, guasto.
    Nei guai = (a) va a meno di FERMO volte la velocità tipica di quel punto della pista dopo aver perso
    almeno CALO m/s, oppure (b) sugli ultimi TRATTO metri ha perso più di PERSO secondi rispetto alle
    altre auto passate da lì a pista libera;
  · A va molto più piano di B nell'istante dello scambio (meno di LENTO_A volte): non è un sorpasso fatto
    in pista ma un ricalcolo delle posizioni del gioco (succede alla partenza);
  · (fino al 17/12) A è guidata dall'IA. ★ 18/12 (Fede, L48): le IA CONTANO SEMPRE, anche quando prendono il posto
    di un pilota che si scollega: l'auto resta della lega (IA_CONTANO). Il file PROVA_SORPASSI_IA.txt non serve più.

Uso: un oggetto per motore; `on_packet(name, payload)` coi pacchetti già letti dal parser del motore
(session, lap_data, participants, event). `sorpassi(uid)` dà l'elenco dei sorpassi decisi di quella
sessione, ognuno con `valido` e `motivo`. `da_cattura()` rifà il conto da una cattura .bin."""
import bisect, collections

TENUTA = 3.0          # s: A deve restare davanti almeno tanto
FINESTRA_BOX = 5.0    # s: prima di t0 (chi esce dalla corsia box)
BOX_DOPO = 12.0       # s: dopo t0 (chi viene superato mentre rallenta per entrare ai box; misurato R09: 6 e 10 s)
FINESTRA_GUAIO = 10.0 # s: prima di t0
DOPO_GUAIO = 2.0      # s: dopo t0 (il tempo perso si vede con un attimo di ritardo)
RITIRO_DOPO = 60.0    # s
TRATTO = 200.0        # m
PERSO = 1.5           # s
FERMO = 0.3           # frazione della velocità tipica
CALO = 15.0           # m/s (54 km/h) persi negli ultimi FINESTRA_CALO secondi
FINESTRA_CALO = 5.0   # s
LENTO_A = 0.5         # A sotto questa frazione della velocità di B: ricalcolo del gioco, non sorpasso
PASSO_M = 20.0        # m: un punto della pista
TIPICHE = 25          # quanti valori tiene ogni punto della pista
MIN_TIPICHE = 5       # sotto, il punto non ha ancora un valore tipico
FINESTRA_VEL = 0.5    # s: la velocità è la distanza fatta nell'ultimo mezzo secondo
VEL_MAX = 110.0       # m/s (396 km/h): oltre è un salto della distanza, non una velocità
SALTO_M = 150.0       # m: un salto della distanza più grande non è movimento vero
GARA = (15, 16, 17)   # sessionType delle gare (gara, sprint, gara 2)
AL_TRAGUARDO = False  # Fede 14/12 17:35: conta ogni sorpasso tenuto TENUTA s, come in F1 (il sorpasso si
                      # chiude al riscontro dopo; se poi l'altro ripassa è un controsorpasso, e conta per lui).
                      # True = conta solo se A è ancora davanti al suo traguardo dopo (la regola della grafica
                      # «Più sorpassi» del motore, 30/09): lasciata come variante, provata nel banco.


def _mediana(valori):
    o = sorted(valori)
    return o[len(o) // 2]


import os
IA_CONTANO = True     # ★ 18/12/2026 (Fede, L48): i sorpassi fatti da un'auto guidata dall'IA contano sempre
_FILE_PROVA_IA = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "PROVA_SORPASSI_IA.txt")


class _Distanze:
    """Le sole distanze di un cammino, per bisect senza copiare la lista."""
    __slots__ = ("c",)
    def __init__(self, c): self.c = c
    def __len__(self): return len(self.c)
    def __getitem__(self, k): return self.c[k][1]


class _Sessione:
    def __init__(self, uid):
        self.uid = uid
        self.tipo = None
        self.sc = 0
        self.sc_t = -1e9                                             # ultima volta con safety car / VSC / formazione
        self.via_t = None                                            # spegnimento dei semafori
        self.ai = ()
        self.giro = {}
        self.vel = {}                                                # auto -> velocità ora (m/s)
        self.storia = collections.defaultdict(collections.deque)     # auto -> (t, distanza) ultimo mezzo secondo
        self.recenti = collections.defaultdict(collections.deque)    # auto -> (t, velocità) ultimi FINESTRA_CALO s
        self.cammino = collections.defaultdict(list)                 # auto -> (t, distanza massima raggiunta)
        self.box_t = {}
        self.guai = collections.defaultdict(list)                    # auto -> [[inizio, fine], ...]
        self.ritirate = set()
        self.vel_tip = collections.defaultdict(lambda: collections.deque(maxlen=TIPICHE))
        self.tratto_tip = collections.defaultdict(lambda: collections.deque(maxlen=TIPICHE))
        self.davanti = {}
        self.in_corso = {}
        self.da_decidere = []
        self.decisi = []
        self.prec = None
        self.linea = collections.defaultdict(dict)                   # auto -> {giro: (t, posizioni)} al traguardo
        self.scambi = collections.defaultdict(list)                  # coppia -> istanti degli scambi tenuti
        self.attesa = []                                             # (t0, sorpasso) buoni in attesa del traguardo
        self.arrivate = set()
        self.griglia = None                                          # posizioni al via (il «traguardo» del giro 0)

    def nei_guai(self, i, da, a):
        return any(g[1] >= da and g[0] <= a for g in self.guai.get(i, ()))


class SorpassiInPista:
    def __init__(self, tieni=6, al_traguardo=AL_TRAGUARDO):
        self.sessioni = {}
        self.tieni = tieni
        self.al_traguardo = al_traguardo

    def _s(self, uid):
        s = self.sessioni.get(uid)
        if s is None:
            s = self.sessioni[uid] = _Sessione(uid)
            if self.tieni and len(self.sessioni) > self.tieni:
                for vecchia in list(self.sessioni)[:-self.tieni]:
                    del self.sessioni[vecchia]
        return s

    # ── ingresso ──────────────────────────────────────────────────────
    def on_packet(self, name, payload):
        if name not in ("session", "lap_data", "participants", "event") or not payload:
            return
        hd = payload.get("header") or {}
        uid = hd.get("sessionUID")
        if not uid:
            return
        s = self._s(str(uid))
        t = hd.get("sessionTime") or 0.0
        if name == "session":
            s.tipo = payload.get("sessionType")
            s.sc = payload.get("safetyCarStatus") or 0
            if s.sc:
                s.sc_t = t
        elif name == "participants":
            s.ai = tuple(bool(c.get("aiControlled")) for c in (payload.get("cars") or []))
        elif name == "event":
            if payload.get("eventCode") == "LGOT" and s.via_t is None:
                s.via_t = t
                s.griglia = s.prec
        elif s.tipo in GARA:
            self._giro(s, t, payload.get("cars") or [])

    def _giro(self, s, t, cars):
        n = len(cars)
        pos = [c.get("carPosition") or 0 for c in cars]
        if s.sc:
            s.sc_t = t
        traguardo = []
        for i, c in enumerate(cars):
            if pos[i]:
                g0 = s.giro.get(i)
                self._auto(s, t, i, c)
                if g0 and s.giro[i] > g0:
                    traguardo.append((i, g0))                        # ha chiuso il giro g0
                elif (c.get("resultStatus") or 0) == 3 and i not in s.arrivate:
                    s.arrivate.add(i)                                # bandiera a scacchi: ultimo traguardo
                    traguardo.append((i, s.giro.get(i, 0)))
        for i, g0 in traguardo:
            s.linea[i].setdefault(g0, (t, tuple(pos)))
        if s.via_t is None and not s.sc:
            # evento LGOT mancato: il via è quando la prima auto si muove davvero a pista libera
            for i in range(n):
                if pos[i] == 1 and (s.vel.get(i) or 0) > 10.0:
                    s.via_t = t - FINESTRA_VEL
                    s.griglia = s.prec
        # scambi di posizione
        cambiate = set(range(n)) if s.prec is None or len(s.prec) != n else {i for i in range(n) if pos[i] != s.prec[i]}
        viste = set()
        for i in cambiate:
            for j in range(n):
                if j != i:
                    k = (i, j) if i < j else (j, i)
                    if k not in viste:
                        viste.add(k)
                        self._coppia(s, k, t, pos, cars)
        for k in list(s.in_corso):
            if k not in viste:
                self._coppia(s, k, t, pos, cars)
        s.prec = pos
        resta = []
        for (td, sp) in s.da_decidere:
            if t >= td:
                self._decidi(s, sp)
            else:
                resta.append((td, sp))
        s.da_decidere = resta
        if traguardo and s.attesa:
            self._traguardo(s)

    def _auto(self, s, t, i, c):
        s.giro[i] = c.get("currentLapNum") or 0
        stato = c.get("resultStatus") or 0
        if stato in (4, 5, 6, 7) and i not in s.ritirate:
            s.ritirate.add(i)
            for sp in s.decisi:              # i sorpassi subiti poco prima del ritiro erano dovuti al ritiro
                if sp["B"] == i and sp["valido"] and sp["t"] >= t - RITIRO_DOPO:
                    sp["valido"] = False
                    sp["motivo"] = "ritiro"
        box = (c.get("pitStatus") or 0) != 0
        if box:
            s.box_t[i] = t
        d = c.get("totalDistance") or 0.0
        # velocità sull'ultimo mezzo secondo
        st = s.storia[i]
        if st and (d < st[-1][1] - SALTO_M or d > st[-1][1] + VEL_MAX * max(t - st[-1][0], 0.05) + SALTO_M):
            st.clear(); s.cammino[i].clear(); s.recenti[i].clear(); s.vel.pop(i, None)
        st.append((t, d))
        while len(st) > 2 and st[1][0] <= t - FINESTRA_VEL:
            st.popleft()
        v = None
        if t - st[0][0] >= FINESTRA_VEL * 0.6:
            v = (d - st[0][1]) / (t - st[0][0])
            if not (-5.0 <= v <= VEL_MAX):
                v = None
        if v is None:
            return
        s.vel[i] = v
        rc = s.recenti[i]
        rc.append((t, v))
        while rc and rc[0][0] < t - FINESTRA_CALO:
            rc.popleft()
        # cammino: quando ha raggiunto ogni distanza per la prima volta
        cam = s.cammino[i]
        cam.append((t, d if not cam or d > cam[-1][1] else cam[-1][1]))
        if len(cam) > 1600:
            del cam[:600]
        dmax = cam[-1][1]
        k = bisect.bisect_left(_Distanze(cam), dmax - TRATTO)
        tratto = None
        t_a = None
        if not (k == 0 and cam[0][1] > dmax - TRATTO):
            t_a = cam[k][0]
            tratto = t - t_a
        # si giudica solo a pista libera, dopo il via, fuori dai box, in gara
        punto = int((c.get("lapDistance") or 0.0) // PASSO_M)
        libera = (s.via_t is not None and t > s.via_t and stato == 2 and not box and s.sc == 0
                  and s.box_t.get(i, -1e9) < t - 1.0)
        if not libera:
            return
        guaio = False
        vt = s.vel_tip[punto]
        if len(vt) >= MIN_TIPICHE and v < FERMO * _mediana(vt):
            if s.nei_guai(i, t - 1.0, t) or max(x[1] for x in rc) >= v + CALO:
                guaio = True
        tt = s.tratto_tip[punto]
        pulito = tratto is not None and t_a >= s.via_t and s.sc_t < t_a and s.box_t.get(i, -1e9) < t_a
        if pulito and len(tt) >= MIN_TIPICHE and tratto - _mediana(tt) > PERSO:
            guaio = True
        if guaio:
            g = s.guai[i]
            if g and t - g[-1][1] <= 1.0:
                g[-1][1] = t
            else:
                g.append([t, t])
        elif not s.nei_guai(i, t - FINESTRA_GUAIO, t):
            vt.append(v)
            if pulito:
                tt.append(tratto)

    def _coppia(self, s, k, t, pos, cars):
        a, b = k
        if not pos[a] or not pos[b]:
            return
        primo = a if pos[a] < pos[b] else b
        if k not in s.davanti:
            s.davanti[k] = primo
            return
        if primo == s.davanti[k]:
            s.in_corso.pop(k, None)
            return
        if k not in s.in_corso:
            # fotografia dell'istante t0
            B = b if primo == a else a
            s.in_corso[k] = {"t0": t, "A": primo, "B": B, "giro": s.giro.get(primo, 0), "sc": s.sc,
                             "stato_A": cars[primo].get("resultStatus") or 0,
                             "stato_B": cars[B].get("resultStatus") or 0,
                             "ia_A": bool(s.ai[primo]) if len(s.ai) > primo else False,
                             "vA": s.vel.get(primo), "vB": s.vel.get(B)}
            return
        sp = s.in_corso[k]
        if t - sp["t0"] >= TENUTA:
            del s.in_corso[k]
            s.davanti[k] = primo
            s.scambi[k].append(sp["t0"])
            s.da_decidere.append((sp["t0"] + BOX_DOPO, sp))

    def _decidi(self, s, sp):
        t0, A, B = sp["t0"], sp["A"], sp["B"]
        vA, vB = sp["vA"], sp["vB"]
        if sp["sc"] in (1, 2, 3):
            motivo = {1: "safety car", 2: "virtual safety car", 3: "giro di formazione"}[sp["sc"]]
        elif s.box_t.get(A, -1e9) >= t0 - FINESTRA_BOX or s.box_t.get(B, -1e9) >= t0 - FINESTRA_BOX:
            motivo = "box"
        elif sp["stato_B"] != 2 or sp["stato_A"] != 2:
            motivo = "ritiro" if sp["stato_B"] in (4, 5, 6, 7) else "fuori gara"
        elif s.nei_guai(B, t0 - FINESTRA_GUAIO, t0 + DOPO_GUAIO):
            motivo = "incidente"
        elif vA is not None and vB is not None and vB > 10.0 and vA < LENTO_A * vB:
            motivo = "ricalcolo del gioco"
        elif sp["ia_A"] and not IA_CONTANO and not os.path.isfile(_FILE_PROVA_IA):   # 18/12: IA_CONTANO (Fede) = le IA contano sempre
            motivo = "IA"
        else:
            motivo = None
        r = {"t": round(t0, 2), "giro": sp["giro"], "A": A, "B": B,
             "valido": motivo is None, "motivo": motivo,
             "vA": None if vA is None else round(vA * 3.6),
             "vB": None if vB is None else round(vB * 3.6)}
        s.decisi.append(r)
        if motivo is None and self.al_traguardo:
            r["valido"], r["motivo"] = False, "in attesa del traguardo"
            s.attesa.append((t0, r))
            self._traguardo(s)

    def _traguardo(self, s, fine=False):
        """Sorpassi buoni in attesa: A è ancora davanti a B quando passa sul traguardo, e la coppia non si
        è più scambiata dopo il sorpasso? Allora conta. A fine sessione, chi non ha più passato il
        traguardo (ritirato, sessione interrotta) si giudica sull'ultima posizione vista."""
        resta = []
        for (t0, r) in s.attesa:
            A, B = r["A"], r["B"]
            lin = s.linea[A].get(r["giro"])
            if lin is None and not fine:
                resta.append((t0, r))
                continue
            tl, pos = lin if lin else (float("inf"), s.prec or ())
            k = (A, B) if A < B else (B, A)
            ancora = any(t0 < x < tl for x in s.scambi[k])
            davanti = len(pos) > max(A, B) and pos[A] and pos[B] and pos[A] < pos[B]
            prima = (s.linea[A].get(r["giro"] - 1) or (None, None))[1] if r["giro"] > 1 else s.griglia
            gia = (prima is not None and len(prima) > max(A, B) and prima[A] and prima[B]
                   and prima[A] < prima[B])
            if B in s.ritirate:
                r["motivo"] = "ritiro"
            elif ancora or not davanti:
                r["motivo"] = "restituito prima del traguardo"
            elif gia:
                r["motivo"] = "posizione ripresa nello stesso giro"
            elif lin is None:
                r["motivo"] = "non ha più passato il traguardo"
            else:
                r["valido"], r["motivo"] = True, None
        s.attesa = resta

    # ── uscita ───────────────────────────────────────────────────────
    def chiudi(self, uid):
        """Fine sessione: decide anche gli scambi ancora in attesa della finestra box."""
        s = self.sessioni.get(str(uid))
        if not s:
            return
        for (_, sp) in s.da_decidere:
            self._decidi(s, sp)
        s.da_decidere = []
        self._traguardo(s, fine=True)

    def sorpassi(self, uid):
        s = self.sessioni.get(str(uid))
        return list(s.decisi) if s else []


def da_cattura(percorso):
    """Rifà i sorpassi di ogni gara di una cattura .bin (formato del motore: <dI + pacchetto)."""
    import os, struct, sys
    sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")))
    from dhn_telemetry.udp.parser import UDPParser
    P = UDPParser(); FR = struct.Struct("<dI"); S = SorpassiInPista(tieni=0)
    with open(percorso, "rb") as fh:
        while True:
            h = fh.read(12)
            if len(h) < 12:
                break
            _, ln = FR.unpack(h); d = fh.read(ln)
            if len(d) < ln:
                break
            if d[6] not in (1, 2, 3, 4):
                continue
            name, pl = P.parse(d)
            if pl:
                S.on_packet(name, pl)
    out = {}
    for u, s in S.sessioni.items():
        if s.tipo in GARA:
            S.chiudi(u)
            out[u] = {"tipo": s.tipo, "sorpassi": S.sorpassi(u)}
    return out
