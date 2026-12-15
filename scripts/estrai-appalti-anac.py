#!/usr/bin/env python3
"""Appalti del Comune aggiudicati dopo l'ultima copia completa della banca dati
ANAC, dai file mensili «a differenza» pubblicati da ANAC (open data, CC BY-SA 4.0).

La base resta quella che scripts/estrai-dati.mjs scrive in appalti.json dalla
copia del progetto originale (file completi ANAC di gennaio 2026). Questo script:

1. legge l'elenco delle pubblicazioni ANAC (i file *_logCsv.csv, scaricabili anche
   da script; l'API del catalogo invece rifiuta le richieste automatiche);
2. per ogni mese pubblicato dopo l'ultima copia completa scarica i tre file CSV
   (cig, aggiudicazioni, aggiudicatari), tiene solo le righe del Comune e le salva
   in src/data/grezzi/anac-appalti.json. I mesi già estratti non si riscaricano:
   ogni mese pesa da 100 a 500 MB, il file salvato poche decine di KB;
3. unisce base e mesi in appalti.json: aggiunge le aggiudicazioni nuove, ricalcola
   fornitori, totali e periodo, e aggiorna fonte, licenza e provenienza.

Uso:  python3 -I scripts/estrai-appalti-anac.py
Se ANAC non risponde, unisce i mesi già salvati e termina con codice 3.
I file scaricati restano in .cache/anac/ finché non li cancelli.
"""
import csv
import hashlib
import io
import json
import re
import subprocess
import ssl
import sys
import urllib.error
import urllib.request
import zipfile
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / ".cache" / "anac"
DATI = ROOT / "src" / "data" / "comune"
OUT = DATI / "appalti.json"
# Fuori da src/data/comune: non è un dataset del sito, solo le righe grezze già estratte.
MESI = ROOT / "src" / "data" / "grezzi" / "anac-appalti.json"
CITTA = json.loads((ROOT / "scripts" / "comune.config.json").read_text(encoding="utf-8"))["citta"]
CF = CITTA["codiceFiscale"]
BASE_URL = "https://dati.anticorruzione.it/opendata/download/dataset"
DATASET = ("cig", "aggiudicazioni", "aggiudicatari")
UA = {"User-Agent": "Mozilla/5.0 (compatible; dove-vanno-i-soldi-civico)"}
ORIGINE = "ANAC, file mensile"
LICENZA = "CC BY-SA 4.0"


def _contesto_ssl():
    try:
        import certifi

        return ssl.create_default_context(cafile=certifi.where())
    except ImportError:
        return ssl.create_default_context()


def scarica(url: str, dest: Path | None = None) -> bytes | None:
    """Scarica url; con dest salva su file (a blocchi) e restituisce None."""
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=600, context=_contesto_ssl()) as r:
        if dest is None:
            return r.read()
        tmp = dest.with_suffix(".part")
        with open(tmp, "wb") as f:
            while blocco := r.read(1 << 20):
                f.write(blocco)
        tmp.replace(dest)
        return None


def sha256_file(p: Path) -> str:
    h = hashlib.sha256()
    with open(p, "rb") as f:
        while blocco := f.read(1 << 20):
            h.update(blocco)
    return h.hexdigest()


def righe_zip(p: Path):
    with zipfile.ZipFile(p) as z:
        nome = next(n for n in z.namelist() if n.lower().endswith(".csv"))
        with z.open(nome) as f:
            yield from csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig", newline=""), delimiter=";")


def euro_in_centesimi(v: str):
    v = (v or "").strip()
    if not v:
        return None
    try:
        return round(float(v) * 100)
    except ValueError:
        return None


# ---------------------------------------------------------------- elenco pubblicazioni


def pubblicazioni(dataset: str, testo: str):
    """Dal log ANAC: (data dell'ultima copia completa, {AAAAMMGG: ultimaModifica}) dei CSV mensili."""
    completo = ""
    mesi: dict[str, str] = {}
    for r in csv.DictReader(io.StringIO(testo), delimiter=";"):
        nome, modifica = (r.get("nome_risorsa") or "").strip(), (r.get("ultimaModifica") or "").strip()
        if (r.get("formato") or "").strip() != "csv" or not modifica:
            continue
        if nome == f"{dataset}_csv.csv":
            completo = max(completo, modifica[:10])
        elif m := re.fullmatch(rf"(\d{{8}})-{re.escape(dataset)}_csv\.csv", nome):
            mesi[m.group(1)] = max(mesi.get(m.group(1), ""), modifica)
    return completo, mesi


def mesi_da_estrarre(logs: dict[str, str]):
    """Mesi pubblicati per tutti e tre i dataset dopo l'ultima copia completa di aggiudicazioni e aggiudicatari."""
    completi, mesi = [], []
    for d in DATASET:
        c, m = pubblicazioni(d, logs[d])
        if d != "cig":
            completi.append(c)
        mesi.append(m)
    soglia = max(completi).replace("-", "") if all(completi) else ""
    comuni = sorted(set(mesi[0]) & set(mesi[1]) & set(mesi[2]))
    return [(m, {d: mesi[i][m] for i, d in enumerate(DATASET)}) for m in comuni if m > soglia], max(completi)


# ---------------------------------------------------------------- estrazione di un mese


def estrai_mese(mese: str, versioni: dict[str, str], cig_noti: set[str]):
    """Righe del Comune nei tre file del mese. cig_noti: CIG del Comune già conosciuti."""
    file, percorsi = [], {}
    for d in DATASET:
        url = f"{BASE_URL}/{d}/filesystem/{mese}-{d}_csv.zip"
        p = CACHE / f"{mese}-{d}_csv.zip"
        if not p.exists():
            print(f"↓ {p.name}", flush=True)
            scarica(url, p)
        percorsi[d] = p
        file.append({"url": url, "sha256": sha256_file(p), "ultimaModifica": versioni[d]})

    cig = {}
    for r in righe_zip(percorsi["cig"]):
        if CF in (r.get("cf_amministrazione_appaltante"), r.get("CF_SA_DELEGANTE")):
            cig[r["cig"]] = {
                "oggetto": (r.get("oggetto_lotto") or r.get("oggetto_gara") or "").strip(),
                "importoLottoCentesimi": euro_in_centesimi(r.get("importo_lotto")),
                "pubblicazione": (r.get("data_pubblicazione") or "")[:10] or None,
                "esito": (r.get("ESITO") or "").strip() or None,
            }
    noti = cig_noti | set(cig)
    aggiudicazioni = []
    for r in righe_zip(percorsi["aggiudicazioni"]):
        if r["cig"] in noti:
            aggiudicazioni.append({
                "cig": r["cig"],
                "id": r["id_aggiudicazione"],
                "data": (r.get("data_aggiudicazione_definitiva") or "")[:10] or None,
                "esito": (r.get("esito") or "").strip(),
                "importoCentesimi": euro_in_centesimi(r.get("importo_aggiudicazione")),
            })
    aggiudicatari = []
    for r in righe_zip(percorsi["aggiudicatari"]):
        if r["cig"] in noti:
            aggiudicatari.append({
                "cig": r["cig"],
                "id": r["id_aggiudicazione"],
                "codiceFiscale": (r.get("codice_fiscale") or "").strip(),
                "denominazione": re.sub(r"\s+", " ", (r.get("denominazione") or "").strip().upper()),
                "ruolo": (r.get("ruolo") or "").strip(),
            })
    print(f"✓ ANAC {mese}: {len(cig)} CIG del Comune, {len(aggiudicazioni)} aggiudicazioni, {len(aggiudicatari)} aggiudicatari", flush=True)
    return {"mese": mese, "file": file, "cig": cig, "aggiudicazioni": aggiudicazioni, "aggiudicatari": aggiudicatari}


# ---------------------------------------------------------------- unione con la base


def unisci(base: dict, salvati: dict) -> dict:
    """Base di appalti.json (senza le aggiunte precedenti) + aggiudicazioni dei mesi ANAC.

    Se appalti.json è già stato unito (lo script gira due volte senza estrai-dati.mjs),
    riepilogo e fornitori della base sono quelli salvati in "base", non quelli già sommati.
    """
    if "base" in base:
        base = dict(base, **base["base"])
    awards = [a for a in base["aggiudicazioni"] if a.get("origine") != ORIGINE]
    date_base = sorted(a["data"] for a in awards if a.get("data"))
    inizio = date_base[0] if date_base else "0000-00-00"
    gia = {(a["cig"], a["data"]) for a in awards}

    # Ultima versione di ogni aggiudicazione (i mesi sono in ordine: l'ultimo vince).
    ultime: dict[tuple[str, str], dict] = {}
    soggetti: dict[tuple[str, str], dict[str, str]] = {}
    per_cig: dict[str, dict[str, str]] = {}
    for m in salvati["mesi"]:
        for a in m["aggiudicazioni"]:
            ultime[(a["cig"], a["id"])] = a
        for s in m["aggiudicatari"]:
            soggetti.setdefault((s["cig"], s["id"]), {})[s["codiceFiscale"] or s["denominazione"]] = s["denominazione"]
            per_cig.setdefault(s["cig"], {})[s["codiceFiscale"] or s["denominazione"]] = s["denominazione"]
    aggiudicazioni_per_cig: dict[str, int] = {}
    for cig, _ in ultime:
        aggiudicazioni_per_cig[cig] = aggiudicazioni_per_cig.get(cig, 0) + 1

    nuove = []
    for (cig, id_), a in sorted(ultime.items()):
        if a["esito"] != "AGGIUDICATA" or not a["data"] or a["data"] < inizio or not (a["importoCentesimi"] or 0) > 0:
            continue
        if (cig, a["data"]) in gia:
            continue
        # Negli affidamenti diretti ANAC dà all'aggiudicazione un id negativo e agli
        # aggiudicatari l'id -1: se l'id non combacia e il CIG ha una sola
        # aggiudicazione, gli aggiudicatari del CIG sono i suoi.
        trovati = soggetti.get((cig, id_)) or (per_cig.get(cig, {}) if aggiudicazioni_per_cig[cig] == 1 else {})
        nomi = sorted(set(trovati.values()))
        nuove.append({
            "cig": cig,
            "data": a["data"],
            "importoCentesimi": a["importoCentesimi"],
            "attribuzione": "single-operator" if len(nomi) == 1 else ("multi-operator" if nomi else "unresolved"),
            "fornitori": nomi or ["Non identificato"],
            "origine": ORIGINE,
        })
        gia.add((cig, a["data"]))

    tutte = sorted(awards + nuove, key=lambda a: (a["data"] or "", a["cig"]), reverse=True)

    # Fornitori: quelli della base restano com'erano (la base li distingue per codice
    # fiscale, qui abbiamo il nome); le aggiudicazioni nuove si sommano per nome.
    fornitori = [dict(f) for f in base["fornitori"]]
    per_nome = {}
    for f in fornitori:
        per_nome.setdefault(f["nome"], f)
    nuovi_nomi = 0
    for a in nuove:
        for n in a["fornitori"]:
            if n == "Non identificato":
                continue
            f = per_nome.get(n)
            if f is None:
                f = {"nome": n, "aggiudicazioni": 0, "importoAttribuitoCentesimi": 0, "posizionePerImporto": 0}
                fornitori.append(f)
                per_nome[n] = f
                nuovi_nomi += 1
            f["aggiudicazioni"] += 1
            if a["attribuzione"] == "single-operator":
                f["importoAttribuitoCentesimi"] += a["importoCentesimi"]
    fornitori.sort(key=lambda f: (-f["importoAttribuitoCentesimi"], f["nome"]))
    for i, f in enumerate(fornitori, 1):
        f["posizionePerImporto"] = i

    r = dict(base["riepilogo"])
    totale = sum(a["importoCentesimi"] for a in tutte)
    attribuito = sum(a["importoCentesimi"] for a in tutte if a["attribuzione"] == "single-operator")
    nuove_cig = {a["cig"] for a in nuove} - {a["cig"] for a in awards}
    r.update({
        "awardCount": len(tutte),
        "positiveAwardCount": len(tutte),
        "awardeeCount": int(base["riepilogo"]["awardeeCount"]) + nuovi_nomi,
        "awardValue": f"{totale / 100:.2f}",
        "attributedAwardValue": f"{attribuito / 100:.2f}",
        "unattributedAwardValue": f"{(totale - attribuito) / 100:.2f}",
        "singleOperatorAwards": sum(1 for a in tutte if a["attribuzione"] == "single-operator"),
        "multipartOrAmbiguousAwards": sum(1 for a in tutte if a["attribuzione"] != "single-operator"),
        "procedureCount": int(base["riepilogo"].get("procedureCount", 0)) + len(nuove_cig),
    })

    date = sorted(a["data"] for a in tutte if a["data"])
    ultimo_mese = salvati["mesi"][-1]["mese"] if salvati["mesi"] else None
    out = dict(base)
    out["fonte"] = dict(base["fonte"], licenza=LICENZA, periodo=f"Aggiudicazioni dal {date[0]} al {date[-1]}")
    avv = list(base["avvertenze"])
    if ultimo_mese:
        avv.append(
            f"Fino a gennaio 2026 dalla copia completa della banca dati ANAC; dopo, dai file mensili ANAC fino a quello del "
            f"{ultimo_mese[6:8]}/{ultimo_mese[4:6]}/{ultimo_mese[:4]}. ANAC pubblica gli aggiornamenti una volta al mese."
        )
    avv.append("I dati ANAC sono rilasciati con licenza CC BY-SA 4.0: chi li riusa da qui deve citare ANAC e mantenere la stessa licenza.")
    out["avvertenze"] = avv
    estr = dict(base["estratto"])
    estr["file"] = list(base["estratto"]["file"])
    for m in salvati["mesi"]:
        estr["file"] += [{"url": f["url"], "sha256": f["sha256"]} for f in m["file"]]
    out["estratto"] = estr
    out["riepilogo"] = r
    out["fornitori"] = fornitori
    out["base"] = {"riepilogo": base["riepilogo"], "fornitori": base["fornitori"], "fonte": base["fonte"], "avvertenze": base["avvertenze"], "estratto": base["estratto"]}
    out["aggiudicazioni"] = tutte
    out["generato"] = datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")
    return out, len(nuove)


def main():
    sys.stdout.reconfigure(encoding="utf-8")  # la console di Windows non è UTF-8
    CACHE.mkdir(parents=True, exist_ok=True)
    base = json.loads(OUT.read_text(encoding="utf-8"))
    salvati = json.loads(MESI.read_text(encoding="utf-8")) if MESI.exists() else {"mesi": []}
    if salvati.get("codiceFiscale") not in (None, CF):
        print("Le righe ANAC salvate sono di un altro Comune: le riestraggo.", flush=True)
        salvati = {"mesi": []}
    gia = {m["mese"]: {f["url"].rsplit("/", 1)[1].split("-", 1)[1].split("_")[0]: f["ultimaModifica"] for f in m["file"]} for m in salvati["mesi"]}

    errore = None
    try:
        logs = {d: scarica(f"{BASE_URL}/{d}/filesystem/{d}_csv_logCsv.csv").decode("utf-8-sig") for d in DATASET}
        da_fare, completo = mesi_da_estrarre(logs)
        cig_noti = {a["cig"] for a in base["aggiudicazioni"]}
        for m in salvati["mesi"]:
            cig_noti |= set(m["cig"])
        mesi = {m["mese"]: m for m in salvati["mesi"]}
        for mese, versioni in da_fare:
            if gia.get(mese) == versioni:
                continue
            mesi[mese] = estrai_mese(mese, versioni, cig_noti)
            cig_noti |= set(mesi[mese]["cig"])
        validi = {m for m, _ in da_fare}
        salvati = {
            "_nota": "Righe del Comune estratte dai file mensili ANAC da scripts/estrai-appalti-anac.py: non modificare a mano.",
            "codiceFiscale": CF,
            "copiaCompleta": completo,
            "mesi": [mesi[m] for m in sorted(mesi) if m in validi],
        }
        MESI.parent.mkdir(parents=True, exist_ok=True)
        MESI.write_text(json.dumps(salvati, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    except (urllib.error.URLError, TimeoutError, OSError, zipfile.BadZipFile) as e:
        errore = e
        print(f"ANAC non raggiungibile ({e}): uso i mesi già salvati.", flush=True)

    out, n = unisci(base, salvati)
    # Se rispetto all'ultimo commit cambia solo la data di generazione, il file resta identico.
    try:
        prima = json.loads(subprocess.run(["git", "show", "HEAD:src/data/comune/appalti.json"], cwd=ROOT, capture_output=True, check=True).stdout)
        senza_data = lambda d: json.dumps({k: v for k, v in d.items() if k != "generato"}, ensure_ascii=False, sort_keys=True)
        if senza_data(out) == senza_data(prima):
            out["generato"] = prima.get("generato")
    except (OSError, subprocess.CalledProcessError, json.JSONDecodeError):
        pass
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"✓ appalti.json: {n} aggiudicazioni dai file mensili ANAC, {out['riepilogo']['awardCount']} in tutto ({out['fonte']['periodo']})")
    if errore:
        sys.exit(3)


if __name__ == "__main__":
    main()
