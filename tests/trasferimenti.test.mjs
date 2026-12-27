// Soldi dallo Stato e dalla Regione: i conti tornano con i totali della fonte e
// con gli incassi SIOPE, e i decreti curati a mano hanno importo, data e link.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { assegnatoPerAbitante, assegnatoPerScopo, pagatoPerAnno, scopo, totaleDecreti, versamentiFondo } from "../src/lib/trasferimenti.ts";

const load = (name) => JSON.parse(readFileSync(new URL(`../src/data/comune/${name}.json`, import.meta.url), "utf8"));
const t = load("trasferimenti");
const centesimi = (euro) => Math.round(euro * 100);

test("importi assegnati: dettagli, voci e scopi sommano al totale del Ministero", () => {
  const scopi = assegnatoPerScopo(t.anni);
  t.anni.forEach((a, i) => {
    const voci = a.citta.voci;
    assert.equal(voci.reduce((s, v) => s + v.centesimi, 0), a.citta.totaleCentesimi, `${a.anno}: voci`);
    for (const v of voci) assert.equal(v.dettaglio.reduce((s, d) => s + d.centesimi, 0), v.centesimi, `${a.anno}: ${v.nome}`);
    assert.equal(centesimi(scopi.reduce((s, r) => s + r.perAnno[i], 0)), a.citta.totaleCentesimi, `${a.anno}: scopi`);
    assert.equal(a.confronto.length > 0, true);
  });
});

test("scopo: le regole più precise vincono e le somme negative sono trattenute", () => {
  assert.equal(scopo("FSC INCREMENTO ASILI NIDO (ART. 1 C. 449)", "003691", 100), "asili");
  assert.equal(scopo("QUOTA FONDO SOLIDARIETA COMUNALE RISTORO MINORI INTROITI IMU TASI", "003691", 100), "fondo");
  assert.equal(scopo("ACCANTONAMENTO ART 7 DPCM", "003691", -100), "fondo");
  assert.equal(scopo("CONCORSO ALLA FINANZA PUBBLICA (APPLICATO SU FSC)", "003730", -100), "trattenute");
  assert.equal(scopo("CONTRIBUTO PER CRITICITA GETTITO IMU E TASI", "003417", 100), "imposte");
  assert.equal(scopo("CINQUE PER MILLE GETTITO IRPEF", "003437", 100), "altro");
});

test("versamenti: ogni euro è dell'anno o di anni precedenti", () => {
  const anni = pagatoPerAnno(t.pagamenti);
  for (const a of anni) assert.equal(centesimi(a.dellAnno) + centesimi(a.arretrati), centesimi(a.totale), String(a.anno));
  assert.equal(anni.reduce((s, a) => s + centesimi(a.totale), 0), t.pagamenti.reduce((s, p) => s + p.centesimi, 0));
});

test("2024, anno chiuso: il fondo di solidarietà versato coincide al centesimo con gli incassi SIOPE", () => {
  const siope = load("entrate").anni.find((a) => a.anno === 2024)?.citta.gruppi.perequativi;
  const versato = versamentiFondo(t.pagamenti).filter((p) => p.data.startsWith("2024")).reduce((s, p) => s + p.centesimi, 0);
  if (siope !== undefined) assert.equal(versato, siope);
});

test("confronto per abitante: dal più alto, con la città segnata", () => {
  const ente = (nome, istat, totaleCentesimi) => ({ nome, istat, totaleCentesimi, voci: [] });
  const r = assegnatoPerAbitante({ anno: 2026, inCorso: true, citta: ente("A", "1", 10_000), confronto: [ente("B", "2", 40_000), ente("C", "3", 1)] }, { 1: 10, 2: 10 });
  assert.deepEqual(r.map((c) => [c.nome, c.perAbitante, c.me]), [["B", 40, false], ["A", 10, true]]);
});

test("multe dichiarate: velocità più altre violazioni fa il totale, un anno per riga", () => {
  const anni = t.multe.map((m) => m.anno);
  assert.deepEqual(anni, [...new Set(anni)].sort());
  for (const m of t.multe) {
    assert.equal(m.velocitaCentesimi + m.altreViolazioniCentesimi, m.totaleCentesimi, String(m.anno));
    assert.ok(Number(m.presentata.slice(0, 4)) > m.anno);
  }
});

test("decreti della Regione: importi, date dell'anno e PDF della Regione; da ricontrollare entro la scadenza", () => {
  const r = load("registro/decreti-regione");
  const id = r.decreti.map((d) => d.id);
  assert.equal(new Set(id).size, id.length);
  for (const d of r.decreti) {
    assert.ok(Number.isInteger(d.centesimi) && d.centesimi > 0, d.id);
    assert.ok(["corrente", "investimenti"].includes(d.tipo), d.id);
    assert.ok(d.titolo && d.spiegazione && d.stato && d.atti.length > 0, d.id);
    for (const a of d.atti) {
      assert.equal(a.data.slice(0, 4), String(r.anno), a.nome);
      assert.match(a.url, /^https:\/\/www\.regione\.sicilia\.it\/system\/files\/.+\.pdf$/);
    }
  }
  assert.equal(centesimi(totaleDecreti(r)), r.decreti.reduce((s, d) => s + d.centesimi, 0));
  assert.ok(r.prossimoControllo > r.verificatoIl);
  const limite = new Date(r.prossimoControllo);
  limite.setFullYear(limite.getFullYear() + 1);
  assert.ok(new Date() < limite, `decreti-regione.json andava ricontrollato entro il ${r.prossimoControllo}`);
});
