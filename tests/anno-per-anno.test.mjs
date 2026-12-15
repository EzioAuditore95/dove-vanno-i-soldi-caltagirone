import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { calcolaTitoliPerAnno } from "../src/lib/conti.ts";

const load = (name) => JSON.parse(readFileSync(new URL(`../src/data/comune/${name}.json`, import.meta.url), "utf8"));
const siope = load("siope");
const titoliPerAnno = () => calcolaTitoliPerAnno(load("voci").anni, load("entrate").anni);

test("anno per anno: negli anni interi i titoli dai nostri estratti coincidono con siope.json", () => {
  const anni = titoliPerAnno();
  assert.ok(anni.length >= 2);
  let confrontati = 0;
  for (const y of anni.filter((a) => a.completo)) {
    for (const tipo of ["incassi", "pagamenti"]) {
      const s = siope.anni.find((a) => a.tipo === tipo && a.anno === y.anno && a.completo);
      if (!s) continue;
      for (const cod of tipo === "incassi" ? ["1", "2", "3", "4"] : ["1", "2", "4"]) {
        const atteso = s.citta.perTitolo.find((t) => t.codice === cod)?.centesimi ?? 0;
        assert.equal(y[tipo][cod] ?? 0, atteso, `${tipo} ${y.anno} titolo ${cod}`);
        confrontati++;
      }
    }
  }
  assert.ok(confrontati >= 14, `confrontati solo ${confrontati} valori`);
});

test("anno per anno: l'anno in corso non è più vecchio di quello di siope.json", () => {
  const ultimo = titoliPerAnno().at(-1);
  const ultimoSiope = Math.max(...siope.anni.map((a) => a.anno));
  assert.ok(ultimo.anno >= ultimoSiope);
  if (!ultimo.completo) assert.match(ultimo.pubblicato ?? "", /^\d{4}-\d{2}-\d{2}$/);
});
