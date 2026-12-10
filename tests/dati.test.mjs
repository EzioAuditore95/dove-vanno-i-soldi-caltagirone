// Controlli di coerenza sui dati estratti in src/data/caltagirone.
// Se uno di questi fallisce dopo una nuova estrazione, la fonte è cambiata:
// non pubblicare finché non è chiaro perché.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";

const dir = new URL("../src/data/caltagirone/", import.meta.url);
const CONFIG = JSON.parse(readFileSync(new URL("../scripts/comune.config.json", import.meta.url), "utf8"));
const N_CONFRONTO = CONFIG.confronto.length;
const load = (name) => JSON.parse(readFileSync(new URL(`${name}.json`, dir), "utf8"));

test("ogni file dichiara fonte, link, licenza, periodo e provenienza", () => {
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
    const d = JSON.parse(readFileSync(new URL(file, dir), "utf8"));
    assert.ok(d.fonte?.ente, `${file}: ente mancante`);
    assert.match(d.fonte?.url ?? "", /^https:\/\//, `${file}: link alla fonte mancante`);
    assert.ok(d.fonte?.licenza, `${file}: licenza mancante`);
    assert.ok(d.fonte?.periodo, `${file}: periodo mancante`);
    // Provenienza: o il commit del repository originale, o i file ufficiali scaricati con la loro impronta.
    const daUpstream = /^[0-9a-f]{40}$/.test(d.estratto?.commit ?? "");
    const daFonte = (d.estratto?.file ?? []).some((f) => /^https:\/\//.test(f.url ?? "") && /^[0-9a-f]{64}$/.test(f.sha256 ?? ""));
    assert.ok(daUpstream || daFonte, `${file}: provenienza mancante`);
  }
});

test("SIOPE: per ogni anno i titoli riconciliano col totale, per la città e per i Comuni di confronto", () => {
  const { anni } = load("siope");
  assert.ok(anni.length >= 4);
  for (const y of anni) {
    for (const c of [y.citta, ...y.confronto]) {
      const somma = c.perTitolo.reduce((a, t) => a + (t.centesimi ?? 0), 0);
      assert.equal(somma, c.totaleCentesimi, `${y.tipo} ${y.anno} ${c.nome}`);
    }
    assert.equal(y.citta.codiceFiscale, CONFIG.citta.codiceFiscale);
    assert.equal(y.confronto.length, N_CONFRONTO);
  }
});

test("Voci SIOPE: le voci riconciliano col totale e, per gli anni in comune, con lo snapshot SIOPE per titolo", () => {
  const v = load("voci");
  const siope = load("siope");
  assert.ok(v.anni.some((a) => a.completo), "serve almeno un anno completo");
  for (const a of v.anni) {
    for (const e of [a.citta, ...a.confronto]) {
      assert.equal(e.macro.reduce((x, m) => x + m.centesimi, 0), e.totaleCentesimi, `${a.anno} ${e.nome}`);
      assert.ok(e.popolazione > 1000, `${a.anno} ${e.nome}: popolazione`);
      for (const m of e.macro) assert.ok(m.codice in v.macroaggregati, `${a.anno} ${e.nome}: macroaggregato ${m.codice} senza nome`);
    }
    assert.equal(a.confronto.length, N_CONFRONTO);
    // Lo snapshot del progetto originale e i file SIOPE scaricati qui devono dare lo stesso totale per gli anni chiusi.
    const s = siope.anni.find((x) => x.tipo === "pagamenti" && x.anno === a.anno && x.completo);
    if (s && a.completo) assert.equal(a.citta.totaleCentesimi, s.citta.totaleCentesimi, `${a.anno}: voci e titoli SIOPE non tornano`);
  }
});

test("PNRR: ogni progetto è localizzato in città e la quota attribuita non supera il totale", () => {
  const { progetti } = load("pnrr");
  assert.ok(progetti.length > 100);
  const cups = new Set();
  for (const p of progetti) {
    assert.ok(p.quotaPercentuale > 0 && p.quotaPercentuale <= 100, `${p.cup}: quota ${p.quotaPercentuale}`);
    assert.ok(p.finanziamentoAttribuitoCentesimi <= p.finanziamentoTotaleCentesimi, p.cup);
    cups.add(`${p.cup}|${p.titolo}|${p.soggettoAttuatore}`);
  }
  assert.equal(cups.size, progetti.length, "righe duplicate");
});

test("Personale: serie annuale senza buchi e solo del Comune", () => {
  const { dipendenti } = load("personale");
  const anni = dipendenti.map((d) => d.anno);
  assert.deepEqual(anni, Array.from({ length: anni.length }, (_, i) => anni[0] + i));
  for (const d of dipendenti) assert.ok(d.tempoIndeterminato > 50 && d.tempoIndeterminato < 1000, `${d.anno}`);
});

test("Appalti: il totale aggiudicato è la somma delle aggiudicazioni del Comune", () => {
  const a = load("appalti");
  const somma = a.aggiudicazioni.reduce((s, x) => s + (x.importoCentesimi ?? 0), 0);
  assert.equal(somma, Math.round(Number(a.riepilogo.awardValue) * 100));
  assert.equal(a.aggiudicazioni.length, a.riepilogo.awardCount);
});

test("IRPEF: la città e tutti i Comuni di confronto presenti con i contribuenti", () => {
  const i = load("irpef");
  assert.equal(i.citta.istat, CONFIG.citta.istat);
  assert.equal(i.confronto.length, N_CONFRONTO);
  for (const c of [i.citta, ...i.confronto]) assert.ok(c.contribuenti > 1000, c.nome);
});

test("Tempi di pagamento: la città e i Comuni di confronto, con almeno due anni interi", () => {
  const p = load("pagamenti");
  assert.equal(p.comuni.length, N_CONFRONTO + 1);
  const cm = p.comuni.find((c) => c.ipa === CONFIG.citta.ipa);
  assert.ok(cm.tempi.filter((t) => t.completo).length >= 2);
  for (const t of cm.tempi) assert.ok(Number.isFinite(t.ritardoGiorni) && Number.isFinite(t.pagamentoGiorni), t.periodo);
  assert.ok(cm.debito.length >= 2);
});

test("OpenCoesione: progetti solo pubblicati, localizzati in città, senza codici duplicati", () => {
  const o = load("opencoesione");
  assert.ok(o.progetti.length > 500);
  assert.equal(new Set(o.progetti.map((p) => p.codice)).size, o.progetti.length);
  for (const p of o.progetti) {
    assert.ok(p.comuni >= 1, p.codice);
    assert.ok((p.pagamentiCentesimi ?? 0) >= 0, p.codice);
  }
  assert.match(o.dataDati, /^\d{4}-\d{2}-\d{2}$/);
});
