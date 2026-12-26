// Chi paga il Comune e chi viene pagato (src/lib/flussi.ts), sede delle imprese ed età.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { chiPaga, chiVienePagato, incassiPerControparte, pagamentiPerControparte, totaleFlussi } from "../src/lib/flussi.ts";
import { fasceEta } from "../src/lib/eta.ts";

const load = (f) => JSON.parse(readFileSync(new URL(`../src/data/comune/${f}.json`, import.meta.url), "utf8"));
const CONFIG = JSON.parse(readFileSync(new URL("../scripts/comune.config.json", import.meta.url), "utf8"));

test("incassi: da ogni codice la controparte giusta", () => {
  const casi = {
    "1.01.01.06.001": "tributi", "1.03.01.01.001": "stato", "2.01.01.01.001": "stato", "2.01.01.02.001": "regione", "2.01.01.02.003": "enti",
    "2.01.01.04.001": "altro", "2.01.05.01.999": "ue", "3.02.02.01.004": "tariffe", "3.01.02.01.021": "tributi", "4.02.01.02.001": "regione",
    "4.02.05.03.001": "ue", "4.05.01.01.001": "patrimonio", "4.04.01.08.001": "patrimonio", "4.05.04.99.999": "altro", "6.03.01.04.003": "prestiti", "7.01.01.01.001": null, "9.01.01.01.001": null, "0.00.00.99.999": null,
  };
  for (const [codice, id] of Object.entries(casi)) assert.equal(chiPaga(codice), id, codice);
});

test("pagamenti: da ogni codice la controparte giusta", () => {
  const casi = {
    "1.01": "personale", "1.02": "regione", "1.03": "fornitori", "1.04.01.01.999": "stato", "1.04.01.02.003": "enti", "1.04.02.02.999": "famiglie", "1.04.03.99.999": "imprese",
    "1.04.04.01.001": "associazioni", "2.03.01.02.001": "regione", "2.03.03.03.999": "imprese", "1.10.03.01.001": "stato", "1.10.05.04.001": "altro",
    "1.07": "banche", "4.03": "banche", "2.02": "opere", "2.05": "altro", "5.01": null, "7.01": null,
  };
  for (const [codice, id] of Object.entries(casi)) assert.equal(chiVienePagato(codice), id, codice);
});

test("i flussi sommano agli incassi e ai pagamenti propri, e quasi tutto ha una controparte", () => {
  for (const a of load("entrate").anni) {
    const f = incassiPerControparte(a);
    assert.equal(totaleFlussi(f), a.citta.propriCentesimi, `incassi ${a.anno}`);
    // Le voci minori non elencate stanno in «altro»: le extratributarie possono mancare di qualche euro.
    assert.ok(Math.abs(f.find((x) => x.id === "tariffe").centesimi / a.citta.gruppi.extratributarie - 1) < 0.001, `extratributarie ${a.anno}`);
    assert.ok(f.find((x) => x.id === "altro").centesimi / totaleFlussi(f) < 0.1, `incassi ${a.anno}: troppo in «altro»`);
  }
  for (const a of load("voci").anni) {
    const f = pagamentiPerControparte(a);
    const propri = a.citta.macro.filter((m) => !"057".includes(m.codice[0])).reduce((t, m) => t + m.centesimi, 0);
    assert.equal(totaleFlussi(f), propri, `pagamenti ${a.anno}`);
    assert.ok(f.every((x) => x.centesimi >= 0), `pagamenti ${a.anno}: controparte negativa`);
  }
});

test("sede delle imprese: i luoghi sommano al totale e la città è quella giusta", () => {
  for (const a of load("sede-appalti").anni) {
    assert.equal(a.citta.istat, CONFIG.citta.istat);
    assert.equal(a.citta.luoghi.reduce((t, l) => t + l.euro, a.citta.resto.euro), a.citta.localizzatoEuro, `${a.anno}`);
    assert.equal(a.citta.luoghi.find((l) => l.istat === CONFIG.citta.istat)?.euro ?? 0, a.citta.inCittaEuro);
    assert.equal(a.confronto.length + a.senzaDati.length, CONFIG.confronto.length);
    for (const e of a.confronto) assert.ok(e.inCittaEuro <= e.localizzatoEuro, e.nome);
  }
});

test("età: serie complete, e le fasce sono coerenti con l'indice di vecchiaia", () => {
  const d = load("eta");
  assert.equal(d.citta.istat, CONFIG.citta.istat);
  assert.equal(d.confronto.length, CONFIG.confronto.length);
  for (const e of [d.citta, d.regione, d.italia]) for (const k of ["vecchiaia", "dipendenza", "anziani"]) assert.equal(e[k].length, d.anni.length);
  d.anni.forEach((anno, i) => {
    const f = fasceEta(d.citta, i);
    assert.ok(Math.abs(f.ragazzi + f.adulti + f.anziani - 100) < 1e-9);
    assert.ok(Math.abs((f.anziani / f.ragazzi) * 100 - d.citta.vecchiaia[i]) < 1.5, `${anno}`);
  });
});
