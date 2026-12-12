// Il sito deve funzionare per un altro Comune cambiando solo
// scripts/comune.config.json: nel codice di src/ non deve comparire il nome del
// Comune (né quello dei suoi abitanti) scritto a mano, fuori dai commenti.
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const config = JSON.parse(readFileSync(new URL("../scripts/comune.config.json", import.meta.url), "utf8"));
const SRC = new URL("../src/", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");

// File che per natura descrivono il Comune scelto e si riscrivono per un altro:
// le regole fiscali (aliquote e tariffe dalle delibere) e i dati in src/data.
const ESCLUSI = [/[\\/]data[\\/]/, /regole-fiscali\.ts$/];

function* file(dir) {
  for (const nome of readdirSync(dir)) {
    const p = join(dir, nome);
    if (statSync(p).isDirectory()) yield* file(p);
    else if (/\.(ts|tsx)$/.test(nome)) yield p;
  }
}

/** Il codice senza commenti: righe // e blocchi /* *\/ (anche JSX {/* *\/}). */
const senzaCommenti = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");

test("nessun nome del Comune o dei suoi abitanti scritto a mano in src/", () => {
  const { nome, abitanti, abitante } = config.citta;
  const parole = [nome, abitanti, abitante].filter((p) => p && !/\s/.test(p) && p.length > 3);
  const re = new RegExp(`\\b(${parole.join("|")})\\b`, "i");
  const trovati = [];
  for (const f of file(SRC)) {
    if (ESCLUSI.some((e) => e.test(f))) continue;
    senzaCommenti(readFileSync(f, "utf8"))
      .split("\n")
      .forEach((riga, i) => re.test(riga) && trovati.push(`${f.slice(SRC.length)}:${i + 1}: ${riga.trim()}`));
  }
  assert.deepEqual(trovati, [], `Usa CITTA (src/lib/comune.ts) al posto del nome scritto a mano:\n${trovati.join("\n")}`);
});
