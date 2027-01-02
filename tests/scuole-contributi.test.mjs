// Edifici scolastici (/scuole) e contributi dati dal Comune (/comune#contributi).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { contaEdifici, delCiclo, nomiScuole, sommaConti } from "../src/lib/scuole.ts";
import { pagatoAlleFamiglie, totaleContributi } from "../src/lib/contributi.ts";

const load = (f) => JSON.parse(readFileSync(new URL(`../src/data/comune/${f}.json`, import.meta.url), "utf8"));
const s = load("edifici-scolastici");
const c = load("registro/contributi");

test("scuole: il conto della città coincide con l'elenco degli edifici", () => {
  const { istat, nome, ...conto } = s.confronto[0];
  assert.ok(s.edifici.every((e) => e.codice.startsWith(istat)), nome);
  assert.deepEqual(contaEdifici(delCiclo(s.edifici, "primo")), conto);
  assert.equal(new Set(s.edifici.map((e) => e.codice)).size, s.edifici.length);
});

test("scuole: i certificati non superano gli edifici e l'Italia comprende i Comuni", () => {
  const tot = sommaConti(s.confronto);
  for (const x of [...s.confronto, s.italia]) assert.ok(x.conAgibilita <= x.edifici && x.conPrevenzioneIncendi <= x.edifici);
  assert.ok(s.italia.edifici > tot.edifici && s.italia.conAgibilita > tot.conAgibilita);
});

test("scuole: i nomi uguali di infanzia e primaria compaiono una volta", () => {
  assert.deepEqual(nomiScuole({ scuole: [{ codice: "1", nome: "S.ORSOLA" }, { codice: "2", nome: "S. ORSOLA" }, { codice: "3", nome: null }] }), ["S.ORSOLA", "3"]);
});

test("contributi: i beneficiari con nome sommano al gruppo, gli altri gruppi non hanno nomi", () => {
  for (const g of c.gruppi) {
    if (!g.beneficiari.length) continue;
    assert.equal(g.beneficiari.reduce((t, b) => t + b.centesimi, 0), g.centesimi, g.id);
    assert.equal(g.beneficiari.reduce((t, b) => t + b.contributi, 0), g.contributi, g.id);
    for (const b of g.beneficiari) assert.match(b.nome, /cooperativa|associazione|parrocchia|academy|center/i);
  }
  for (const id of ["non-abbienti", "altri-sociali", "affido"]) assert.deepEqual(c.gruppi.find((g) => g.id === id).beneficiari, []);
});

test("contributi: totale e confronto con le famiglie in SIOPE", () => {
  assert.deepEqual(totaleContributi({ gruppi: [{ contributi: 2, centesimi: 150 }, { contributi: 1, centesimi: 50 }] }), { contributi: 3, euro: 2 });
  const anni = [{ anno: 2025, citta: { voci: [{ codice: "1.04.02.02.999", centesimi: 300 }, { codice: "1.04.01.02.003", centesimi: 900 }] } }];
  assert.equal(pagatoAlleFamiglie(anni, 2025), 3);
  assert.equal(pagatoAlleFamiglie(anni, 2024), null);
});
