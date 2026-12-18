#!/usr/bin/env python3
"""Per cosa paga il Comune: pagamenti di cassa SIOPE per voce economica
(piano dei conti finanziario), per la città e per i Comuni di confronto.
Scrive src/data/comune/voci.json.

Sostituisce OpenCivitas, che per la Sicilia non esiste (copre solo le Regioni
a statuto ordinario). Quando il catalogo open data OpenBDAP tornerà
disponibile si potrà aggiungere la spesa per missione dai rendiconti.

Uso:  python3 -I scripts/estrai-siope-voci.py
I file open data SIOPE (circa 80 MB compressi per anno) restano in .cache/siope/.
Non servono librerie esterne.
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
OUT = ROOT / "src" / "data" / "comune" / "voci.json"
CONFIG = json.loads((ROOT / "scripts" / "comune.config.json").read_text(encoding="utf-8"))
BASE = "https://www.siope.it/documenti/siope2/open/last"
UA = {"User-Agent": "Mozilla/5.0 (compatible; dove-vanno-i-soldi-civico)"}
# Data di pubblicazione di ogni file (Last-Modified del server): per l'anno in corso
# dice fin dove arrivano i dati meglio del mese, che di solito è appena iniziato.
PUBBLICATO: dict[str, str] = {}

# Macroaggregati delle uscite (secondo livello del piano dei conti finanziario,
# D.Lgs. 118/2011, allegato 6/1), con un nome comprensibile.
MACRO = {
    "1.01": "Personale (stipendi e contributi)",
    "1.02": "Imposte e tasse pagate dal Comune (IRAP)",
    "1.03": "Acquisto di beni e servizi",
    "1.04": "Trasferimenti e contributi",
    "1.05": "Trasferimenti di tributi",
    "1.06": "Fondi perequativi",
    "1.07": "Interessi sui debiti",
    "1.08": "Altre spese per redditi da capitale",
    "1.09": "Rimborsi e poste correttive delle entrate",
    "1.10": "Altre spese correnti",
    "2.01": "Tributi in conto capitale",
    "2.02": "Opere, terreni e beni durevoli (investimenti)",
    "2.03": "Contributi agli investimenti",
    "2.04": "Altri trasferimenti in conto capitale",
    "2.05": "Altre spese in conto capitale",
    "3.01": "Acquisizioni di attività finanziarie",
    "3.02": "Concessione di crediti",
    "3.03": "Concessione di crediti di medio-lungo termine",
    "3.04": "Altre spese per incremento di attività finanziarie",
    "4.01": "Rimborso di titoli obbligazionari",
    "4.02": "Rimborso prestiti a breve termine",
    "4.03": "Rimborso mutui e altri finanziamenti a medio-lungo termine",
    "4.04": "Rimborso di altre forme di indebitamento",
    "5.01": "Chiusura anticipazioni di tesoreria",
    "7.01": "Uscite per partite di giro",
    "7.02": "Uscite per conto terzi",
    "0.00": "Pagamenti da regolarizzare",
}
# Soldi di passaggio, non spesa propria (come in src/lib/conti.ts).
DI_PASSAGGIO = ("0", "5", "7")
# Voci del quinto livello confrontate anche con gli altri Comuni (pagina del Comune e amministratori).
VOCI_CONFRONTO = {
    "1.03.02.01.001": "Indennità degli organi istituzionali (sindaco, giunta, presidente del Consiglio)",
    "1.03.02.05.004": "Energia elettrica",
    "1.03.02.15.008": "Contratti di servizio di assistenza sociale residenziale e semiresidenziale",
    "1.03.02.13.002": "Servizi di pulizia e lavanderia",
}


def contesto_ssl():
    try:
        import certifi

        return ssl.create_default_context(cafile=certifi.where())
    except ImportError:
        return ssl.create_default_context()


def scarica(nome: str, obbligatorio: bool) -> Path | None:
    """Scarica il file se manca o se il server ne ha uno più recente."""
    CACHE.mkdir(parents=True, exist_ok=True)
    dest = CACHE / nome
    req = urllib.request.Request(f"{BASE}/{nome}", headers=UA, method="HEAD")
    try:
        with urllib.request.urlopen(req, timeout=60, context=contesto_ssl()) as r:
            remoto = int(r.headers.get("Content-Length") or 0)
            if r.headers.get("Last-Modified"):
                PUBBLICATO[nome] = parsedate_to_datetime(r.headers["Last-Modified"]).date().isoformat()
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


def periodo_parziale(a: dict) -> str:
    """Anno in corso: la data di pubblicazione del file, se c'è, sennò l'ultimo mese con pagamenti."""
    if a.get("pubblicato"):
        g, m, y = a["pubblicato"][8:], a["pubblicato"][5:7], a["pubblicato"][:4]
        return f"anno in corso, dati pubblicati il {g}/{m}/{y}"
    return f"anno in corso, fino al mese {a['ultimoMese']}"


def righe_csv(zip_path: Path, prefisso: str):
    with zipfile.ZipFile(zip_path) as z:
        nome = next(n for n in z.namelist() if n.startswith(prefisso))
        with z.open(nome) as f:
            yield from csv.reader(io.TextIOWrapper(f, encoding="latin-1", newline=""))


def main():
    sys.stdout.reconfigure(encoding="utf-8")  # la console di Windows non è UTF-8
    citta = CONFIG["citta"]
    confronto = CONFIG["confronto"]
    istat = {citta["istat"]: citta["nome"], **{c["istat"]: c["nome"] for c in confronto}}

    anag = scarica("SIOPE_ANAGRAFICHE.zip", obbligatorio=True)

    # Enti: [codice, inizio, fine, cod. fiscale, nome, cod. comune, cod. provincia, popolazione, sottocomparto]
    comuni, gestioni = {}, {}
    for r in righe_csv(anag, "ANAG_ENTI_SIOPE"):
        codice_istat = r[6] + r[5]
        if codice_istat not in istat:
            continue
        if r[8] == "COMUNE" and r[2].startswith("9999"):
            comuni[r[0]] = {"istat": codice_istat, "nome": istat[codice_istat], "codiceFiscale": r[3], "popolazione": int(r[7]) if r[7].isdigit() else None}
        elif r[8] == "GESTIONI_CO_COM" and codice_istat == citta["istat"]:
            gestioni[r[0]] = {"nome": "Gestione commissariale (liquidazione dei debiti del dissesto)","dal": r[1], "al": None if r[2].startswith("9999") else r[2]}
    trovati = {v["istat"] for v in comuni.values()}
    mancanti = sorted(set(istat) - trovati)
    if mancanti:
        sys.exit(f"SIOPE: Comuni senza anagrafica attiva: {', '.join(istat[m] for m in mancanti)}")
    ente_citta = next(k for k, v in comuni.items() if v["istat"] == citta["istat"])
    if comuni[ente_citta]["codiceFiscale"] != citta["codiceFiscale"]:
        sys.exit("SIOPE: codice fiscale della città inatteso")

    # Nomi delle voci del quinto livello per il comparto dei Comuni (PRO), versione più recente.
    voci_nome = {}
    for r in righe_csv(anag, "ANAG_CODGEST_USCITE"):
        if r[1] == "PRO" and (r[0] not in voci_nome or r[3] > voci_nome[r[0]][1]):
            voci_nome[r[0]] = (r[2], r[3])

    adesso = datetime.now(timezone.utc)
    file_usati = [{"url": f"{BASE}/SIOPE_ANAGRAFICHE.zip", "sha256": sha256(anag)}]
    anni = []
    for anno in range(adesso.year - 2, adesso.year + 1):
        z = scarica(f"SIOPE_USCITE.{anno}.zip", obbligatorio=False)
        if z is None:
            print(f"- SIOPE uscite {anno}: non ancora pubblicato")
            continue
        file_usati.append({"url": f"{BASE}/SIOPE_USCITE.{anno}.zip", "sha256": sha256(z)})
        macro = {k: {} for k in [*comuni, *gestioni]}
        quinto = {}
        scelte = {k: {} for k in macro}
        mesi = set()
        # Righe: [codice ente, anno, mese, codice gestionale, importo in centesimi]
        for r in righe_csv(z, "USCITE_"):
            ente = r[0]
            if ente not in macro:
                continue
            cod, cent = r[3], int(r[4])
            m = macro[ente]
            m[cod[:4]] = m.get(cod[:4], 0) + cent
            if cod in VOCI_CONFRONTO:
                scelte[ente][cod] = scelte[ente].get(cod, 0) + cent
            if ente == ente_citta:
                # Il file dell'anno in corso contiene già righe del mese appena iniziato, anche a zero:
                # conta solo i mesi con pagamenti, sennò il periodo indicato sarebbe più lungo dei dati.
                if cent != 0:
                    mesi.add(int(r[2]))
                quinto[cod] = quinto.get(cod, 0) + cent
        if not mesi:
            sys.exit(f"SIOPE {anno}: nessun pagamento per {citta['nome']}")

        def blocco(ente):
            m = macro[ente]
            return {
                "totaleCentesimi": sum(m.values()),
                "macro": [{"codice": k, "centesimi": v} for k, v in sorted(m.items())],
                "vociConfronto": [{"codice": k, "centesimi": scelte[ente].get(k, 0)} for k in VOCI_CONFRONTO],
            }

        voci = sorted(
            ({"codice": k, "voce": voci_nome.get(k, ("Voce non classificata",))[0], "centesimi": v} for k, v in quinto.items() if not k.startswith(DI_PASSAGGIO)),
            key=lambda x: -x["centesimi"],
        )
        anni.append({
            "anno": anno,
            "ultimoMese": max(mesi),
            # L'anno in corso non è mai completo, anche se ci sono già pagamenti di dicembre.
            "completo": max(mesi) == 12 and anno < adesso.year,
            "pubblicato": PUBBLICATO.get(f"SIOPE_USCITE.{anno}.zip"),
            "citta": {**{k: comuni[ente_citta][k] for k in ("nome", "istat", "popolazione")}, **blocco(ente_citta), "voci": voci[:40]},
            "confronto": [
                {**{k: comuni[e][k] for k in ("nome", "istat", "popolazione")}, **blocco(e)}
                for e in sorted((e for e in comuni if e != ente_citta), key=lambda e: [c["istat"] for c in confronto].index(comuni[e]["istat"]))
            ],
            "gestioneCommissariale": [
                {**g, **blocco(e)} for e, g in gestioni.items() if macro[e]
            ],
        })
        print(f"✓ SIOPE uscite {anno}: {citta['nome']} {sum(macro[ente_citta].values()) / 100:,.2f} € fino al mese {max(mesi)}")

    if sum(a["completo"] for a in anni) < 1:
        sys.exit("SIOPE: serve almeno un anno completo")

    payload = {
        "id": "voci",
        "titolo": "Per cosa paga il Comune: pagamenti per voce economica",
        "fonte": {
            "ente": "Banca d'Italia · Ragioneria Generale dello Stato (SIOPE, open data)",
            "url": "https://www.siope.it/Siope/",
            "fileUfficiale": f"{BASE}/",
            "licenza": "IODL 2.0 / CC BY",
            "periodo": ", ".join(str(a["anno"]) if a["completo"] else f"{a['anno']} ({periodo_parziale(a)})" for a in anni),
        },
        "avvertenze": [
            "Sono pagamenti di cassa: soldi usciti nell'anno, anche per impegni presi in anni precedenti.",
            "La voce economica dice cosa paga il Comune (stipendi, contratti, contributi, opere), non per quale servizio: per la Sicilia non esiste il confronto OpenCivitas con il fabbisogno standard.",
            "I Comuni di confronto organizzano i servizi in modo diverso (in proprio, con società partecipate, in appalto): una voce più alta non vuol dire da sola spesa peggiore.",
            "La gestione commissariale (l'organismo che liquida i debiti del dissesto) ha un conto SIOPE separato: i suoi pagamenti non sono nei totali del Comune.",
        ],
        "macroaggregati": MACRO,
        "vociConfronto": VOCI_CONFRONTO,
        "estratto": {"repository": BASE, "scaricato": adesso.date().isoformat(), "file": file_usati},
        "generato": adesso.isoformat(),
        "anni": anni,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    if OUT.exists():
        prima = json.loads(OUT.read_text(encoding="utf-8"))
        uguale = lambda d: json.dumps({k: v for k, v in d.items() if k not in ("generato", "estratto")}, sort_keys=True)
        if uguale(prima) == uguale(payload):
            print("= voci.json (invariato)")
            return
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("✓ voci.json (aggiornato)")


if __name__ == "__main__":
    main()
