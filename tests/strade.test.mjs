import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { contrattiStrade, pagamentiStrade, VOCE_STRADE } from "../src/lib/strade.ts";

const leggi = (f) => JSON.parse(readFileSync(new URL(`../src/data/comune/${f}.json`, import.meta.url), "utf8"));

test("pagamenti per le strade: solo gli anni in cui la voce c'è", () => {
  const anno = (a, voci) => ({ anno: a, completo: true, ultimoMese: 12, citta: { popolazione: 10, voci } });
  const r = pagamentiStrade([anno(2024, [{ codice: VOCE_STRADE, centesimi: 5000 }]), anno(2025, [{ codice: "1.03", centesimi: 1 }])]);
  assert.deepEqual(r.map((x) => [x.anno, x.euro, x.perAbitante]), [[2024, 50, 5]]);
});

test("contratti per le strade: lavori, non servizi o forniture", () => {
  const c = (oggetto, contratto, data) => ({ oggetto, contratto, data });
  const r = contrattiStrade([
    c("MANUTENZIONE STRADE COMUNALI", "LAVORI", "2025-01-01"),
    c("ANAGRAFE DELLE STRADE", "FORNITURE", "2025-02-01"),
    c("RIFACIMENTO TETTO SCUOLA", "LAVORI", "2025-03-01"),
    c("SEGNALETICA ORIZZONTALE", "LAVORI", "2025-04-01"),
  ]);
  assert.deepEqual(r.map((x) => x.data), ["2025-04-01", "2025-01-01"]);
});

test("i dati pubblicati hanno la voce delle strade e almeno un contratto", () => {
  assert.ok(pagamentiStrade(leggi("voci").anni).length > 0);
  assert.ok(contrattiStrade(leggi("appalti").aggiudicazioni).length > 0);
});
