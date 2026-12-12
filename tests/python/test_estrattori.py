"""Test delle funzioni pure degli estrattori Python (niente rete).

Gli script hanno il trattino nel nome: si caricano con importlib.
Uso:  python -I -m unittest discover -s tests/python
"""
import csv
import importlib.util
import io
import tempfile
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
coesione = carica("estrai-opencoesione")
pagamenti = carica("estrai-pagamenti")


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


if __name__ == "__main__":
    unittest.main()
