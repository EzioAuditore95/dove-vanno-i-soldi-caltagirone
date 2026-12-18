// Registro curato a mano di Amministrazione trasparente: struttura e regole.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { bilanciInRitardo, durata, obblighiDaGuardare, ritardoGiorni } from "../src/lib/trasparenza.ts";

const v = JSON.parse(readFileSync(new URL("../src/data/comune/registro/trasparenza-verifica.json", import.meta.url), "utf8"));
const iso = /^\d{4}-\d{2}-\d{2}$/;

test("registro: ogni sezione ha norma, stato valido, link al sito del Comune e date nel formato giusto", () => {
  assert.match(v.verificatoIl, iso);
  assert.ok(v.prossimoControllo > v.verificatoIl);
  const ids = new Set();
  for (const o of v.obblighi) {
    assert.ok(!ids.has(o.id), `id ripetuto ${o.id}`);
    ids.add(o.id);
    for (const k of ["sezione", "norma", "chiede", "trovato"]) assert.ok(o[k]?.length > 0, `${o.id}: ${k}`);
    assert.ok(["vuota", "ferma", "incompleta", "in ritardo", "in regola"].includes(o.stato), o.id);
    assert.match(o.url, /^https:\/\//);
    if (o.ultimoAtto !== null) assert.match(o.ultimoAtto, iso);
  }
  for (const b of v.bilanci) {
    assert.match(b.scadenza, iso);
    assert.match(b.approvato, iso);
    assert.ok(b.atto.length > 0);
  }
});

test("bilanci: ritardi calcolati dalla scadenza, dal più lungo", () => {
  assert.equal(ritardoGiorni({ scadenza: "2025-04-30", approvato: "2025-09-30" }), 153);
  const r = bilanciInRitardo(v);
  assert.equal(r[0].documento, "Rendiconto 2021");
  assert.equal(r.length, v.bilanci.length);
  assert.equal(obblighiDaGuardare(v).length, v.obblighi.filter((o) => o.stato !== "in regola").length);
});

test("durata: giorni, mesi, anni", () => {
  assert.equal(durata(20), "20 giorni");
  assert.equal(durata(153), "5 mesi");
  assert.equal(durata(1095), "3 anni");
  assert.equal(durata(1125), "3 anni e 1 mese");
});

test("registro: non più di un anno oltre la data di ricontrollo", () => {
  const limite = new Date(`${v.prossimoControllo}T00:00:00Z`);
  limite.setUTCFullYear(limite.getUTCFullYear() + 1);
  assert.ok(new Date() < limite, `trasparenza-verifica.json andava ricontrollato entro il ${v.prossimoControllo}`);
});
