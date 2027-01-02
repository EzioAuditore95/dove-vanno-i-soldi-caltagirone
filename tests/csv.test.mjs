// CSV della pagina /dati: formato leggibile dai fogli di calcolo italiani e
// totali uguali ai JSON da cui vengono.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { euroCsv, toCsv } from "../src/lib/csv.ts";
import { tabellaDataset } from "../src/lib/tabelle.ts";

const load = (name) => JSON.parse(readFileSync(new URL(`../src/data/comune/${name}.json`, import.meta.url), "utf8"));
const daEuro = (s) => (s === "" ? 0 : Math.round(Number(s.replace(",", ".")) * 100));

test("euroCsv: centesimi in euro con la virgola, senza migliaia", () => {
  assert.equal(euroCsv(123456), "1234,56");
  assert.equal(euroCsv(5), "0,05");
  assert.equal(euroCsv(-250), "-2,50");
  assert.equal(euroCsv(null), "");
  assert.equal(euroCsv(Number.NaN), "");
});

test("toCsv: BOM, punto e virgola, virgolette solo dove servono", () => {
  const s = toCsv({ colonne: ["a", "b", "c"], righe: [["x;y", 'di "Caltagirone"', 1.5], [true, null, "riga\nnuova"]] });
  assert.ok(s.startsWith("﻿a;b;c\r\n"));
  assert.ok(s.includes('"x;y";"di ""Caltagirone""";1,5\r\n'));
  assert.ok(s.includes('sì;;"riga\nnuova"\r\n'));
});

test("ogni riga ha tante celle quante sono le colonne", () => {
  for (const id of ["siope", "entrate", "trasferimenti", "rifiuti", "differenziata", "edifici-scolastici", "rendiconti", "sede-appalti", "eta", "mappa", "voci", "pagamenti", "irpef", "pnrr", "opencoesione", "appalti", "personale", "patrimonio"]) {
    const t = tabellaDataset(load(id));
    assert.ok(t && t.righe.length > 0, `${id}: tabella vuota`);
    for (const r of t.righe) assert.equal(r.length, t.colonne.length, `${id}: riga con ${r.length} celle`);
  }
  assert.equal(tabellaDataset(load("scuole")), null);
});

test("SIOPE: nel CSV i titoli della città sommano al totale del JSON, anno per anno", () => {
  const d = load("siope");
  const t = tabellaDataset(d);
  for (const y of d.anni) {
    const somma = t.righe.filter((r) => r[0] === y.anno && r[1] === y.tipo && r[3] === "città").reduce((s, r) => s + daEuro(r[8]), 0);
    assert.equal(somma, y.citta.totaleCentesimi, `${y.anno} ${y.tipo}`);
  }
});

test("voci e PNRR: totali del CSV uguali al JSON", () => {
  const v = load("voci");
  const tv = tabellaDataset(v);
  for (const y of v.anni) {
    const somma = tv.righe.filter((r) => r[0] === y.anno && r[2] === "città").reduce((s, r) => s + daEuro(r[7]), 0);
    assert.equal(somma, y.citta.totaleCentesimi, `voci ${y.anno}`);
  }
  const p = load("pnrr");
  const tp = tabellaDataset(p);
  assert.equal(tp.righe.reduce((s, r) => s + daEuro(r[8]), 0), p.progetti.reduce((s, x) => s + x.finanziamentoPnrrCentesimi, 0));
});

test("entrate: nel CSV le voci della città sommano agli incassi propri, anno per anno", () => {
  const d = load("entrate");
  const t = tabellaDataset(d);
  for (const y of d.anni) {
    const somma = t.righe.filter((r) => r[0] === y.anno && r[2] === "città" && !String(r[5]).startsWith("di cui")).reduce((s, r) => s + daEuro(r[6]), 0);
    assert.equal(somma, y.citta.propriCentesimi, `${y.anno}`);
  }
});
