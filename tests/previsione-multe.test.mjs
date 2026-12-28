import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";

const { previsioni } = JSON.parse(readFileSync(new URL("../src/data/comune/registro/atti-verifica.json", import.meta.url), "utf8")).sanzioni;

test("previsioni sulle multe: i conti della delibera tornano", () => {
  assert.ok(previsioni.anni.length > 0);
  for (const p of previsioni.anni) {
    assert.equal(p.velocitaCentesimi + p.altreViolazioniCentesimi, p.entrataCentesimi, `entrate ${p.anno}`);
    assert.equal(p.entrataCentesimi - p.accantonatoCentesimi, p.disponibileCentesimi, `disponibile ${p.anno}`);
  }
  const d = previsioni.velocita;
  assert.equal(d.destinazioni.reduce((t, x) => t + x.centesimi, 0), d.disponibileCentesimi);
});
