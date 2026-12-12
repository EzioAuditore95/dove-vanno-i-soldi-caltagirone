// Funzioni pure dello script per un nuovo Comune.
import assert from "node:assert/strict";
import { test } from "node:test";
import { nomeLeggibile, scegliConfronto, slugOpenCoesione } from "../src/lib/nuovo-comune.ts";

test("nomi delle fonti resi leggibili", () => {
  assert.equal(nomeLeggibile("CALTAGIRONE"), "Caltagirone");
  assert.equal(nomeLeggibile("PATERNO'"), "Paternò");
  assert.equal(nomeLeggibile("PIAZZA ARMERINA"), "Piazza Armerina");
  assert.equal(nomeLeggibile("SANT'AGATA LI BATTIATI"), "Sant'Agata li Battiati");
  assert.equal(nomeLeggibile("CASTELLAMMARE DEL GOLFO"), "Castellammare del Golfo");
  assert.equal(nomeLeggibile("ACI SANT'ANTONIO"), "Aci Sant'Antonio");
});

test("slug di OpenCoesione senza accenti né apostrofi", () => {
  assert.equal(slugOpenCoesione("Caltagirone"), "caltagirone-comune");
  assert.equal(slugOpenCoesione("Paternò"), "paterno-comune");
  assert.equal(slugOpenCoesione("Sant'Agata li Battiati"), "sant-agata-li-battiati-comune");
});

test("confronto: stessa regione, popolazione tra metà e doppio, i più vicini", () => {
  const c = (istat, regione, popolazione) => ({ istat, nome: istat, catastale: "X", regione, popolazione });
  const citta = c("1", "Sicilia", 36000);
  const tutti = [citta, c("2", "Sicilia", 35000), c("3", "Sicilia", 80000), c("4", "Sicilia", 17000), c("5", "Calabria", 36000), c("6", "Sicilia", 50000), c("7", "Sicilia", 24000)];
  assert.deepEqual(scegliConfronto(citta, tutti).map((x) => x.istat), ["2", "6", "7"]);
  assert.deepEqual(scegliConfronto(citta, tutti, 2).map((x) => x.istat), ["2", "6"]);
});

test("il dominio in configurazione è null oppure un nome di dominio senza protocollo né barre", async () => {
  const { readFileSync } = await import("node:fs");
  const { sito } = JSON.parse(readFileSync(new URL("../scripts/comune.config.json", import.meta.url), "utf8"));
  assert.ok(sito && "dominio" in sito, "manca sito.dominio in comune.config.json");
  if (sito.dominio !== null) assert.match(sito.dominio, /^(?!-)[a-z0-9-]+(\.[a-z0-9-]+)+$/, sito.dominio);
});
