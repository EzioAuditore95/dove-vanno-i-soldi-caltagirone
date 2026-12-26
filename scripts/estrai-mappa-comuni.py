#!/usr/bin/env python3
"""Gli estratti dalla mappa dei Comuni del progetto DoveVannoINostriSoldi, per la
città, per i Comuni di confronto e per tutti i Comuni della regione:

  sede  dove hanno la sede legale le imprese che vincono gli appalti
        (contratti ANAC + elenco degli operatori economici di Consip)
        → src/data/comune/sede-appalti.json
  eta   indicatori ISTAT sull'età della popolazione («A misura di Comune»)
        → src/data/comune/eta.json
  mappa    gli indicatori della pagina /mappa, per ogni Comune della regione
        → src/data/comune/mappa.json
  confini  i confini ISTAT dei Comuni della regione, come tracciati SVG
        → src/data/grezzi/confini-regione.json

Uso:  python3 -I scripts/estrai-mappa-comuni.py [sede] [eta] [mappa] [confini]     (senza argomenti: tutti)

Si scaricano solo i pochi file che servono (circa 1 MB), ognuno controllato con
l'impronta scritta nel manifesto della mappa. Non servono librerie esterne.
"""
import gzip
import hashlib
import json
import ssl
import statistics
import struct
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

    def scarica(self, percorso: str, atteso: str | None = None) -> bytes:
        req = urllib.request.Request(f"{RAW}/{self.commit}/{percorso}", headers=UA)
        with urllib.request.urlopen(req, timeout=60, context=contesto_ssl()) as r:
            dati = r.read()
        if percorso.endswith(".gz"):
            dati = gzip.decompress(dati)
        impronta = hashlib.sha256(dati).hexdigest()  # il manifesto dà l'impronta del file decompresso
        if atteso and impronta != atteso:
            sys.exit(f"{percorso}: impronta diversa da quella del manifesto")
        self.usati.append({"percorso": percorso, "sha256": impronta})
        return dati

    def leggi(self, percorso: str, atteso: str | None = None):
        return json.loads(self.scarica(percorso, atteso))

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


# Indicatori della pagina /mappa. "per" prende il valore per abitante (o ogni mille) già calcolato
# dalla mappa; "annuale" vuol dire che l'ultimo anno può essere in corso: si usa l'ultimo intero.
INDICATORI_MAPPA = [
    {"id": "correnti", "nome": "Spesa corrente per abitante", "unita": "euro", "per": True, "annuale": True, "ente": "SIOPE",
     "spiegazione": "Stipendi, servizi, acquisti e contributi pagati nell'anno, diviso per gli abitanti."},
    {"id": "investimenti", "nome": "Investimenti per abitante", "unita": "euro", "per": True, "annuale": True, "ente": "SIOPE",
     "spiegazione": "Opere pubbliche e altri beni durevoli pagati nell'anno, diviso per gli abitanti. Un'opera grande può far salire molto un solo anno."},
    {"id": "autonomia", "nome": "Quota di entrate proprie", "unita": "percento", "annuale": True, "ente": "SIOPE",
     "spiegazione": "Quanta parte delle entrate correnti incassate viene da tributi, fondo di solidarietà, tariffe e multe, e non da trasferimenti."},
    {"id": "ritardo", "nome": "Ritardo nei pagamenti ai fornitori", "unita": "giorni", "ente": "Ragioneria Generale dello Stato",
     "spiegazione": "Giorni medi di ritardo rispetto alla scadenza delle fatture. Sotto zero il Comune paga in anticipo."},
    {"id": "crisi", "nome": "Dissesti e piani di riequilibrio", "unita": "stato", "ente": "Corte dei conti",
     "spiegazione": "Dissesto: il Comune non riesce più a garantire i servizi essenziali o a pagare i debiti. Riequilibrio: un piano di più anni per evitarlo."},
    {"id": "pnrrEuro", "nome": "Fondi PNRR per abitante", "unita": "euro", "per": True, "ente": "Italia Domani (ReGiS)",
     "spiegazione": "Finanziamenti PNRR dei progetti che si trovano nel Comune, chiunque li realizzi, diviso per gli abitanti."},
    {"id": "differenziata", "nome": "Raccolta differenziata", "unita": "percento", "ente": "ISPRA",
     "spiegazione": "Parte dei rifiuti urbani raccolta in modo differenziato."},
    {"id": "reddito", "nome": "Reddito medio dichiarato", "unita": "euro", "ente": "MEF, Dipartimento delle Finanze",
     "spiegazione": "Reddito complessivo diviso per le persone che lo dichiarano."},
    {"id": "vecchiaia", "nome": "Indice di vecchiaia", "unita": "numero", "ente": "ISTAT",
     "spiegazione": "Persone di 65 anni e più ogni 100 ragazzi fino a 14 anni."},
]


def anno_da_usare(anni: list[str], annuale: bool, oggi: int) -> str:
    """L'ultimo anno pubblicato; per i dati di cassa l'ultimo anno intero."""
    scelti = [a for a in anni if int(a) < oggi] if annuale else list(anni)
    if not scelti:
        sys.exit("Mappa: nessun anno intero nei dati di cassa")
    return max(scelti)


def estrai_mappa(mappa: Mappa) -> dict:
    manifesto = mappa.leggi(f"{GENERATI}/comuni-map.json")
    elenco = mappa.allegato(manifesto["listing"])
    province = elenco["provinces"]
    col = {c: i for i, c in enumerate(elenco["columns"])}
    righe = elenco["rows"]
    citta = CONFIG["citta"]
    mia = next(r for r in righe if r[col["istat"]] == citta["istat"])
    scelti = [i for i, r in enumerate(righe) if r[col["region"]] == mia[col["region"]]]
    comuni = [{"istat": righe[i][col["istat"]], "nome": righe[i][col["name"]], "provincia": province[righe[i][col["province"]]]["sign"],
               "abitanti": righe[i][col["population"]], "valori": {}} for i in scelti]
    indicatori = []
    for ind in INDICATORI_MAPPA:
        anni = mappa.allegato(manifesto["values"][ind["id"]])["years"]
        anno = anno_da_usare(list(anni), ind.get("annuale", False), datetime.now(timezone.utc).year)
        valori = (anni[anno]["per"] if ind.get("per") else anni[anno])["c"]
        for c, i in zip(comuni, scelti):
            c["valori"][ind["id"]] = valori[i]
        con_dato = sum(c["valori"][ind["id"]] is not None for c in comuni)
        if con_dato < len(comuni) * 0.8:
            sys.exit(f"Mappa: «{ind['nome']}» copre solo {con_dato} Comuni su {len(comuni)}")
        indicatori.append({**{k: ind[k] for k in ("id", "nome", "unita", "ente", "spiegazione")}, "anno": int(anno), "conDato": con_dato})
        print(f"✓ mappa, {ind['nome']} {anno}: {con_dato} Comuni su {len(comuni)}")
    comuni.sort(key=lambda c: c["nome"])
    return {
        "id": "mappa",
        "titolo": "La mappa dei Comuni della regione",
        "fonte": {
            "ente": "SIOPE, Ragioneria dello Stato, Corte dei conti, Italia Domani, ISPRA, MEF e ISTAT, raccolti dal progetto DoveVannoINostriSoldi",
            "url": REPO,
            "licenza": "Dati ufficiali rielaborati: uso con citazione della fonte",
            "periodo": "l'ultimo anno disponibile per ogni indicatore, dal " + " al ".join(str(f(i["anno"] for i in indicatori)) for f in (min, max)),
        },
        "avvertenze": [
            "Gli indicatori sono di anni diversi: accanto a ognuno c'è il suo.",
            "I colori dividono i Comuni in cinque gruppi di dimensione simile: mostrano chi sta più in alto o più in basso, non chi fa bene o male.",
            "Nei Comuni molto piccoli un solo pagamento o un solo progetto può spostare molto il valore per abitante.",
            "Dove la fonte non ha il dato, il Comune resta grigio tratteggiato.",
        ],
        "indicatori": indicatori,
        "comuni": comuni,
    }


# I confini della mappa nazionale: archi condivisi tra Comuni vicini, in coordinate intere
# (Web Mercator), con numeri di lunghezza variabile. Vedi src/lib/comuni-map/geometry.ts del progetto.
FIRMA = b"DVNSCOM1"
LARGHEZZA = 1400
MARGINE = 8


def decodifica_confini(dati: bytes) -> tuple[list[list[tuple[int, int]]], list[list[list[list[int]]]]]:
    """Archi (punti assoluti) e, per ogni Comune, poligoni → anelli → riferimenti agli archi (2·arco, +1 se al contrario)."""
    if dati[:8] != FIRMA:
        raise ValueError("confini: formato inatteso")
    n_archi, n_comuni = struct.unpack_from("<II", dati, 8)
    pos = 40

    def numero() -> int:
        nonlocal pos
        valore = spostamento = 0
        while True:
            b = dati[pos]
            pos += 1
            valore |= (b & 127) << spostamento
            spostamento += 7
            if not b & 128:
                return valore

    def con_segno() -> int:
        v = numero()
        return -(v + 1) // 2 if v % 2 else v // 2

    x = y = 0
    archi = []
    for _ in range(n_archi):
        linea = []
        for _ in range(numero()):
            x += con_segno()
            y += con_segno()
            linea.append((x, y))
        archi.append(linea)
    comuni = [[[[numero() for _ in range(numero())] for _ in range(numero())] for _ in range(numero())] for _ in range(n_comuni)]
    if pos != len(dati):
        raise ValueError("confini: byte in eccesso")
    return archi, comuni


def tracciato(punti: list[tuple[int, int]], chiuso: bool) -> str:
    """Tracciato SVG a passi relativi, senza punti ripetuti."""
    unici = [p for i, p in enumerate(punti) if i == 0 or p != punti[i - 1]]
    if chiuso and len(unici) > 1 and unici[0] == unici[-1]:
        unici.pop()
    if len(unici) < (3 if chiuso else 2):
        return ""
    passi = " ".join(f"{b[0] - a[0]} {b[1] - a[1]}" for a, b in zip(unici, unici[1:]))
    return f"M{unici[0][0]} {unici[0][1]}l{passi}{'z' if chiuso else ''}".replace(" -", "-")


def estrai_confini(mappa: Mappa) -> dict:
    manifesto = mappa.leggi(f"{GENERATI}/comuni-map.json")
    unita = mappa.leggi(f"{GENERATI}/comuni-map-geometry.json")["units"]
    elenco = mappa.allegato(manifesto["listing"])
    archi, forme = decodifica_confini(mappa.scarica(f"{MAPPA}/{manifesto['geometry']['file']}", manifesto["geometry"]["sha256"]))
    istat = [r[elenco["columns"].index("istat")] for r in elenco["rows"]]
    if len(forme) != len(istat):
        sys.exit("Confini: numero di Comuni diverso dall'elenco")
    regione = unita["regionOf"][istat.index(CONFIG["citta"]["istat"])]
    scelti = [i for i in range(len(istat)) if unita["regionOf"][i] == regione]
    # Isole lontane dalla costa: si disegnano in un riquadro, sennò rimpiccioliscono tutto il resto.
    lontani = CONFIG.get("mappa", {}).get("riquadri", [])

    def punti(i: int) -> list[tuple[int, int]]:
        return [p for poligono in forme[i] for anello in poligono for rif in anello for p in archi[rif // 2]]

    vicini = [p for i in scelti if istat[i] not in lontani for p in punti(i)]
    x0, y0 = min(p[0] for p in vicini), min(p[1] for p in vicini)
    scala = LARGHEZZA / (max(p[0] for p in vicini) - x0)
    altezza = round((max(p[1] for p in vicini) - y0) * scala)
    spostamenti, riquadri, sinistra = {}, [], 0
    for i in (i for i in scelti if istat[i] in lontani):
        p = punti(i)
        bx, by = min(a for a, _ in p), min(b for _, b in p)
        w, h = round((max(a for a, _ in p) - bx) * scala), round((max(b for _, b in p) - by) * scala)
        spostamenti[i] = (sinistra + MARGINE - round((bx - x0) * scala), altezza - h - MARGINE - round((by - y0) * scala))
        riquadri.append({"x": sinistra, "y": altezza - h - 2 * MARGINE, "w": w + 2 * MARGINE, "h": h + 2 * MARGINE})
        sinistra += w + 3 * MARGINE

    def sposta(linea, i):
        dx, dy = spostamenti.get(i, (0, 0))
        return [(round((x - x0) * scala) + dx, round((y - y0) * scala) + dy) for x, y in linea]

    comuni, di_chi = {}, {}
    for i in scelti:
        pezzi = []
        for poligono in forme[i]:
            for anello in poligono:
                linea = []
                for rif in anello:
                    arco = archi[rif // 2]
                    linea += arco[::-1] if rif % 2 else arco
                    di_chi.setdefault(rif // 2, []).append(i)
                pezzi.append(tracciato(sposta(linea, i), True))
        comuni[istat[i]] = "".join(pezzi)
        if not comuni[istat[i]]:
            sys.exit(f"Confini: {istat[i]} troppo piccolo per essere disegnato")
    tra_province = [a for a, di in sorted(di_chi.items()) if len(di) == 2 and unita["provinceOf"][di[0]] != unita["provinceOf"][di[1]]]
    print(f"✓ confini di {len(comuni)} Comuni, {LARGHEZZA}×{altezza}")
    return {
        "id": "confini-regione",
        "fonte": "ISTAT, confini delle unità amministrative al 1° gennaio 2026, versione generalizzata e semplificata dal progetto DoveVannoINostriSoldi",
        "larghezza": LARGHEZZA,
        "altezza": altezza,
        "riquadri": riquadri,
        "province": "".join(tracciato(sposta(archi[a], -1), False) for a in tra_province),
        "comuni": comuni,
    }


ESTRATTI = {
    "sede": ("sede-appalti.json", estrai_sede),
    "eta": ("eta.json", estrai_eta),
    "mappa": ("mappa.json", estrai_mappa),
    "confini": ("../grezzi/confini-regione.json", estrai_confini),
}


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
