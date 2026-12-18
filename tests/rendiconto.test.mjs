// Registri curati a mano del rendiconto e degli incarichi agli avvocati.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parametriDeficitari, recuperoEvasione, variazioneSpesa } from "../src/lib/rendiconto.ts";
import { legaliPerAnno } from "../src/lib/incarichi-legali.ts";

const leggi = (f) => JSON.parse(readFileSync(new URL(`../src/data/comune/registro/${f}.json`, import.meta.url), "utf8"));
const r = leggi("rendiconto-verifica");
const l = leggi("incarichi-legali");

test("rendiconto: 8 parametri, 3 fuori soglia, non deficitario", () => {
  const p = parametriDeficitari(r);
  assert.equal(p.totale, 8);
  assert.deepEqual(p.fuori.map((x) => x.codice), ["P2", "P3", "P8"]);
  assert.equal(p.soglia, 4);
  assert.equal(p.mancano, 1);
  assert.equal(p.deficitario, false);
});

test("rendiconto: recupero evasione a zero e spesa corrente in calo", () => {
  const e = recuperoEvasione(r);
  assert.equal(e.accertamentiCentesimi, 0);
  assert.equal(e.fondoCreditiCentesimi, 366501726);
  const s = variazioneSpesa(r);
  // Totali della relazione dei revisori: 37.328.696,11 € (2024) e 31.192.256,94 € (2025).
  assert.equal(s.precedente, 3732869611);
  assert.equal(s.anno, 3119225694);
});

test("rendiconto: ogni discordanza cita due fonti del registro", () => {
  for (const d of r.discordanze) {
    assert.ok(r.fonti[d.a.fonte] && r.fonti[d.b.fonte], d.tema);
  }
  for (const f of Object.values(r.fonti)) assert.match(f.url, /^https:\/\//);
});

test("incarichi legali: niente doppioni, tipi noti, 37 nel 2025 (da luglio) e 61 nel 2026", () => {
  const visti = new Set();
  for (const a of l.atti) {
    const k = `${a.data}-${a.numero}`;
    assert.ok(!visti.has(k), k);
    visti.add(k);
    assert.ok(["multe e riscossione", "amministrativo", "civile", "lavoro", "penale", "consulenza"].includes(a.tipo), k);
    assert.ok(a.data >= l.dal, k);
  }
  assert.deepEqual(legaliPerAnno(l).map((x) => [x.anno, x.atti, x.mesi]), [
    [2025, 37, 6],
    [2026, 61, 12],
  ]);
});

test("registri: non più di un anno oltre la data di ricontrollo", () => {
  for (const x of [r, l]) {
    const limite = new Date(x.prossimoControllo);
    limite.setFullYear(limite.getFullYear() + 1);
    assert.ok(new Date() < limite, `${x.titolo}: andava ricontrollato entro il ${x.prossimoControllo}`);
  }
});
