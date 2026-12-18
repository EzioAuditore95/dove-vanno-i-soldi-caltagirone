// Regole fisse sui progetti di coesione e sugli atti letti nel registro del Comune.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { inScadenza, piuMesi, vecchiCicli } from "../src/lib/coesione.ts";
import { storiaServizio, transazioniPerAnno } from "../src/lib/atti-verifica.ts";
import { voceConfrontata } from "../src/lib/controlli-conti.ts";

const load = (p) => JSON.parse(readFileSync(new URL(`../src/data/comune/${p}.json`, import.meta.url), "utf8"));

test("piuMesi va a fine mese quando il giorno non esiste", () => {
  assert.equal(piuMesi("2026-08-31", 6), "2027-02-28");
  assert.equal(piuMesi("2026-01-15", 1), "2026-02-15");
});

test("progetti in scadenza: solo del Comune, aperti, entro sei mesi e pagati per meno di un quarto", () => {
  const p = (x) => ({ stato: "In corso", comuni: 1, delComune: true, finanziamentoCentesimi: 100_00, pagamentiCentesimi: 0, finePrevista: "2026-12-31", ...x });
  const r = inScadenza([p({}), p({ pagamentiCentesimi: 30_00 }), p({ delComune: false }), p({ finePrevista: "2027-06-30" }), p({ stato: "Concluso" })], "2026-08-31");
  assert.equal(r.progetti.length, 1);
  const veri = inScadenza(load("opencoesione").progetti, load("opencoesione").dataDati);
  assert.ok(veri.progetti.length >= 3);
});

test("vecchi cicli sui dati reali", () => {
  const r = vecchiCicli(load("opencoesione").progetti);
  assert.equal(r.progetti.length, 16);
  assert.ok(Math.abs(r.finanziamento - r.pagato - 4_608_663.97) < 1);
});

test("canile: storia dagli atti e da ANAC", () => {
  const atti = load("registro/atti-verifica");
  const st = storiaServizio(atti.serviziInProroga[0], load("appalti").aggiudicazioni);
  assert.equal(st.diretti, 3);
  assert.equal(st.conGara, 0);
  assert.equal(st.costoAnnuoCentesimi, 40_000_000);
  assert.ok(st.sopraSoglia);
  assert.deepEqual(transazioniPerAnno(atti).map((x) => x.n), [8, 4, 3, 1]);
});

test("voci confrontate: la mediana esclude chi ha zero", () => {
  const v = load("voci");
  const ind = voceConfrontata(v.anni, "1.03.02.01.001").find((x) => x.anno === 2025);
  assert.ok(ind.scarto > 100, `scarto ${ind.scarto}`);
  const en = voceConfrontata(v.anni, "1.03.02.05.004").find((x) => x.anno === 2025);
  assert.equal(en.senzaVoce, 2);
});
