import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { annoInCorso, cumulato, quota } from "../src/lib/differenziata.ts";

const load = (f) => JSON.parse(readFileSync(new URL(`../src/data/comune/${f}.json`, import.meta.url), "utf8"));
const d = load("differenziata");

test("differenziata: la percentuale di più mesi si calcola sui chili", () => {
  const m = (mese, rd, tot) => ({ mese, citta: { differenziataKg: rd, totaleKg: tot }, zona: { differenziataKg: rd * 2, totaleKg: tot * 2 } });
  const dati = { istat: "0", comuniZona: 2, anni: [{ anno: 2025, mesi: [m(1, 50, 100), m(2, 10, 100), m(3, 99, 100)] }, { anno: 2026, mesi: [m(1, 90, 100), m(2, 30, 300)] }] };
  const r = annoInCorso(dati);
  assert.equal(r.finoA, 2);
  assert.equal(quota(r.citta), 30);
  assert.equal(quota(r.cittaPrima), 30);
  assert.deepEqual(r.zona, { differenziataKg: 240, totaleKg: 800 });
});

test("differenziata: due anni di seguito, mesi senza buchi, il primo intero", () => {
  const [prima, ultimo] = d.anni;
  assert.equal(ultimo.anno, prima.anno + 1);
  assert.equal(prima.mesi.length, 12);
  for (const a of d.anni) {
    a.mesi.forEach((m, i) => {
      assert.equal(m.mese, i + 1);
      for (const q of [m.citta, m.zona]) assert.ok(q.differenziataKg > 0 && q.differenziataKg <= q.totaleKg);
      assert.ok(m.citta.totaleKg <= m.zona.totaleKg);
    });
  }
});

test("differenziata: per gli anni che ha anche ISPRA, le percentuali coincidono entro un punto", () => {
  for (const a of load("rifiuti").anni) {
    const mensile = d.anni.find((x) => x.anno === a.anno && x.mesi.length === 12);
    if (mensile) assert.ok(Math.abs(quota(cumulato(mensile, 12)) - a.citta.differenziataPercentuale) < 1);
  }
});
