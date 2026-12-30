import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { statoSchema, totaleAssunzioni } from "../src/lib/previsioni-bilancio.ts";

const p = JSON.parse(readFileSync(new URL("../src/data/comune/registro/previsioni-bilancio.json", import.meta.url), "utf8"));

test("previsioni di bilancio: i lavori del primo anno danno il totale del programma", () => {
  assert.equal(p.opere.anni[0].anno, p.anno);
  assert.equal(p.opere.interventi.reduce((t, i) => t + i.centesimi[0], 0), p.opere.anni[0].centesimi);
  assert.equal(p.opere.vincolateCentesimi + p.opere.altreCentesimi, p.opere.anni[0].centesimi);
  for (const i of p.opere.interventi) assert.equal(i.centesimi.length, p.opere.anni.length, i.nome);
  assert.ok(totaleAssunzioni(p) > p.personale.stipendiCentesimi);
});

test("previsioni di bilancio: il testo dice se il Consiglio ha votato", () => {
  assert.match(statoSchema({ ...p, approvatoConsiglio: null }), /non c'è ancora il voto del Consiglio/);
  assert.match(statoSchema({ ...p, approvatoConsiglio: "2027-02-10" }), /votato il 10 febbraio 2027/);
});
