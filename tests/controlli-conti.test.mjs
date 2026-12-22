// Controlli sui conti (src/lib/controlli-conti.ts), sui terreni non utilizzati
// (src/lib/patrimonio.ts) e sui progetti PNRR senza appalti: casi costruiti a
// mano e numeri attesi sui dati reali di Caltagirone.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { cassaTesoreria, debitoNonComunicato, speseSenzaVoce } from "../src/lib/controlli-conti.ts";
import { finoAlMese } from "../src/lib/format.ts";
import { terreniNonUtilizzati } from "../src/lib/patrimonio.ts";
import { progettiSenzaAppalto } from "../src/lib/controlli-appalti.ts";

const load = (name) => JSON.parse(readFileSync(new URL(`../src/data/comune/${name}.json`, import.meta.url), "utf8"));
const CITTA = JSON.parse(readFileSync(new URL("../scripts/comune.config.json", import.meta.url), "utf8")).citta;
const ente = (nome, pop, c205) => ({ nome, istat: "0", popolazione: pop, totaleCentesimi: 0, macro: [{ codice: "2.05", centesimi: c205 }] });

test("spese senza voce: sopra soglia solo oltre 3 volte la mediana e 20 euro per abitante", () => {
  const confronto = [1, 2, 3, 4, 5].map((i) => ente(`C${i}`, 1000, i * 500_000)); // 5..25 €/ab, mediana 15
  const sopra = speseSenzaVoce({ anno: 2025, completo: true, citta: ente("X", 1000, 5_000_000), confronto });
  assert.equal(sopra.perAbitante, 50);
  assert.equal(sopra.mediana, 15);
  assert.equal(sopra.posizione, 1);
  assert.equal(sopra.sopraSoglia, true);
  assert.equal(speseSenzaVoce({ anno: 2025, completo: true, citta: ente("X", 1000, 4_000_000), confronto }).sopraSoglia, false);
  // Con meno di 5 Comuni di confronto non si calcola.
  assert.equal(speseSenzaVoce({ anno: 2025, completo: true, citta: ente("X", 1000, 1), confronto: confronto.slice(0, 4) }), null);
});

test("spese senza voce: dati reali 2025", () => {
  const a = load("voci").anni.find((x) => x.anno === 2025);
  const s = speseSenzaVoce(a);
  assert.equal(Math.round(s.perAbitante * 10) / 10, 94.9);
  assert.equal(Math.round(s.mediana * 10) / 10, 4.8);
  assert.equal(s.posizione, 1);
  assert.equal(s.euroNac, 3380205.52);
  assert.equal(s.sopraSoglia, true);
});

test("cassa: anticipazioni ricevute e restituite, incassi da regolarizzare sui dati reali", () => {
  const c = cassaTesoreria(load("siope").anni);
  const a25 = c.find((x) => x.anno === 2025);
  const a26 = c.find((x) => x.anno === 2026);
  assert.equal(a25.anticipazioniRicevute, 858091.46);
  // Il 2026 cresce a ogni aggiornamento: si controlla il calcolo, non il numero del giorno.
  assert.ok(a26.anticipazioniRicevute >= 322923.6);
  assert.ok(a26.anticipazioniRestituite >= 1181015.06);
  const inc26 = load("siope").anni.find((a) => a.anno === 2026 && a.tipo === "incassi").citta;
  const daReg = inc26.perTitolo.find((t) => t.codice === "0").centesimi;
  assert.equal(a26.daRegolarizzare, daReg / 100);
  assert.ok(Math.abs(a26.quotaRegolarizzare - (daReg * 100) / inc26.totaleCentesimi) < 1e-6);
  assert.equal(a25.regolarizzareSopraSoglia, false);
});

test("debito non comunicato: solo i 31 dicembre calcolati dalla piattaforma", () => {
  const comuni = [
    { ipa: "x", nome: "X", debito: [{ periodo: "31/12/2024", tipo: "calcolato dalla piattaforma" }, { periodo: "30/06/2026", tipo: "calcolato dalla piattaforma" }, { periodo: "31/12/2025", tipo: "comunicato dal Comune" }] },
    { ipa: "y", nome: "Y", debito: [{ periodo: "31/12/2024", tipo: "comunicato dal Comune" }] },
  ];
  assert.deepEqual(debitoNonComunicato(comuni, "x").map((d) => [d.periodo, d.comunicatoDa, d.enti]), [["31/12/2024", 1, 1]]);
  const reali = debitoNonComunicato(load("pagamenti").comuni, CITTA.ipa);
  assert.deepEqual(reali.map((d) => [d.periodo, d.comunicatoDa, d.enti]), [["31/12/2024", 8, 13]]);
});

test("terreni non utilizzati del Comune: dati reali", () => {
  const dellEnte = (e) => e.toUpperCase().startsWith(`COMUNE DI ${CITTA.nome.toUpperCase()}`);
  const t = terreniNonUtilizzati(load("patrimonio").beni, dellEnte);
  assert.deepEqual(t.map((x) => x.tipologiaBene).slice(0, 2), ["Terreno boscato o con vegetazione di vario tipo", "Pascolo"]);
  assert.equal(t.reduce((a, x) => a + x.beni, 0), 381);
  assert.ok(Math.abs(t.reduce((a, x) => a + x.superficieMq, 0) - 18_696_531) < 1);
});

test("PNRR: progetti del Comune in corso senza aggiudicazioni con il loro CUP", () => {
  const p = [
    { cup: "A", stato: "In Corso", soggettoAttuatore: "COMUNE" },
    { cup: "B", stato: "In Corso", soggettoAttuatore: "COMUNE" },
    { cup: "C", stato: "Concluso", soggettoAttuatore: "COMUNE" },
    { cup: "D", stato: "In Corso", soggettoAttuatore: "ALTRO" },
  ];
  assert.deepEqual(progettiSenzaAppalto(p, [{ cig: "1", data: null, importoCentesimi: 1, fornitori: [], cup: ["A"] }], (s) => s === "COMUNE").map((x) => x.cup), ["B"]);
  const reali = progettiSenzaAppalto(load("pnrr").progetti, load("appalti").aggiudicazioni, (s) => s.toUpperCase().startsWith(`COMUNE DI ${CITTA.nome.toUpperCase()}`));
  assert.equal(reali.length, 5);
  assert.ok(reali.some((x) => x.cup === "B25F21000560001"));
});

test("siope.json: un anno è completo solo quando è finito", () => {
  const { anni, generato } = load("siope");
  for (const a of anni) if (a.completo) assert.ok(a.anno < Number(generato.slice(0, 4)), `${a.anno} non è ancora chiuso`);
});

test("finoAlMese: a dicembre l'anno è ancora in corso", () => {
  assert.equal(finoAlMese({ completo: false, ultimoMese: 9 }), " (fino a settembre)");
  assert.equal(finoAlMese({ completo: false, ultimoMese: 12 }), " (anno in corso)");
  assert.equal(finoAlMese({ completo: true, ultimoMese: 12 }), "");
});
