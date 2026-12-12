// Corte dei conti: file curato a mano. Ogni pronuncia deve avere il link alla
// banca dati e al PDF, con l'impronta del PDF nell'estratto.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const c = JSON.parse(readFileSync(new URL("../src/data/caltagirone/corte-conti.json", import.meta.url), "utf8"));
const ESITI = new Set(["rilievi", "inammissibile", "positivo"]);

test("ogni pronuncia ha numero, date, sintesi ed esito validi", () => {
  assert.ok(c.pronunce.length > 0);
  for (const p of c.pronunce) {
    assert.match(p.numero, /^\d+\/20\d\d\/[A-Z]+$/, p.numero);
    assert.match(p.deciso, /^\d{4}-\d{2}-\d{2}$/, p.numero);
    assert.match(p.depositato, /^\d{4}-\d{2}-\d{2}$/, p.numero);
    assert.ok(p.deciso <= p.depositato, `${p.numero}: depositata prima di essere decisa`);
    assert.equal(p.numero.split("/")[1], p.depositato.slice(0, 4), `${p.numero}: anno del numero diverso dal deposito`);
    assert.ok(p.oggetto && p.sintesi.length > 80, p.numero);
    assert.ok(ESITI.has(p.esito), `${p.numero}: esito ${p.esito}`);
  }
  assert.equal(new Set(c.pronunce.map((p) => p.numero)).size, c.pronunce.length, "numeri duplicati");
});

test("ogni pronuncia ha la scheda e il PDF della Corte, e il PDF ha l'impronta nell'estratto", () => {
  const impronte = new Map(c.estratto.file.map((f) => [f.url, f.sha256]));
  for (const p of c.pronunce) {
    const id = `SRCSIC/${p.numero}`;
    assert.equal(p.url, `https://banchedati.corteconti.it/documentDetail/${id}`);
    assert.ok(p.pdf.endsWith(`/deliberazioni_pu/${id}`), p.numero);
    assert.match(impronte.get(p.pdf) ?? "", /^[0-9a-f]{64}$/, `${p.numero}: PDF senza impronta`);
  }
});

test("la data di prossimo controllo non è scaduta da più di un anno", () => {
  const { prossimoControllo } = c.curato;
  assert.match(prossimoControllo, /^\d{4}-\d{2}-\d{2}$/);
  const ritardo = Date.now() - Date.parse(prossimoControllo);
  assert.ok(ritardo < 365 * 24 * 3600 * 1000, `corte-conti.json va ricontrollato (previsto il ${prossimoControllo})`);
});
