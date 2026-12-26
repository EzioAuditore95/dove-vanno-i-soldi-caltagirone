// Rendiconti OpenBDAP: coerenza dell'estratto e calcoli di src/lib/rendiconti-bdap.ts.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { quota, quoteIncassate, spesaPerSettore, totaleRiscossione } from "../src/lib/rendiconti-bdap.ts";
import { euroCsv } from "../src/lib/csv.ts";
import { tabellaDataset } from "../src/lib/tabelle.ts";

const load = (f) => JSON.parse(readFileSync(new URL(`../src/data/comune/${f}.json`, import.meta.url), "utf8"));
const CONFIG = JSON.parse(readFileSync(new URL("../scripts/comune.config.json", import.meta.url), "utf8"));
const d = load("rendiconti");
const entrate = load("entrate");
const abitanti = (() => {
  const a = entrate.anni.filter((x) => x.completo).at(-1);
  return Object.fromEntries([a.citta, ...a.confronto].map((e) => [e.istat, e.popolazione]));
})();
const c = (a, r) => ({ accertatoCentesimi: a, riscossoCentesimi: r, arretratiCentesimi: 0 });

test("ogni Comune di confronto è presente o dichiarato mancante, e i programmi sommano alla missione", () => {
  for (const a of d.anni) {
    assert.equal(a.citta.istat, CONFIG.citta.istat);
    assert.equal(a.confronto.length + a.senzaRendiconto.length, CONFIG.confronto.length, `${a.anno}`);
    for (const e of [a.citta, ...a.confronto]) {
      for (const m of e.missioni) {
        assert.ok(d.missioni[m.codice], `missione ${m.codice} senza nome`);
        assert.equal(m.programmi.reduce((s, p) => s + p.impegniCentesimi, 0), m.impegniCentesimi, `${a.anno} ${e.nome} ${m.codice}`);
      }
    }
  }
});

test("gli incassi di IMU e TARI del rendiconto stanno entro il 2% di quelli SIOPE dello stesso anno", () => {
  let confrontati = 0;
  for (const a of d.anni) {
    const s = entrate.anni.find((x) => x.anno === a.anno && x.completo);
    if (!s) continue;
    for (const [voce, codice] of [["imu", "1.01.01.06.001"], ["tari", "1.01.01.51.001"]]) {
      const r = a.citta.riscossione[voce];
      const siope = s.citta.voci.find((v) => v.codice === codice)?.centesimi;
      if (!r || !siope) continue;
      confrontati++;
      assert.ok(Math.abs((r.riscossoCentesimi + r.arretratiCentesimi) / siope - 1) < 0.02, `${voce} ${a.anno}`);
    }
  }
  assert.ok(confrontati > 0, "nessun anno in comune con SIOPE");
});

test("l'anticipazione non restituita coincide con quella letta a mano negli allegati", () => {
  const r = load("registro/rendiconto-verifica");
  const a = d.anni.find((x) => x.anno === r.anno);
  assert.equal(a.citta.missioni.find((m) => m.codice === "60").impegniCentesimi, r.anticipazione.nonRestituitaCentesimi);
});

test("quota: senza accertato non esiste, e il totale somma solo le voci presenti", () => {
  assert.equal(quota(null), null);
  assert.equal(quota(c(200, 50)), 25);
  assert.equal(quota(totaleRiscossione({ imu: c(100, 80), tari: c(100, 20), multe: null })), 50);
  assert.equal(totaleRiscossione({ imu: null, tari: null, multe: null }), null);
});

test("mediana del totale solo tra i Comuni con tutte le voci, e solo se sono almeno cinque", () => {
  const ente = (istat, r) => ({ nome: istat, istat, riscossione: r, missioni: [] });
  const pieno = { imu: c(100, 50), tari: c(100, 50), multe: c(100, 50) };
  const y = (confronto) => ({ voci: d.voci, missioni: {}, fuoriSettore: [], anni: [{ anno: 2025, citta: ente("0", pieno), confronto, senzaRendiconto: [], regione: { nome: "R", comuni: 1, riscossione: pieno }, italia: { comuni: 1, riscossione: pieno } }] });
  const cinque = ["1", "2", "3", "4", "5"].map((i) => ente(i, pieno));
  const tot = (x) => quoteIncassate(x).find((r) => r.id === "totale").mediana;
  assert.equal(tot(y([...cinque, ente("6", { ...pieno, multe: null, imu: c(100, 100) })])), 50);
  assert.equal(tot(y(cinque.slice(1))), null);
});

test("spesa per settore: niente accantonamenti, prestiti e partite di giro, dal più grande al più piccolo", () => {
  const s = spesaPerSettore(d, abitanti);
  assert.ok(s.settori.length > 8);
  assert.ok(s.settori.every((x) => !d.fuoriSettore.includes(x.codice) && Number.isFinite(x.perAbitante)));
  assert.deepEqual(s.settori.map((x) => x.centesimi), s.settori.map((x) => x.centesimi).toSorted((a, b) => b - a));
  const attesa = d.anni.at(-1).citta.missioni.filter((m) => !d.fuoriSettore.includes(m.codice)).reduce((t, m) => t + m.impegniCentesimi, 0);
  assert.equal(s.totaleCentesimi, attesa);
});

test("CSV: righe complete, con accertato e impegni della città", () => {
  const t = tabellaDataset(d);
  for (const r of t.righe) assert.equal(r.length, t.colonne.length);
  const u = d.anni.at(-1);
  const imu = t.righe.find((r) => r[0] === u.anno && r[1] === "città" && r[5] === "IMU");
  assert.equal(imu[7], euroCsv(u.citta.riscossione.imu.accertatoCentesimi));
});
