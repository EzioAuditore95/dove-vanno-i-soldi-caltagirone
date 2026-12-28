import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { sanzioniConcentrate, VOCE_SANZIONI_GENERICA } from "../src/lib/controlli-entrate.ts";

const anno = (mesi) => ({ anno: 2030, citta: { vociMesi: { [VOCE_SANZIONI_GENERICA]: mesi } } });

test("sanzioni concentrate: almeno il 90% in tre mesi", () => {
  const r = sanzioniConcentrate([anno([0, 100_000_00, 0, 50_000_00, 1_000_00])]);
  assert.deepEqual(r.mesi.map((m) => m.mese), [2, 4, 5]);
  assert.equal(r.euro, 151_000);
  assert.equal(sanzioniConcentrate([anno(Array(12).fill(20_000_00))]), null, "distribuite nell'anno");
  assert.equal(sanzioniConcentrate([anno([500_00])]), null, "somme piccole");
  assert.equal(sanzioniConcentrate([{ anno: 2030, citta: {} }]), null, "senza mesi");
});

test("i mesi della voce generica tornano con il totale dell'anno", () => {
  const { anni } = JSON.parse(readFileSync(new URL("../src/data/comune/entrate.json", import.meta.url), "utf8"));
  for (const a of anni) {
    const voce = a.citta.voci.find((v) => v.codice === VOCE_SANZIONI_GENERICA);
    if (voce) assert.equal(a.citta.vociMesi[VOCE_SANZIONI_GENERICA].reduce((t, c) => t + c, 0), voce.centesimi, String(a.anno));
  }
});
