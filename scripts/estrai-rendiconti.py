#!/usr/bin/env python3
"""Rendiconti dei Comuni da OpenBDAP (Ragioneria Generale dello Stato), per la
città e per i Comuni di confronto, ultimi tre anni pubblicati:
- riscossione: quanto il Comune incassa nell'anno di ciò che accerta di IMU,
  TARI e multe (con i totali della regione e dell'Italia);
- settori: spesa impegnata per missione e programma, corrente e per investimenti.
Scrive src/data/comune/rendiconti.json.

Uso:  python3 -I scripts/estrai-rendiconti.py [--forza]
Ogni anno è uno zip di circa 350 MB: il server accetta richieste parziali, quindi
si leggono solo i due file che servono (circa 40 MB per anno), e solo se la loro
impronta CRC è diversa da quella dell'ultima estrazione. Non servono librerie esterne.
"""
import csv
import hashlib
import io
import json
import re
import ssl
import sys
import time
import urllib.error
import urllib.request
import zipfile
from collections import defaultdict
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "src" / "data" / "comune" / "rendiconti.json"
CONFIG = json.loads((ROOT / "scripts" / "comune.config.json").read_text(encoding="utf-8"))
BASE = "https://openbdap.rgs.mef.gov.it"
UA = {"User-Agent": "Mozilla/5.0 (compatible; dove-vanno-i-soldi-civico)"}
ANNI = 3

ENTRATE = "Allegato d Entrate per Categorie Enti Locali.csv"
SPESE = "Rendiconto SDB Spese.csv"
COMUNE = "ELCOMU"  # tipologia di ente: i Comuni

# Titolo, tipologia e categoria del piano dei conti. La TARI ha due categorie: ogni Comune usa l'una o l'altra.
VOCI = {
    ("01", "0101", "06"): "imu",
    ("01", "0101", "51"): "tari",
    ("01", "0101", "61"): "tari",
    ("03", "0200", "01"): "multe",
    ("03", "0200", "02"): "multe",
    ("03", "0200", "03"): "multe",
    ("03", "0200", "04"): "multe",
}
NOMI_VOCI = {"imu": "IMU", "tari": "TARI", "multe": "Multe e sanzioni"}
# Missioni che non sono un settore: accantonamenti, rate dei prestiti, anticipazioni di cassa, soldi di passaggio.
FUORI_SETTORE = {"20", "50", "60", "99"}
TITOLI = {"01": "correnteCentesimi", "02": "investimentiCentesimi"}


def url_anno(anno: int) -> str:
    return f"{BASE}/Datasets_FET/Rendiconto/{anno}/{anno}_Rendiconto%20-%20Schemi%20di%20bilancio.zip"


def contesto_ssl():
    try:
        import certifi

        return ssl.create_default_context(cafile=certifi.where())
    except ImportError:
        return ssl.create_default_context()


class FileRemoto(io.RawIOBase):
    """Un file sul web letto a pezzi con l'intestazione Range, come se fosse aperto dal disco."""

    def __init__(self, url: str):
        self.url, self.pos, self.contesto = url, 0, contesto_ssl()
        _, self.dimensione = self._chiedi(0, 1)

    def _chiedi(self, da: int, a: int) -> tuple[bytes, int]:
        for tentativo in range(4):
            try:
                req = urllib.request.Request(self.url, headers={**UA, "Range": f"bytes={da}-{a}"})
                with urllib.request.urlopen(req, timeout=120, context=self.contesto) as r:
                    m = re.fullmatch(r"bytes \d+-\d+/(\d+)", r.headers.get("Content-Range", ""))
                    if r.status != 206 or not m:
                        raise ValueError("il server non ha risposto con una parte del file")
                    return r.read(), int(m[1])
            except urllib.error.HTTPError:
                raise
            except (urllib.error.URLError, TimeoutError, ConnectionError):
                if tentativo == 3:
                    raise
                time.sleep(5 * 2**tentativo)
        raise AssertionError

    def readable(self):
        return True

    def seekable(self):
        return True

    def tell(self):
        return self.pos

    def seek(self, offset, da=io.SEEK_SET):
        self.pos = {io.SEEK_SET: 0, io.SEEK_CUR: self.pos, io.SEEK_END: self.dimensione}[da] + offset
        return self.pos

    def readinto(self, buffer):
        if self.pos >= self.dimensione:
            return 0
        corpo, _ = self._chiedi(self.pos, min(self.pos + len(buffer), self.dimensione) - 1)
        buffer[: len(corpo)] = corpo
        self.pos += len(corpo)
        return len(corpo)


def apri_anno(anno: int) -> zipfile.ZipFile | None:
    """Lo zip dell'anno, o None se non è pubblicato (il server risponde con una pagina al posto del file)."""
    try:
        return zipfile.ZipFile(io.BufferedReader(FileRemoto(url_anno(anno)), 4 << 20))
    except (ValueError, zipfile.BadZipFile):
        return None
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return None
        raise


def membro(z: zipfile.ZipFile, fine: str) -> zipfile.ZipInfo:
    trovati = [i for i in z.infolist() if i.filename.endswith(fine)]
    if len(trovati) != 1:
        raise ValueError(f"atteso un file «{fine}», trovati {len(trovati)}")
    return trovati[0]


def righe(flusso, anno: int):
    """Righe dei Comuni come dizionari, con il codice ISTAT a 6 cifre in «istat»."""
    lettore = csv.reader(flusso, delimiter=";")
    testa = [c.strip() for c in next(lettore)]
    for r in lettore:
        if len(r) < 2 or r[1] != COMUNE:
            continue
        d = dict(zip(testa, r))
        if d["Esercizio Finanziario"] != str(anno):
            raise ValueError(f"{anno}: riga dell'esercizio {d['Esercizio Finanziario']}")
        d["istat"] = d["Codice Provincia"].zfill(3) + d["Codice Comune"].zfill(3)
        yield d


def centesimi(s: str) -> int:
    return int((Decimal(s.strip() or "0") * 100).to_integral_value())


def leggi_entrate(flusso, anno: int):
    """Per ogni Comune: regione e, per voce, [accertato, riscosso nell'anno, riscosso di anni precedenti]."""
    enti: dict[str, dict] = {}
    for d in righe(flusso, anno):
        e = enti.setdefault(d["istat"], {"regione": d["Codice Regione"].zfill(2), "voci": defaultdict(lambda: [0, 0, 0])})
        voce = VOCI.get((d["Codice Titolo Entrata Arconet"], d["Cod Tipologia Entrata Arconet"], d["Cod Categoria Entrata Arconet"]))
        if voce:
            for i, k in enumerate(("Accertamenti", "Riscossioni in C/Competenza", "Riscossioni in C/Residui")):
                e["voci"][voce][i] += centesimi(d[k])
    return enti


def riscossione(voci: dict) -> dict:
    """Le voci con un accertamento positivo: senza accertato la quota incassata non esiste."""
    return {
        v: {"accertatoCentesimi": voci[v][0], "riscossoCentesimi": voci[v][1], "arretratiCentesimi": voci[v][2]} if v in voci and voci[v][0] > 0 else None
        for v in NOMI_VOCI
    }


def aggrega(enti: list[dict]) -> dict:
    """Somma di più Comuni, voce per voce, solo dove c'è un accertato."""
    out = {}
    for v in NOMI_VOCI:
        celle = [e["voci"][v] for e in enti if v in e["voci"] and e["voci"][v][0] > 0]
        out[v] = {k: sum(c[i] for c in celle) for i, k in enumerate(("accertatoCentesimi", "riscossoCentesimi", "arretratiCentesimi"))}
    return {"comuni": len(enti), "riscossione": out}


def pulito(s: str) -> str:
    """Nomi delle missioni come li scrive la fonte, senza spazi doppi e con gli accenti ("attivita'" → "attività")."""
    s = re.sub(r"\s+", " ", s).replace(" ,", ",").strip()
    return re.sub(r"([aeiou])'(?=\s|$|,)", lambda m: {"a": "à", "e": "é", "i": "ì", "o": "ò", "u": "ù"}[m[1]], s)


def leggi_spese(flusso, anno: int, scelti: set[str]):
    """Impegni dei Comuni scelti: missione → corrente, investimenti, altro e programmi. Più i nomi delle missioni."""
    enti: dict[str, dict] = {}
    nomi: dict[str, str] = {}
    for d in righe(flusso, anno):
        if d["istat"] not in scelti:
            continue
        missioni = enti.setdefault(d["istat"], {})
        cod = d["Codice Missione Arconet"]
        nomi[cod] = pulito(d["Desc Missione Arconet"])
        importo = centesimi(d["Impegni"])
        if importo == 0:
            continue
        m = missioni.setdefault(cod, {"codice": cod, "impegniCentesimi": 0, "correnteCentesimi": 0, "investimentiCentesimi": 0, "programmi": {}})
        m["impegniCentesimi"] += importo
        titolo = TITOLI.get(d["Codice Titolo Spese Arconet"])
        if titolo:
            m[titolo] += importo
        p = m["programmi"].setdefault(d["Codice Programma Arconet"], {"codice": d["Codice Programma Arconet"], "nome": pulito(d["Desc Programma Arconet"]), "impegniCentesimi": 0})
        p["impegniCentesimi"] += importo
    for missioni in enti.values():
        for m in missioni.values():
            m["programmi"] = sorted(m["programmi"].values(), key=lambda p: p["codice"])
    return {i: sorted(ms.values(), key=lambda m: m["codice"]) for i, ms in enti.items()}, nomi


class ConImpronta(io.RawIOBase):
    """Passa i byte così come sono e ne calcola lo SHA-256."""

    def __init__(self, flusso):
        self.flusso, self.h = flusso, hashlib.sha256()

    def readable(self):
        return True

    def readinto(self, b):
        corpo = self.flusso.read(len(b))
        self.h.update(corpo)
        b[: len(corpo)] = corpo
        return len(corpo)


def leggi_membro(z: zipfile.ZipFile, info: zipfile.ZipInfo, funzione, *args):
    with z.open(info) as grezzo:
        f = ConImpronta(grezzo)
        dati = funzione(io.TextIOWrapper(io.BufferedReader(f, 1 << 20), encoding="latin-1", newline=""), *args)
        return dati, f.h.hexdigest()


def main():
    sys.stdout.reconfigure(encoding="utf-8")  # la console di Windows non è UTF-8
    citta, confronto = CONFIG["citta"], CONFIG["confronto"]
    nomi = {citta["istat"]: citta["nome"], **{c["istat"]: c["nome"] for c in confronto}}
    prima = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else None

    adesso = datetime.now(timezone.utc)
    archivi: dict[int, zipfile.ZipFile] = {}
    for anno in range(adesso.year, adesso.year - 8, -1):
        if len(archivi) == ANNI:
            break
        z = apri_anno(anno)
        if z:
            archivi[anno] = z
        else:
            print(f"- OpenBDAP {anno}: non pubblicato")
    if not archivi:
        sys.exit("OpenBDAP: nessun rendiconto disponibile")
    if prima and max(archivi) < max(a["anno"] for a in prima["anni"]):
        sys.exit("OpenBDAP: l'ultimo anno già estratto non è più disponibile, restano i dati precedenti")

    file = {a: (membro(z, ENTRATE), membro(z, SPESE)) for a, z in archivi.items()}
    crc = {f"{i.filename}:{i.CRC:08x}" for coppia in file.values() for i in coppia}
    if prima and "--forza" not in sys.argv:
        stessi_enti = [prima["citta"]["istat"], *[c["istat"] for c in prima["comuniConfronto"]]] == list(nomi)
        if stessi_enti and crc == {f"{f['nome']}:{f['crc32']}" for f in prima["estratto"]["file"]}:
            print("= rendiconti.json (i file di OpenBDAP non sono cambiati)")
            return

    anni, usati, missioni = [], [], {}
    for anno in sorted(archivi):
        entrate, sha_e = leggi_membro(archivi[anno], file[anno][0], leggi_entrate, anno)
        (spese, nomi_missioni), sha_s = leggi_membro(archivi[anno], file[anno][1], leggi_spese, anno, set(nomi))
        missioni.update(nomi_missioni)
        usati += [{"url": url_anno(anno), "nome": i.filename, "crc32": f"{i.CRC:08x}", "sha256": s} for i, s in zip(file[anno], (sha_e, sha_s))]
        if citta["istat"] not in entrate or citta["istat"] not in spese:
            print(f"  {anno}: {citta['nome']} non ha ancora il rendiconto in OpenBDAP, anno saltato")
            continue
        presenti = [i for i in nomi if i in entrate and i in spese]
        enti = [{"nome": nomi[i], "istat": i, "riscossione": riscossione(entrate[i]["voci"]), "missioni": spese[i]} for i in presenti]
        anni.append({
            "anno": anno,
            "citta": enti[0],
            "confronto": enti[1:],
            "senzaRendiconto": [n for i, n in nomi.items() if i not in presenti],
            "regione": {"nome": citta["regione"]["nome"], **aggrega([e for e in entrate.values() if e["regione"] == citta["regione"]["codice"]])},
            "italia": aggrega(list(entrate.values())),
        })
        print(f"✓ OpenBDAP {anno}: {len(entrate)} Comuni, confronto con {len(enti) - 1}, senza rendiconto {anni[-1]['senzaRendiconto']}")
    if not anni:
        sys.exit(f"OpenBDAP: nessun rendiconto di {citta['nome']}")

    payload = {
        "id": "rendiconti",
        "titolo": "Rendiconti: tributi e multe riscossi, spesa per settore",
        "fonte": {
            "ente": "MEF · Ragioneria Generale dello Stato (OpenBDAP, rendiconti degli enti locali)",
            "url": f"{BASE}/it/FET/Analizza",
            "licenza": "Nessuna licenza indicata accanto ai file: uso con citazione della fonte",
            "periodo": ", ".join(str(a["anno"]) for a in anni),
        },
        "avvertenze": [],
        "voci": NOMI_VOCI,
        "missioni": {k: v for k, v in sorted(missioni.items())},
        "fuoriSettore": sorted(FUORI_SETTORE),
        "citta": {"nome": citta["nome"], "istat": citta["istat"]},
        "comuniConfronto": [{"nome": c["nome"], "istat": c["istat"]} for c in confronto],
        "estratto": {"repository": BASE, "scaricato": adesso.date().isoformat(), "file": usati},
        "generato": adesso.isoformat(),
        "anni": anni,
    }
    payload["avvertenze"] = [
        "L'accertato è quello che il Comune ha diritto a incassare per l'anno. La quota incassata conta solo i soldi arrivati entro il 31 dicembre: una parte del resto arriva negli anni dopo, tra gli arretrati, che teniamo separati.",
        "I Comuni registrano l'accertato in modi diversi: chi iscrive solo quello che incassa risulta vicino al 100%. L'IMU è al netto della parte che lo Stato trattiene.",
        "La spesa per settore è quella impegnata, cioè decisa e vincolata nell'anno: non coincide con i pagamenti di cassa SIOPE delle altre sezioni.",
        "Restano fuori dai settori gli accantonamenti, le rate dei prestiti, le anticipazioni di cassa e i soldi di passaggio.",
        "Un Comune che non ha ancora trasmesso il rendiconto manca dal confronto di quell'anno.",
    ]
    if prima:
        senza_data = lambda d: json.dumps({k: v for k, v in d.items() if k not in ("generato", "estratto")}, sort_keys=True)
        if senza_data(prima) == senza_data(payload):
            payload["generato"] = prima["generato"]  # numeri uguali: cambia solo la provenienza
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("✓ rendiconti.json")


if __name__ == "__main__":
    main()
