#!/usr/bin/env python3
"""Soldi assegnati e pagati dallo Stato alla città e ai Comuni di confronto
(scripts/comune.config.json) e multe stradali dichiarate dal Comune, dalle
banche dati della finanza locale del Ministero dell'Interno.
Scrive src/data/comune/trasferimenti.json.

Uso:  python3 -I scripts/estrai-trasferimenti.py
Serve pypdf (requirements.txt) per le relazioni sulle multe, che sono in PDF.

Le pagine sono HTML in latin-1, una per ente e per anno:
  - spettanze: importi assegnati, per voce e per dettaglio della voce;
  - pagamenti: importi versati, con la data e l'anno a cui si riferiscono;
  - violazioniCdS: relazioni annuali sui proventi delle multe stradali.
Gli enti hanno un codice del Ministero, che si cerca per nome nell'elenco del sito.
"""
import hashlib
import html
import io
import json
import re
import ssl
import sys
import time
import unicodedata
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "src" / "data" / "comune" / "trasferimenti.json"
CONFIG = json.loads((ROOT / "scripts" / "comune.config.json").read_text(encoding="utf-8"))
SITO = "https://finanzalocale.interno.gov.it"
PAGINA = f"{SITO}/banchedati.html"
FLOC = f"{SITO}/apps/floc.php"
ENTI = f"{SITO}/apps/json/anag.json"
UA = {"User-Agent": "Mozilla/5.0 (compatible; dove-vanno-i-soldi-civico)"}
PRIMO_ANNO = 2023


def _contesto_ssl():
    # Il Python di python.org su macOS non usa i certificati di sistema: se c'è certifi lo usiamo.
    try:
        import certifi

        return ssl.create_default_context(cafile=certifi.where())
    except ImportError:
        return ssl.create_default_context()


SSL = _contesto_ssl()


def scarica(url: str) -> bytes:
    for tentativo in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60, context=SSL) as r:
                return r.read()
        except OSError:
            if tentativo == 2:
                raise
            time.sleep(3 * (tentativo + 1))
    raise AssertionError("irraggiungibile")


def pagina(percorso: str) -> str:
    return scarica(FLOC + percorso).decode("latin-1")


# ---------------------------------------------------------------- funzioni pure (provate nei test)
def centesimi(testo: str) -> int:
    """«-1.234,56» → -123456. Un importo scritto in altro modo è un errore, non uno zero."""
    t = testo.strip()
    if not re.fullmatch(r"-?\d{1,3}(\.\d{3})*(,\d{1,2})?|-?\d+(,\d{1,2})?", t):
        raise ValueError(f"Importo non riconosciuto: {testo!r}")
    intero, _, decimali = t.lstrip("-").replace(".", "").partition(",")
    valore = int(intero) * 100 + int(decimali.ljust(2, "0") or 0)
    return -valore if t.startswith("-") else valore


def righe(testo: str) -> list[list[str]]:
    """Celle di testo delle righe delle tabelle, dal contenuto della pagina in poi."""
    inizio = max(testo.find('id="center"'), 0)
    out = []
    for r in re.findall(r"<tr.*?</tr>", testo[inizio:], re.S | re.I):
        celle = re.findall(r"<t[dh][^>]*>(.*?)</t[dh]>", r, re.S | re.I)
        out.append([" ".join(html.unescape(re.sub(r"<[^>]+>", " ", c)).split()) for c in celle])
    return out


def _voci(testo: str, totale: str) -> tuple[list[tuple[str, int]], int]:
    """Righe «voce, importo» dopo l'intestazione, con il totale scritto dalla fonte."""
    tutte = righe(testo)
    inizio = next((i for i, r in enumerate(tutte) if r == ["Attribuzioni", "Importo"]), None)
    if inizio is None:
        raise ValueError("Tabella delle attribuzioni non trovata")
    voci = []
    for r in tutte[inizio + 1 :]:
        if len(r) != 2:
            continue
        if r[0].upper() == totale:
            tot = centesimi(r[1])
            if sum(v for _, v in voci) != tot:
                raise ValueError(f"Le voci non tornano con il totale {r[1]}")
            return voci, tot
        voci.append((r[0], centesimi(r[1])))
    raise ValueError(f"Riga «{totale}» non trovata")


def leggi_spettanze(testo: str):
    """Importi assegnati in un anno: voci con il loro codice e totale; None se l'anno non è ancora determinato."""
    if "Spettanza non determinata" in testo:
        return None
    voci, totale = _voci(testo, "TOTALE GENERALE ATTRIBUZIONI")
    codici = re.findall(r"cod_spett_sup/(\d+)", testo)
    if len(codici) != len(voci):
        raise ValueError(f"{len(voci)} voci ma {len(codici)} codici")
    return {"totaleCentesimi": totale, "voci": [{"codice": c, "nome": n, "centesimi": v} for c, (n, v) in zip(codici, voci)]}


def leggi_dettaglio(testo: str) -> list[dict]:
    voci, _ = _voci(testo, "TOTALE")
    return [{"nome": n, "centesimi": v} for n, v in voci]


def leggi_pagamenti(testo: str) -> list[dict]:
    if "Non esistono pagamenti" in testo:
        return []
    tutte = righe(testo)
    inizio = next((i for i, r in enumerate(tutte) if r and r[0] == "Descrizione Pagamento"), None)
    if inizio is None:
        raise ValueError("Tabella dei pagamenti non trovata")
    out = []
    for r in tutte[inizio + 1 :]:
        if len(r) == 4 and (m := re.fullmatch(r"(\d{2})-(\d{2})-(\d{4})", r[3])):
            out.append({"data": f"{m[3]}-{m[2]}-{m[1]}", "nome": r[0], "annoSpettanza": int(r[1]), "centesimi": centesimi(r[2])})
    if not out:
        raise ValueError("Nessun pagamento letto nella tabella")
    return out


def leggi_elenco_multe(testo: str) -> list[dict]:
    """Relazioni presentate: anno dei proventi, data e numero del PDF. Per ogni anno resta l'ultima."""
    per_anno = {}
    for blocco in re.findall(r"<tr.*?</tr>", testo, re.S | re.I):
        t = " ".join(re.sub(r"<[^>]+>", " ", blocco).split())
        m = re.search(r"prodotta in data (\d{2})/(\d{2})/(\d{4}) relativa a proventi dell'anno (\d{4})", t)
        n = re.search(r"downloadpdf\((\d+)\)", blocco)
        if m and n:
            r = {"anno": int(m[4]), "presentata": f"{m[3]}-{m[2]}-{m[1]}", "documento": int(n[1])}
            if r["anno"] not in per_anno or r["documento"] > per_anno[r["anno"]]["documento"]:
                per_anno[r["anno"]] = r
    return [per_anno[a] for a in sorted(per_anno)]


def leggi_relazione_multe(testo: str) -> dict:
    """Testo del PDF → proventi dichiarati (quadro 1) e da dove vengono i numeri."""
    t = " ".join(testo.split())
    quadro = t[t.index("QUADRO 1") :]

    def importo(inizio: str) -> int:
        m = re.search(re.escape(inizio) + r"[^€]*€ (-?[\d.,]+)", quadro)
        if not m:
            raise ValueError(f"«{inizio}» non trovato nella relazione")
        return centesimi(m[1])

    strada = importo("A) Proventi complessivi")
    velocita = [importo(f"{x}) ") for x in ("B", "C", "D")]
    totale = importo("TOTALE PROVENTI VIOLAZIONI AL CODICE DELLA STRADA")
    if strada + sum(velocita) != totale:
        raise ValueError("I proventi delle multe non tornano con il totale")
    m = re.search(r"si intendono da rendiconto approvato: (SI|NO)", t)
    return {
        "altreViolazioniCentesimi": strada,
        "velocitaCentesimi": sum(velocita),
        "totaleCentesimi": totale,
        "rendicontoApprovato": None if not m else m[1] == "SI",
    }


def _semplice(nome: str) -> str:
    """Solo lettere, senza accenti né apostrofi: «PATERNO'» e «Paternò» diventano uguali."""
    n = unicodedata.normalize("NFD", nome.upper())
    return re.sub(r"[^A-Z]", "", n)


def trova_ente(enti: list[dict], nome: str, regione: str) -> dict:
    """Codice e nome dell'ente nell'elenco del Ministero («CITTÀ (PR)»). Le cifre 2-3 del codice sono la regione."""
    trovati = [e for e in enti if _semplice(re.sub(r"\s*\([^()]*\)\s*$", "", e["nome"])) == _semplice(nome)]
    if len(trovati) > 1:
        trovati = [e for e in trovati if str(e["id"])[1:3] == regione]
    if len(trovati) != 1:
        raise ValueError(f"{nome}: {len(trovati)} enti nell'elenco del Ministero")
    return trovati[0]


# ---------------------------------------------------------------- scaricamento
def comuni_del_ministero() -> list[dict]:
    tipi = json.loads(scarica(ENTI).decode("latin-1"))
    citta = CONFIG["citta"]["nome"]
    # Una lista per tipo di ente: quella dei Comuni è la più lunga.
    comuni = max(tipi.values(), key=len)
    if not any(_semplice(e["nome"]).startswith(_semplice(citta)) for e in comuni):
        raise SystemExit(f"{citta} assente dall'elenco dei Comuni del Ministero")
    return comuni


def spettanze(codice: str, anno: int):
    return leggi_spettanze(pagina(f"/spettanze/index/codice_ente/{codice}/anno/{anno}/cod/1/md/0"))


def pagamenti(codice: str, anno: int) -> list[dict]:
    out = []
    for q in range(1, 5):
        out += leggi_pagamenti(pagina(f"/pagamenti/index/codice_ente/{codice}/anno/{anno}/cod/7/md/0/trimestri/{q}T/scelta_vista/1"))
    return sorted(out, key=lambda p: (p["data"], p["nome"], p["annoSpettanza"], p["centesimi"]))


def multe(codice: str, prima: dict | None) -> tuple[list[dict], list[dict]]:
    """Relazioni sulle multe e PDF da cui vengono, con l'impronta. I PDF già letti non si riscaricano."""
    note = {m["documento"]: m for m in prima["multe"]} if prima else {}
    impronte = {f["url"]: f for f in prima["estratto"]["file"] if "sha256" in f} if prima else {}
    out, file = [], []
    for r in leggi_elenco_multe(pagina(f"/violazioniCdS/index/codice_ente/{codice}/cod/38/md/0")):
        url = f"{FLOC}/violazioniCdS/downloadpdf/{r['documento']}"
        if r["documento"] in note and url in impronte:
            out.append(note[r["documento"]])
            file.append(impronte[url])
            continue
        import pypdf

        dati = scarica(url)
        testo = "\n".join(p.extract_text() for p in pypdf.PdfReader(io.BytesIO(dati)).pages)
        out.append({**r, **leggi_relazione_multe(testo), "url": url})
        file.append({"url": url, "sha256": hashlib.sha256(dati).hexdigest()})
    return out, file


def main():
    sys.stdout.reconfigure(encoding="utf-8")  # la console di Windows non è UTF-8
    prima = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else None
    oggi = datetime.now(timezone.utc)
    regione = CONFIG["citta"]["regione"]["codice"]
    comuni = comuni_del_ministero()
    citta = {**CONFIG["citta"], "ente": trova_ente(comuni, CONFIG["citta"]["nome"], regione)}
    confronto = [{**c, "ente": trova_ente(comuni, c["nome"], regione)} for c in CONFIG["confronto"]]

    anni = []
    # Poche richieste alla volta: è un sito pubblico, non un servizio per scaricamenti.
    with ThreadPoolExecutor(3) as giro:
        for anno in range(PRIMO_ANNO, oggi.year + 1):
            sua = spettanze(citta["ente"]["id"], anno)
            if sua is None:
                if anno < oggi.year:
                    raise SystemExit(f"Importi assegnati non trovati per il {anno}")
                continue
            dettagli = giro.map(
                lambda v, a=anno: leggi_dettaglio(
                    pagina(f"/spettanze/index/codice_ente/{citta['ente']['id']}/cod/1/anno/{a}/md/0/livello_voce/2/cod_spett_sup/{v['codice']}")
                ),
                sua["voci"],
            )
            for v, d in zip(sua["voci"], dettagli):
                if sum(x["centesimi"] for x in d) != v["centesimi"]:
                    raise SystemExit(f"{anno}, {v['nome']}: il dettaglio non torna con la voce")
                v["dettaglio"] = d
            altri = []
            for c, s in zip(confronto, giro.map(lambda c, a=anno: spettanze(c["ente"]["id"], a), confronto)):
                if s:
                    altri.append({"nome": c["nome"], "istat": c["istat"], "totaleCentesimi": s["totaleCentesimi"]})
            anni.append({"anno": anno, "inCorso": anno == oggi.year, "citta": {"nome": citta["nome"], "istat": citta["istat"], **sua}, "confronto": altri})

        versati = [p for elenco in giro.map(lambda a: pagamenti(citta["ente"]["id"], a), range(PRIMO_ANNO, oggi.year + 1)) for p in elenco]
    relazioni, pdf = multe(citta["ente"]["id"], prima)
    if not anni or not versati or not relazioni:
        raise SystemExit("Mancano gli importi assegnati, i pagamenti o le relazioni sulle multe")

    # Le pagine portano l'ora in cui sono state chieste, quindi l'impronta cambierebbe ogni volta: resta solo l'indirizzo.
    ente = citta["ente"]["id"]
    pagine = [
        {"url": f"{FLOC}/spettanze/index/codice_ente/{ente}/anno/{anni[-1]['anno']}/cod/1/md/0", "nota": "importi assegnati, una pagina per anno, ente e voce"},
        {"url": f"{FLOC}/pagamenti/index/codice_ente/{ente}/anno/{versati[-1]['data'][:4]}/cod/7/md/0/trimestri/1T/scelta_vista/1", "nota": "pagamenti, una pagina per trimestre"},
    ]
    payload = {
        "id": "trasferimenti",
        "titolo": "Soldi dallo Stato al Comune e multe stradali dichiarate",
        "fonte": {
            "ente": "Ministero dell'Interno · Finanza locale",
            "url": PAGINA,
            "licenza": "Nessuna licenza dichiarata: dati pubblici, citati con la fonte",
            "periodo": f"Importi assegnati {anni[0]['anno']}-{anni[-1]['anno']}; pagamenti fino al {'/'.join(reversed(versati[-1]['data'].split('-')))}; multe {relazioni[0]['anno']}-{relazioni[-1]['anno']}",
        },
        "avvertenze": [
            "Assegnato e pagato sono due cose diverse: lo Stato versa spesso in un anno somme assegnate per anni precedenti. Non vanno sommati tra loro né con gli incassi SIOPE, che contano gli stessi soldi quando arrivano in cassa.",
            "Ci sono solo i soldi che passano dalla finanza locale del Ministero dell'Interno: i fondi di altri ministeri, della Regione e dell'Unione europea non compaiono qui.",
            "Gli importi dell'anno in corso possono ancora cambiare: il Ministero aggiunge voci e recuperi durante l'anno.",
            "Le voci con il segno meno sono somme che lo Stato trattiene o recupera.",
            "Le multe sono quelle dichiarate dal Comune al Ministero ogni anno, entro il 31 maggio, per l'anno prima (art. 142, comma 12-quater del codice della strada). Non sono state verificate da noi.",
        ],
        "estratto": {"repository": PAGINA, "scaricato": oggi.strftime("%Y-%m-%d"), "file": pagine + pdf},
        "anni": anni,
        "pagamenti": versati,
        "multe": relazioni,
    }

    # Non riscrivere se cambia solo la data di scaricamento.
    if prima:
        confronta = lambda d: json.dumps({**d, "estratto": {**d["estratto"], "scaricato": None}, "generato": None}, sort_keys=True)  # noqa: E731
        if confronta(prima) == confronta(payload):
            print("= trasferimenti.json (invariato)")
            return
    payload["generato"] = oggi.isoformat(timespec="seconds").replace("+00:00", "Z")
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"✓ trasferimenti.json (aggiornato): {len(anni)} anni, {len(versati)} pagamenti, {len(relazioni)} relazioni sulle multe")


if __name__ == "__main__":
    sys.exit(main())
