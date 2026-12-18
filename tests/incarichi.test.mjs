// Incarichi pubblicati dal Comune e totali di PerlaPA, anno per anno.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { nonComunicati, perAnno, perTipo } from "../src/lib/incarichi.ts";

const incarico = (anno, centesimi, tipo = "Altri incarichi") => ({ nominativo: "X", descrizione: "d", tipo, rapporto: null, inizio: `${anno}-01-01`, fine: null, anno, compensoCentesimi: centesimi, liquidatoCentesimi: null, atto: null });
const anno = (a, consulenti = 0, dipendentiAutorizzati = 0) => ({ anno: a, consulenti, dipendentiAutorizzati, conferitiADipendentiPa: 0 });

test("per anno: pubblicati, compensi e PerlaPA, dal più recente; anni vuoti fuori", () => {
  const d = { incarichi: [incarico(2024, 100), incarico(2024, 50), incarico(2026, 10)], perlapa: { controllatoIl: "2026-12-18", anni: [anno(2023), anno(2024), anno(2025, 0, 2)] } };
  const r = perAnno(d);
  assert.deepEqual(r.map((x) => [x.anno, x.pubblicati, x.centesimi]), [[2026, 1, 10], [2025, 0, 0], [2024, 2, 150]]);
  assert.equal(r[0].perlapa, null, "2026 non cercato su PerlaPA");
});

test("non comunicati: solo gli anni con incarichi pubblicati e zero su PerlaPA", () => {
  const d = { incarichi: [incarico(2023, 100), incarico(2024, 50), incarico(2025, 7)], perlapa: { controllatoIl: "2026-12-18", anni: [anno(2023, 0, 1), anno(2024, 2), anno(2025, 0, 3)] } };
  const n = nonComunicati(d);
  assert.deepEqual([n.anni, n.incarichi, n.centesimi, n.dipendentiAutorizzati], [[2023, 2025], 2, 107, 4]);
  assert.equal(nonComunicati({ ...d, perlapa: { ...d.perlapa, anni: d.perlapa.anni.map((a) => ({ ...a, consulenti: 1 })) } }), null);
});

test("per tipo: dal compenso più alto", () => {
  assert.deepEqual(perTipo([incarico(2024, 5, "A"), incarico(2024, 20, "B"), incarico(2025, 1, "A")]).map((t) => [t.tipo, t.n, t.centesimi]), [["B", 1, 20], ["A", 2, 6]]);
});

test("i dati pubblicati non contengono codici fiscali", () => {
  const testo = readFileSync(new URL("../src/data/comune/incarichi.json", import.meta.url), "utf8") + readFileSync(new URL("../src/data/comune/registro/incarichi-trasparenza.csv", import.meta.url), "utf8");
  assert.doesNotMatch(testo, /\b[A-Z]{6}\d{2}[A-Z]\d{2}[A-Z]\d{3}[A-Z]\b/);
  assert.doesNotMatch(testo, /Codice Fiscale/);
});
