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
3. cerca oggetto, procedura e tipo di contratto dei CIG che i file mensili non
   descrivono (quelli della base) nei file annuali ANAC dei CIG (cig-AAAA), un mese
   alla volta e solo finché ne manca qualcuno;
4. cerca i CUP dei CIG del Comune nel dataset ANAC «cup» (solo quando ANAC lo
   ripubblica), per collegare gli appalti ai progetti PNRR e dei fondi europei;
5. unisce base e mesi in appalti.json: aggiunge le aggiudicazioni nuove, ricalcola
   fornitori, totali e periodo, aggiunge a ogni aggiudicazione oggetto, procedura,
   tipo di contratto e CUP, e aggiorna fonte, licenza e provenienza.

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
import time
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
# Come nella base: ANAC a volte lascia vuota la denominazione (ma non il codice fiscale).
SENZA_NOME = "Denominazione non disponibile nei dati ANAC"
LICENZA = "CC BY-SA 4.0"
# Modalità di realizzazione ANAC di un contratto che discende da una convenzione o da un accordo quadro.
DISCENDENTE = re.compile(r"ACCORDO QUADRO|CONVENZIONE", re.I)


def _contesto_ssl():
    try:
        import certifi

        return ssl.create_default_context(cafile=certifi.where())
    except ImportError:
        return ssl.create_default_context()


def scarica(url: str, dest: Path | None = None, tentativi: int = 4) -> bytes | None:
    """Scarica url (riprova se la connessione cade); con dest salva su file e restituisce None."""
    for i in range(tentativi):
        try:
            return _scarica(url, dest)
        except urllib.error.HTTPError:
            raise
        except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
            if i == tentativi - 1:
                raise
            print(f"  connessione caduta ({e}), riprovo tra {5 * 2 ** i} s", flush=True)
            time.sleep(5 * 2 ** i)
    return None


def _scarica(url: str, dest: Path | None) -> bytes | None:
    if dest is None:
        req = urllib.request.Request(url, headers=UA)
        with urllib.request.urlopen(req, timeout=600, context=_contesto_ssl()) as r:
            return r.read()
    # Se un tentativo precedente si è interrotto, riprende da dove era arrivato.
    tmp = dest.with_suffix(".part")
    gia = tmp.stat().st_size if tmp.exists() else 0
    req = urllib.request.Request(url, headers=dict(UA, **({"Range": f"bytes={gia}-"} if gia else {})))
    with urllib.request.urlopen(req, timeout=600, context=_contesto_ssl()) as r:
        modo = "ab" if gia and r.status == 206 else "wb"
        with open(tmp, modo) as f:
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


def dettaglio_cig(r: dict) -> dict:
    """Le colonne di una riga del dataset ANAC dei CIG che servono al sito."""
    return {
        "oggetto": re.sub(r"\s+", " ", (r.get("oggetto_lotto") or r.get("oggetto_gara") or "").strip()),
        "importoLottoCentesimi": euro_in_centesimi(r.get("importo_lotto")),
        "pubblicazione": (r.get("data_pubblicazione") or "")[:10] or None,
        "esito": (r.get("ESITO") or "").strip() or None,
        "procedura": re.sub(r"\s+", " ", (r.get("tipo_scelta_contraente") or "").strip()) or None,
        "contratto": (r.get("oggetto_principale_contratto") or "").strip() or None,
        "cpv": (r.get("descrizione_cpv") or "").strip() or None,
        "pnrr": (r.get("FLAG_PNRR_PNC") or "").strip() == "1",
        # Adesione a una convenzione o a un accordo quadro: ANAC dà il CIG «padre» e la
        # modalità di realizzazione (per esempio «contratto discendente da accordo quadro/convenzione»).
        "accordoQuadro": (r.get("cig_accordo_quadro") or "").strip() or None,
        "realizzazione": (r.get("modalita_realizzazione") or "").strip() or None,
    }


def numero(v: str):
    v = (v or "").strip()
    try:
        return int(float(v)) if v else None
    except ValueError:
        return None


def percentuale(v: str):
    v = (v or "").strip().replace(",", ".")
    try:
        return round(float(v), 3) if v else None
    except ValueError:
        return None


def dettaglio_aggiudicazione(r: dict) -> dict:
    """Le colonne di una riga del dataset ANAC delle aggiudicazioni che servono al sito."""
    return {
        "cig": r["cig"],
        "id": r["id_aggiudicazione"],
        "data": (r.get("data_aggiudicazione_definitiva") or "")[:10] or None,
        "esito": (r.get("esito") or "").strip(),
        "importoCentesimi": euro_in_centesimi(r.get("importo_aggiudicazione")),
        "criterio": (r.get("criterio_aggiudicazione") or "").strip() or None,
        "offerte": numero(r.get("numero_offerte_ammesse")),
        "offerenti": numero(r.get("num_imprese_offerenti")),
        "ribasso": percentuale(r.get("ribasso_aggiudicazione")),
    }


def del_comune(r: dict) -> bool:
    return CF in (r.get("cf_amministrazione_appaltante"), r.get("CF_SA_DELEGANTE"))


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
        if del_comune(r) and (r["cig"] not in cig or (r.get("flag_prevalente") or "").strip() == "1"):
            cig[r["cig"]] = dettaglio_cig(r)
    noti = cig_noti | set(cig)
    aggiudicazioni = []
    for r in righe_zip(percorsi["aggiudicazioni"]):
        if r["cig"] in noti:
            aggiudicazioni.append(dettaglio_aggiudicazione(r))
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


# ---------------------------------------------------------------- CIG della base e CUP


def rileggi_cig_mese(m: dict) -> None:
    """Mesi salvati prima che lo script tenesse tutte le colonne che servono (procedura,
    contratto, accordo quadro; offerte e ribasso): rilegge solo i file che mancano."""
    if not all("realizzazione" in v for v in m["cig"].values()):
        url = next(f["url"] for f in m["file"] if "/cig/" in f["url"])
        p = CACHE / url.rsplit("/", 1)[1]
        if not p.exists():
            print(f"↓ {p.name} (colonne nuove)", flush=True)
            scarica(url, p)
        cig = {}
        for r in righe_zip(p):
            if del_comune(r) and (r["cig"] not in cig or (r.get("flag_prevalente") or "").strip() == "1"):
                cig[r["cig"]] = dettaglio_cig(r)
        m["cig"] = cig
        print(f"✓ ANAC {m['mese']}: riletti {len(cig)} CIG del Comune", flush=True)
    if not all("criterio" in a for a in m["aggiudicazioni"]):
        url = next(f["url"] for f in m["file"] if "/aggiudicazioni/" in f["url"])
        p = CACHE / url.rsplit("/", 1)[1]
        if not p.exists():
            print(f"↓ {p.name} (colonne nuove)", flush=True)
            scarica(url, p)
        noti = {a["cig"] for a in m["aggiudicazioni"]}
        m["aggiudicazioni"] = [dettaglio_aggiudicazione(r) for r in righe_zip(p) if r["cig"] in noti]
        print(f"✓ ANAC {m['mese']}: rilette {len(m['aggiudicazioni'])} aggiudicazioni", flush=True)


def mesi_indietro(da: str, n: int) -> list[str]:
    """da = "AAAA-MM": i mesi da da a n mesi prima, dal più recente."""
    a, m = int(da[:4]), int(da[5:7])
    out = []
    for _ in range(n + 1):
        out.append(f"{a:04d}-{m:02d}")
        a, m = (a, m - 1) if m > 1 else (a - 1, 12)
    return out


def dettagli_noti(salvati: dict) -> dict[str, dict]:
    """Ultimo dettaglio noto di ogni CIG: file annuali, poi mesi (il più recente vince)."""
    noti = dict((salvati.get("storico") or {}).get("cig", {}))
    for m in salvati["mesi"]:
        noti.update(m["cig"])
    return noti


def completa_storico(salvati: dict, cig_servono: set[str], date: list[str], oggi: str) -> dict:
    """Legge i file annuali ANAC dei CIG, dal mese più recente all'indietro, finché
    trova procedura e oggetto di tutti i CIG che servono. Un mese già letto si rilegge
    solo se allora non era chiuso da almeno due mesi (ANAC lo completa nel tempo)."""
    storico = salvati.get("storico") or {"letti": {}, "cig": {}}
    # Mesi letti prima che lo script tenesse l'accordo quadro: si rileggono.
    vecchi = {v.get("pubblicazione", "")[:7] for v in storico["cig"].values() if "realizzazione" not in v}
    for mese in sorted(m for m in vecchi if m in storico["letti"]):
        del storico["letti"][mese]
    mancano = {c for c in cig_servono if "realizzazione" not in dettagli_noti(dict(salvati, storico=storico)).get(c, {})}
    if not mancano:
        return storico
    print(f"… {len(mancano)} CIG senza procedura: li cerco nei file annuali ANAC", flush=True)
    for mese in mesi_indietro(oggi[:7], 12 * (int(oggi[:4]) - int(min(date)[:4]) + 2)):
        if not mancano:
            break
        letto = storico["letti"].get(mese)
        chiuso = mesi_indietro(letto[:7], 2)[-1] > mese if letto else False
        if letto and chiuso:
            continue
        anno, m = mese.split("-")
        url = f"{BASE_URL}/cig-{anno}/filesystem/cig_csv_{anno}_{m}.zip"
        p = CACHE / f"cig_csv_{anno}_{m}.zip"
        try:
            if not p.exists():
                print(f"↓ {p.name}", flush=True)
                scarica(url, p)
        except urllib.error.HTTPError as e:
            if e.code == 404:  # mese non ancora pubblicato
                continue
            raise
        trovati = 0
        for r in righe_zip(p):
            if del_comune(r) and (r["cig"] not in storico["cig"] or (r.get("flag_prevalente") or "").strip() == "1"):
                storico["cig"][r["cig"]] = dettaglio_cig(r)
                trovati += 1
        storico["letti"][mese] = oggi
        mancano -= {c for c in mancano if "realizzazione" in storico["cig"].get(c, {})}
        print(f"✓ CIG {mese}: {trovati} righe del Comune, ne mancano {len(mancano)}", flush=True)
    if mancano:
        print(f"! {len(mancano)} CIG non trovati nei file annuali: {', '.join(sorted(mancano)[:10])}", flush=True)
    storico["letti"] = dict(sorted(storico["letti"].items()))
    storico["cig"] = dict(sorted(storico["cig"].items()))
    return storico


def aggiorna_cup(salvati: dict, cig_comune: set[str]) -> dict:
    """CUP dei CIG del Comune dal dataset ANAC «cup» (coppie CIG;CUP), riletto solo
    quando ANAC lo ripubblica o quando ci sono CIG nuovi."""
    vecchio = salvati.get("cup") or {}
    testo = scarica(f"{BASE_URL}/cup/filesystem/cup_csv_logCsv.csv").decode("utf-8-sig")
    versione = max(
        (r.get("ultimaModifica") or "").strip()
        for r in csv.DictReader(io.StringIO(testo), delimiter=";")
        if (r.get("nome_risorsa") or "").strip() == "cup_csv.csv"
    )
    if vecchio.get("versione") == versione and set(vecchio.get("cercati", [])) >= cig_comune:
        return vecchio
    p = CACHE / "cup_csv.zip"
    if p.exists() and vecchio.get("versione") != versione:
        p.unlink()
    if not p.exists():
        print("↓ cup_csv.zip", flush=True)
        scarica(f"{BASE_URL}/cup/filesystem/cup_csv.zip", p)
    cup: dict[str, set[str]] = {}
    for r in righe_zip(p):
        c = (r.get("CIG") or "").strip()
        if c in cig_comune and (u := (r.get("CUP") or "").strip()):
            cup.setdefault(c, set()).add(u)
    print(f"✓ CUP: {len(cup)} CIG del Comune hanno un CUP", flush=True)
    return {"versione": versione, "cercati": sorted(cig_comune), "cig": {c: sorted(v) for c, v in sorted(cup.items())}}


def enti_confronto() -> list[dict]:
    """Comune e Comuni di confronto con codice fiscale e popolazione, da siope.json."""
    siope = json.loads((DATI / "siope.json").read_text(encoding="utf-8"))
    a = siope["anni"][-1]
    return [{"nome": e["nome"], "codiceFiscale": e["codiceFiscale"], "popolazione": e.get("popolazione")} for e in [a["citta"], *a["confronto"]]]


def confronta_procedure(salvati: dict, oggi: str) -> dict | None:
    """Per l'ultimo anno completo: CIG pubblicati dal Comune e dai Comuni di confronto,
    quanti e per quale importo con affidamento diretto (codice ANAC 24). Si calcola una
    volta per anno: servono tutti e dodici i file annuali ANAC dei CIG."""
    anno = str(int(oggi[:4]) - 1)
    vecchio = salvati.get("confrontoProcedure")
    # Calcolato prima che lo script separasse le adesioni a convenzioni: si rifà.
    if vecchio and vecchio.get("anno") == anno and all("adesioni" in e for e in vecchio["enti"]):
        return vecchio
    enti = enti_confronto()
    per_cf = {e["codiceFiscale"]: dict(e, cig=0, diretti=0, importoCentesimi=0, importoDirettiCentesimi=0, adesioni=0, importoAdesioniCentesimi=0) for e in enti}
    visti: set[str] = set()
    for m in range(12, 0, -1):  # dal più recente: un CIG ripubblicato conta una volta sola
        url = f"{BASE_URL}/cig-{anno}/filesystem/cig_csv_{anno}_{m:02d}.zip"
        p = CACHE / f"cig_csv_{anno}_{m:02d}.zip"
        try:
            if not p.exists():
                print(f"↓ {p.name}", flush=True)
                scarica(url, p)
        except urllib.error.HTTPError as e:
            if e.code == 404:
                print(f"! {p.name} non ancora pubblicato: confronto delle procedure rimandato", flush=True)
                return vecchio
            raise
        for r in righe_zip(p):
            e = per_cf.get(r.get("cf_amministrazione_appaltante") or "")
            if e is None or r["cig"] in visti or (r.get("COD_MOTIVO_CANCELLAZIONE") or "").strip():
                continue
            visti.add(r["cig"])
            importo = euro_in_centesimi(r.get("importo_lotto")) or 0
            # Un contratto che discende da una convenzione o da un accordo quadro (per esempio
            # Consip) ha un CIG «padre»: la gara l'ha fatta chi ha stipulato l'accordo.
            adesione = bool((r.get("cig_accordo_quadro") or "").strip()) and bool(DISCENDENTE.search(r.get("modalita_realizzazione") or ""))
            diretto = (r.get("cod_tipo_scelta_contraente") or "").strip() == "24" and not adesione
            e["cig"] += 1
            e["importoCentesimi"] += importo
            if adesione:
                e["adesioni"] += 1
                e["importoAdesioniCentesimi"] += importo
            elif diretto:
                e["diretti"] += 1
                e["importoDirettiCentesimi"] += importo
    print(f"✓ Procedure {anno}: {sum(e['cig'] for e in per_cf.values())} CIG del Comune e dei Comuni di confronto", flush=True)
    return {"anno": anno, "enti": list(per_cf.values())}


# ---------------------------------------------------------------- unione con la base


CAMPI_DETTAGLIO = ("oggetto", "procedura", "contratto", "pnrr", "cup", "accordoQuadro")
CAMPI_GARA = ("criterio", "offerte", "offerenti", "ribasso")


def descrivi(a: dict, noti: dict[str, dict], cup_per_cig: dict[str, list[str]]) -> dict:
    """Aggiunge all'aggiudicazione oggetto, procedura, tipo di contratto, flag PNRR e CUP del suo CIG."""
    out = {k: v for k, v in a.items() if k not in CAMPI_DETTAGLIO}
    d = noti.get(a["cig"], {})
    if d.get("oggetto"):
        out["oggetto"] = d["oggetto"]
    if d.get("procedura"):
        out["procedura"] = d["procedura"]
    if d.get("contratto"):
        out["contratto"] = d["contratto"]
    if d.get("pnrr"):
        out["pnrr"] = True
    # Contratto che discende da una convenzione o da un accordo quadro (per esempio Consip):
    # la gara l'ha fatta chi ha stipulato l'accordo, il Comune fa solo l'ordine.
    if d.get("accordoQuadro") and DISCENDENTE.search(d.get("realizzazione") or ""):
        out["accordoQuadro"] = d["accordoQuadro"]
    if cup := cup_per_cig.get(a["cig"]):
        out["cup"] = cup
    return out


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
            nome = s["denominazione"] or SENZA_NOME
            soggetti.setdefault((s["cig"], s["id"]), {})[s["codiceFiscale"] or nome] = nome
            per_cig.setdefault(s["cig"], {})[s["codiceFiscale"] or nome] = nome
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
            **{k: a[k] for k in CAMPI_GARA if a.get(k) is not None},
        })
        gia.add((cig, a["data"]))

    tutte = sorted(awards + nuove, key=lambda a: (a["data"] or "", a["cig"]), reverse=True)
    noti, cup_per_cig = dettagli_noti(salvati), (salvati.get("cup") or {}).get("cig", {})
    tutte = [descrivi(a, noti, cup_per_cig) for a in tutte]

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
            # Senza denominazione non sappiamo se è lo stesso operatore: una riga per aggiudicazione, come nella base.
            f = per_nome.get(n) if n != SENZA_NOME else None
            if f is None:
                f = {"nome": n, "aggiudicazioni": 0, "importoAttribuitoCentesimi": 0, "posizionePerImporto": 0}
                fornitori.append(f)
                if n != SENZA_NOME:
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
    if cp := salvati.get("confrontoProcedure"):
        out["procedure"] = {
            "anno": cp["anno"],
            "nota": "CIG pubblicati nell'anno dal Comune e dai Comuni di confronto (file annuali ANAC dei CIG, esclusi i cancellati): "
            "quanti e per quale importo a base di gara con affidamento diretto, senza le adesioni a convenzioni e accordi quadro "
            "(CIG con un CIG «padre»), contate a parte.",
            "enti": cp["enti"],
        }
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
            "_nota": "Righe del Comune estratte dai file ANAC da scripts/estrai-appalti-anac.py: non modificare a mano.",
            "codiceFiscale": CF,
            "copiaCompleta": completo,
            "mesi": [mesi[m] for m in sorted(mesi) if m in validi],
            "storico": salvati.get("storico"),
            "cup": salvati.get("cup"),
            "confrontoProcedure": salvati.get("confrontoProcedure"),
        }
        MESI.parent.mkdir(parents=True, exist_ok=True)
        MESI.write_text(json.dumps(salvati, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        for m in salvati["mesi"]:
            rileggi_cig_mese(m)
        MESI.write_text(json.dumps(salvati, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        servono = {a["cig"] for a in unisci(base, salvati)[0]["aggiudicazioni"]}
        date = [a["data"] for a in base["aggiudicazioni"] if a.get("data")]
        oggi = datetime.now(timezone.utc).date().isoformat()
        salvati["storico"] = completa_storico(salvati, servono, date, oggi)
        salvati["cup"] = aggiorna_cup(salvati, servono | set(dettagli_noti(salvati)))
        salvati["confrontoProcedure"] = confronta_procedure(salvati, oggi)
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
