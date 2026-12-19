// Regole sulle singole aggiudicazioni ANAC (src/lib/controlli-appalti.ts):
// casi costruiti a mano e numeri attesi sui dati reali di Caltagirone.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { adesione, direttiSopraSoglia, direttiStessoCup, direttiStessoOperatore, gareConUnaOfferta, oggettiSimili, possibiliDoppi, senzaDoppi } from "../src/lib/controlli-appalti.ts";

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
  // Sette prestazioni diverse dello stesso progetto: non è la stessa prestazione divisa.
  assert.equal(cup[0].simili, null);
  assert.deepEqual(direttiStessoOperatore(reali).map((g) => g.chiave), ["DOG VILLAGE S.R.L.", "WINDTRE", "INTELISANO MAICOL"]);
  // GIAL discende dalla gara della SRR per i rifiuti: non è un affidamento diretto sopra soglia.
  assert.ok(!direttiSopraSoglia(reali).some((x) => x.cig === "BBAF991BDF"));
  assert.equal(direttiSopraSoglia(reali)[0].cig, "B533715DA6");
  // Luce e gas: ordini su convenzioni Consip (CIG «padre» in ANAC).
  for (const c of ["B719E86703", "B5C46BB9AC", "BCDAA7F200", "BCEA9F73C9"]) assert.ok(adesione(reali.find((x) => x.cig === c)), c);
  assert.deepEqual(gareConUnaOfferta(reali).map((x) => x.cig), ["BB67C21027", "BB67838618"]);
  const doppi = possibiliDoppi(reali);
  assert.equal(doppi[0].fornitori, "ENEL ENERGIA SPA");
  assert.equal(doppi.reduce((t, g) => t + g.eccedenzaCentesimi, 0), 222433840);
});

test("oggetti simili: stessa prestazione sì, prestazioni diverse dello stesso progetto no", () => {
  assert.ok(oggettiSimili("MANUTENZIONE STRADE COMUNALI LOTTO 1", "Manutenzione strade comunali lotto 2"));
  assert.ok(!oggettiSimili("DIREZIONE TECNICA E SUPPORTO AL RUP", "GESTIONE SERVIZIO BIKE"));
  assert.ok(!oggettiSimili("FORNITURA BIKE", "GESTIONE SERVIZIO BIKE E NOLEGGIO"));
  assert.ok(!oggettiSimili("", "QUALSIASI"));
});

test("stesso CUP: il gruppo con oggetti simili, se insieme supera la soglia", () => {
  const cup = { cup: ["CUP1"] };
  const g = direttiStessoCup([
    a("A", "2025-12-01", 60000, "X", { ...cup, oggetto: "MANUTENZIONE STRADE LOTTO 1" }),
    a("B", "2025-12-02", 50000, "Y", { ...cup, oggetto: "MANUTENZIONE STRADE LOTTO 2" }),
    a("C", "2025-12-03", 40000, "Z", { ...cup, oggetto: "MANUTENZIONE STRADE LOTTO 3" }),
    a("D", "2025-12-04", 30000, "W", { ...cup, oggetto: "DIREZIONE LAVORI" }),
  ]);
  assert.equal(g.length, 1);
  assert.deepEqual(g[0].simili.aggiudicazioni.map((x) => x.cig), ["A", "B", "C"]);
  assert.equal(g[0].simili.totaleCentesimi, 15000000);
});

test("adesioni: CIG «padre» in ANAC o dichiarata nell'oggetto; mai negli affidamenti diretti", () => {
  assert.ok(adesione({ accordoQuadro: "B762D9A179", oggetto: "FORNITURA ENERGIA ELETTRICA" }));
  assert.ok(adesione({ oggetto: "ADESIONE CONVENZIONE GAS" }));
  assert.ok(!adesione({ oggetto: "SERVIZIO CANILE" }));
  const grande = a("A", "2026-09-03", 1300000, "HERA", { accordoQuadro: "B762D9A179" });
  assert.equal(direttiSopraSoglia([grande]).length, 0);
});

test("una sola offerta: solo gare (non diretti né adesioni) da almeno un milione", () => {
  const g = (cig, extra) => ({ cig, data: "2026-06-30", importoCentesimi: 200_000_000, fornitori: ["X"], procedura: "PROCEDURA APERTA", ...extra });
  assert.deepEqual(
    gareConUnaOfferta([g("A", { offerte: 1 }), g("B", { offerte: 0, offerenti: 1 }), g("C", { offerte: 3 }), g("D", { offerte: 1, importoCentesimi: 50_000_000 }), g("E", { offerte: 1, procedura: D })]).map((x) => x.cig),
    ["A", "B"],
  );
});
