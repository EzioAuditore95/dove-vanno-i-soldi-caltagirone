// Stato delle fonti: il registro cambia solo quando cambia l'esito.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { aggiornaStato, esitoDaPasso, FONTI_SEGUITE, fontiFerme } from "../src/lib/stato-fonti.ts";

test("esito dai passi del workflow", () => {
  assert.equal(esitoDaPasso("success"), "ok");
  assert.equal(esitoDaPasso("failure"), "non-aggiornato");
  assert.equal(esitoDaPasso("skipped"), null);
  assert.equal(esitoDaPasso(""), null);
});

test("la data cambia solo quando cambia l'esito", () => {
  const r1 = aggiornaStato({}, { coesione: "non-aggiornato", rifiuti: "ok" }, "2026-12-14");
  assert.deepEqual(r1, { coesione: { esito: "non-aggiornato", dal: "2026-12-14" }, rifiuti: { esito: "ok", dal: "2026-12-14" } });
  const r2 = aggiornaStato(r1, { coesione: "non-aggiornato", rifiuti: "ok", anac: null }, "2026-12-21");
  assert.deepEqual(r2, r1, "stessa settimana di prima: niente da salvare");
  const r3 = aggiornaStato(r2, { coesione: "ok" }, "2026-12-28");
  assert.deepEqual(r3.coesione, { esito: "ok", dal: "2026-12-28" });
  assert.deepEqual(r3.rifiuti, r1.rifiuti);
});

test("fonti ferme, nell'ordine delle fonti seguite", () => {
  const ferme = fontiFerme({ anac: { esito: "non-aggiornato", dal: "2026-12-07" }, coesione: { esito: "non-aggiornato", dal: "2026-12-14" }, rifiuti: { esito: "ok", dal: "2026-12-14" } });
  assert.deepEqual(ferme.map((f) => [f.chiave, f.dataset, f.dal]), [["coesione", "opencoesione", "2026-12-14"], ["anac", "appalti", "2026-12-07"]]);
});

test("il registro salvato usa solo fonti seguite e date valide", () => {
  const r = JSON.parse(readFileSync(new URL("../src/data/comune/registro/stato-fonti.json", import.meta.url), "utf8"));
  assert.equal(r.id, "stato-fonti");
  for (const [k, s] of Object.entries(r.fonti)) {
    assert.ok(k in FONTI_SEGUITE, k);
    assert.ok(["ok", "non-aggiornato"].includes(s.esito), k);
    assert.match(s.dal, /^\d{4}-\d{2}-\d{2}$/, k);
  }
});
