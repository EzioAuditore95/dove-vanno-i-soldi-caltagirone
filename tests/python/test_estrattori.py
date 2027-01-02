"""Test delle funzioni pure degli estrattori Python (niente rete).

Gli script hanno il trattino nel nome: si caricano con importlib.
Uso:  python -I -m unittest discover -s tests/python
"""
import csv
import json
import importlib.util
import io
import tempfile
import struct
import unittest
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def carica(nome: str):
    spec = importlib.util.spec_from_file_location(nome.replace("-", "_"), ROOT / "scripts" / f"{nome}.py")
    modulo = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(modulo)
    return modulo


voci = carica("estrai-siope-voci")
entrate = carica("estrai-siope-entrate")
rifiuti = carica("estrai-rifiuti")
differenziata = carica("estrai-differenziata")
coesione = carica("estrai-opencoesione")
pagamenti = carica("estrai-pagamenti")
trasferimenti = carica("estrai-trasferimenti")
anac = carica("estrai-appalti-anac")
amm = carica("estrai-amministratori")
inc = carica("estrai-incarichi")
rend = carica("estrai-rendiconti")
scuole = carica("estrai-scuole")
mappa = carica("estrai-mappa-comuni")


class SiopeTest(unittest.TestCase):
    def test_periodo_parziale(self):
        self.assertEqual(voci.periodo_parziale({"pubblicato": "2026-12-10", "ultimoMese": 11}), "anno in corso, dati pubblicati il 10/12/2026")
        self.assertEqual(voci.periodo_parziale({"ultimoMese": 11}), "anno in corso, fino al mese 11")

    def test_periodo_entrate(self):
        self.assertEqual(entrate.periodo({"anno": 2025, "completo": True}), "2025")
        self.assertEqual(entrate.periodo({"anno": 2026, "completo": False, "pubblicato": "2026-12-10"}), "2026 (anno in corso, dati pubblicati il 10/12/2026)")
        self.assertEqual(entrate.periodo({"anno": 2026, "completo": False, "ultimoMese": 9}), "2026 (anno in corso, fino al mese 9)")

    def test_gruppi_entrate(self):
        # La TARI ha tre codici diversi a seconda di come la registra il Comune.
        for codice in ("1.01.01.51.001", "1.01.01.61.001", "3.01.02.01.021"):
            self.assertEqual(entrate.gruppo(codice), "tari", codice)
        self.assertEqual(entrate.gruppo("1.01.01.06.001"), "imu")
        self.assertEqual(entrate.gruppo("4.02.01.01.001"), "capitale")
        # Soldi di passaggio: partite di giro, anticipazioni, da regolarizzare.
        for codice in ("9.01.01.01.001", "7.01.01.01.001", "0.00.00.00.000"):
            self.assertIsNone(entrate.gruppo(codice), codice)

    def test_ogni_titolo_proprio_ha_un_gruppo(self):
        attesi = {"1.01.01.99.001": "altriTributi", "1.03.01.01.001": "perequativi", "2.01.01.01.001": "stato", "2.01.01.02.001": "regione",
                  "2.01.05.01.001": "altriTrasferimenti", "3.02.02.01.001": "extratributarie", "4.03.01.01.001": "capitale", "6.01.01.01.001": "debito"}
        for codice, gruppo in attesi.items():
            self.assertEqual(entrate.gruppo(codice), gruppo, codice)

    def test_righe_csv_dallo_zip(self):
        with tempfile.TemporaryDirectory() as d:
            z = Path(d) / "SIOPE_USCITE.2026.zip"
            with zipfile.ZipFile(z, "w") as f:
                f.writestr("LEGGIMI.txt", "x")
                f.writestr("SIOPE_USCITE.2026.csv", "C_B428,U.1.03,12345\nC_B428,U.1.04,99\n".encode("latin-1"))
            self.assertEqual(list(voci.righe_csv(z, "SIOPE_USCITE")), [["C_B428", "U.1.03", "12345"], ["C_B428", "U.1.04", "99"]])


class RifiutiTest(unittest.TestCase):
    def test_numero(self):
        self.assertEqual(rifiuti.numero("1.412,641"), 1412.641)
        self.assertEqual(rifiuti.numero(" 64,79% "), 64.79)
        self.assertIsNone(rifiuti.numero("-"))
        self.assertIsNone(rifiuti.numero(""))

    def test_righe_saltano_intestazioni_e_totali(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "ispra.csv"
            p.write_text("Titolo del file\nIstatComune;Comune;RD (%)\n19087011;Caltagirone;65,36%\nTotale;;\n", encoding="utf-8-sig")
            self.assertEqual(list(rifiuti.righe(p)), [{"IstatComune": "19087011", "Comune": "Caltagirone", "RD (%)": "65,36%"}])


class OpenCoesioneTest(unittest.TestCase):
    def test_conversioni(self):
        self.assertEqual(coesione.euro_in_centesimi("1.234,56"), 123456)
        self.assertIsNone(coesione.euro_in_centesimi(" "))
        self.assertEqual(coesione.data_iso("20240131"), "2024-01-31")
        self.assertIsNone(coesione.data_iso("31/01/2024"))
        self.assertEqual(coesione.lista("A:::B::: "), ["A", "B"])


class PagamentiTest(unittest.TestCase):
    def test_periodo(self):
        self.assertEqual(pagamenti.periodo(2025, 12, "tempi"), "2025")
        self.assertEqual(pagamenti.periodo(2026, 6, "tempi"), "1° semestre 2026")
        self.assertEqual(pagamenti.periodo(2026, 6, "debito"), "30/06/2026")

    def test_estrai_tempi_intestazione_su_due_righe(self):
        citta = pagamenti.CITTA_IPA
        rows = [
            ("Titolo",),
            ("Gruppo", None, None, None, None, None),
            (None, "No. fatture", "Importo commerciale dovuto", "Importo commerciale pagato", "Tempo medio ponderato di pagamento", "Tempo medio ponderato di ritardo"),
            (f"Comune di prova ({citta.lower()})", 120, 1000.5, 900.25, 45.67, -14.33),
            ("Altro ente (C_XXXX)", 1, 1, 1, 1, 1),
        ]
        self.assertEqual(
            pagamenti.estrai_tempi(rows),
            {citta: {"ritardoGiorni": -14.3, "pagamentoGiorni": 45.7, "fatture": 120, "dovutoCentesimi": 100050, "pagatoCentesimi": 90025}},
        )

    def test_estrai_debito(self):
        citta = pagamenti.CITTA_IPA
        rows = [("Ente", "Codice", "Debito", "Nota"), ("Comune", citta, 1234.5, "Valore calcolato"), ("Altro", "C_XXXX", 1, "")]
        self.assertEqual(pagamenti.estrai_debito(rows), {citta: {"centesimi": 123450, "tipo": "calcolato dalla piattaforma"}})


LOG = """identifier;nome_dataset;nome_risorsa;numero_righe;formato;data;ultimaModifica
X;X;X_csv.csv;10;csv;28-10-2022;2026-01-15T12:19:43.106
X;X;X_json.json;10;json;28-10-2022;2026-01-15T12:20:00.000
X;X;20251201-X_csv.csv;5;csv;28-10-2022;2025-12-03T09:00:00.000
X;X;20260401-X_csv.csv;5;csv;28-10-2022;2026-04-02T10:13:01.152
X;X;20260401-X_csv.csv;5;csv;28-10-2022;2026-04-02T11:22:55.508
X;X;20260501-X_csv.csv;5;csv;28-10-2022;2026-05-22T14:51:56.125
"""


class AnacTest(unittest.TestCase):
    def test_pubblicazioni(self):
        completo, mesi = anac.pubblicazioni("agg", LOG.replace("X", "agg"))
        self.assertEqual(completo, "2026-01-15")
        self.assertEqual(mesi, {"20251201": "2025-12-03T09:00:00.000", "20260401": "2026-04-02T11:22:55.508", "20260501": "2026-05-22T14:51:56.125"})

    def test_mesi_dopo_la_copia_completa_e_comuni_ai_tre_dataset(self):
        logs = {d: LOG.replace("X", d) for d in anac.DATASET}
        logs["aggiudicatari"] = logs["aggiudicatari"].replace("20260501-aggiudicatari", "20260502-aggiudicatari")
        mesi, completo = anac.mesi_da_estrarre(logs)
        self.assertEqual(completo, "2026-01-15")
        self.assertEqual([m for m, _ in mesi], ["20260401"])  # 20251201 è prima della copia completa, 20260501 manca in un dataset

    def base(self):
        return {
            "fonte": {"ente": "ANAC", "url": "https://x", "licenza": "CC BY 4.0", "periodo": "p"},
            "avvertenze": ["a"],
            "estratto": {"commit": "c" * 40, "file": [{"percorso": "x", "sha256": "0" * 64}]},
            "riepilogo": {"awardCount": 1, "awardeeCount": 1, "awardValue": "100.00", "procedureCount": 2},
            "fornitori": [{"nome": "ALFA SRL", "aggiudicazioni": 1, "importoAttribuitoCentesimi": 10000, "posizionePerImporto": 1}],
            "aggiudicazioni": [{"cig": "A1", "data": "2025-01-10", "importoCentesimi": 10000, "attribuzione": "single-operator", "fornitori": ["ALFA SRL"]}],
        }

    def mesi(self):
        return {"mesi": [{
            "mese": "20260401",
            "file": [{"url": "https://dati.anticorruzione.it/opendata/download/dataset/cig/filesystem/20260401-cig_csv.zip", "sha256": "1" * 64, "ultimaModifica": "t"}],
            "cig": {"B2": {}},
            "aggiudicazioni": [
                {"cig": "B2", "id": "9", "data": "2026-03-01", "esito": "AGGIUDICATA", "importoCentesimi": 50000},
                {"cig": "A1", "id": "1", "data": "2025-01-10", "esito": "AGGIUDICATA", "importoCentesimi": 10000},  # già nella base
                {"cig": "B3", "id": "8", "data": "2026-03-02", "esito": "NON AGGIUDICATA", "importoCentesimi": 0},
                {"cig": "B4", "id": "7", "data": "2020-01-01", "esito": "AGGIUDICATA", "importoCentesimi": 700},  # prima del periodo della base
                {"cig": "B5", "id": "6", "data": "2026-03-03", "esito": "AGGIUDICATA", "importoCentesimi": 3000},
            ],
            "aggiudicatari": [
                {"cig": "B2", "id": "9", "codiceFiscale": "1", "denominazione": "ALFA SRL", "ruolo": "x"},
                {"cig": "B5", "id": "6", "codiceFiscale": "2", "denominazione": "BETA SPA", "ruolo": "MANDATARIA"},
                {"cig": "B5", "id": "6", "codiceFiscale": "3", "denominazione": "GAMMA SRL", "ruolo": "MANDANTE"},
            ],
        }]}

    def test_unisci(self):
        out, n = anac.unisci(self.base(), self.mesi())
        self.assertEqual(n, 2)
        self.assertEqual([a["cig"] for a in out["aggiudicazioni"]], ["B5", "B2", "A1"])
        self.assertEqual(out["aggiudicazioni"][0]["attribuzione"], "multi-operator")
        r = out["riepilogo"]
        self.assertEqual((r["awardCount"], r["awardValue"], r["attributedAwardValue"], r["unattributedAwardValue"]), (3, "630.00", "600.00", "30.00"))
        self.assertEqual(r["awardeeCount"], 3)  # ALFA dalla base, BETA e GAMMA nuovi
        alfa = next(f for f in out["fornitori"] if f["nome"] == "ALFA SRL")
        self.assertEqual((alfa["aggiudicazioni"], alfa["importoAttribuitoCentesimi"], alfa["posizionePerImporto"]), (2, 60000, 1))
        self.assertEqual(out["fonte"]["licenza"], "CC BY-SA 4.0")
        self.assertEqual(out["fonte"]["periodo"], "Aggiudicazioni dal 2025-01-10 al 2026-03-03")
        self.assertTrue(any(f.get("url", "").endswith("20260401-cig_csv.zip") for f in out["estratto"]["file"]))

    def test_unisci_due_volte_non_somma_due_volte(self):
        una, _ = anac.unisci(self.base(), self.mesi())
        due, _ = anac.unisci(una, self.mesi())
        for k in ("riepilogo", "fornitori", "aggiudicazioni", "avvertenze", "estratto", "fonte"):
            self.assertEqual(una[k], due[k], k)

    def test_unisci_aggiunge_oggetto_procedura_e_cup(self):
        salvati = self.mesi()
        salvati["mesi"][0]["cig"] = {"B2": {"oggetto": "LAVORI SCUOLA", "procedura": "AFFIDAMENTO DIRETTO", "contratto": "LAVORI", "pnrr": True}}
        salvati["storico"] = {"letti": {}, "cig": {"A1": {"oggetto": "VECCHIO", "procedura": "PROCEDURA APERTA", "contratto": "SERVIZI", "pnrr": False}}}
        salvati["cup"] = {"cig": {"B2": ["J1"]}}
        salvati["confrontoProcedure"] = {"anno": "2025", "enti": [{"nome": "X", "cig": 3}]}
        out, _ = anac.unisci(self.base(), salvati)
        per_cig = {a["cig"]: a for a in out["aggiudicazioni"]}
        self.assertEqual(per_cig["B2"]["oggetto"], "LAVORI SCUOLA")
        self.assertEqual((per_cig["B2"]["procedura"], per_cig["B2"]["contratto"], per_cig["B2"]["pnrr"], per_cig["B2"]["cup"]), ("AFFIDAMENTO DIRETTO", "LAVORI", True, ["J1"]))
        self.assertEqual((per_cig["A1"]["oggetto"], per_cig["A1"]["procedura"]), ("VECCHIO", "PROCEDURA APERTA"))
        self.assertNotIn("pnrr", per_cig["A1"])
        self.assertNotIn("oggetto", per_cig["B5"])
        self.assertEqual(out["procedure"]["anno"], "2025")
        # Rifare l'unione non lascia dettagli vecchi
        salvati["cup"] = {"cig": {}}
        due, _ = anac.unisci(out, salvati)
        self.assertNotIn("cup", next(a for a in due["aggiudicazioni"] if a["cig"] == "B2"))

    def test_dettaglio_cig(self):
        d = anac.dettaglio_cig({"oggetto_lotto": " LAVORI  DI   RIPARAZIONE ", "importo_lotto": "1234.5", "data_pubblicazione": "2025-03-01 00:00",
                                "tipo_scelta_contraente": "AFFIDAMENTO DIRETTO", "oggetto_principale_contratto": "LAVORI", "FLAG_PNRR_PNC": "1"})
        self.assertEqual((d["oggetto"], d["importoLottoCentesimi"], d["pubblicazione"], d["procedura"], d["contratto"], d["pnrr"]),
                         ("LAVORI DI RIPARAZIONE", 123450, "2025-03-01", "AFFIDAMENTO DIRETTO", "LAVORI", True))

    def test_denominazione_vuota_non_unisce_operatori_diversi(self):
        salvati = self.mesi()
        m = salvati["mesi"][0]
        m["aggiudicazioni"].append({"cig": "B6", "id": "5", "data": "2026-03-04", "esito": "AGGIUDICATA", "importoCentesimi": 100})
        m["aggiudicatari"] += [{"cig": "B2", "id": "9", "codiceFiscale": "9", "denominazione": "", "ruolo": "x"},
                               {"cig": "B6", "id": "5", "codiceFiscale": "8", "denominazione": "", "ruolo": "x"}]
        m["aggiudicatari"] = [s for s in m["aggiudicatari"] if not (s["cig"] == "B2" and s["denominazione"])]
        out, _ = anac.unisci(self.base(), salvati)
        senza = [f for f in out["fornitori"] if f["nome"] == anac.SENZA_NOME]
        self.assertEqual([f["aggiudicazioni"] for f in senza], [1, 1])
        self.assertNotIn("", [f["nome"] for f in out["fornitori"]])

    def test_mesi_indietro(self):
        self.assertEqual(anac.mesi_indietro("2026-02", 3), ["2026-02", "2026-01", "2025-12", "2025-11"])


class MappaComuniTest(unittest.TestCase):
    def contratti(self, top, rest):
        return {"n": 5, "abroad": 1, "unknown": 2, "several": 3, "top": top, "rest": rest}

    def test_sede_in_citta(self):
        r = mappa.riepilogo_contratti(self.contratti([[7, 100, 2], [4, 50, 1]], [3, 25, 2]), 4)
        self.assertEqual((r["localizzatoEuro"], r["inCittaEuro"], r["inCittaContratti"]), (175, 50, 1))

    def test_citta_assente(self):
        self.assertEqual(mappa.riepilogo_contratti(self.contratti([[7, 100, 2]], [0, 0, 0]), 4)["inCittaEuro"], 0)
        # Con luoghi minori sommati insieme non si può dire che in città sia zero.
        self.assertIsNone(mappa.riepilogo_contratti(self.contratti([[7, 100, 2]], [3, 25, 2]), 4))
        self.assertIsNone(mappa.riepilogo_contratti(None, 4))


class ConfiniTest(unittest.TestCase):
    def test_decodifica(self):
        # Un quadrato 10×10 fatto di un solo arco: 5 punti a differenze, poi 1 Comune, 1 poligono, 1 anello, 1 arco.
        def numero(n):
            out = b""
            while n > 127:
                out += bytes([n & 127 | 128])
                n >>= 7
            return out + bytes([n])
        segno = lambda n: numero(n * 2 if n >= 0 else -n * 2 - 1)
        passi = [(300, 5), (10, 0), (0, 10), (-10, 0), (0, -10)]
        dati = mappa.FIRMA + struct.pack("<II3d", 1, 1, 0, 0, 1) + numero(5) + b"".join(segno(x) + segno(y) for x, y in passi) + numero(1) + numero(1) + numero(1) + numero(0)
        archi, comuni = mappa.decodifica_confini(dati)
        self.assertEqual(archi, [[(300, 5), (310, 5), (310, 15), (300, 15), (300, 5)]])
        self.assertEqual(comuni, [[[[0]]]])
        with self.assertRaises(ValueError):
            mappa.decodifica_confini(dati + b"\0")

    def test_tracciato(self):
        self.assertEqual(mappa.tracciato([(1, 1), (5, 1), (5, 1), (5, 4), (1, 1)], True), "M1 1l4 0 0 3z")
        self.assertEqual(mappa.tracciato([(5, 4), (1, 2)], False), "M5 4l-4-2")
        self.assertEqual(mappa.tracciato([(1, 1), (1, 1)], True), "")

    def test_anno(self):
        self.assertEqual(mappa.anno_da_usare(["2024", "2025", "2026"], True, 2026), "2025")
        self.assertEqual(mappa.anno_da_usare(["2024", "2025", "2026"], False, 2026), "2026")


class RendicontiTest(unittest.TestCase):
    BASE = {"Esercizio Finanziario": "2025", "Codice Tipologia Soggetto": "ELCOMU", "Codice Regione": "19", "Codice Provincia": "87", "Codice Comune": "11"}

    def flusso(self, righe):
        testa = list(dict.fromkeys(k for r in righe for k in r))
        out = io.StringIO()
        w = csv.writer(out, delimiter=";", lineterminator="\n")
        w.writerow(testa)
        w.writerows([r.get(k, "") for k in testa] for r in righe)
        return io.StringIO(out.getvalue())

    def entrata(self, titolo, tipologia, categoria, acc, comp, res="", **altro):
        return {**self.BASE, "Codice Titolo Entrata Arconet": titolo, "Cod Tipologia Entrata Arconet": tipologia, "Cod Categoria Entrata Arconet": categoria,
                "Accertamenti": acc, "Riscossioni in C/Residui": res, "Riscossioni in C/Competenza": comp, **altro}

    def test_entrate(self):
        e = rend.leggi_entrate(self.flusso([
            self.entrata("01", "0101", "51", "100.10", "50", "7"),
            self.entrata("01", "0101", "61", "10", "5"),
            self.entrata("03", "0200", "02", "20", "2"),
            self.entrata("04", "0200", "02", "999", "999"),  # stesso codice, altro titolo: non sono multe
            self.entrata("01", "0101", "06", "1", "1", **{"Codice Tipologia Soggetto": "ELPROV"}),
        ]), 2025)
        r = rend.riscossione(e["087011"]["voci"])
        self.assertEqual(r["tari"], {"accertatoCentesimi": 11010, "riscossoCentesimi": 5500, "arretratiCentesimi": 700})
        self.assertEqual(r["multe"]["accertatoCentesimi"], 2000)
        self.assertIsNone(r["imu"])  # senza accertato la voce manca, non vale zero

    def test_anno_sbagliato(self):
        with self.assertRaises(ValueError):
            rend.leggi_entrate(self.flusso([self.entrata("01", "0101", "06", "1", "1")]), 2024)

    def test_spese(self):
        def spesa(programma, titolo, impegni):
            return {**self.BASE, "Codice Missione Arconet": "09", "Desc Missione Arconet": "Ambiente", "Codice Programma Arconet": programma,
                    "Desc Programma Arconet": "P" + programma, "Codice Titolo Spese Arconet": titolo, "Impegni": impegni}
        enti, nomi = rend.leggi_spese(self.flusso([spesa("03", "01", "70.5"), spesa("03", "02", "10"), spesa("02", "02", "5"), spesa("04", "01", "")]), 2025, {"087011"})
        m = enti["087011"][0]
        self.assertEqual((m["impegniCentesimi"], m["correnteCentesimi"], m["investimentiCentesimi"]), (8550, 7050, 1500))
        self.assertEqual([p["codice"] for p in m["programmi"]], ["02", "03"])
        self.assertEqual(nomi, {"09": "Ambiente"})

    def test_nomi_puliti(self):
        self.assertEqual(rend.pulito("Servizi istituzionali,  generali e di gestione"), "Servizi istituzionali, generali e di gestione")
        self.assertEqual(rend.pulito("Tutela delle attivita' culturali"), "Tutela delle attività culturali")
        self.assertEqual(rend.pulito("Tutela dell'ambiente"), "Tutela dell'ambiente")


class TestAmministratori(unittest.TestCase):
    TESTO = (
        '"Amministratori Comunali - elenco completo Italia"\n"Aggiornato al 24/08/2026"\n'
        '"codice_regione";"codice_provincia";"codice_comune";"denominazione_comune";"sigla_provincia";"popolazione_censita_alla_data_elezione";"cognome";"nome";"sesso";"data_nascita";"luogo_nascita";"descrizione_carica";"incarico";"data_elezione";"data_entrata_in_carica";"lista_appartenenza/collegamento";"titolo_studio";"professione"\n'
        '"19";"30";"0110";"ALFA";"CT";"1";"ROSSI";"MARIA";"F";"01/01/1970";"X";"Consigliere";"";"10/10/2021";"26/10/2021";"LISTA UNO";"Laurea";"Medico"\n'
        '"19";"30";"0110";"ALFA";"CT";"1";"BIANCHI";"LUCA";"M";"01/01/1970";"X";"Sindaco";"";"10/10/2021";"23/10/2021";"A | B";"";""\n'
        '"19";"30";"0110";"ALFA";"CT";"1";"VERDI";"ANNA";"F";"01/01/1970";"X";"Assessore";"Vicesindaco";"10/10/2021";"01/11/2021";"";"";""\n'
        '"19";"30";"0110";"ALFA";"CT";"1";"BIANCHI";"LUCA";"M";"01/01/1970";"X";"Assessore";"";"10/10/2021";"23/10/2021";"";"";""\n'
        '"19";"30";"0111";"ALFA";"PA";"1";"NERI";"PIA";"F";"01/01/1970";"X";"Sindaco";"";"10/10/2021";"23/10/2021";"";"";""\n'
    )

    def test_legge_data_e_righe(self):
        aggiornato, righe = amm.leggi(self.TESTO)
        self.assertEqual(aggiornato, "2026-08-24")
        self.assertEqual(len(righe), 5)

    def test_tiene_solo_il_comune_e_i_campi_pubblici(self):
        _, righe = amm.leggi(self.TESTO)
        p = amm.del_comune(righe, "Alfa", "CT")
        self.assertEqual([x["nome"] for x in p], ["Luca Bianchi", "Anna Verdi", "Maria Rossi"])
        self.assertEqual([x["carica"] for x in p], ["Sindaco", "Vicesindaco", "Consigliere"])
        self.assertEqual([x["organo"] for x in p], ["giunta", "giunta", "consiglio"])
        self.assertEqual(p[0]["liste"], ["A", "B"])
        self.assertEqual(p[2]["inCaricaDal"], "2021-10-26")
        self.assertEqual(set(p[0]), {"nome", "carica", "organo", "liste", "eletto", "inCaricaDal"})



class TestIncarichi(unittest.TestCase):
    TESTO = (
        "\ufeffTipo,Nominativo,Codice Fiscale,Importo lordo,Quota Variabile,Importo Liquidato,Tipo Rapporto,Natura Conferimento,Descrizione,Inizio,Fine,Motivazione,Ufficio,Provvedimento,Notepubbliche\n"
        'Consulenti e collaboratori,Arch. Uno,RSSMRA70A01B428X,"30.000,00","0,00",0,Prestazione Occasionale,Discrezionale,Incarico all&#39 Arch. Uno per l&#39 attivit? del PNRR,15/07/2026,,,,D.S. 72,\n'
        'Consulenti e collaboratori,Dott. Due,000,"1.745,50","0,00",0,Prestazione Occasionale,Discrezionale,Componente commissione del concorso,26/01/2024,27/01/2024,,,107,\n'
        'Consulenti e collaboratori,Dott. Due,000,"1.745,50","0,00",0,Prestazione Occasionale,Discrezionale,Componente commissione del concorso,26/01/2024,27/01/2024,,,107,\n'
        'Consulenti e collaboratori,Tre,000,"0,00","0,00",0,Collaborazione coordinata e continuativa,Discrezionale,"Esperto &quot Analista&quot  per la comunit? , revisore",01/05/2023,31/12/2025,,,,\n'
    )

    def test_righe_doppie_codice_fiscale_e_importi(self):
        righe, doppie = inc.leggi_comune(self.TESTO)
        self.assertEqual(doppie, 1)
        self.assertEqual([r["nominativo"] for r in righe], ["Arch. Uno", "Dott. Due", "Tre"])
        self.assertEqual([r["compensoCentesimi"] for r in righe], [3000000, 174550, 0])
        self.assertEqual([r["anno"] for r in righe], [2026, 2024, 2023])
        self.assertEqual(righe[1]["fine"], "2024-01-27")
        self.assertIsNone(righe[0]["fine"])
        self.assertNotIn("Codice Fiscale", righe[0])
        self.assertTrue(all("RSSMRA" not in json.dumps(r) for r in righe))

    def test_testo_ripulito(self):
        righe, _ = inc.leggi_comune(self.TESTO)
        self.assertEqual(righe[0]["descrizione"], "Incarico all'Arch. Uno per l'attività del PNRR")
        self.assertEqual(righe[2]["descrizione"], "Esperto «Analista» per la comunità , revisore")
        self.assertEqual(inc.pulisci("Dott. Schilir?"), "Dott. Schilir?")

    def test_tipo(self):
        righe, _ = inc.leggi_comune(self.TESTO)
        self.assertEqual([r["tipo"] for r in righe], ["PNRR e fondi europei", "Commissioni di concorso", "Altri incarichi"])


class Trasferimenti(unittest.TestCase):
    """Pagine della finanza locale del Ministero dell'Interno e relazioni sulle multe."""

    def test_importi(self):
        self.assertEqual(trasferimenti.centesimi("6.000.378,70"), 600037870)
        self.assertEqual(trasferimenti.centesimi("-3.915,34"), -391534)
        self.assertEqual(trasferimenti.centesimi("0"), 0)
        self.assertEqual(trasferimenti.centesimi("35,5"), 3550)
        for sbagliato in ("", "n.d.", "1,234.56"):
            with self.assertRaises(ValueError):
                trasferimenti.centesimi(sbagliato)

    def _spettanze(self, totale):
        voce = '<tr><td><a href="/x/cod_spett_sup/{}">{}</a></td><td>{}</td></tr>'
        return (
            '<table><tr><td>menu</td><td>9,99</td></tr></table><div id="center"><table><tr><th>Attribuzioni</th><th>Importo</th></tr>'
            + voce.format("003691", "FONDO DI SOLIDARIETA", "1.000,00")
            + voce.format("003730", "SOMME DA RECUPERARE", "-100,50")
            + f"<tr><td>TOTALE GENERALE ATTRIBUZIONI</td><td>{totale}</td></tr></table></div>"
        )

    def test_spettanze(self):
        s = trasferimenti.leggi_spettanze(self._spettanze("899,50"))
        self.assertEqual(s["totaleCentesimi"], 89950)
        self.assertEqual([(v["codice"], v["centesimi"]) for v in s["voci"]], [("003691", 100000), ("003730", -10050)])
        with self.assertRaises(ValueError):  # voci che non tornano con il totale
            trasferimenti.leggi_spettanze(self._spettanze("900,00"))
        with self.assertRaises(ValueError):  # pagina di errore
            trasferimenti.leggi_spettanze("<div id='center'>dati errati, riavviare la ricerca</div>")
        self.assertIsNone(trasferimenti.leggi_spettanze("Spettanza non determinata per questa tipologia ente per l'anno: 2027"))

    def test_pagamenti(self):
        testo = (
            '<div id="center"><table><tr><th>Descrizione Pagamento</th><th>Anno Spettanza</th><th>Importo</th><th>Data Pagam.</th></tr>'
            "<tr><td><a>FONDO DI SOLIDARIETA</a></td><td>2025</td><td>5.791.995,17</td><td>25-02-2026</td></tr></table>"
        )
        self.assertEqual(trasferimenti.leggi_pagamenti(testo), [{"data": "2026-02-25", "nome": "FONDO DI SOLIDARIETA", "annoSpettanza": 2025, "centesimi": 579199517}])
        self.assertEqual(trasferimenti.leggi_pagamenti("Non esistono pagamenti per l'anno: 2027"), [])
        with self.assertRaises(ValueError):
            trasferimenti.leggi_pagamenti("<html>manutenzione</html>")

    def test_elenco_multe_tiene_l_ultima_relazione(self):
        riga = "<tr><td>Relazione prodotta in data <strong>{}</strong> relativa a proventi dell'anno <strong>{}</strong></td><td><input onclick=\"downloadpdf({})\"></td></tr>"
        testo = riga.format("30/05/2026", 2025, 12) + riga.format("29/05/2026", 2025, 11) + riga.format("29/05/2025", 2024, 5)
        self.assertEqual([(r["anno"], r["documento"], r["presentata"]) for r in trasferimenti.leggi_elenco_multe(testo)], [(2024, 5, "2025-05-29"), (2025, 12, "2026-05-30")])

    def test_relazione_multe(self):
        testo = (
            "- i dati contenuti si intendono da rendiconto approvato:   NO\nQUADRO 1\nA) Proventi complessivi delle sanzioni\n€ 134.745,99\n"
            "B) Proventi complessivi\n€ 35.823,00\nC) 50% del totale\n€ 0,00\nD) 50% del totale\n€ 0,00\n"
            "TOTALE PROVENTI VIOLAZIONI AL CODICE DELLA STRADA € {}\nQuadro 2"
        )
        r = trasferimenti.leggi_relazione_multe(testo.format("170.568,99"))
        self.assertEqual((r["altreViolazioniCentesimi"], r["velocitaCentesimi"], r["totaleCentesimi"], r["rendicontoApprovato"]), (13474599, 3582300, 17056899, False))
        with self.assertRaises(ValueError):
            trasferimenti.leggi_relazione_multe(testo.format("170.000,00"))

    def test_differenziata_link_dei_mesi(self):
        base = "https://esempio.it/dati"
        testo = f'<a href="{base}/anno-2025/gennaio-2">x</a><a href="{base}/anno-2025/marzo/">x</a><a href="{base}/anno-2025/riepilogo-annuale">x</a>'
        self.assertEqual(differenziata.pagine_dei_mesi(testo, base), {(2025, 1): f"{base}/anno-2025/gennaio-2", (2025, 3): f"{base}/anno-2025/marzo"})

    def test_differenziata_tabella(self):
        riga = "<tr><th>{}</th><td>{}</td><td>{}</td><td>{}</td><td>0%</td></tr>"
        testo = "<div>Dati Raccolta RSU Marzo 2026</div><table class=\"tableDatiRD\">" + riga.format("ALFA", "1.000", "500", "1.500") + "{}" + "</table>"
        buono = testo.format(riga.format("BETA", "300", "200", "500") + riga.format("TOTALE ATO", "1.300", "700", "2.000"))
        titolo = "Dati Raccolta RSU marzo 2026"
        self.assertEqual(differenziata.leggi_tabella(buono, titolo, "Alfa"), ({"differenziataKg": 1000, "totaleKg": 1500}, {"differenziataKg": 1300, "totaleKg": 2000}, 2))
        with self.assertRaises(ValueError):  # il sito ha risposto con il mese di un altro anno
            differenziata.leggi_tabella(buono, "Dati Raccolta RSU marzo 2025", "Alfa")
        with self.assertRaises(ValueError):  # manca un Comune: la somma non dà il totale
            differenziata.leggi_tabella(testo.format(riga.format("TOTALE ATO", "1.300", "700", "2.000")), titolo, "Alfa")

    def test_differenziata_mesi_e_riepilogo(self):
        righe = [{"citta": {"differenziataKg": 60, "totaleKg": 100}}] * 12
        differenziata.controlla_anno(righe, {"differenziataKg": 720, "totaleKg": 1200})
        with self.assertRaises(ValueError):
            differenziata.controlla_anno(righe, {"differenziataKg": 800, "totaleKg": 1200})

    def test_trova_ente(self):
        enti = [{"id": "5190210330", "nome": "PATERNO' (CT)"}, {"id": "1010020010", "nome": "ENNA (XX)"}, {"id": "5190280090", "nome": "ENNA (EN)"}]
        self.assertEqual(trasferimenti.trova_ente(enti, "Paternò", "19")["id"], "5190210330")
        self.assertEqual(trasferimenti.trova_ente(enti, "Enna", "19")["id"], "5190280090")
        with self.assertRaises(ValueError):
            trasferimenti.trova_ente(enti, "Gela", "19")


class ScuoleTest(unittest.TestCase):
    def test_file_piu_recente(self):
        pagina = 'href="EDIANAGRAFESTA202120232420250714.csv" href="EDIANAGRAFESTA202120242520250806.csv" href="EDIANAGRAFESTA20171820180925.csv"'
        self.assertEqual(scuole.file_piu_recente(pagina, "EDIANAGRAFESTA"), "EDIANAGRAFESTA202120242520250806.csv")
        with self.assertRaises(ValueError):
            scuole.file_piu_recente(pagina, "EDIALTRO")

    def test_ciclo_e_valore(self):
        self.assertEqual(scuole.ciclo({"CTAA822024", "CTEE822018"}), "primo")
        self.assertEqual(scuole.ciclo({"CTPC047012"}), "secondo")
        self.assertEqual(scuole.ciclo({"CTPC047012", "CTMM822017"}), "misto")
        self.assertEqual([scuole.valore(v) for v in ({"SI"}, {"NO"}, {"SI", "NO"}, {"NON DEFINITO"}, set())], ["si", "no", "discorde", "non-definito", "non-definito"])

    def test_raggruppa_e_conta(self):
        riga = lambda edificio, scuola: {"CODICEEDIFICIO": edificio, "CODICESCUOLA": scuola, "CODICECOMUNE": "1"}  # noqa: E731
        sic = lambda edificio, ag, cpi: {"CODICEEDIFICIO": edificio, "CERTIFICATOSEGNALAZIONEAGIBILITA": ag, "CERTIFICATOPREVENZIONEINCENDI": cpi}  # noqa: E731
        e = scuole.raggruppa([riga("A", "CTAA1"), riga("A", "CTEE1"), riga("B", "CTPC1"), riga("C", "CTMM1")], [sic("A", "SI", "NO"), sic("A", "SI", "SI"), sic("B", "SI", "SI"), sic("C", "NO", "SI")])
        self.assertEqual(e["A"]["prevenzione"], "discorde")
        self.assertEqual(scuole.conta(list(e.values())), {"edifici": 2, "conAgibilita": 1, "conPrevenzioneIncendi": 1})


if __name__ == "__main__":
    unittest.main()
