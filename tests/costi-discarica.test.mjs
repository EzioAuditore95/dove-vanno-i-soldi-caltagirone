import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { confrontoDiscarica } from "../src/lib/costi-discarica.ts";

const load = (f) => JSON.parse(readFileSync(new URL(`../src/data/comune/${f}.json`, import.meta.url), "utf8"));
const c = load("registro/costi-discarica");

test("discarica: tonnellate da fattura e tariffa, e spesa in più", () => {
  const r = confrontoDiscarica({
    ivaPercentuale: 10,
    impianti: { abituale: { centesimiTonnellata: 10000 }, sostitutivo: { centesimiTonnellata: 15000 } },
    mesi: [{ mese: 1, abituale: { centesimi: 110000 } }, { mese: 2, abituale: { centesimi: 110000 }, sostitutivo: { centesimi: 330000 } }],
  });
  assert.equal(Math.round(r.tonnellate), 40);
  assert.equal(Math.round(r.sostitutivoTonnellate), 20);
  assert.equal(r.totaleCentesimi, 550000);
  assert.equal(Math.round(r.extraCentesimi), 110000);
  assert.equal(r.rincaroPercentuale, 50);
});

test("discarica: le tonnellate delle fatture coincidono con l'indifferenziato mese per mese", () => {
  const anno = load("differenziata").anni.find((a) => a.anno === c.anno);
  // Quando la società d'ambito passa all'anno dopo, questo anno può non esserci più.
  if (!anno) return;
  for (const m of confrontoDiscarica(c).mesi) {
    const dati = anno.mesi.find((x) => x.mese === m.mese);
    if (!dati) continue;
    const indifferenziato = (dati.citta.totaleKg - dati.citta.differenziataKg) / 1000;
    const fatture = m.abituale.tonnellate + (m.sostitutivo?.tonnellate ?? 0);
    assert.ok(Math.abs(indifferenziato - fatture) < 1, `mese ${m.mese}: ${fatture} contro ${indifferenziato}`);
  }
});

test("discarica: ogni importo e ogni premio ha il suo atto, da ricontrollare entro la scadenza", () => {
  c.mesi.forEach((m, i) => {
    assert.equal(m.mese, i + 1);
    for (const f of [m.abituale, m.sostitutivo].filter(Boolean)) {
      assert.ok(Number.isInteger(f.centesimi) && f.centesimi > 0);
      assert.ok(f.atti.length > 0);
      for (const a of f.atti) assert.match(a.url, /^https:\/\/servizi\..+&id=\d+&codEstr=P_DIR$/);
    }
  });
  const rifiuti = load("rifiuti");
  for (const p of c.premi) {
    const ispra = rifiuti.anni.find((a) => a.anno === p.anno);
    if (ispra) assert.equal(p.percentuale, ispra.citta.differenziataPercentuale, `differenziata ${p.anno}`);
    assert.equal(p.esito === "si", p.centesimi !== undefined);
    assert.equal(p.esito === "non-trovato", !p.fonte);
    if (p.soglia !== null) assert.equal(p.percentuale >= p.soglia, p.esito === "si", `soglia ${p.anno}`);
  }
  assert.ok(c.prossimoControllo > c.verificatoIl);
  const limite = new Date(c.prossimoControllo);
  limite.setFullYear(limite.getFullYear() + 1);
  assert.ok(new Date() < limite, `costi-discarica.json andava ricontrollato entro il ${c.prossimoControllo}`);
});
