// Richiesta di accesso civico generalizzato: ogni punto critico deve produrre un
// testo completo e un link di posta che si apre con PEC, oggetto e corpo corretti.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { DOCUMENTI_PER_AREA, richiestaAccesso } from "../src/lib/accesso-civico.ts";

const CONFIG = JSON.parse(readFileSync(new URL("../scripts/comune.config.json", import.meta.url), "utf8"));
const citta = { nome: CONFIG.citta.nome, pec: CONFIG.citta.pec };

const esempio = {
  id: "debito-commerciale-alto",
  area: "Debiti",
  titolo: "Debito verso i fornitori molto alto",
  dato: "1.047 € per abitante",
  confronto: "mediana 44 € & co.",
  spiegazione: "",
  domanda: "Quando sarà pagato?",
  fonte: "PCC 30/06/2026",
  link: "/comune",
};

test("la configurazione ha una PEC e la pagina dell'accesso civico", () => {
  assert.match(CONFIG.citta.pec, /^[^@\s]+@[^@\s]+\.[a-z]+$/);
  assert.match(CONFIG.citta.accessoCivicoUrl, /^https:\/\//);
});

test("il testo cita la legge, il dato, la fonte, la domanda e i documenti dell'area", () => {
  const r = richiestaAccesso(esempio, citta);
  assert.ok(r.testo.includes(`Al Comune di ${citta.nome}`));
  assert.ok(r.testo.includes("art. 5, comma 2, del D.Lgs. 14 marzo 2013, n. 33"));
  assert.ok(r.testo.includes(esempio.dato) && r.testo.includes(esempio.fonte));
  assert.ok(r.testo.includes(`«${esempio.domanda}»`));
  for (const d of DOCUMENTI_PER_AREA.Debiti) assert.ok(r.testo.includes(d));
  assert.ok(r.oggetto.endsWith(esempio.titolo));
});

test("il link di posta va alla PEC e codifica oggetto e corpo", () => {
  const r = richiestaAccesso(esempio, citta);
  const url = new URL(r.mailto);
  assert.equal(url.protocol, "mailto:");
  assert.equal(url.pathname, citta.pec);
  assert.equal(url.searchParams.get("subject"), r.oggetto);
  assert.equal(url.searchParams.get("body"), r.testo);
  assert.ok(!r.mailto.includes(" ") && !r.mailto.includes("\n"), "spazi e a capo devono essere codificati");
});

test("ogni area dei punti critici ha almeno un documento da chiedere", () => {
  for (const [area, docs] of Object.entries(DOCUMENTI_PER_AREA)) assert.ok(docs.length > 0, area);
});

test("ogni punto critico reale produce una richiesta completa", async () => {
  const { calcolaSegnali } = await import("../src/lib/segnali.ts");
  const load = (name) => JSON.parse(readFileSync(new URL(`../src/data/caltagirone/${name}.json`, import.meta.url), "utf8"));
  const segnali = calcolaSegnali({
    citta: { nome: CONFIG.citta.nome, ipa: CONFIG.citta.ipa },
    ...Object.fromEntries(["voci", "siope", "personale", "patrimonio", "pnrr", "irpef", "pagamenti", "opencoesione"].map((n) => [n, load(n)])),
  });
  assert.ok(segnali.length > 0);
  for (const s of segnali) {
    const r = richiestaAccesso(s, citta);
    assert.ok(r.testo.includes(s.domanda), s.id);
    assert.ok(r.testo.includes(s.fonte), s.id);
    assert.ok(DOCUMENTI_PER_AREA[s.area], `${s.id}: area ${s.area} senza documenti`);
  }
});
