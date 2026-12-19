import assert from "node:assert/strict";
import { test } from "node:test";
import { contrattoBreve, PROCEDURE, proceduraBreve, proceduraDi } from "../src/lib/procedure.ts";

test("le procedure ANAC diventano poche voci leggibili", () => {
  assert.equal(proceduraBreve("AFFIDAMENTO DIRETTO"), PROCEDURE.diretto);
  assert.equal(proceduraBreve("AFFIDAMENTO DIRETTO A SOCIETA' IN HOUSE"), PROCEDURE.inHouse);
  assert.equal(proceduraBreve("AFFIDAMENTO DIRETTO IN ADESIONE AD ACCORDO QUADRO/CONVENZIONE"), PROCEDURE.convenzione);
  assert.equal(proceduraBreve("CONFRONTO COMPETITIVO IN ADESIONE AD ACCORDO QUADRO/CONVENZIONE"), PROCEDURE.convenzione);
  assert.equal(proceduraBreve("PROCEDURA NEGOZIATA SENZA PREVIA PUBBLICAZIONE"), PROCEDURE.negoziata);
  assert.equal(proceduraBreve("PROCEDURA APERTA"), PROCEDURE.aperta);
  assert.equal(proceduraBreve("PROCEDURA RISTRETTA"), PROCEDURE.ristretta);
  assert.equal(proceduraBreve("DIALOGO COMPETITIVO"), PROCEDURE.altra);
  assert.equal(proceduraBreve("ND P1_19"), PROCEDURE.nonIndicata);
  assert.equal(proceduraBreve(undefined), PROCEDURE.nonIndicata);
});

test("tipo di contratto", () => {
  assert.equal(contrattoBreve("LAVORI"), "Lavori");
  assert.equal(contrattoBreve("FORNITURE"), "Forniture");
  assert.equal(contrattoBreve(""), "Non indicato");
});

test("adesioni: un affidamento diretto con CIG «padre» o dichiarato nell'oggetto è un'adesione", () => {
  assert.equal(proceduraDi({ procedura: "AFFIDAMENTO DIRETTO", accordoQuadro: "B762D9A179" }), PROCEDURE.convenzione);
  assert.equal(proceduraDi({ procedura: "AFFIDAMENTO DIRETTO", oggetto: "ADESIONE CONVENZIONE CONSIP ENERGIA" }), PROCEDURE.convenzione);
  assert.equal(proceduraDi({ procedura: "AFFIDAMENTO DIRETTO", oggetto: "SERVIZIO CANILE" }), PROCEDURE.diretto);
  assert.equal(proceduraDi({ procedura: "PROCEDURA APERTA" }), PROCEDURE.aperta);
});
