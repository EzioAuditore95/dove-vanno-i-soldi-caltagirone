// Registro dei debiti fuori bilancio (curato a mano) e suo riepilogo per anno.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { debitiPerAnno } from "../src/lib/debiti-fuori-bilancio.ts";

const r = JSON.parse(readFileSync(new URL("../src/data/comune/registro/debiti-fuori-bilancio.json", import.meta.url), "utf8"));

test("registro: ogni atto ha numero, data, lettera, tipo e causa, senza doppioni", () => {
  const chiavi = new Set();
  for (const a of r.atti) {
    assert.ok(Number.isInteger(a.numero) && /^\d{4}-\d{2}-\d{2}$/.test(a.data), JSON.stringify(a));
    assert.ok(([null, "a", "b", "c", "d", "e"]).includes(a.lettera) && a.tipo && a.causa, JSON.stringify(a));
    assert.ok(a.importoCentesimi === null || Number.isInteger(a.importoCentesimi));
    const k = `${a.data.slice(0, 4)}-${a.numero}`;
    assert.ok(!chiavi.has(k), `atto doppio ${k}`);
    chiavi.add(k);
  }
  assert.match(r.fonte.url, /^https:\/\//);
});

test("registro: non più di un anno oltre la data di ricontrollo", () => {
  const limite = new Date(r.prossimoControllo);
  limite.setFullYear(limite.getFullYear() + 1);
  assert.ok(new Date() < limite, `debiti-fuori-bilancio.json andava ricontrollato entro il ${r.prossimoControllo}`);
});

test("per anno: 13 atti nel 2023, 12 nel 2024, 11 nel 2025, 12 nel 2026", () => {
  const a = debitiPerAnno(r);
  assert.deepEqual(a.map((x) => [x.anno, x.atti, x.sentenze, x.senzaImpegno, x.commissari, x.pignoramenti]), [
    [2023, 13, 11, 0, 0, 5],
    [2024, 12, 12, 0, 0, 3],
    [2025, 11, 11, 0, 1, 0],
    [2026, 12, 10, 2, 1, 0],
  ]);
});
