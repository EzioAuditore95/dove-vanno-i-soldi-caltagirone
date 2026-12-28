#!/usr/bin/env python3
"""Da dove arrivano i soldi: incassi di cassa SIOPE per voce (piano dei conti
finanziario delle entrate), per la città e per i Comuni di confronto, con i
totali mese per mese della città. Scrive src/data/comune/entrate.json.

Uso:  python3 -I scripts/estrai-siope-entrate.py
I file open data SIOPE delle entrate (circa 40 MB compressi per anno) restano
in .cache/siope/. Non servono librerie esterne.
"""
import csv
import hashlib
import io
import json
import ssl
import sys
import urllib.error
import urllib.request
import zipfile
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / ".cache" / "siope"
OUT = ROOT / "src" / "data" / "comune" / "entrate.json"
CONFIG = json.loads((ROOT / "scripts" / "comune.config.json").read_text(encoding="utf-8"))
BASE = "https://www.siope.it/documenti/siope2/open/last"
UA = {"User-Agent": "Mozilla/5.0 (compatible; dove-vanno-i-soldi-civico)"}

# Gruppi di entrate con un nome comprensibile. Per ogni codice vale il primo
# gruppo il cui prefisso corrisponde (piano dei conti finanziario, D.Lgs. 118/2011).
GRUPPI = [
    {"id": "imu", "nome": "IMU", "spiegazione": "Imposta municipale sugli immobili (e vecchia ICI)", "prefissi": ["1.01.01.06", "1.01.01.08"]},
    {"id": "tari", "nome": "TARI", "spiegazione": "Tassa (o tariffa) sui rifiuti pagata da famiglie e imprese", "prefissi": ["1.01.01.51", "1.01.01.61", "3.01.02.01.021"]},
    {"id": "irpef", "nome": "Addizionale comunale IRPEF", "spiegazione": "La parte dell'IRPEF che va al Comune", "prefissi": ["1.01.01.16"]},
    {"id": "altriTributi", "nome": "Altri tributi locali", "spiegazione": "Pubblicità, occupazione del suolo pubblico, imposta di soggiorno e altri", "prefissi": ["1.01", "1.02", "1.04"]},
    {"id": "perequativi", "nome": "Fondo di solidarietà comunale", "spiegazione": "Fondi perequativi dallo Stato, che riequilibrano le entrate tra Comuni", "prefissi": ["1.03"]},
    {"id": "stato", "nome": "Trasferimenti dallo Stato", "spiegazione": "Contributi correnti da Ministeri e altre amministrazioni centrali", "prefissi": ["2.01.01.01"]},
    {"id": "regione", "nome": "Trasferimenti dalla Regione", "spiegazione": "Contributi correnti della Regione Siciliana", "prefissi": ["2.01.01.02"]},
    {"id": "altriTrasferimenti", "nome": "Altri trasferimenti correnti", "spiegazione": "Da Province, altri enti locali, imprese, famiglie e Unione europea", "prefissi": ["2"]},
    {"id": "extratributarie", "nome": "Servizi, beni e sanzioni", "spiegazione": "Rette, affitti, multe, interessi e altre entrate extratributarie", "prefissi": ["3"]},
    {"id": "capitale", "nome": "Entrate per investimenti", "spiegazione": "Contributi per opere pubbliche, vendita di beni, permessi di costruire", "prefissi": ["4"]},
    {"id": "debito", "nome": "Prestiti e attività finanziarie", "spiegazione": "Mutui accesi e riscossione di crediti", "prefissi": ["5", "6"]},
]
# Soldi di passaggio, non entrate proprie: da regolarizzare, anticipazioni di
# tesoreria, partite di giro e conto terzi (come in src/lib/conti.ts).
DI_PASSAGGIO = ("0", "7", "9")
# Tributi riscossi dopo verifica e controllo: il recupero dell'evasione.
RECUPERO_PREFISSO, RECUPERO_SUFFISSO = "1.01.01.", ".002"

# Voci confrontate una per una con i Comuni di confronto (pagina del Comune e
# "Cosa non va"): per ognuna i prefissi del piano dei conti che la compongono.
VOCI_CONFRONTO = {
    "sanzioni": {"nome": "Multe e sanzioni", "prefissi": ["3.02"]},
    "sanzioni-strada": {"nome": "di cui multe registrate come codice della strada", "prefissi": ["3.02.01.01.004", "3.02.02.01.004", "3.02.03.01.004"]},
    "canone": {"nome": "Canone unico, occupazione del suolo pubblico e pubblicità", "prefissi": ["3.01.03.01.002", "1.01.01.52", "1.01.01.53"]},
    "recupero-imu": {"nome": "IMU riscossa dopo i controlli", "prefissi": ["1.01.01.06.002"]},
    "recupero-tari": {"nome": "TARI riscossa dopo i controlli", "prefissi": ["1.01.01.51.002"]},
}

# Voci della città di cui si tengono anche i totali mese per mese: la voce generica
# delle sanzioni, che non dice da dove vengono i soldi (/comune#sanzioni).
VOCI_MESI = ("3.02.02.01.999",)

PUBBLICATO: dict[str, datetime] = {}


def gruppo(codice: str) -> str | None:
    if codice.startswith(DI_PASSAGGIO):
        return None
    return next(g["id"] for g in GRUPPI if codice.startswith(tuple(g["prefissi"])))


def contesto_ssl():
    try:
        import certifi

        return ssl.create_default_context(cafile=certifi.where())
    except ImportError:
        return ssl.create_default_context()


def scarica(nome: str, obbligatorio: bool) -> Path | None:
    """Scarica il file se manca o se il server ne ha uno diverso; ricorda la data di pubblicazione."""
    CACHE.mkdir(parents=True, exist_ok=True)
    dest = CACHE / nome
    req = urllib.request.Request(f"{BASE}/{nome}", headers=UA, method="HEAD")
    try:
        with urllib.request.urlopen(req, timeout=60, context=contesto_ssl()) as r:
            remoto = int(r.headers.get("Content-Length") or 0)
            if r.headers.get("Last-Modified"):
                PUBBLICATO[nome] = parsedate_to_datetime(r.headers["Last-Modified"])
    except urllib.error.HTTPError as e:
        if e.code == 404 and not obbligatorio:
            return None
        raise
    if dest.exists() and dest.stat().st_size == remoto:
        return dest
    print(f"↓ {nome} ({remoto / 1e6:.0f} MB)")
    req = urllib.request.Request(f"{BASE}/{nome}", headers=UA)
    tmp = dest.with_suffix(".part")
    with urllib.request.urlopen(req, timeout=900, context=contesto_ssl()) as r, open(tmp, "wb") as f:
        while blocco := r.read(1 << 20):
            f.write(blocco)
    tmp.replace(dest)
    return dest


def sha256(p: Path) -> str:
    h = hashlib.sha256()
    with open(p, "rb") as f:
        while b := f.read(1 << 20):
            h.update(b)
    return h.hexdigest()


def righe_csv(zip_path: Path, prefisso: str):
    with zipfile.ZipFile(zip_path) as z:
        nome = next(n for n in z.namelist() if n.startswith(prefisso))
        with z.open(nome) as f:
            yield from csv.reader(io.TextIOWrapper(f, encoding="latin-1", newline=""))


def periodo(a: dict) -> str:
    if a["completo"]:
        return str(a["anno"])
    if a.get("pubblicato"):
        g = datetime.fromisoformat(a["pubblicato"])
        return f"{a['anno']} (anno in corso, dati pubblicati il {g:%d/%m/%Y})"
    return f"{a['anno']} (anno in corso, fino al mese {a['ultimoMese']})"


def main():
    sys.stdout.reconfigure(encoding="utf-8")  # la console di Windows non è UTF-8
    citta = CONFIG["citta"]
    confronto = CONFIG["confronto"]
    istat = {citta["istat"]: citta["nome"], **{c["istat"]: c["nome"] for c in confronto}}

    anag = scarica("SIOPE_ANAGRAFICHE.zip", obbligatorio=True)
    # Enti: [codice, inizio, fine, cod. fiscale, nome, cod. comune, cod. provincia, popolazione, sottocomparto]
    comuni = {}
    for r in righe_csv(anag, "ANAG_ENTI_SIOPE"):
        codice_istat = r[6] + r[5]
        if codice_istat in istat and r[8] == "COMUNE" and r[2].startswith("9999"):
            comuni[r[0]] = {"istat": codice_istat, "nome": istat[codice_istat], "codiceFiscale": r[3], "popolazione": int(r[7]) if r[7].isdigit() else None}
    mancanti = sorted(set(istat) - {v["istat"] for v in comuni.values()})
    if mancanti:
        sys.exit(f"SIOPE: Comuni senza anagrafica attiva: {', '.join(istat[m] for m in mancanti)}")
    ente_citta = next(k for k, v in comuni.items() if v["istat"] == citta["istat"])
    if comuni[ente_citta]["codiceFiscale"] != citta["codiceFiscale"]:
        sys.exit("SIOPE: codice fiscale della città inatteso")

    voci_nome = {}
    for r in righe_csv(anag, "ANAG_CODGEST_ENTRATE"):
        if r[1] == "PRO" and (r[0] not in voci_nome or r[3] > voci_nome[r[0]][1]):
            voci_nome[r[0]] = (r[2], r[3])

    adesso = datetime.now(timezone.utc)
    file_usati = [{"url": f"{BASE}/SIOPE_ANAGRAFICHE.zip", "sha256": sha256(anag)}]
    anni = []
    ordine = [c["istat"] for c in confronto]
    for anno in range(adesso.year - 2, adesso.year + 1):
        nome = f"SIOPE_ENTRATE.{anno}.zip"
        z = scarica(nome, obbligatorio=False)
        if z is None:
            print(f"- SIOPE entrate {anno}: non ancora pubblicato")
            continue
        file_usati.append({"url": f"{BASE}/{nome}", "sha256": sha256(z)})
        tot = {e: {"totale": 0, "recupero": 0, "gruppi": {g["id"]: 0 for g in GRUPPI}, "scelte": {k: 0 for k in VOCI_CONFRONTO}} for e in comuni}
        quinto, mesi = {}, [0] * 12
        voci_mesi = {v: [0] * 12 for v in VOCI_MESI}
        # Righe: [codice ente, anno, mese, codice gestionale, importo in centesimi]
        for r in righe_csv(z, "ENTRATE_"):
            ente = r[0]
            if ente not in tot:
                continue
            cod, cent = r[3], int(r[4])
            t = tot[ente]
            t["totale"] += cent
            for k, vc in VOCI_CONFRONTO.items():
                if cod.startswith(tuple(vc["prefissi"])):
                    t["scelte"][k] += cent
            g = gruppo(cod)
            if g is None:
                continue
            t["gruppi"][g] += cent
            if cod.startswith(RECUPERO_PREFISSO) and cod.endswith(RECUPERO_SUFFISSO):
                t["recupero"] += cent
            if ente == ente_citta:
                mesi[int(r[2]) - 1] += cent
                quinto[cod] = quinto.get(cod, 0) + cent
                if cod in voci_mesi:
                    voci_mesi[cod][int(r[2]) - 1] += cent
        mesi_con_dati = [i + 1 for i, v in enumerate(mesi) if v != 0]
        if not mesi_con_dati:
            sys.exit(f"SIOPE entrate {anno}: nessun incasso per {citta['nome']}")
        ultimo = max(mesi_con_dati)

        def blocco(ente):
            t = tot[ente]
            return {
                **{k: comuni[ente][k] for k in ("nome", "istat", "popolazione")},
                "totaleCentesimi": t["totale"],
                "propriCentesimi": sum(t["gruppi"].values()),
                "recuperoEvasioneCentesimi": t["recupero"],
                "gruppi": t["gruppi"],
                "vociConfronto": t["scelte"],
            }

        voci = sorted(({"codice": k, "voce": voci_nome.get(k, ("Voce non classificata",))[0], "centesimi": v} for k, v in quinto.items() if v > 0), key=lambda x: -x["centesimi"])
        pubblicato = PUBBLICATO.get(nome)
        anni.append({
            "anno": anno,
            "ultimoMese": ultimo,
            # L'anno in corso non è mai completo, anche se ci sono già incassi di dicembre.
            "completo": ultimo == 12 and anno < adesso.year,
            "pubblicato": pubblicato.date().isoformat() if pubblicato and anno >= adesso.year else None,
            "citta": {**blocco(ente_citta), "mesiCentesimi": mesi[:ultimo], "vociMesi": {k: v[:ultimo] for k, v in voci_mesi.items()}, "voci": voci[:40]},
            "confronto": [blocco(e) for e in sorted((e for e in comuni if e != ente_citta), key=lambda e: ordine.index(comuni[e]["istat"]))],
        })
        print(f"✓ SIOPE entrate {anno}: {citta['nome']} {tot[ente_citta]['totale'] / 100:,.2f} € in tutto, {sum(tot[ente_citta]['gruppi'].values()) / 100:,.2f} € propri")

    if sum(a["completo"] for a in anni) < 1:
        sys.exit("SIOPE entrate: serve almeno un anno completo")

    payload = {
        "id": "entrate",
        "titolo": "Da dove arrivano i soldi: incassi per voce",
        "fonte": {
            "ente": "Banca d'Italia · Ragioneria Generale dello Stato (SIOPE, open data)",
            "url": "https://www.siope.it/Siope/",
            "fileUfficiale": f"{BASE}/",
            "licenza": "IODL 2.0 / CC BY",
            "periodo": ", ".join(periodo(a) for a in anni),
        },
        "avvertenze": [
            "Sono incassi di cassa: soldi entrati nell'anno, anche per tributi o contributi di anni precedenti.",
            "Gli incassi propri escludono i soldi di passaggio: partite di giro, conto terzi, anticipazioni di tesoreria e incassi ancora da regolarizzare. Nell'anno in corso gli incassi da regolarizzare possono essere molti e abbassano le voci.",
            "Il recupero dell'evasione sono i tributi locali riscossi dopo un controllo del Comune: dipende anche da quanto si è evaso negli anni prima.",
            "Un mese con incassi alti può dipendere da una scadenza (IMU a giugno e dicembre) o da un trasferimento arrivato in un'unica volta.",
        ],
        "gruppi": [{k: g[k] for k in ("id", "nome", "spiegazione")} for g in GRUPPI],
        "vociConfronto": {k: v["nome"] for k, v in VOCI_CONFRONTO.items()},
        "estratto": {"repository": BASE, "scaricato": adesso.date().isoformat(), "file": file_usati},
        "generato": adesso.isoformat(),
        "anni": anni,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    if OUT.exists():
        prima = json.loads(OUT.read_text(encoding="utf-8"))
        uguale = lambda d: json.dumps({k: v for k, v in d.items() if k not in ("generato", "estratto")}, sort_keys=True)
        if uguale(prima) == uguale(payload):
            print("= entrate.json (invariato)")
            return
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("✓ entrate.json (aggiornato)")


if __name__ == "__main__":
    main()
