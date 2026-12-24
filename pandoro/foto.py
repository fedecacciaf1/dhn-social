"""Le due foto (pole e vincitore) per fai_grafiche.py.

Di suo usa l'auto della lega gia' ritagliata (img/auto/): la livrea e' la stessa per i quattro piloti, e non serve la replica.
Se si vuole l'auto di quella gara:
    py foto.py 2 vincitore                 tavola numerata delle inquadrature di quel pilota, in uscita_g2/foto/ (serve la replica)
    py fai_grafiche.py 2 --vincitore 12    il numero della tavola, o il secondo del video (7155.8): si apre la foto,
                                           si clicca attorno all'auto, Invio per finire. Il contorno resta salvato."""
import glob, json, mmap, os, struct, subprocess, sys
QUI = os.path.dirname(os.path.abspath(__file__)); R = os.path.abspath(os.path.join(QUI, *[".."] * 5))
FF = next((f for f in ("C:/Users/HP/AppData/Local/Microsoft/WinGet/Links/ffmpeg.exe",) if os.path.exists(f)), "ffmpeg")
SCARTO = 4.4          # telemetria -> video, misurato su gara 1 (velocita' a schermo e arrivo)
# l'auto di ogni lega, dalla diretta di gara 1: bordi (sinistra, destra, sopra, sotto) nel fotogramma 1920x1080
AUTO = {"CFS": (434, 1727, 475, 870), "VDA": (493, 1914, 474, 908), "PRL": (400, 1855, 473, 976), "LN": (480, 1916, 497, 991)}
DHN = {"pole": {"img": "auto/DHN_pole", "x0": -332, "y0": 85, "k": 0.87}, "vincitore": {"img": "auto/DHN_vincitore", "x0": -570, "y0": 140, "k": 0.87}}


class SenzaFoto(Exception): pass


def posa(img, bordi, sfondo):
    """Stessa posa delle foto approvate: auto larga 1030, centrata a 543, ruote a terra a 833."""
    s, d, _, b = bordi; k = min(1.25, 1030 / (d - s))
    return {"img": img, "x0": round(543 - (s + d) / 2 * k, 1), "y0": round(833 - b * k, 1), "k": round(k, 4), "sfondo": sfondo}


def prendi(q, D, I, dove, scelta=None, video=None, cattura=None):
    if scelta: return vera(q, D, I, dove, scelta, video)
    if (I.get("foto") or {}).get(q): return I["foto"][q]
    lega = D[q]["lega"]
    f = dict(DHN[q], sfondo=False) if lega == "DHN" else posa("auto/" + lega, AUTO[lega], False) if lega in AUTO else None
    if not f or not os.path.exists(os.path.join(QUI, "img", f["img"] + "_auto.png")): raise SenzaFoto("non c'è l'auto di %s in img/auto/" % lega)
    print("  foto       %s: l'auto di %s già pronta" % (q, lega)); return f


# ── la foto vera, a richiesta ───────────────────────────────────────────
def inquadrature(cattura, uid):
    """[(da, a, car_idx)] in secondi assoluti: quale auto seguiva la telecamera durante la gara `uid`."""
    H = struct.Struct("<dI"); out = []
    with open(cattura, "rb") as f:
        m = mmap.mmap(f.fileno(), 0, access=mmap.ACCESS_READ); n = len(m); p = 0
        while p + 12 <= n:
            ts, ln = H.unpack_from(m, p); a = p + 12; p = a + ln
            if ln < 46 or m[a + 6] != 1 or str(struct.unpack_from("<Q", m, a + 7)[0]) != str(uid): continue
            i = m[a + 45] if m[a + 44] else None          # isSpectating, spectatorCarIndex
            if out and out[-1][2] == i and ts - out[-1][1] < 3: out[-1][1] = ts
            else: out.append([ts, ts, i])
    return [x for x in out if x[2] is not None]


def trova_video(I, video):
    if video: return video
    if I.get("video"): return I["video"]
    v = [f for u in ("Fede Lavoro", "HP") for f in glob.glob("C:/Users/%s/Videos/DHN VOD/VOD_*%s*.mp4" % (u, I["data"].replace("-", "")))]
    if not v: raise SenzaFoto("non trovo la replica del %s in Video/DHN VOD: si indica con --video" % I["data"])
    return max(v, key=os.path.getsize)


def fotogramma(video, s, f, largo=None):
    r = subprocess.run([FF, "-y", "-v", "error", "-ss", "%.2f" % s, "-i", video, "-frames:v", "1"] + (["-vf", "scale=%d:-2" % largo] if largo else ["-vf", "scale=1920:1080"]) + [f], capture_output=True, text=True)
    if r.returncode or not os.path.exists(f): raise SenzaFoto("il secondo %.1f della replica non si legge: %s" % (s, r.stderr.strip()[-200:]))


def tavola(N, q, I, D, uid, dove, video=None, cattura=None, quante=24):
    from PIL import Image, ImageDraw, ImageFont
    video = trova_video(I, video); info = os.path.splitext(video)[0] + ".info.json"
    v0 = I.get("inizio_video") or (json.load(open(info, encoding="utf8")).get("timestamp") if os.path.exists(info) else None)
    if not v0: raise SenzaFoto("non so a che ora comincia la replica: manca %s (o \"inizio_video\" in gare.json). Si può sempre dare il secondo del video" % os.path.basename(info))
    idx = D[q]["car_idx"]; c = [cattura] if cattura else sorted(glob.glob(os.path.join(R, "dhn_telemetry", "catture", "*_%s_*.bin" % I["data"].replace("-", ""))), key=os.path.getsize)[::-1]
    if idx is None: raise SenzaFoto("%s non è nella classifica della gara: non so che auto seguire" % D[q]["nome"])
    if not c: raise SenzaFoto("non c'è la cattura del %s in dhn_telemetry/catture/: si indica con --cattura" % I["data"])
    tratti = next((t for t in (inquadrature(f, uid) for f in c) if t), None)
    if tratti is None: raise SenzaFoto("nelle catture del %s non c'è questa gara" % I["data"])
    tratti = [(a - v0 + SCARTO + 1, b - v0 + SCARTO - .5) for a, b, i in tratti if i == idx and b - a > 2.5]
    tot = sum(b - a for a, b in tratti)
    if not tot: raise SenzaFoto("la regia non ha mai inquadrato %s in gara" % D[q]["nome"])
    momenti = []; passo = tot / quante; resto = passo / 2
    for a, b in tratti:
        t = a + resto
        while t < b: momenti.append(round(t, 1)); t += passo
        resto = t - b
    cart = os.path.join(dove, "foto"); os.makedirs(cart, exist_ok=True); T = Image.new("RGB", (480 * 4, 270 * ((len(momenti) + 3) // 4))); d = ImageDraw.Draw(T); F = ImageFont.load_default(26)
    for i, s in enumerate(momenti):
        t = os.path.join(cart, "_t.jpg"); fotogramma(video, s, t, 480); x, y = i % 4 * 480, i // 4 * 270
        T.paste(Image.open(t).convert("RGB").resize((480, 270)), (x, y)); d.rectangle((x + 300, y + 232, x + 480, y + 270), fill="black"); d.text((x + 308, y + 236), "%d · %.1f" % (i + 1, s), fill="yellow", font=F); os.remove(t)
    T.save(os.path.join(cart, "TAVOLA_%s.jpg" % q), quality=88); json.dump(momenti, open(os.path.join(cart, "momenti_%s.json" % q), "w"))
    print("%d inquadrature di %s in %s" % (len(momenti), D[q]["nome"], os.path.join(cart, "TAVOLA_%s.jpg" % q)))


def contorno(im):
    """Finestra: click = punto, tasto destro = toglie l'ultimo, Invio = finito, Esc = lascia stare."""
    import tkinter as tk
    from PIL import ImageTk
    w = tk.Tk(); w.title("Clicca attorno all'auto. Tasto destro: toglie l'ultimo punto. Invio: finito. Esc: lascia stare."); z = min(1, (w.winfo_screenwidth() - 40) / 1920, (w.winfo_screenheight() - 120) / 1080)
    c = tk.Canvas(w, width=1920 * z, height=1080 * z); c.pack(); ph = ImageTk.PhotoImage(im.resize((int(1920 * z), int(1080 * z)))); c.create_image(0, 0, image=ph, anchor="nw"); P = []; esito = []
    def segna():
        c.delete("p")
        for x, y in P: c.create_oval(x * z - 3, y * z - 3, x * z + 3, y * z + 3, fill="magenta", tags="p")
        if len(P) > 1: c.create_line(*[v * z for p in P for v in p], fill="magenta", width=2, tags="p")
    c.bind("<Button-1>", lambda e: (P.append((e.x / z, e.y / z)), segna())); c.bind("<Button-3>", lambda e: (P and P.pop(), segna()))
    w.bind("<Return>", lambda e: (esito.append(1), w.destroy())); w.bind("<Escape>", lambda e: w.destroy()); w.mainloop()
    return P if esito and len(P) > 8 else None


def vera(q, D, I, dove, scelta, video):
    from PIL import Image, ImageDraw, ImageEnhance, ImageFilter
    cart = os.path.join(dove, "foto"); os.makedirs(cart, exist_ok=True); m = os.path.join(cart, "momenti_%s.json" % q)
    if scelta.isdigit() and int(scelta) < 100:
        if not os.path.exists(m): raise SenzaFoto("prima la tavola: py foto.py %d %s" % (D["gara"], q))
        t = json.load(open(m))
        if not 1 <= int(scelta) <= len(t): raise SenzaFoto("nella tavola le foto vanno da 1 a %d" % len(t))
        s = t[int(scelta) - 1]
    else: s = float(scelta.replace(",", "."))
    base = "g%d_%s_%d" % (D["gara"], q, round(s * 100)); f = os.path.join(cart, base + ".png"); fc = os.path.join(cart, base + ".json")
    if not os.path.exists(f): fotogramma(trova_video(I, video), s, f)
    im = Image.open(f).convert("RGB")
    if os.path.exists(fc): P = json.load(open(fc))
    else:
        P = contorno(im)
        if not P: raise SenzaFoto("contorno dell'auto non finito (%s)" % base)
        json.dump(P, open(fc, "w"))
    if sum(im.convert("L").resize((1, 1)).getdata()) < 90:       # le schiarite approvate, misurate su Las Vegas di notte; di giorno no
        im = im.point([min(255, int(((max(0, v - 14) / 241) ** 0.80) * 262)) for v in range(256)] * 3); im = ImageEnhance.Color(im).enhance(1.42)
    else: im = ImageEnhance.Color(im).enhance(1.15)
    im = ImageEnhance.Contrast(im).enhance(1.10).filter(ImageFilter.UnsharpMask(2.2, 70, 2)); im.save(os.path.join(QUI, "img", "auto", base + ".jpg"), quality=95)
    M = Image.new("L", (7680, 4320), 0); ImageDraw.Draw(M).polygon([(x * 4, y * 4) for x, y in P], fill=255); M = M.resize((1920, 1080), Image.LANCZOS).filter(ImageFilter.GaussianBlur(0.9))
    im = im.convert("RGBA"); im.putalpha(M); im.save(os.path.join(QUI, "img", "auto", base + "_auto.png"))
    x, y = [p[0] for p in P], [p[1] for p in P]; return posa("auto/" + base, (min(x), max(x), min(y), max(y)), True)


if __name__ == "__main__":
    import argparse
    sys.stdout.reconfigure(encoding="utf8", errors="replace")
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument("gara", type=int); a.add_argument("quale", choices=("pole", "vincitore")); a.add_argument("--video"); a.add_argument("--cattura"); a.add_argument("--gare", default="gare.json"); o = a.parse_args()
    import fai_grafiche as G
    I = G.leggi(o.gare).get(str(o.gara)); 
    try:
        if not I: raise SenzaFoto("la gara %d non è in %s" % (o.gara, o.gare))
        dove = os.path.join(QUI, "uscita_" + (I.get("uscita") or "g%d" % o.gara)); D = G.prepara(o.gara, I, set())
        tavola(o.gara, o.quale, I, D, G.leggi(G.trova_conto(o.gara, I))["session_uid"], dove, o.video, o.cattura)
    except (SenzaFoto, G.Manca) as e: print("\nMI FERMO: %s" % e); sys.exit(2)
