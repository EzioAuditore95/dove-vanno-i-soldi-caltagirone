#!/usr/bin/env python3
"""Rifiuti urbani: produzione, raccolta differenziata e costi di gestione per
abitante dal Catasto nazionale rifiuti di ISPRA, per la città e per i Comuni di
confronto, ultimi tre anni pubblicati. Scrive src/data/caltagirone/rifiuti.json.

Uso:  python3 -I scripts/estrai-rifiuti.py
I CSV di ISPRA (circa 4 MB per anno) restano in .cache/ispra/. Non servono
librerie esterne.
"""
import csv
import hashlib
import io
import json
import ssl
import sys
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / ".cache" / "ispra"
OUT = ROOT / "src" / "data" / "caltagirone" / "rifiuti.json"
CONFIG = json.loads((ROOT / "scripts" / "comune.config.json").read_text(encoding="utf-8"))
BASE = "https://www.catasto-rifiuti.isprambiente.it"
UA = {"User-Agent": "Mozilla/5.0 (compatible; dove-vanno-i-soldi-civico)"}
ANNI = 3

# Voci di costo del metodo ISPRA (euro per abitante all'anno).
COSTI = {
    "CRTab": "Raccolta e trasporto dell'indifferenziato",
    "CTSab": "Trattamento e smaltimento dell'indifferenziato",
    "CRDab": "Raccolta differenziata",
    "CTRab": "Trattamento e riciclo del differenziato",
    "CSLab": "Spazzamento e lavaggio delle strade",
    "CCab": "Costi comuni (amministrazione, riscossione)",
    "CKab": "Costi d'uso del capitale",
    "Altri costi": "Altri costi",
}


def url_produzione(anno: int) -> str:
    return f"{BASE}/get/getDettaglioComunale.csv.php?&aa={anno}"


def url_costi(anno: int) -> str:
    return f"{BASE}/costi/getCostiComunaleproc.csv.php?costicomuneproc&aa={anno}&regid=1&regid2=Italia&reg1=Italia&p=1"


def contesto_ssl():
    try:
        import certifi

        return ssl.create_default_context(cafile=certifi.where())
    except ImportError:
        return ssl.create_default_context()


def scarica(url: str, nome: str) -> Path | None:
    """Scarica sempre (i file sono piccoli e senza data); None se l'anno non c'è ancora."""
    CACHE.mkdir(parents=True, exist_ok=True)
    dest = CACHE / nome
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=300, context=contesto_ssl()) as r:
            corpo = r.read()
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return None
        raise
    # Per un anno non pubblicato ISPRA risponde con un CSV senza righe di dati.
    if corpo.count(b"\n") < 10:
        return None
    dest.write_bytes(corpo)
    return dest


def sha256(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


def numero(s: str) -> float | None:
    """"1.412,641" → 1412.641; "64,79%" → 64.79; "-" o vuoto → None."""
    s = s.strip().rstrip("%").strip()
    if s in ("", "-"):
        return None
    return float(s.replace(".", "").replace(",", "."))


def righe(p: Path):
    """Righe di dati: la prima colonna è il codice ISTAT a 8 cifre (regione + comune)."""
    testo = p.read_text(encoding="utf-8-sig", errors="replace")
    intestazione = None
    for r in csv.reader(io.StringIO(testo), delimiter=";"):
        r = [c.strip() for c in r]
        if r and r[0] == "IstatComune":
            intestazione = r
            continue
        if intestazione and r and r[0].isdigit() and len(r[0]) == 8:
            yield dict(zip(intestazione, r))


def main():
    sys.stdout.reconfigure(encoding="utf-8")  # la console di Windows non è UTF-8
    citta = CONFIG["citta"]
    confronto = CONFIG["confronto"]
    nomi = {citta["istat"]: citta["nome"], **{c["istat"]: c["nome"] for c in confronto}}
    ordine = [citta["istat"], *[c["istat"] for c in confronto]]

    adesso = datetime.now(timezone.utc)
    anni, file_usati = [], []
    for anno in range(adesso.year - 1, adesso.year - 8, -1):
        if len(anni) == ANNI:
            break
        prod = scarica(url_produzione(anno), f"produzione.{anno}.csv")
        if prod is None:
            print(f"- ISPRA {anno}: non ancora pubblicato")
            continue
        costi = scarica(url_costi(anno), f"costi.{anno}.csv")
        file_usati += [{"url": url_produzione(anno), "sha256": sha256(prod)}]
        if costi:
            file_usati += [{"url": url_costi(anno), "sha256": sha256(costi)}]

        enti = {}
        for r in righe(prod):
            istat = r["IstatComune"][2:]
            if istat not in nomi or r.get("Dato riferito a", "Comune") != "Comune":
                continue
            pop = int(numero(r["Popolazione"]) or 0)
            ru = numero(r["Totale RU (t)"]) or 0
            rd = numero(r["Totale RD (t)"]) or 0
            enti[istat] = {
                "nome": nomi[istat],
                "istat": istat,
                "popolazione": pop,
                "totaleTonnellate": ru,
                "differenziataTonnellate": rd,
                "differenziataPercentuale": numero(r["Percentuale RD (%)"]),
                "kgAbitante": round(ru * 1000 / pop, 1) if pop else None,
                "costoAbitante": None,
                "costi": None,
            }
        for r in righe(costi) if costi else []:
            istat = r["IstatComune"][2:]
            if istat in enti:
                enti[istat]["costoAbitante"] = numero(r["CTOTab"])
                enti[istat]["costi"] = {k: numero(r.get(k, "")) for k in COSTI}
        if citta["istat"] not in enti:
            sys.exit(f"ISPRA {anno}: {citta['nome']} non trovato")
        mancanti = [nomi[i] for i in ordine if i not in enti]
        if mancanti:
            print(f"  ISPRA {anno}: senza dati di produzione {', '.join(mancanti)}")
        anni.append({
            "anno": anno,
            "citta": enti[citta["istat"]],
            "confronto": [enti[i] for i in ordine[1:] if i in enti],
        })
        c = enti[citta["istat"]]
        print(f"✓ ISPRA {anno}: {citta['nome']} {c['differenziataPercentuale']}% differenziata, {c['kgAbitante']} kg/ab, costo {c['costoAbitante']} €/ab")

    if not anni:
        sys.exit("ISPRA: nessun anno disponibile")
    anni.sort(key=lambda a: a["anno"])

    payload = {
        "id": "rifiuti",
        "titolo": "Rifiuti: raccolta differenziata e costo del servizio",
        "fonte": {
            "ente": "ISPRA · Catasto nazionale rifiuti",
            "url": f"{BASE}/index.php?pg=downloadComune",
            "licenza": "CC BY 4.0",
            "periodo": ", ".join(str(a["anno"]) for a in anni),
        },
        "avvertenze": [
            "ISPRA pubblica i dati di un anno a fine dell'anno successivo: l'ultimo anno disponibile è sempre quello di due anni prima o dell'anno prima.",
            "L'obiettivo di legge per la raccolta differenziata è il 65% (art. 205 del D.Lgs. 152/2006).",
            "I costi vengono dai dati economici che i Comuni dichiarano a ISPRA (MUD e piani finanziari): non tutti i Comuni li comunicano ogni anno, e alcuni gestiscono il servizio insieme ad altri.",
            "Il costo per abitante non è la TARI pagata da una famiglia: la TARI copre il costo del servizio, ma si divide tra famiglie e attività secondo superficie e componenti.",
        ],
        "vociCosto": COSTI,
        "obiettivoDifferenziata": 65,
        "estratto": {"repository": BASE, "scaricato": adesso.date().isoformat(), "file": file_usati},
        "generato": adesso.isoformat(),
        "anni": anni,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    if OUT.exists():
        prima = json.loads(OUT.read_text(encoding="utf-8"))
        uguale = lambda d: json.dumps({k: v for k, v in d.items() if k not in ("generato", "estratto")}, sort_keys=True)
        if uguale(prima) == uguale(payload):
            print("= rifiuti.json (invariato)")
            return
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("✓ rifiuti.json (aggiornato)")


if __name__ == "__main__":
    main()
