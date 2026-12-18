#!/usr/bin/env python3
"""Incarichi di consulenza e collaborazione conferiti dal Comune, messi a
confronto con quelli che il Comune ha comunicato alla banca dati nazionale.
Scrive src/data/comune/incarichi.json.

Due fonti:
- l'elenco che il Comune pubblica in Amministrazione trasparente, sezione
  «Consulenti e collaboratori» (art. 15 del D.Lgs. 33/2013). Il sito del Comune
  non risponde ai server di GitHub: il file «Elenco in formato aperto» si salva
  a mano dal browser in src/data/comune/registro/incarichi-trasparenza.csv,
  togliendo la colonna del codice fiscale (se c'è, lo script la ignora);
- la banca dati Consulenti pubblici del Dipartimento della funzione pubblica
  (PerlaPA, art. 53 c. 14 del D.Lgs. 165/2001): per ogni anno si contano gli
  incarichi a consulenti comunicati dal Comune, le autorizzazioni date ai suoi
  dipendenti e gli incarichi che altre amministrazioni dichiarano conferiti
  dal Comune ai loro dipendenti. Si leggono solo i totali, con il codice del
  Comune in comune.config.json (citta.perlapa).

Uso:  python3 -I scripts/estrai-incarichi.py [--salvato AAAA-MM-GG]
"""
import csv
import hashlib
import html
import io
import json
import re
import ssl
import sys
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CSV_COMUNE = ROOT / "src" / "data" / "comune" / "registro" / "incarichi-trasparenza.csv"
OUT = ROOT / "src" / "data" / "comune" / "incarichi.json"
CONFIG = json.loads((ROOT / "scripts" / "comune.config.json").read_text(encoding="utf-8"))
API = "https://adp-api.perlapa.gov.it/api/public/incarichi"
PERLAPA = "https://consulentipubblici.dfp.gov.it/"
UA = {"User-Agent": "Mozilla/5.0 (compatible; dove-vanno-i-soldi-civico)"}
# Primo anno da cercare su PerlaPA: la banca dati attuale parte dagli incarichi del 2018.
PRIMO_ANNO = 2018


def contesto_ssl():
    try:
        import certifi

        return ssl.create_default_context(cafile=certifi.where())
    except ImportError:
        return ssl.create_default_context()


def data_iso(d: str) -> str | None:
    m = re.fullmatch(r"(\d{2})/(\d{2})/(\d{4})", (d or "").strip())
    return f"{m[3]}-{m[2]}-{m[1]}" if m else None


def centesimi(v: str) -> int | None:
    """«30.000,00» → 3000000. Vuoto → None."""
    v = (v or "").strip()
    if not v:
        return None
    return round(float(v.replace(".", "").replace(",", ".")) * 100)


def pulisci(t: str) -> str:
    """Il CSV del Comune ha entità HTML senza punto e virgola («l&#39 assunzione», «&quot PNRR&quot ») e
    ha perso le lettere accentate («attivit?»). Si rimettono apostrofi e virgolette e, dove la parola
    finisce in «t?», la «à» (attività, comunità); gli altri «?» restano come li pubblica il Comune."""
    t = re.sub(r"&#39;?\s?", "'", t or "")
    t = re.sub(r"&quot;?\s?(.*?)&quot;?", r"«\1»", t)
    t = re.sub(r"\s*&quot;?", "", t)
    t = html.unescape(t)
    t = re.sub(r"(?<=[a-z]t)\?(?=[\s.,;:)]|$)", "à", t)
    return re.sub(r"\s+", " ", t).strip()


def tipo(descrizione: str) -> str:
    """Raggruppamento per la pagina, dalla descrizione dell'incarico."""
    d = descrizione.lower()
    if "commission" in d:
        return "Commissioni di concorso"
    if re.search(r"pnrr|ripresa e resilienza|fondi strutturali|pon |pon$|coesione|snai|professionisti al sud", d):
        return "PNRR e fondi europei"
    return "Altri incarichi"


def leggi_comune(testo: str) -> tuple[list[dict], int]:
    """Righe del CSV del Comune; le righe identiche (pubblicate due volte) si contano una volta."""
    righe = list(csv.DictReader(io.StringIO(testo.lstrip("\ufeff"))))
    visti, out, doppie = set(), [], 0
    for r in righe:
        r.pop("Codice Fiscale", None)
        chiave = tuple(sorted((k, (v or "").strip()) for k, v in r.items() if k))
        if chiave in visti:
            doppie += 1
            continue
        visti.add(chiave)
        descrizione = pulisci(r.get("Descrizione", ""))
        inizio = data_iso(r.get("Inizio", ""))
        out.append({
            "nominativo": pulisci(r.get("Nominativo", "")),
            "descrizione": descrizione,
            "tipo": tipo(descrizione),
            "rapporto": (r.get("Tipo Rapporto") or "").strip() or None,
            "inizio": inizio,
            "fine": data_iso(r.get("Fine", "")),
            "anno": int(inizio[:4]) if inizio else None,
            "compensoCentesimi": centesimi(r.get("Importo lordo", "")),
            "liquidatoCentesimi": centesimi(r.get("Importo Liquidato", "")) or None,
            "atto": pulisci(r.get("Provvedimento", "")) or None,
        })
    out.sort(key=lambda x: (x["inizio"] or "", x["nominativo"]), reverse=True)
    return out, doppie


def totale(percorso: str, parametri: dict) -> int:
    """Numero di incarichi che PerlaPA trova: lo dice l'intestazione Pagination."""
    q = urllib.parse.urlencode({**parametri, "PageNumber": 1, "PageSize": 1})
    req = urllib.request.Request(f"{API}/{percorso}?{q}", headers=UA)
    with urllib.request.urlopen(req, timeout=120, context=contesto_ssl()) as r:
        pag = r.headers.get("Pagination")
        if not pag:
            raise ValueError(f"PerlaPA: risposta senza conteggio per {percorso}")
        return int(json.loads(pag)["totalItems"])


def leggi_perlapa(codice: str, anni: range) -> list[dict]:
    out = []
    for anno in anni:
        out.append({
            "anno": anno,
            "consulenti": totale("incarichiConsulente", {"AnnoConferimento": anno, "CodiceUnivocoPa": codice}),
            "dipendentiAutorizzati": totale("incarichiDipendente", {"AnnoConferimento": anno, "CodiceUnivocoPa": codice}),
            "conferitiADipendentiPa": totale("incarichiDipendente", {"AnnoConferimento": anno, "ConferenteCodiceUnivocoPa": codice}),
        })
    return out


def main():
    sys.stdout.reconfigure(encoding="utf-8")  # la console di Windows non è UTF-8
    citta = CONFIG["citta"]
    grezzo = CSV_COMUNE.read_bytes()
    incarichi, doppie = leggi_comune(grezzo.decode("utf-8"))
    if not incarichi:
        sys.exit(f"Incarichi: nessuna riga in {CSV_COMUNE.relative_to(ROOT)}")
    adesso = datetime.now(timezone.utc)
    anni = range(PRIMO_ANNO, adesso.year + 1)
    perlapa = leggi_perlapa(citta["perlapa"], anni)

    con_anno = [x["anno"] for x in incarichi if x["anno"]]
    prima = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else None
    # Data in cui si è salvato l'elenco dal sito del Comune: --salvato AAAA-MM-GG, oppure quella
    # già registrata se il file non è cambiato, oppure oggi (si lancia lo script appena salvato il file).
    sha = hashlib.sha256(grezzo).hexdigest()
    if "--salvato" in sys.argv:
        salvato = sys.argv[sys.argv.index("--salvato") + 1]
    elif prima and prima.get("trasparenza", {}).get("sha256") == sha:
        salvato = prima["trasparenza"]["salvatoIl"]
    else:
        salvato = adesso.date().isoformat()
    payload = {
        "id": "incarichi",
        "titolo": "Incarichi di consulenza e collaborazione",
        "fonte": {
            "ente": f"Comune di {citta['nome']} · Amministrazione trasparente, Consulenti e collaboratori",
            "url": citta["incarichiUrl"],
            "licenza": "Dati di tipo aperto (art. 7 del D.Lgs. 33/2013)",
            "periodo": f"Incarichi iniziati dal {min(con_anno)} al {max(con_anno)}, elenco salvato il {salvato[8:]}/{salvato[5:7]}/{salvato[:4]}",
        },
        "avvertenze": [
            "L'elenco è quello che il Comune pubblica: un incarico che non ha pubblicato qui non compare.",
            "L'anno è quello di inizio dell'incarico: l'elenco del Comune non riporta la data di conferimento.",
            "Il compenso è quello lordo previsto; il Comune non indica quanto ha già pagato (la colonna «importo liquidato» è a zero).",
            *([f"Il Comune pubblica {doppie} {'riga' if doppie == 1 else 'righe'} due volte, identiche: qui si contano una volta."] if doppie else []),
            "Il sito del Comune non risponde ai server di GitHub: l'elenco si salva a mano dal browser e si aggiorna quando lo ricontrolliamo.",
        ],
        "trasparenza": {"url": citta["incarichiUrl"], "salvatoIl": salvato, "sha256": sha},
        "perlapa": {
            "url": PERLAPA,
            "codice": citta["perlapa"],
            "controllatoIl": adesso.date().isoformat(),
            "fonte": "Dipartimento della funzione pubblica · Banca dati Consulenti pubblici (PerlaPA)",
            "anni": perlapa,
        },
        "estratto": {"repository": PERLAPA, "scaricato": adesso.date().isoformat(), "file": [{"url": citta["incarichiUrl"], "sha256": sha}]},
        "generato": adesso.isoformat(),
        "incarichi": incarichi,
    }
    if prima:
        uguale = lambda d: json.dumps(
            {k: v for k, v in d.items() if k not in ("generato", "estratto")} | {"perlapa": {**d.get("perlapa", {}), "controllatoIl": None}}, sort_keys=True
        )
        if uguale(prima) == uguale(payload):
            print("= incarichi.json (invariato)")
            return
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    comunicati = sum(a["consulenti"] for a in perlapa)
    print(f"✓ incarichi.json: {len(incarichi)} incarichi pubblicati dal Comune, {comunicati} comunicati a PerlaPA dal {PRIMO_ANNO}")


if __name__ == "__main__":
    main()
