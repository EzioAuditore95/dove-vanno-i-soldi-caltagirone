// Dissesto: file curato a mano. Le cifre devono avere una fonte, i pagamenti
// devono tornare con SIOPE e il file non deve invecchiare senza che ce ne accorgiamo.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const load = (name) => JSON.parse(readFileSync(new URL(`../src/data/caltagirone/${name}.json`, import.meta.url), "utf8"));
const d = load("dissesto");

test("tappe in ordine di data, ognuna con una fonte https", () => {
  const date = d.tappe.map((t) => t.data);
  assert.deepEqual([...date].sort(), date);
  for (const t of d.tappe) {
    assert.match(t.data, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(t.titolo && t.descrizione && t.fonte.nome, t.data);
    assert.match(t.fonte.url, /^https:\/\//, t.data);
  }
  assert.ok(d.tappe.some((t) => t.data === "2022-06-16"), "manca la dichiarazione di dissesto");
});

test("i pagamenti della gestione commissariale coincidono con quelli di voci.json negli anni in comune", () => {
  const voci = load("voci");
  for (const a of voci.anni) {
    const p = d.pagamentiGestione.anni.find((x) => x.anno === a.anno);
    const g = a.gestioneCommissariale.find((x) => x.dal === d.pagamentiGestione.dal);
    if (!p || !g) continue;
    // L'anno in corso può essere più avanti in uno dei due file: si confrontano solo gli anni chiusi.
    if (p.completo && a.completo) assert.equal(p.centesimi, g.totaleCentesimi, `${a.anno}`);
  }
});

test("il file curato ha una data di prossimo controllo e non è scaduto da più di un anno", () => {
  const prossimo = new Date(d.curato.prossimoControllo);
  assert.ok(!Number.isNaN(prossimo.getTime()));
  const unAnnoFa = new Date(Date.now() - 365 * 864e5);
  assert.ok(prossimo > unAnnoFa, `dissesto.json da ricontrollare (prossimo controllo ${d.curato.prossimoControllo})`);
});
