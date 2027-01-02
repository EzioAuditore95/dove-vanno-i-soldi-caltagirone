#!/usr/bin/env python3
"""Edifici delle scuole statali in città: certificati dichiarati ed età, dagli open
data del Ministero dell'Istruzione (Anagrafe dell'edilizia scolastica).
Scrive src/data/comune/edifici-scolastici.json: gli edifici della città uno per uno e,
per i Comuni di confronto e l'Italia, quanti edifici hanno i certificati.

Uso:  python3 -I scripts/estrai-scuole.py
Non servono librerie esterne. Scarica circa 15 MB. Prende da solo l'anno più recente.

Chi deve mantenere l'edificio dipende dal tipo di scuola (legge 23/1996, art. 3): il
Comune per infanzia, primaria e media, la Provincia o Città metropolitana per le
superiori. Il file non dice il proprietario: il ciclo si ricava dal codice della scuola.
"""
import csv
import hashlib
import io
import json
import re
import ssl
import sys
import time
import urllib.request
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "src" / "data" / "comune" / "edifici-scolastici.json"
CONFIG = json.loads((ROOT / "scripts" / "comune.config.json").read_text(encoding="utf-8"))
UA = {"User-Agent": "Mozilla/5.0 (compatible; dove-vanno-i-soldi-civico)"}
CATALOGO = "https://dati.istruzione.it/opendata/opendata/catalogo/elements1/"
AREA = CATALOGO + "?area=Edilizia%20Scolastica"
AREA_SCUOLE = CATALOGO + "?area=Scuole"
# Tipi di scuola nel codice meccanografico (terza e quarta lettera): infanzia, primaria, media, istituto comprensivo, centro per adulti.
PRIMO_CICLO = {"AA", "EE", "MM", "IC", "CT"}
VALORI = {"SI": "si", "NO": "no", "IN PARTE": "in-parte"}


def contesto_ssl():
    try:
        import certifi

        return ssl.create_default_context(cafile=certifi.where())
    except ImportError:
        return ssl.create_default_context()


def scarica(url: str) -> bytes:
    for tentativo in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=90, context=contesto_ssl()) as r:
                return r.read()
        except OSError:
            if tentativo == 2:
                raise
            time.sleep(3 * (tentativo + 1))
    raise AssertionError("irraggiungibile")


# ---------------------------------------------------------------- funzioni pure (provate nei test)
def file_piu_recente(pagina: str, nome: str) -> str:
    """Il file con la data più recente nel nome (ultime otto cifre)."""
    trovati = set(re.findall(rf'href="({nome}\d+\.csv)"', pagina))
    if not trovati:
        raise ValueError(f"Nessun file {nome} nel catalogo")
    return max(trovati, key=lambda f: f[-12:-4])


def righe(testo: bytes, colonne: list[str]) -> list[dict]:
    lettore = csv.DictReader(io.StringIO(testo.decode("utf-8-sig", "replace")))
    mancano = [c for c in colonne if c not in (lettore.fieldnames or [])]
    if mancano:
        raise ValueError(f"Colonne mancanti: {', '.join(mancano)}")
    return list(lettore)


def ciclo(codici: set[str]) -> str:
    """primo (infanzia, primaria, media), secondo (superiori) o misto, dai codici delle scuole nell'edificio."""
    primi = {c[2:4] in PRIMO_CICLO for c in codici}
    return "misto" if len(primi) == 2 else "primo" if primi == {True} else "secondo"


def valore(risposte: set[str]) -> str:
    """Ogni scuola risponde per l'edificio in cui sta: se le risposte sono diverse il dato è discorde."""
    if len(risposte) != 1:
        return "discorde" if risposte else "non-definito"
    return VALORI.get(next(iter(risposte)).strip().upper(), "non-definito")


def raggruppa(anagrafe: list[dict], sicurezza: list[dict]) -> dict[str, dict]:
    """Un edificio per codice, con le scuole che ospita e i certificati."""
    edifici: dict[str, dict] = {}
    for r in anagrafe:
        e = edifici.setdefault(r["CODICEEDIFICIO"], {"istat": r["CODICECOMUNE"], "via": r, "codici": set(), "agibilita": set(), "prevenzione": set()})
        e["codici"].add(r["CODICESCUOLA"])
    for r in sicurezza:
        e = edifici.get(r["CODICEEDIFICIO"])
        if e:
            e["agibilita"].add(r["CERTIFICATOSEGNALAZIONEAGIBILITA"])
            e["prevenzione"].add(r["CERTIFICATOPREVENZIONEINCENDI"])
    return {k: {**e, "ciclo": ciclo(e["codici"]), "agibilita": valore(e["agibilita"]), "prevenzione": valore(e["prevenzione"])} for k, e in edifici.items()}


def conta(edifici: list[dict]) -> dict:
    """Edifici di infanzia, primaria e media e quanti hanno i certificati."""
    primo = [e for e in edifici if e["ciclo"] == "primo"]
    return {"edifici": len(primo), "conAgibilita": sum(e["agibilita"] == "si" for e in primo), "conPrevenzioneIncendi": sum(e["prevenzione"] == "si" for e in primo)}


def main():
    sys.stdout.reconfigure(encoding="utf-8")  # la console di Windows non è UTF-8
    citta = CONFIG["citta"]
    pagina, pagina_scuole = scarica(AREA).decode("utf-8", "replace"), scarica(AREA_SCUOLE).decode("utf-8", "replace")
    nomi = [file_piu_recente(pagina, n) for n in ("EDIANAGRAFESTA", "EDICONSICUREZZASTA", "EDIETAORIGINESTA")]
    with ThreadPoolExecutor(3) as gruppo:
        dati = list(gruppo.map(lambda n: scarica(CATALOGO + n), nomi))
    anagrafe = righe(dati[0], ["ANNOSCOLASTICO", "CODICESCUOLA", "CODICEEDIFICIO", "CODICECOMUNE", "DENOMINAZIONEINDIRIZZO", "NUMEROCIVICO"])
    sicurezza = righe(dati[1], ["CODICEEDIFICIO", "CERTIFICATOSEGNALAZIONEAGIBILITA", "CERTIFICATOPREVENZIONEINCENDI"])
    eta = righe(dati[2], ["CODICEEDIFICIO", "PERIODOCOSTRUZIONE"])
    anni = {r["ANNOSCOLASTICO"] for r in anagrafe}
    if len(anni) != 1:
        raise SystemExit(f"Attesi i dati di un solo anno scolastico, trovati: {sorted(anni)}")
    anno = anni.pop()

    nome_scuole = file_piu_recente(pagina_scuole, f"SCUANAGRAFESTAT20{anno[2:]}")
    testo_scuole = scarica(CATALOGO + nome_scuole)
    scuole = {r["CODICESCUOLA"]: r for r in righe(testo_scuole, ["CODICESCUOLA", "DENOMINAZIONESCUOLA", "DENOMINAZIONEISTITUTORIFERIMENTO"])}

    edifici = raggruppa(anagrafe, sicurezza)
    periodi = defaultdict(set)
    for r in eta:
        periodi[r["CODICEEDIFICIO"]].add(r["PERIODOCOSTRUZIONE"])

    def scheda(codice: str, e: dict) -> dict:
        p = {x for x in periodi[codice] if x.strip().upper() != "NON DEFINITO" and x.strip("- ")}
        civico = e["via"]["NUMEROCIVICO"].replace(" ", "").upper()
        return {
            "codice": codice,
            "indirizzo": " ".join(f"{e['via']['DENOMINAZIONEINDIRIZZO']} {'' if civico == 'SNC' else civico}".split()),
            "ciclo": e["ciclo"],
            "scuole": [{"codice": c, "nome": scuole[c]["DENOMINAZIONESCUOLA"], "istituto": scuole[c]["DENOMINAZIONEISTITUTORIFERIMENTO"]} if c in scuole else {"codice": c, "nome": None, "istituto": None} for c in sorted(e["codici"])],
            "agibilita": e["agibilita"],
            "prevenzioneIncendi": e["prevenzione"],
            "costruzione": p.pop() if len(p) == 1 else None,
        }

    in_citta = [scheda(k, e) for k, e in sorted(edifici.items()) if e["istat"] == citta["istat"]]
    if not in_citta:
        raise SystemExit(f"Nessun edificio scolastico trovato per {citta['nome']}")
    payload = {
        "id": "edifici-scolastici",
        "titolo": "Edifici delle scuole statali",
        "fonte": {"ente": "Ministero dell'Istruzione e del Merito, Anagrafe dell'edilizia scolastica", "url": AREA, "licenza": "IODL 2.0", "periodo": f"anno scolastico 20{anno[2:4]}/{anno[4:]}"},
        "avvertenze": [
            "«No» vuol dire che il certificato non risulta nell'anagrafe: può mancare davvero o non essere stato registrato. Da solo non dice che l'edificio è pericoloso.",
            "I dati li inseriscono gli enti che hanno in carico gli edifici: la qualità cambia molto da un Comune all'altro e qualche sede può mancare.",
            "Il file non dice di chi è l'edificio. Lo dividiamo per tipo di scuola: per legge il Comune cura infanzia, primaria e media, la Provincia o Città metropolitana le superiori.",
        ],
        "estratto": {"repository": CATALOGO, "scaricato": datetime.now(timezone.utc).strftime("%Y-%m-%d"), "file": [{"url": CATALOGO + n, "sha256": hashlib.sha256(d).hexdigest()} for n, d in zip([*nomi, nome_scuole], [*dati, testo_scuole])]},
        "annoScolastico": f"20{anno[2:4]}/{anno[4:]}",
        "edifici": in_citta,
        "confronto": [{"nome": c["nome"], "istat": c["istat"], **conta([e for e in edifici.values() if e["istat"] == c["istat"]])} for c in [citta, *CONFIG["confronto"]]],
        "italia": conta(list(edifici.values())),
    }

    # Non riscrivere se cambia solo la data di scaricamento.
    if OUT.exists():
        prima = json.loads(OUT.read_text(encoding="utf-8"))
        confronta = lambda d: json.dumps({**d, "estratto": None, "generato": None}, sort_keys=True)  # noqa: E731
        if confronta(prima) == confronta(payload):
            print("= edifici-scolastici.json (invariato)")
            return
    payload["generato"] = datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"✓ edifici-scolastici.json (aggiornato): {len(in_citta)} edifici, {payload['annoScolastico']}")


if __name__ == "__main__":
    sys.exit(main())
