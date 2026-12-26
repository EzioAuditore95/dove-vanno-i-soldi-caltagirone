// Pagina /mappa: dati, confini e calcoli di src/lib/mappa.ts.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { classe, formatta, legenda, posizione, soglie } from "../src/lib/mappa.ts";

const load = (f) => JSON.parse(readFileSync(new URL(`../src/data/${f}.json`, import.meta.url), "utf8"));
const CONFIG = JSON.parse(readFileSync(new URL("../scripts/comune.config.json", import.meta.url), "utf8"));
const d = load("comune/mappa");
const confini = load("grezzi/confini-regione");

test("ogni Comune della mappa ha i suoi confini, dentro il disegno, e viceversa", () => {
  assert.deepEqual(d.comuni.map((c) => c.istat).sort(), Object.keys(confini.comuni).sort());
  for (const c of [CONFIG.citta, ...CONFIG.confronto]) assert.ok(confini.comuni[c.istat], c.nome);
  for (const [istat, t] of Object.entries(confini.comuni)) {
    assert.match(t, /^(M\d+ \d+l[-\d ]+z)+$/, istat);
    for (const [, x, y] of t.matchAll(/M(\d+) (\d+)/g)) assert.ok(+x <= confini.larghezza && +y <= confini.altezza, istat);
  }
});

test("i valori della città coincidono con quelli delle altre pagine", () => {
  const mia = d.comuni.find((c) => c.istat === CONFIG.citta.istat);
  assert.equal(mia.valori.vecchiaia, load("comune/eta").citta.vecchiaia.at(-1));
  const anno = d.indicatori.find((i) => i.id === "correnti").anno;
  const siope = load("comune/siope").anni.find((a) => a.anno === anno && a.tipo === "pagamenti").citta;
  const correnti = siope.perTitolo.find((t) => t.codice === "1").centesimi / 100;
  assert.ok(Math.abs((mia.valori.correnti * siope.popolazione) / correnti - 1) < 0.01);
});

test("cinque classi di dimensione simile, e la legenda conta tutti i Comuni", () => {
  for (const i of d.indicatori) {
    const voci = legenda(i, d.comuni);
    assert.equal(voci.reduce((t, v) => t + v.comuni, 0), d.comuni.length, i.id);
    if (i.unita === "stato") continue;
    const s = soglie(d.comuni, i.id);
    assert.deepEqual(s, [...s].sort((a, b) => a - b));
    for (const v of voci.filter((x) => x.classe > 0)) assert.ok(v.comuni > d.comuni.length * 0.15, `${i.id}: ${v.testo} ha ${v.comuni} Comuni`);
  }
});

test("classi, posizione e formato", () => {
  assert.equal(classe(null, "euro", [1, 2, 3, 4]), 0);
  assert.equal(classe(0, "euro", [1, 2, 3, 4]), 1);
  assert.equal(classe(2, "euro", [1, 2, 3, 4]), 3);
  assert.equal(classe(2, "stato", []), 5);
  const c = [1, 2, 2, 3, null].map((v, i) => ({ istat: `${i}`, nome: "", provincia: "", abitanti: 1, valori: { x: v } }));
  assert.deepEqual(posizione(c, "x", 2), { sopra: 1, sotto: 1, totale: 4 });
  assert.equal(posizione(c, "x", null), null);
  assert.equal(formatta(null, "euro"), "dato assente");
  assert.equal(formatta(2, "stato"), "Dissesto");
  assert.equal(formatta(1.2, "giorni"), "1 giorno");
});
