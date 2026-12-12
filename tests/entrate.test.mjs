// Entrate SIOPE per voce: devono tornare con gli incassi per titolo e con i mesi.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const load = (name) => JSON.parse(readFileSync(new URL(`../src/data/caltagirone/${name}.json`, import.meta.url), "utf8"));
const entrate = load("entrate");
const siope = load("siope");
const somma = (o) => Object.values(o).reduce((a, b) => a + b, 0);

test("forma del dataset e almeno un anno completo", () => {
  assert.equal(entrate.id, "entrate");
  assert.ok(entrate.fonte.url && entrate.fonte.licenza && entrate.fonte.periodo);
  assert.ok(entrate.anni.some((a) => a.completo));
  const ids = entrate.gruppi.map((g) => g.id);
  for (const a of entrate.anni) for (const e of [a.citta, ...a.confronto]) assert.deepEqual(Object.keys(e.gruppi).sort(), [...ids].sort(), e.nome);
});

test("negli anni completi il totale della città è uguale agli incassi per titolo di siope.json", () => {
  for (const a of entrate.anni.filter((x) => x.completo)) {
    const s = siope.anni.find((x) => x.anno === a.anno && x.tipo === "incassi");
    if (!s) continue;
    assert.equal(a.citta.totaleCentesimi, s.citta.totaleCentesimi, `${a.anno}`);
    const propriSiope = s.citta.perTitolo.filter((t) => !["0", "7", "9"].includes(t.codice)).reduce((x, t) => x + t.centesimi, 0);
    assert.equal(a.citta.propriCentesimi, propriSiope, `${a.anno} propri`);
  }
});

test("i gruppi sommano agli incassi propri e i mesi pure", () => {
  for (const a of entrate.anni) {
    for (const e of [a.citta, ...a.confronto]) assert.equal(somma(e.gruppi), e.propriCentesimi, `${a.anno} ${e.nome}`);
    assert.equal(a.citta.mesiCentesimi.reduce((x, y) => x + y, 0), a.citta.propriCentesimi, `${a.anno} mesi`);
    assert.equal(a.citta.mesiCentesimi.length, a.ultimoMese);
  }
});

test("il recupero dell'evasione è una parte dei tributi", () => {
  for (const a of entrate.anni)
    for (const e of [a.citta, ...a.confronto]) {
      const tributi = e.gruppi.imu + e.gruppi.tari + e.gruppi.irpef + e.gruppi.altriTributi;
      assert.ok(e.recuperoEvasioneCentesimi >= 0 && e.recuperoEvasioneCentesimi <= tributi, `${a.anno} ${e.nome}`);
    }
});
