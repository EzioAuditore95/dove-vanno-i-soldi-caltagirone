// Promemoria per chi cura il sito: regole fiscali, file curati a mano.
import assert from "node:assert/strict";
import { test } from "node:test";
import { calcolaPromemoria } from "../src/lib/promemoria.ts";

const base = { oggi: "2026-12-12", annoFiscale: 2026, curati: [] };
const chiavi = (s) => calcolaPromemoria({ ...base, ...s }).map((p) => p.chiave);

test("niente promemoria quando tutto è in regola", () => {
  assert.deepEqual(chiavi({}), []);
});

test("regole fiscali: promemoria solo da agosto dell'anno dopo", () => {
  assert.deepEqual(chiavi({ oggi: "2027-07-31" }), []);
  assert.deepEqual(chiavi({ oggi: "2027-08-01" }), ["regole-fiscali-2027"]);
  assert.deepEqual(chiavi({ oggi: "2027-08-01", annoFiscale: 2027 }), []);
});

test("file curati: promemoria dal giorno del controllo, con la data nella chiave", () => {
  const curati = [{ id: "dissesto", titolo: "Il dissesto", prossimoControllo: "2027-06-30" }];
  assert.deepEqual(chiavi({ oggi: "2027-06-29", curati }), []);
  assert.deepEqual(chiavi({ oggi: "2027-06-30", curati }), ["ricontrollo-dissesto-2027-06-30"]);
});

test("le chiavi sono valide come etichette di GitHub (al massimo 50 caratteri, senza spazi)", () => {
  const curati = [{ id: "corte-conti", titolo: "x", prossimoControllo: "2027-06-30" }];
  for (const p of calcolaPromemoria({ ...base, oggi: "2028-09-01", curati })) {
    assert.match(p.chiave, /^[a-z0-9-]+$/, p.chiave);
    assert.ok(`promemoria:${p.chiave}`.length <= 50, p.chiave);
    assert.ok(p.titolo && p.corpo, p.chiave);
  }
});
