// Operatori degli appalti: le righe dello stesso operatore diventano una.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { chiaveOperatore, nomeOperatore, unisciOperatori } from "../src/lib/operatori.ts";

const appalti = JSON.parse(readFileSync(new URL("../src/data/comune/appalti.json", import.meta.url), "utf8"));

test("la chiave ignora maiuscole, punteggiatura, accenti e forma societaria", () => {
  assert.equal(chiaveOperatore("windtre"), chiaveOperatore("WIND TRE S.P.A."));
  assert.equal(chiaveOperatore("Kibernetes s.r.l."), chiaveOperatore("KIBERNETES SRL"));
  assert.equal(chiaveOperatore("CANNAVÒ FRANCESCO"), chiaveOperatore("CANNAVO' FRANCESCO"));
  assert.equal(chiaveOperatore("ROSSI SRLS"), "ROSSI", "si toglie la forma più lunga, non solo SRL");
  assert.equal(chiaveOperatore("SPA"), "SPA", "un nome fatto solo di forma societaria resta com'è");
});

test("i nomi che non identificano nessuno non si uniscono", () => {
  assert.equal(chiaveOperatore("Denominazione non disponibile nei dati ANAC"), null);
  assert.equal(chiaveOperatore("Non identificato"), null);
  const r = unisciOperatori([
    { nome: "Denominazione non disponibile nei dati ANAC", aggiudicazioni: 1, importoAttribuitoCentesimi: 100 },
    { nome: "Denominazione non disponibile nei dati ANAC", aggiudicazioni: 1, importoAttribuitoCentesimi: 200 },
  ]);
  assert.equal(r.length, 2);
});

test("somma aggiudicazioni e importi e sceglie il nome più completo", () => {
  const r = unisciOperatori([
    { nome: "WIND TRE S.P.A.", aggiudicazioni: 1, importoAttribuitoCentesimi: 100 },
    { nome: "windtre", aggiudicazioni: 4, importoAttribuitoCentesimi: null },
    { nome: "ALTRO SRL", aggiudicazioni: 2, importoAttribuitoCentesimi: 50 },
  ]);
  assert.equal(r.length, 2);
  const w = r.find((o) => o.righe === 2);
  assert.deepEqual(w, { nome: "WIND TRE S.P.A.", aggiudicazioni: 5, importoAttribuitoCentesimi: 100, righe: 2, varianti: ["WIND TRE S.P.A.", "windtre"] });
  assert.equal(nomeOperatore(r)("Wind Tre SpA"), "WIND TRE S.P.A.");
  assert.equal(nomeOperatore(r)("Sconosciuto"), "Sconosciuto");
});

test("sui dati reali: nessun doppione e totali invariati", () => {
  const uniti = unisciOperatori(appalti.fornitori);
  const chiavi = uniti.map((o) => chiaveOperatore(o.nome)).filter(Boolean);
  assert.equal(new Set(chiavi).size, chiavi.length);
  const somma = (xs, f) => xs.reduce((s, x) => s + (f(x) ?? 0), 0);
  assert.equal(somma(uniti, (o) => o.aggiudicazioni), somma(appalti.fornitori, (o) => o.aggiudicazioni));
  assert.equal(somma(uniti, (o) => o.importoAttribuitoCentesimi), somma(appalti.fornitori, (o) => o.importoAttribuitoCentesimi));
  assert.ok(uniti.length < appalti.fornitori.length);
});
