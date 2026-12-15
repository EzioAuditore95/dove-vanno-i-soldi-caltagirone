// Chi governa: giunta dal Comune, documenti da Amministrazione trasparente.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { chiaveNome, differenzeGiunta, documentiDi, giuntaInCarica, riepilogoDichiarazioni } from "../src/lib/amministratori.ts";

const leggi = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const ministero = leggi("../src/data/comune/amministratori.json").persone;
const verifica = leggi("../src/data/comune/registro/amministratori-verifica.json");

const persona = (nome, carica, organo = "giunta", liste = []) => ({ nome, carica, organo, liste, eletto: "2021-10-10", inCaricaDal: "2021-10-23" });
const v = {
  verificatoIl: "2026-12-15",
  fonti: {},
  schedaUrl: "https://esempio.it/persona?id=",
  giunta: [
    { nome: "Anna Rossi", carica: "Sindaco", deleghe: null, dal: null },
    { nome: "Nicolò Bianchi", carica: "Assessore", deleghe: "Bilancio", dal: "2025-01-01" },
  ],
  cessati: [],
  trasparenza: { "Anna Rossi": { scheda: 1, curriculum: true, dichiarazioni: "2025", attoNomina: true }, "Luca Verdi": { scheda: 2, curriculum: false, dichiarazioni: "senza anno", attoNomina: false } },
};

test("i nomi si confrontano senza accenti e maiuscole", () => {
  assert.equal(chiaveNome("Luca Giarmanà"), chiaveNome("LUCA GIARMANA"));
  assert.equal(chiaveNome("Luigi D'Avola"), chiaveNome("luigi d avola"));
});

test("la giunta viene dal Comune; del Ministero restano liste e date", () => {
  const g = giuntaInCarica([persona("ANNA ROSSI", "Sindaco", "giunta", ["A", "B"]), persona("Carlo Neri", "Assessore")], v);
  assert.deepEqual(g.map((p) => p.nome), ["Anna Rossi", "Nicolò Bianchi"]);
  assert.deepEqual(g[0].liste, ["A", "B"]);
  assert.equal(g[0].inCaricaDal, "2021-10-23");
  assert.equal(g[1].inCaricaDal, "2025-01-01");
  assert.equal(g[1].deleghe, "Bilancio");
});

test("le differenze col Ministero sono nei due sensi", () => {
  const d = differenzeGiunta([persona("Anna Rossi", "Sindaco"), persona("Carlo Neri", "Assessore"), persona("Ugo Blu", "Consigliere", "consiglio")], v);
  assert.deepEqual(d, { soloMinistero: ["Carlo Neri"], soloComune: ["Nicolò Bianchi"] });
});

test("documenti: voci leggibili, null senza scheda", () => {
  assert.deepEqual(documentiDi("anna rossi", v).voci, ["curriculum", "dichiarazioni dei redditi e patrimoniali (ultime: 2025)", "atto di nomina"]);
  assert.equal(documentiDi("Anna Rossi", v).url, "https://esempio.it/persona?id=1");
  assert.equal(documentiDi("Ugo Blu", v), null);
  assert.deepEqual(riepilogoDichiarazioni(["Anna Rossi", "Luca Verdi", "Ugo Blu"], v, 2025), { totale: 3, recenti: 1, nessuna: 1 });
});

test("dati veri: la giunta del Comune ha un solo sindaco e niente cessati", () => {
  const g = giuntaInCarica(ministero, verifica);
  assert.equal(g.filter((p) => p.carica === "Sindaco").length, 1);
  const cessati = new Set(verifica.cessati.map((c) => chiaveNome(c.nome)));
  assert.ok(g.every((p) => !cessati.has(chiaveNome(p.nome))));
  assert.ok(g.find((p) => p.carica === "Sindaco").liste.length > 0, "il sindaco tiene la coalizione dal Ministero");
});

test("dati veri: ogni nome della verifica è nella giunta o nel consiglio", () => {
  const noti = new Set([...ministero.filter((p) => p.organo === "consiglio").map((p) => chiaveNome(p.nome)), ...verifica.giunta.map((g) => chiaveNome(g.nome))]);
  for (const n of Object.keys(verifica.trasparenza)) assert.ok(noti.has(chiaveNome(n)), n);
  assert.match(verifica.verificatoIl, /^\d{4}-\d{2}-\d{2}$/);
});
