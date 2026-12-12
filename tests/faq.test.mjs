import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { DOMANDE, FAQ } from "../src/lib/faq.ts";

const ids = DOMANDE.map((d) => d.id);

test("ogni domanda e ogni gruppo ha un id unico e una risposta", () => {
  assert.equal(new Set(ids).size, ids.length, "id di domanda ripetuto");
  const tutti = [...ids, ...FAQ.map((g) => g.id)];
  assert.equal(new Set(tutti).size, tutti.length, "id di gruppo uguale a quello di una domanda: le ancore si scontrerebbero");
  for (const d of DOMANDE) {
    assert.match(d.id, /^[a-z0-9-]+$/, d.id);
    assert.ok(d.domanda.endsWith("?"), `${d.id}: la domanda deve finire con il punto interrogativo`);
    assert.ok(d.risposta.length > 0 && d.risposta.every((p) => p.trim().length > 20), `${d.id}: risposta vuota`);
  }
});

function* file(dir) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) yield* file(p);
    else if (/\.tsx?$/.test(n)) yield p;
  }
}

test("ogni <Spiega id> nelle pagine punta a una domanda che esiste", () => {
  let usati = 0;
  for (const p of file("src")) {
    for (const m of readFileSync(p, "utf8").matchAll(/<Spiega id="([^"]+)"/g)) {
      usati++;
      assert.ok(ids.includes(m[1]), `${p}: <Spiega id="${m[1]}"> non ha una domanda in src/lib/faq.ts`);
    }
  }
  assert.ok(usati > 20, `solo ${usati} termini collegati`);
});

test("i link «Nel sito» delle risposte puntano a pagine che esistono", () => {
  for (const d of DOMANDE.filter((x) => x.vedi)) {
    const pagina = d.vedi.href.split("#")[0];
    const cartella = pagina === "/" ? "src/app" : join("src/app", pagina);
    assert.ok(statSync(join(cartella, "page.tsx"), { throwIfNoEntry: false }), `${d.id}: ${d.vedi.href} non esiste`);
  }
});

test("le risposte non contengono il nome del Comune", () => {
  const { citta } = JSON.parse(readFileSync("scripts/comune.config.json", "utf8"));
  const testo = JSON.stringify(FAQ);
  assert.ok(!testo.includes(citta.nome), "faq.ts deve restare generico: il nome del Comune va da CITTA");
});

test("nessun <Spiega> dentro un link: un <a> dentro un altro rompe l'HTML e l'idratazione", () => {
  for (const p of file("src")) {
    const s = readFileSync(p, "utf8");
    // Blocchi <Link ...>...</Link> e <a ...>...</a> che contengono un <Spiega.
    for (const m of s.matchAll(/<(Link|a)\b[^>]*>([\s\S]*?)<\/\1>/g)) {
      assert.ok(!m[2].includes("<Spiega"), `${p}: <Spiega> dentro <${m[1]}>`);
    }
  }
});

test("ogni area dei punti critici ha le sue parole, e puntano a domande esistenti", async () => {
  const { PAROLE_PER_AREA } = await import("../src/lib/faq.ts");
  const tipo = readFileSync("src/lib/segnali.ts", "utf8").match(/export type Area = ([^;]+);/)[1];
  const aree = [...tipo.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  for (const a of aree) {
    assert.ok(PAROLE_PER_AREA[a]?.length > 0, `manca PAROLE_PER_AREA["${a}"]`);
    for (const [id] of PAROLE_PER_AREA[a]) assert.ok(ids.includes(id), `${a}: ${id} non è una domanda`);
  }
});
