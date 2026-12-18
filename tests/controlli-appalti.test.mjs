// Regole sulle singole aggiudicazioni ANAC (src/lib/controlli-appalti.ts):
// casi costruiti a mano e numeri attesi sui dati reali di Caltagirone.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { direttiSopraSoglia, direttiStessoCup, direttiStessoOperatore, possibiliDoppi, senzaDoppi } from "../src/lib/controlli-appalti.ts";

const reali = JSON.parse(readFileSync(new URL("../src/data/comune/appalti.json", import.meta.url), "utf8")).aggiudicazioni;
const D = "AFFIDAMENTO DIRETTO";
const a = (cig, data, euro, fornitore, extra = {}) => ({ cig, data, importoCentesimi: euro * 100, fornitori: [fornitore], procedura: D, contratto: "SERVIZI", ...extra });

test("possibili doppi: stesso operatore e importo entro 40 giorni, non oltre", () => {
  const g = possibiliDoppi([a("A", "2025-01-01", 1000, "X"), a("B", "2025-01-20", 1000, "x"), a("C", "2025-06-01", 1000, "X"), a("D", "2025-01-02", 999, "X")]);
  assert.equal(g.length, 1);
  assert.deepEqual(g[0].aggiudicazioni.map((x) => x.cig), ["A", "B"]);
  assert.equal(g[0].eccedenzaCentesimi, 100000);
  assert.deepEqual(senzaDoppi([a("A", "2025-01-01", 1000, "X"), a("B", "2025-01-20", 1000, "X")]).map((x) => x.cig), ["A"]);
});

test("possibili doppi: senza il nome dell'operatore non si confronta", () => {
  const n = "Denominazione non disponibile nei dati ANAC";
  assert.equal(possibiliDoppi([a("A", "2025-01-01", 1000, n), a("B", "2025-01-02", 1000, n)]).length, 0);
});

test("stesso CUP: almeno 3 affidamenti diretti sotto soglia in 30 giorni che insieme la superano", () => {
  const cup = { cup: ["CUP1"] };
  const base = [a("A", "2025-12-01", 60000, "X", cup), a("B", "2025-12-10", 50000, "Y", cup), a("C", "2025-12-20", 40000, "Z", cup)];
  assert.equal(direttiStessoCup(base)[0].totaleCentesimi, 15000000);
  // Oltre 30 giorni dal primo non fa più gruppo.
  assert.equal(direttiStessoCup([...base.slice(0, 2), a("C", "2026-01-15", 40000, "Z", cup)]).length, 0);
  // Sotto la soglia nell'insieme non conta.
  assert.equal(direttiStessoCup([a("A", "2025-12-01", 10000, "X", cup), a("B", "2025-12-02", 10000, "Y", cup), a("C", "2025-12-03", 10000, "Z", cup)]).length, 0);
  // Le adesioni a convenzioni restano fuori.
  assert.equal(direttiStessoCup(base.map((x, i) => (i === 0 ? { ...x, oggetto: "ADESIONE CONVENZIONE CONSIP" } : x))).length, 0);
});

test("lavori: la soglia è 150.000 euro, se il gruppo è fatto solo di lavori", () => {
  const l = { contratto: "LAVORI", cup: ["C"] };
  const g = [a("A", "2025-12-01", 50000, "X", l), a("B", "2025-12-02", 50000, "Y", l), a("C", "2025-12-03", 45000, "Z", l)];
  assert.equal(direttiStessoCup(g).length, 0);
  assert.equal(direttiStessoCup([...g.slice(0, 2), a("C", "2025-12-03", 45000, "Z", { cup: ["C"] })]).length, 1);
});

test("sopra soglia: 140.000 euro esatti non sono «inferiori» alla soglia", () => {
  assert.equal(direttiSopraSoglia([a("A", "2025-01-01", 140000, "X")]).length, 1);
  assert.equal(direttiSopraSoglia([a("A", "2025-01-01", 139999, "X")]).length, 0);
  assert.equal(direttiSopraSoglia([a("A", "2025-01-01", 500000, "X", { procedura: "PROCEDURA APERTA" })]).length, 0);
});

test("dati reali: i casi che il sito mostra", () => {
  const cup = direttiStessoCup(reali);
  assert.deepEqual(cup.map((g) => [g.chiave, g.aggiudicazioni.length, g.totaleCentesimi]), [["B97J19000090002", 7, 74337273]]);
  assert.deepEqual(direttiStessoOperatore(reali).map((g) => g.chiave), ["DOG VILLAGE S.R.L.", "WINDTRE", "INTELISANO MAICOL"]);
  assert.equal(direttiSopraSoglia(reali)[0].cig, "BBAF991BDF");
  const doppi = possibiliDoppi(reali);
  assert.equal(doppi[0].fornitori, "ENEL ENERGIA SPA");
  assert.equal(doppi.reduce((t, g) => t + g.eccedenzaCentesimi, 0), 222433840);
});
