import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { cerca } from "../src/lib/ricerca.ts";
import { SEZIONI } from "../src/lib/sezioni.ts";

const INDICE = [
  { tipo: "Voce di bilancio", titolo: "Tassa sui rifiuti (TARI)", url: "/comune#entrate" },
  { tipo: "Pagina", titolo: "Rifiuti: raccolta differenziata e costo", url: "/rifiuti", parole: "tari spazzatura" },
  { tipo: "Domanda", titolo: "Che cos'è la mediana?", testo: "Il valore che sta nel mezzo.", url: "/domande#mediana" },
  { tipo: "Operatore", titolo: "Città Servizi S.r.l.", url: "/appalti/operatori/citta-servizi" },
];

test("trova senza badare ad accenti e maiuscole, e vuole tutte le parole", () => {
  assert.deepEqual(cerca(INDICE, "citta").map((v) => v.url), ["/appalti/operatori/citta-servizi"]);
  assert.deepEqual(cerca(INDICE, "CITTÀ servizi").map((v) => v.url), ["/appalti/operatori/citta-servizi"]);
  assert.deepEqual(cerca(INDICE, "citta mediana"), []);
  assert.deepEqual(cerca(INDICE, "   "), []);
});

test("cerca anche nel testo e nelle parole chiave, ma prima chi ha la parola nel titolo", () => {
  assert.deepEqual(cerca(INDICE, "nel mezzo").map((v) => v.url), ["/domande#mediana"]);
  assert.deepEqual(cerca(INDICE, "tari").map((v) => v.url), ["/comune#entrate", "/rifiuti"]);
});

test("si ferma al numero massimo di risultati", () => {
  const tante = Array.from({ length: 80 }, (_, i) => ({ tipo: "Pagina", titolo: `Voce ${i}`, url: `/x${i}` }));
  assert.equal(cerca(tante, "voce").length, 50);
  assert.equal(cerca(tante, "voce", 10).length, 10);
});

test("ogni sezione della ricerca porta a una pagina e a un'ancora che esistono", () => {
  for (const s of SEZIONI) {
    const [percorso, ancora] = s.url.split("#");
    const file = percorso === "/" ? "src/app/page.tsx" : `src/app${percorso}/page.tsx`;
    const sorgente = readFileSync(file, "utf8");
    if (ancora) assert.ok(sorgente.includes(`id="${ancora}"`), `${s.url}: nessun id="${ancora}" in ${file}`);
  }
});

test("le sezioni della ricerca non contengono il nome del Comune", () => {
  const { citta } = JSON.parse(readFileSync("scripts/comune.config.json", "utf8"));
  assert.ok(!JSON.stringify(SEZIONI).includes(citta.nome));
});
