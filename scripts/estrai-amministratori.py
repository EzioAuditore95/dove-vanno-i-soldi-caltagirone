#!/usr/bin/env python3
"""Amministratori del Comune in carica (sindaco, giunta, consiglio) dall'Anagrafe
degli amministratori locali del Ministero dell'Interno (open data DAIT).
Scrive src/data/comune/amministratori.json.

Del file nazionale (circa 30 MB) si tengono solo le righe del Comune e solo i
campi che servono a capire chi governa: nome, carica, lista, date. Data e luogo
di nascita, titolo di studio e professione restano fuori.

Uso:  python3 -I scripts/estrai-amministratori.py
Il file scaricato resta in .cache/amministratori/.
"""
import csv
import hashlib
import io
import json
import re
import ssl
import sys
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / ".cache" / "amministratori"
OUT = ROOT / "src" / "data" / "comune" / "amministratori.json"
CONFIG = json.loads((ROOT / "scripts" / "comune.config.json").read_text(encoding="utf-8"))
PAGINA = "https://dait.interno.gov.it/elezioni/open-data/amministratori-locali-e-regionali-in-carica"
URL = "https://dait.interno.gov.it/documenti/ammcom.csv"
UA = {"User-Agent": "Mozilla/5.0 (compatible; dove-vanno-i-soldi-civico)"}

# Ordine in cui mostrare le cariche.
ORDINE = ["Sindaco", "Vicesindaco", "Assessore", "Presidente del consiglio", "Vicepresidente del consiglio", "Consigliere candidato sindaco", "Consigliere"]


def contesto_ssl():
    try:
        import certifi

        return ssl.create_default_context(cafile=certifi.where())
    except ImportError:
        return ssl.create_default_context()


def data_iso(d: str) -> str | None:
    m = re.fullmatch(r"(\d{2})/(\d{2})/(\d{4})", (d or "").strip())
    return f"{m[3]}-{m[2]}-{m[1]}" if m else None


def leggi(testo: str):
    """(data di aggiornamento, righe): il file ha un titolo e una riga «Aggiornato al» prima dell'intestazione."""
    righe = list(csv.reader(io.StringIO(testo), delimiter=";"))
    aggiornato = None
    for i, r in enumerate(righe[:10]):
        if r and (m := re.search(r"(\d{2}/\d{2}/\d{4})", r[0])) and "aggiornat" in r[0].lower():
            aggiornato = data_iso(m[1])
        if r and r[0] == "codice_regione":
            intest = r
            return aggiornato, [dict(zip(intest, x)) for x in righe[i + 1 :] if len(x) == len(intest)]
    raise ValueError("intestazione del file amministratori non trovata")


def ruolo(r: dict) -> str:
    """Carica da mostrare: l'incarico (vicesindaco, presidente del consiglio) prevale sulla carica."""
    return (r.get("incarico") or "").strip() or (r.get("descrizione_carica") or "").strip()


def del_comune(righe: list[dict], nome: str, sigla: str) -> list[dict]:
    out = []
    for r in righe:
        if r["denominazione_comune"].strip().upper() != nome.upper() or r["sigla_provincia"].strip().upper() != sigla.upper():
            continue
        liste = [x.strip() for x in (r.get("lista_appartenenza/collegamento") or "").split("|") if x.strip()]
        out.append({
            "nome": f"{r['nome'].strip().title()} {r['cognome'].strip().title()}",
            "carica": ruolo(r),
            "organo": "giunta" if r["descrizione_carica"].strip() in ("Sindaco", "Assessore") else "consiglio",
            "liste": liste,
            "eletto": data_iso(r.get("data_elezione")),
            "inCaricaDal": data_iso(r.get("data_entrata_in_carica")),
        })
    # Il sindaco che tiene per sé delle deleghe compare anche come assessore: basta una riga.
    sindaci = {x["nome"] for x in out if x["carica"] == "Sindaco"}
    out = [x for x in out if not (x["carica"] == "Assessore" and x["nome"] in sindaci)]
    pos = {c: i for i, c in enumerate(ORDINE)}
    out.sort(key=lambda x: (pos.get(x["carica"], len(ORDINE)), x["nome"]))
    return out


def main():
    sys.stdout.reconfigure(encoding="utf-8")  # la console di Windows non è UTF-8
    citta = CONFIG["citta"]
    CACHE.mkdir(parents=True, exist_ok=True)
    with urllib.request.urlopen(urllib.request.Request(URL, headers=UA), timeout=300, context=contesto_ssl()) as r:
        corpo = r.read()
    (CACHE / "ammcom.csv").write_bytes(corpo)
    aggiornato, righe = leggi(corpo.decode("utf-8-sig"))
    persone = del_comune(righe, citta["nome"], citta["provincia"]["sigla"])
    if not persone:
        sys.exit(f"Amministratori: {citta['nome']} non trovato nel file del Ministero dell'Interno")
    elezioni = sorted({p["eletto"] for p in persone if p["eletto"]})

    adesso = datetime.now(timezone.utc)
    payload = {
        "id": "amministratori",
        "titolo": "Amministratori del Comune in carica",
        "fonte": {
            "ente": "Ministero dell'Interno · Anagrafe degli amministratori locali e regionali",
            "url": PAGINA,
            "licenza": "Dati di tipo aperto (art. 52 del Codice dell'amministrazione digitale)",
            "periodo": f"In carica al {aggiornato[8:]}/{aggiornato[5:7]}/{aggiornato[:4]}" if aggiornato else "In carica",
        },
        "avvertenze": [
            "L'anagrafe è aggiornata dalle prefetture con le comunicazioni dei Comuni: dopo una nomina o una dimissione può passare qualche settimana.",
            "Del file nazionale teniamo solo nome, carica, liste e date. Data e luogo di nascita, titolo di studio e professione non li pubblichiamo.",
        ],
        "aggiornatoAl": aggiornato,
        "elezioni": elezioni,
        "estratto": {"repository": PAGINA, "scaricato": adesso.date().isoformat(), "file": [{"url": URL, "sha256": hashlib.sha256(corpo).hexdigest()}]},
        "generato": adesso.isoformat(),
        "persone": persone,
    }
    if OUT.exists():
        prima = json.loads(OUT.read_text(encoding="utf-8"))
        uguale = lambda d: json.dumps({k: v for k, v in d.items() if k not in ("generato", "estratto")}, sort_keys=True)
        if uguale(prima) == uguale(payload):
            print("= amministratori.json (invariato)")
            return
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"✓ amministratori.json: {len(persone)} amministratori in carica al {aggiornato}")


if __name__ == "__main__":
    main()
