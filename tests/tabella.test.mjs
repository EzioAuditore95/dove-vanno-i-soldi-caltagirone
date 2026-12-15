// Tabelle con ricerca e filtri: ricerca senza accenti, filtri, ordinamento e indirizzo.
import assert from "node:assert/strict";
import { test } from "node:test";
import { dataOrdinabile, filtraRighe, indirizzoDaStato, normalizza, opzioniFiltro, statoDaIndirizzo } from "../src/lib/tabella.ts";

const riga = (id, titolo, importo, data, filtri) => ({
  id,
  importo,
  filtri,
  celle: [{ t: titolo, nota: `nota ${id}` }, { t: String(importo), v: importo }, { t: data ?? "Non disponibile", v: dataOrdinabile(data) }],
});
const righe = [
  riga("a", "Scuola di Città", 300, "2026-03-01", { stato: "In corso", gestione: "Il Comune" }),
  riga("b", "Strada provinciale", 100, null, { stato: "Concluso", gestione: "Altri enti" }),
  riga("c", "Scuola dell'infanzia", 200, "2025-01-15", { stato: "Concluso", gestione: "Il Comune" }),
];
const vuoto = { q: "", filtri: {}, ordine: null };

test("normalizza toglie accenti, apostrofi e maiuscole", () => {
  assert.equal(normalizza("  Città  dell'Infanzia "), "citta dell infanzia");
});

test("la ricerca vuole tutte le parole, in qualunque cella o nota", () => {
  assert.deepEqual(filtraRighe(righe, { ...vuoto, q: "scuola" }).map((r) => r.id), ["a", "c"]);
  assert.deepEqual(filtraRighe(righe, { ...vuoto, q: "scuola citta" }).map((r) => r.id), ["a"]);
  assert.deepEqual(filtraRighe(righe, { ...vuoto, q: "dell'infanzia" }).map((r) => r.id), ["c"]);
  assert.deepEqual(filtraRighe(righe, { ...vuoto, q: "nota b" }).map((r) => r.id), ["b"]);
});

test("i filtri vuoti non filtrano, quelli scelti sì", () => {
  assert.equal(filtraRighe(righe, { ...vuoto, filtri: { stato: "" } }).length, 3);
  assert.deepEqual(filtraRighe(righe, { ...vuoto, filtri: { stato: "Concluso", gestione: "Il Comune" } }).map((r) => r.id), ["c"]);
});

test("ordina per valore, i valori mancanti in fondo in tutti e due i versi", () => {
  assert.deepEqual(filtraRighe(righe, { ...vuoto, ordine: { col: 1, dir: -1 } }).map((r) => r.id), ["a", "c", "b"]);
  assert.deepEqual(filtraRighe(righe, { ...vuoto, ordine: { col: 2, dir: 1 } }).map((r) => r.id), ["c", "a", "b"]);
  assert.deepEqual(filtraRighe(righe, { ...vuoto, ordine: { col: 2, dir: -1 } }).map((r) => r.id), ["a", "c", "b"]);
  assert.deepEqual(filtraRighe(righe, { ...vuoto, ordine: { col: 0, dir: 1 } }).map((r) => r.id), ["c", "a", "b"]);
});

test("opzioni dei filtri dalla più frequente", () => {
  assert.deepEqual(opzioniFiltro(righe, "stato"), [{ valore: "Concluso", n: 2 }, { valore: "In corso", n: 1 }]);
});

test("date ordinabili", () => {
  assert.equal(dataOrdinabile("2026-03-01"), 20260301);
  assert.equal(dataOrdinabile("2026-03-01T10:00:00Z"), 20260301);
  assert.equal(dataOrdinabile(null), undefined);
});

test("lo stato va e torna dall'indirizzo; l'ordine predefinito non si scrive", () => {
  const pred = { col: 1, dir: -1 };
  const s = { q: " scuola ", filtri: { stato: "Concluso", gestione: "" }, ordine: { col: 2, dir: 1 } };
  const url = indirizzoDaStato(s, pred);
  assert.equal(url, "?q=scuola&stato=Concluso&ord=2-asc");
  assert.deepEqual(statoDaIndirizzo(url, ["stato", "gestione"]), { q: "scuola", filtri: { stato: "Concluso" }, ordine: { col: 2, dir: 1 } });
  assert.equal(indirizzoDaStato({ q: "", filtri: {}, ordine: pred }, pred), "");
  assert.deepEqual(statoDaIndirizzo("?altro=1&ord=x", ["stato"]), {});
});
