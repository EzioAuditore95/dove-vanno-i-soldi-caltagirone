import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { crescitaPiano } from "../src/lib/piano-rifiuti.ts";

const p = JSON.parse(readFileSync(new URL("../src/data/comune/registro/piano-rifiuti.json", import.meta.url), "utf8"));

test("piano dei rifiuti: crescita con e senza l'accantonamento", () => {
  const r = crescitaPiano({ annoPiano: 2, anni: [{ anno: 1, euro: 100 }, { anno: 2, euro: 130 }], accantonamentoEuro: 20 });
  assert.deepEqual(r, { euro: 130, primaEuro: 100, percentuale: 30, senzaAccantonamento: 10 });
  assert.throws(() => crescitaPiano({ annoPiano: 1, anni: [{ anno: 1, euro: 100 }], accantonamentoEuro: 0 }));
});

test("piano dei rifiuti: anni di seguito, fonti del Ministero, da ricontrollare entro la scadenza", () => {
  p.anni.forEach((a, i) => {
    assert.equal(a.anno, p.anni[0].anno + i);
    assert.ok(Number.isInteger(a.euro) && a.euro > 0);
  });
  for (const f of [p.delibera, p.relazione]) assert.match(f.url, /^https:\/\/www1\.finanze\.gov\.it\/.+\.pdf$/);
  const r = crescitaPiano(p);
  assert.ok(p.accantonamentoEuro > 0 && p.accantonamentoEuro < r.euro);
  assert.ok(p.prossimoControllo > p.verificatoIl);
  const limite = new Date(p.prossimoControllo);
  limite.setFullYear(limite.getFullYear() + 1);
  assert.ok(new Date() < limite, `piano-rifiuti.json andava ricontrollato entro il ${p.prossimoControllo}`);
});
