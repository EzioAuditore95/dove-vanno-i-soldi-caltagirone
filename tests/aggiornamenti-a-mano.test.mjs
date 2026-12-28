// Stati PNRR letti a mano e pagamenti del dissesto presi da SIOPE.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { pagamentiAggiornati } from "../src/lib/dissesto.ts";
import { conStatiAggiornati } from "../src/lib/pnrr.ts";
import { calcolaSegnali } from "../src/lib/segnali.ts";

const load = (n) => JSON.parse(readFileSync(new URL(`../src/data/comune/${n}.json`, import.meta.url), "utf8"));
const registro = load("registro/pnrr-stati");
const p = (cup, stato) => ({ cup, stato, finePrevista: "30/06/2026", fineEffettiva: null });

test("PNRR: il registro vale solo finché è più recente dell'estrazione", () => {
  const r = { ...registro, estrazione: "2026-11-16", progetti: [{ ...p("A", "Concluso"), fineEffettiva: "01/07/2026" }] };
  const progetti = [p("A", "In Corso"), p("B", "In Corso")];
  const nuovi = conStatiAggiornati({ dataEstrazione: "13/06/2026", progetti }, r).progetti;
  assert.deepEqual(nuovi.map((x) => [x.stato, x.statoAl]), [["Concluso", "2026-11-16"], ["In Corso", undefined]]);
  assert.equal(conStatiAggiornati({ dataEstrazione: "16/11/2026", progetti }, r).progetti[0].stato, "In Corso");
});

test("PNRR: i CUP del registro esistono e i conclusi hanno una data di fine", () => {
  const cup = new Set(load("pnrr").progetti.map((x) => x.cup));
  assert.equal(new Set(registro.progetti.map((x) => x.cup)).size, registro.progetti.length);
  for (const x of registro.progetti) {
    assert.ok(cup.has(x.cup), x.cup);
    assert.equal(x.stato === "Concluso", x.fineEffettiva !== null, x.cup);
  }
});

test("PNRR: con gli stati aggiornati i ritardi del Comune si misurano alla loro data", () => {
  const citta = JSON.parse(readFileSync(new URL("../scripts/comune.config.json", import.meta.url), "utf8")).citta;
  const progetti = ["15/11/2026", "31/12/2026"].map((finePrevista) => ({ ...p("X", "In Corso"), finePrevista, statoAl: "2026-11-16", soggettoAttuatore: `COMUNE DI ${citta.nome.toUpperCase()}`, finanziamentoAttribuitoCentesimi: 100 }));
  const dati = Object.fromEntries(["voci", "siope", "personale", "patrimonio", "irpef", "pagamenti"].map((f) => [f, load(f)]));
  const segnali = (oggi) => calcolaSegnali({ ...dati, citta: { nome: citta.nome, ipa: citta.ipa }, oggi, pnrr: { dataEstrazione: "13/06/2026", progetti } });
  assert.match(segnali("2026-12-28").find((s) => s.id === "pnrr-in-ritardo").confronto, /1 del Comune \(dato del 16 novembre 2026\)/);
  assert.equal(segnali("2026-12-28").find((s) => s.id === "pnrr-scadenza-passata"), undefined);
  assert.match(segnali("2027-01-02").find((s) => s.id === "pnrr-scadenza-passata").confronto, /16 novembre 2026/);
});

test("dissesto: SIOPE aggiorna gli anni che ha, gli altri restano quelli raccolti a mano", () => {
  const pg = { dal: "2023-01-09", anni: [{ anno: 2023, centesimi: 1, completo: true }, { anno: 2026, centesimi: 2, completo: false, pubblicato: "2026-12-10" }] };
  const r = pagamentiAggiornati(pg, [{ anno: 2026, completo: false, pubblicato: "2026-12-24", gestioneCommissariale: [{ dal: "2023-01-09", totaleCentesimi: 5 }] }]);
  assert.deepEqual(r.anni, [pg.anni[0], { anno: 2026, centesimi: 5, completo: false, pubblicato: "2026-12-24" }]);
});
