// Link a un calcolo: i valori vanno e tornano dall'indirizzo, quelli strani restano fuori.
import assert from "node:assert/strict";
import { test } from "node:test";
import { calcoloDaIndirizzo, indirizzoCalcolo } from "../src/lib/calcolo-condiviso.ts";

const base = { reddito: 22500, tipo: "pensionato", mq: 0, persone: 2, rendita: 0, immobile: "seconda-casa" };

test("solo reddito e tipo quando non c'è la casa", () => {
  assert.equal(indirizzoCalcolo(base), "?reddito=22500&tipo=pensionato#tu");
});

test("con la casa: metri quadri, persone, rendita e tipo di immobile, e ritorno", () => {
  const c = { ...base, mq: 80.4, persone: 3, rendita: 512.345, immobile: "comodato" };
  const url = indirizzoCalcolo(c);
  assert.equal(url, "?reddito=22500&tipo=pensionato&mq=80&persone=3&rendita=512.35&immobile=comodato#tu");
  assert.deepEqual(calcoloDaIndirizzo(url.split("#")[0]), { reddito: 22500, tipo: "pensionato", mq: 80, persone: 3, rendita: 512.35, immobile: "comodato" });
});

test("valori non validi restano fuori", () => {
  assert.deepEqual(calcoloDaIndirizzo("?reddito=-5&tipo=ministro&mq=abc&persone=9&rendita=1e9&immobile=castello"), {});
  assert.deepEqual(calcoloDaIndirizzo("?reddito=99999999999"), {});
  assert.deepEqual(calcoloDaIndirizzo(""), {});
});
