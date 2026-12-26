#!/usr/bin/env python3
"""Due estratti dalla mappa dei Comuni del progetto DoveVannoINostriSoldi, per la
città e per i Comuni di confronto:

  sede  dove hanno la sede legale le imprese che vincono gli appalti
        (contratti ANAC + elenco degli operatori economici di Consip)
        → src/data/comune/sede-appalti.json
  eta   indicatori ISTAT sull'età della popolazione («A misura di Comune»)
        → src/data/comune/eta.json

Uso:  python3 -I scripts/estrai-mappa-comuni.py [sede] [eta]     (senza argomenti: tutti e due)

Si scaricano solo i pochi file che servono (circa 1 MB), ognuno controllato con
l'impronta scritta nel manifesto della mappa. Non servono librerie esterne.
"""
import gzip
import hashlib
import json
import ssl
import statistics
import subprocess
import sys
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "src" / "data" / "comune"
CONFIG = json.loads((ROOT / "scripts" / "comune.config.json").read_text(encoding="utf-8"))
REPO = "https://github.com/Italian-Builders-Org/DoveVannoINostriSoldi"
RAW = "https://raw.githubusercontent.com/Italian-Builders-Org/DoveVannoINostriSoldi"
GENERATI = "src/data/generated"
MAPPA = "public/mappe/comuni"
UA = {"User-Agent": "Mozilla/5.0 (compatible; dove-vanno-i-soldi-civico)"}
# Nome dell'indicatore nel nostro file → nome nella mappa.
INDICATORI = {"vecchiaia": "vecchiaia", "dipendenza": "dipendenza", "anziani": "dipendenzaAnziani"}


def contesto_ssl():
    try:
        import certifi

        return ssl.create_default_context(cafile=certifi.where())
    except ImportError:
        return ssl.create_default_context()


class Mappa:
    """I file della mappa a un commit preciso, con le impronte di quelli usati."""

    def __init__(self):
        testa = subprocess.run(["git", "ls-remote", f"{REPO}.git", "HEAD"], capture_output=True, text=True, timeout=60, check=True).stdout
        self.commit = testa.split()[0]
        self.usati = []

    def leggi(self, percorso: str, atteso: str | None = None):
        req = urllib.request.Request(f"{RAW}/{self.commit}/{percorso}", headers=UA)
        with urllib.request.urlopen(req, timeout=60, context=contesto_ssl()) as r:
            dati = r.read()
        if percorso.endswith(".gz"):
            dati = gzip.decompress(dati)
        impronta = hashlib.sha256(dati).hexdigest()  # il manifesto dà l'impronta del file decompresso
        if atteso and impronta != atteso:
            sys.exit(f"{percorso}: impronta diversa da quella del manifesto")
        self.usati.append({"percorso": percorso, "sha256": impronta})
        return json.loads(dati)

    def allegato(self, voce: dict):
        return self.leggi(f"{MAPPA}/{voce['file']}", voce["sha256"])

    def estratto(self) -> dict:
        return {"repository": REPO, "commit": self.commit, "file": self.usati}


def enti() -> list[dict]:
    return [CONFIG["citta"], *CONFIG["confronto"]]


def riepilogo_contratti(c: dict | None, indice: int) -> dict | None:
    """Contratti di un Comune in un anno: quanto va a imprese con sede in città e quanto altrove."""
    if not c:
        return None
    localizzato = sum(euro for _, euro, _ in c["top"]) + c["rest"][1]
    in_citta = next(((euro, n) for luogo, euro, n in c["top"] if luogo == indice), None)
    if in_citta is None:
        if c["rest"][0]:
            return None  # la città potrebbe stare tra i luoghi minori, che la fonte dà solo in somma
        in_citta = (0, 0)
    return {
        "contratti": c["n"],
        "localizzatoEuro": localizzato,
        "inCittaEuro": in_citta[0],
        "inCittaContratti": in_citta[1],
        "esteroEuro": c["abroad"],
        "sconosciutaEuro": c["unknown"],
        "piuVincitoriEuro": c["several"],
    }


def estrai_sede(mappa: Mappa) -> dict:
    manifesto = mappa.leggi(f"{GENERATI}/comuni-map-flows.json")
    elenco = mappa.allegato(mappa.leggi(f"{GENERATI}/comuni-map.json")["listing"])
    unita = mappa.leggi(f"{GENERATI}/comuni-map-geometry.json")["units"]
    righe = elenco["rows"]
    col = {c: i for i, c in enumerate(elenco["columns"])}
    indice = {r[col["istat"]]: i for i, r in enumerate(righe)}
    schede = {}

    def comune(istat: str) -> dict:
        provincia = unita["provinces"][unita["provinceOf"][indice[istat]]]["code"]
        if provincia not in schede:
            schede[provincia] = mappa.allegato(manifesto["sheets"][provincia])["comuni"]
        return schede[provincia][istat]

    citta = CONFIG["citta"]
    anni = []
    for anno in manifesto["contractYears"]:
        grezzo = comune(citta["istat"])[anno].get("contracts")
        r = riepilogo_contratti(grezzo, indice[citta["istat"]])
        if r is None:
            sys.exit(f"Sede degli appalti {anno}: mancano i dati di {citta['nome']}")
        luoghi = [{"nome": righe[i][col["name"]], "istat": righe[i][col["istat"]], "euro": euro, "contratti": n} for i, euro, n in grezzo["top"]]
        confronto, senza = [], []
        for c in CONFIG["confronto"]:
            x = riepilogo_contratti(comune(c["istat"])[anno].get("contracts"), indice[c["istat"]])
            if x and x["localizzatoEuro"] > 0:
                confronto.append({"nome": c["nome"], "istat": c["istat"], **x})
            else:
                senza.append(c["nome"])
        anni.append({
            "anno": int(anno),
            "citta": {"nome": citta["nome"], "istat": citta["istat"], **r, "luoghi": luoghi, "resto": dict(zip(("comuni", "euro", "contratti"), grezzo["rest"]))},
            "confronto": confronto,
            "senzaDati": senza,
        })
        print(f"✓ sede degli appalti {anno}: in città {r['inCittaEuro']:,} € su {r['localizzatoEuro']:,} €")
    return {
        "id": "sede-appalti",
        "titolo": "Dove hanno sede le imprese che vincono gli appalti",
        "fonte": {
            "ente": "ANAC (contratti) e Consip (sede degli operatori economici), incrociati dal progetto DoveVannoINostriSoldi",
            "url": f"{REPO}",
            "licenza": "Dati ufficiali rielaborati: uso con citazione della fonte",
            "periodo": "contratti pubblicati nel " + " e nel ".join(str(a["anno"]) for a in anni),
        },
        "avvertenze": [
            "Conta la sede legale dell'impresa: chi ha sede fuori può far lavorare persone del posto, e il contrario.",
            "Sono importi aggiudicati, non pagamenti.",
            "La sede si trova solo per le imprese iscritte nell'elenco degli operatori economici di Consip. I contratti con sede sconosciuta o con più vincitori restano fuori dalla quota.",
            "Gli importi incoerenti con la base d'asta o con il bilancio del Comune sono corretti o esclusi dal progetto nazionale, quindi i totali possono differire dall'elenco delle aggiudicazioni.",
            "Un solo contratto grande può spostare molto la quota di un anno.",
        ],
        "anni": anni,
    }


def estrai_eta(mappa: Mappa) -> dict:
    manifesto = mappa.leggi(f"{GENERATI}/comuni-map.json")
    elenco = mappa.allegato(manifesto["listing"])
    col = {c: i for i, c in enumerate(elenco["columns"])}
    indice = {r[col["istat"]]: i for i, r in enumerate(elenco["rows"])}
    regione = elenco["rows"][indice[CONFIG["citta"]["istat"]]][col["region"]]
    della_regione = [i for i, r in enumerate(elenco["rows"]) if r[col["region"]] == regione]
    serie = {nostro: mappa.allegato(manifesto["values"][loro])["years"] for nostro, loro in INDICATORI.items()}
    anni = sorted(serie["vecchiaia"])
    if any(sorted(s) != anni for s in serie.values()):
        sys.exit("Età: gli indicatori non coprono gli stessi anni")

    def valori(i: int) -> dict:
        return {k: [s[a]["c"][i] for a in anni] for k, s in serie.items()}

    def mediane(indici) -> dict:
        return {k: [round(statistics.median(v for i in indici if (v := s[a]["c"][i]) is not None), 1) for a in anni] for k, s in serie.items()}

    citta = CONFIG["citta"]
    mia = valori(indice[citta["istat"]])
    if any(v is None for s in mia.values() for v in s):
        sys.exit(f"Età: mancano valori per {citta['nome']}")
    print(f"✓ età {anni[0]}-{anni[-1]}: indice di vecchiaia {mia['vecchiaia'][0]} → {mia['vecchiaia'][-1]}")
    return {
        "id": "eta",
        "titolo": "L'età della popolazione",
        "fonte": {
            "ente": "ISTAT, A misura di Comune (statistica sperimentale)",
            "url": "https://www.istat.it/statistica-sperimentale/aggiornamento-degli-indicatori-del-sistema-informativo-a-misura-di-comune/",
            "licenza": "ISTAT, uso con citazione della fonte",
            "periodo": f"31 dicembre di ogni anno, {anni[0]}-{anni[-1]}",
        },
        "avvertenze": [
            "Sono rapporti ogni 100 persone, calcolati dall'ISTAT sui residenti al 31 dicembre.",
            "Dal 2018 l'ISTAT tiene conto del censimento permanente: il confronto con gli anni prima è indicativo.",
            "Per la regione e l'Italia mostriamo il Comune mediano: metà dei Comuni sta sopra e metà sotto. Non è la media degli abitanti.",
        ],
        "anni": [int(a) for a in anni],
        "citta": {"nome": citta["nome"], "istat": citta["istat"], **mia},
        "confronto": [{"nome": c["nome"], "istat": c["istat"], **valori(indice[c["istat"]])} for c in CONFIG["confronto"]],
        "regione": {"comuni": len(della_regione), **mediane(della_regione)},
        "italia": {"comuni": len(elenco["rows"]), **mediane(range(len(elenco["rows"])))},
    }


ESTRATTI = {"sede": ("sede-appalti.json", estrai_sede), "eta": ("eta.json", estrai_eta)}


def scrivi(nome: str, payload: dict, mappa: Mappa) -> None:
    dest = OUT / nome
    if dest.exists():
        prima = json.loads(dest.read_text(encoding="utf-8"))
        if {k: v for k, v in prima.items() if k not in ("generato", "estratto")} == payload:
            print(f"= {nome} (invariato)")
            return
    completo = {**payload, "estratto": mappa.estratto(), "generato": datetime.now(timezone.utc).isoformat()}
    dest.write_text(json.dumps(completo, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    print(f"✓ {nome}")


def main():
    sys.stdout.reconfigure(encoding="utf-8")  # la console di Windows non è UTF-8
    scelti = sys.argv[1:] or list(ESTRATTI)
    if ignoti := [s for s in scelti if s not in ESTRATTI]:
        sys.exit(f"Estratto sconosciuto: {', '.join(ignoti)} (ci sono: {', '.join(ESTRATTI)})")
    for s in scelti:
        nome, estrai = ESTRATTI[s]
        mappa = Mappa()
        scrivi(nome, estrai(mappa), mappa)


if __name__ == "__main__":
    main()
