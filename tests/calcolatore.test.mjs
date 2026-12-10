// Verifica la stima delle imposte sul reddito 2026 per un residente a
// Caltagirone. I valori attesi sono calcolati a mano dalle norme
// citate in src/lib/regole-fiscali-2026.ts.
import assert from "node:assert/strict";
import { test } from "node:test";
import { stimaImposte } from "../src/lib/calcolatore.ts";

const close = (actual, expected, label) =>
  assert.ok(Math.abs(actual - expected) < 0.01, `${label}: atteso ${expected}, ottenuto ${actual}`);

test("dipendente con 22.500 €: scaglione 23%, detrazione lavoro e ulteriore detrazione di 1.000 €", () => {
  const r = stimaImposte({ reddito: 22500, tipo: "dipendente" });
  close(r.irpefLorda, 5175, "IRPEF lorda");
  close(r.detrazioni, 2413.46 + 1000, "detrazioni");
  close(r.stato, 1761.54, "IRPEF netta allo Stato");
  close(r.regione, 276.75, "addizionale regionale Sicilia 1,23%");
  close(r.comune, 180, "addizionale comunale 0,8%");
  close(r.totale, 2218.29, "totale");
});

test("dipendente con 35.000 €: secondo scaglione al 33%, maggiorazione di 65 € e detrazione ridotta", () => {
  const r = stimaImposte({ reddito: 35000, tipo: "dipendente" });
  close(r.irpefLorda, 8750, "IRPEF lorda");
  close(r.detrazioni, 1367.27 + 625, "detrazioni");
  close(r.stato, 6757.73, "IRPEF netta");
  close(r.regione, 430.5, "addizionale regionale");
  close(r.comune, 280, "addizionale comunale");
});

test("pensionato con 12.000 €", () => {
  const r = stimaImposte({ reddito: 12000, tipo: "pensionato" });
  close(r.irpefLorda, 2760, "IRPEF lorda");
  close(r.detrazioni, 1729.74, "detrazione pensione");
  close(r.stato, 1030.26, "IRPEF netta");
  close(r.regione, 147.6, "addizionale regionale");
  close(r.comune, 96, "addizionale comunale");
});

test("autonomo con 60.000 €: nessuna detrazione oltre 50.000 €, addizionali ad aliquota unica", () => {
  const r = stimaImposte({ reddito: 60000, tipo: "autonomo" });
  close(r.irpefLorda, 18000, "IRPEF lorda");
  close(r.detrazioni, 0, "detrazioni");
  close(r.stato, 18000, "IRPEF netta");
  close(r.regione, 738, "addizionale regionale");
  close(r.comune, 480, "addizionale comunale");
});

test("se l'IRPEF netta è zero non si pagano neppure le addizionali", () => {
  const r = stimaImposte({ reddito: 8000, tipo: "dipendente" });
  assert.equal(r.stato, 0);
  assert.equal(r.regione, 0);
  assert.equal(r.comune, 0);
  assert.equal(r.totale, 0);
});

test("a Caltagirone l'addizionale comunale non ha soglia di esenzione: basta che sia dovuta l'IRPEF", () => {
  // 10.000 € da dipendente: IRPEF lorda 2.300 € meno 1.955 € di detrazione = 345 € dovuti, quindi addizionale dovuta.
  close(stimaImposte({ reddito: 10000, tipo: "dipendente" }).comune, 80, "addizionale comunale");
});

test("input non validi danno zero, mai NaN", () => {
  for (const reddito of [-5, Number.NaN, 0]) {
    const r = stimaImposte({ reddito, tipo: "dipendente" });
    assert.equal(r.totale, 0);
    assert.ok(Object.values(r).every((v) => typeof v !== "number" || Number.isFinite(v)));
  }
});

// ---------------------------------------------------------------- TARI e IMU 2026
import { TARI_DISPONIBILE, stimaImu, stimaTari } from "../src/lib/calcolatore.ts";

test("TARI 2026: coincide con la simulazione della delibera n. 48/2026 (51 m², 1 occupante)", () => {
  assert.equal(TARI_DISPONIBILE, true);
  close(stimaTari({ mq: 51, persone: 1 }).tari, 218.925, "TARI");
});

test("TARI 2026: 100 m² con 4 occupanti, più TEFA 5% e 7,60 € di componenti ARERA", () => {
  const t = stimaTari({ mq: 100, persone: 4 });
  close(t.tari, 352.38, "TARI");
  close(t.tefa, 17.62, "TEFA");
  close(t.arera, 7.6, "ARERA");
  close(t.totale, 377.6, "totale");
});

test("TARI 2026: oltre 6 occupanti vale la tariffa per 6 o più", () => {
  assert.deepEqual(stimaTari({ mq: 100, persone: 9 }), stimaTari({ mq: 100, persone: 6 }));
  close(stimaTari({ mq: 100, persone: 6 }).tari, 367.1, "TARI");
});

test("TARI: superficie nulla o non valida dà zero, mai NaN", () => {
  assert.equal(stimaTari({ mq: 0, persone: 2 }).totale, 0);
  assert.equal(stimaTari({ mq: Number.NaN, persone: 2 }).totale, 0);
});

test("IMU seconda casa: rendita × 1,05 × 160 × 1,06%", () => {
  close(stimaImu({ rendita: 500, tipo: "seconda-casa" }), 890.4, "IMU");
});

test("IMU abitazione principale di lusso: 0,6% meno 200 € di detrazione", () => {
  close(stimaImu({ rendita: 2000, tipo: "principale-lusso" }), 1816, "IMU");
  assert.equal(stimaImu({ rendita: 100, tipo: "principale-lusso" }), 0, "la detrazione non rende l'imposta negativa");
});

test("IMU: casa in comodato a figli o genitori, base imponibile dimezzata", () => {
  close(stimaImu({ rendita: 500, tipo: "comodato" }), 445.2, "IMU");
});

test("IMU: rendita assente o non valida dà zero", () => {
  assert.equal(stimaImu({ rendita: 0, tipo: "seconda-casa" }), 0);
  assert.equal(stimaImu({ rendita: -3, tipo: "seconda-casa" }), 0);
});
