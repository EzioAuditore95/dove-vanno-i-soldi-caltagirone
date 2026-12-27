#!/usr/bin/env python3
"""Raccolta differenziata mese per mese, dalle tabelle della società che
organizza il servizio rifiuti della zona (citta.rifiutiMensili in
scripts/comune.config.json). ISPRA pubblica un anno solo alla fine del
successivo: questi dati, provvisori, coprono l'anno in corso.
Scrive src/data/comune/differenziata.json: l'ultimo anno con dati e quello prima.

Uso:  python3 -I scripts/estrai-differenziata.py
Non servono librerie esterne. Per ora si legge solo il formato della SRR Kalat
Ambiente: una pagina per mese, una riga per Comune e il totale della zona.
"""
import hashlib
import html
import json
import re
import ssl
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "src" / "data" / "comune" / "differenziata.json"
CONFIG = json.loads((ROOT / "scripts" / "comune.config.json").read_text(encoding="utf-8"))
UA = {"User-Agent": "Mozilla/5.0 (compatible; dove-vanno-i-soldi-civico)"}
MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"]


def contesto_ssl():
    try:
        import certifi

        return ssl.create_default_context(cafile=certifi.where())
    except ImportError:
        return ssl.create_default_context()


def scarica(url: str) -> str:
    for tentativo in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60, context=contesto_ssl()) as r:
                return r.read().decode("utf-8", "replace")
        except OSError:
            if tentativo == 2:
                raise
            time.sleep(3 * (tentativo + 1))
    raise AssertionError("irraggiungibile")


# ---------------------------------------------------------------- funzioni pure (provate nei test)
def pagine_dei_mesi(testo: str, base: str) -> dict[tuple[int, int], str]:
    """Link alle pagine mensili: (anno, mese) → indirizzo. Qualche indirizzo ha una coda («gennaio-2»):
    va preso dai link, perché senza la coda il sito rimanda al mese di un altro anno."""
    out = {}
    for url, anno, mese in re.findall(rf'({re.escape(base)}/anno-(\d{{4}})/([a-z]+)(?:-\d*)?)/?["\']', testo):
        if mese in MESI:
            out[(int(anno), MESI.index(mese) + 1)] = url
    return out


def leggi_tabella(testo: str, titolo: str, citta: str) -> tuple[dict, dict, int]:
    """Riga della città, totale della zona e numero di Comuni. Il sito, per un mese che
    non c'è, può rispondere con quello di un altro anno: il titolo deve essere quello atteso."""
    if titolo.lower() not in " ".join(re.sub(r"<[^>]+>", " ", testo).split()).lower():
        raise ValueError(f"La pagina non è «{titolo}»")
    tabella = re.search(r'<table[^>]*tableDatiRD.*?</table>', testo, re.S)
    if not tabella:
        raise ValueError("Tabella della raccolta non trovata")
    enti = {}
    for r in re.findall(r"<tr.*?</tr>", tabella[0], re.S | re.I):
        celle = [" ".join(html.unescape(re.sub(r"<[^>]+>", "", c)).split()) for c in re.findall(r"<t[dh][^>]*>(.*?)</t[dh]>", r, re.S | re.I)]
        if len(celle) != 5 or not re.fullmatch(r"[\d.]+", celle[1]):
            continue
        rd, resto, tot = (int(c.replace(".", "")) for c in celle[1:4])
        if abs(rd + resto - tot) > 1:
            raise ValueError(f"{celle[0]}: differenziata e resto non tornano con il totale")
        enti[celle[0].upper()] = {"differenziataKg": rd, "totaleKg": tot}
    zona = next((v for k, v in enti.items() if k.startswith("TOTALE")), None)
    comuni = {k: v for k, v in enti.items() if not k.startswith("TOTALE")}
    if citta.upper() not in comuni or not zona:
        raise ValueError(f"{citta} o il totale della zona mancano nella tabella")
    if abs(sum(c["totaleKg"] for c in comuni.values()) - zona["totaleKg"]) > len(comuni):
        raise ValueError("I Comuni non sommano al totale della zona")
    return comuni[citta.upper()], zona, len(comuni)


def controlla_anno(righe: list[dict], riepilogo: dict):
    """I dodici mesi della città devono dare il riepilogo annuale della stessa fonte (tolleranza 0,5%)."""
    for campo in ("differenziataKg", "totaleKg"):
        somma = sum(r["citta"][campo] for r in righe)
        if abs(somma - riepilogo[campo]) > riepilogo[campo] * 0.005:
            raise ValueError(f"{campo}: i mesi danno {somma}, il riepilogo annuale {riepilogo[campo]}")


def main():
    sys.stdout.reconfigure(encoding="utf-8")  # la console di Windows non è UTF-8
    citta = CONFIG["citta"]
    origine = citta.get("rifiutiMensili")
    if not origine:
        print("- citta.rifiutiMensili non impostato: nessun dato mensile sui rifiuti")
        return
    base = origine["url"].rstrip("/")
    indice = scarica(base)
    mesi = pagine_dei_mesi(indice, base)
    if not mesi:
        raise SystemExit(f"Nessuna pagina mensile trovata in {base}")
    ultimo = max(mesi)[0]

    anni, file_usati, comuni = [], [], 0
    for anno in (ultimo - 1, ultimo):
        righe = []
        dell_anno = sorted((mese, url) for (a, mese), url in mesi.items() if a == anno)
        with ThreadPoolExecutor(3) as gruppo:
            testi = list(gruppo.map(scarica, [url for _, url in dell_anno]))
        for (mese, url), testo in zip(dell_anno, testi):
            sua, zona, comuni = leggi_tabella(testo, f"Dati Raccolta RSU {MESI[mese - 1]} {anno}", citta["nome"])
            righe.append({"mese": mese, "citta": sua, "zona": zona})
            impronta = hashlib.sha256(json.dumps(righe[-1], sort_keys=True).encode()).hexdigest()
            file_usati.append({"url": url, "sha256": impronta, "nota": "impronta dei numeri letti, non della pagina"})
        if [r["mese"] for r in righe] != list(range(1, len(righe) + 1)):
            raise SystemExit(f"{anno}: mancano dei mesi in mezzo")
        anni.append({"anno": anno, "mesi": righe})
    if len(anni[0]["mesi"]) != 12:
        raise SystemExit(f"{ultimo - 1}: ci sono solo {len(anni[0]['mesi'])} mesi")
    url_riepilogo = f"{base}/anno-{ultimo - 1}/riepilogo-annuale"
    if url_riepilogo in indice:
        riepilogo, _, _ = leggi_tabella(scarica(url_riepilogo), f"Riepilogo Annuale RSU - Media ATO Anno {ultimo - 1}", citta["nome"])
        controlla_anno(anni[0]["mesi"], riepilogo)
    else:
        print(f"- {ultimo - 1}: riepilogo annuale non ancora pubblicato, mesi non ricontrollati")

    payload = {
        "id": "differenziata",
        "titolo": "Raccolta differenziata mese per mese",
        "fonte": {
            "ente": origine["ente"],
            "url": base,
            "licenza": "Nessuna licenza dichiarata: dati pubblici, citati con la fonte",
            "periodo": f"gennaio {ultimo - 1} – {MESI[len(anni[1]['mesi']) - 1]} {ultimo}",
        },
        "avvertenze": [
            "Sono dati provvisori della società che organizza il servizio: ISPRA pubblica quelli definitivi di un anno alla fine dell'anno dopo.",
            f"La zona comprende {comuni} Comuni, non i Comuni di confronto usati nel resto del sito.",
            "La percentuale cambia con le stagioni: ha senso confrontare gli stessi mesi di anni diversi.",
        ],
        "istat": citta["istat"],
        "comuniZona": comuni,
        "estratto": {"repository": base, "scaricato": datetime.now(timezone.utc).strftime("%Y-%m-%d"), "file": file_usati},
        "anni": anni,
    }

    # Non riscrivere se cambia solo la data di scaricamento.
    if OUT.exists():
        prima = json.loads(OUT.read_text(encoding="utf-8"))
        confronta = lambda d: json.dumps({**d, "estratto": {**d["estratto"], "scaricato": None}, "generato": None}, sort_keys=True)  # noqa: E731
        if confronta(prima) == confronta(payload):
            print("= differenziata.json (invariato)")
            return
    payload["generato"] = datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"✓ differenziata.json (aggiornato): {payload['fonte']['periodo']}")


if __name__ == "__main__":
    sys.exit(main())
