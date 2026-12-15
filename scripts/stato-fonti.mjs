#!/usr/bin/env node
// Registra l'esito dell'aggiornamento settimanale per le fonti che possono non
// rispondere senza fermare il workflow, in src/data/comune/registro/stato-fonti.json.
// Il file cambia solo quando una fonte smette o ricomincia di aggiornarsi.
//
// Uso:  node scripts/stato-fonti.mjs coesione=failure rifiuti=success pagamenti=success anac=success [--data AAAA-MM-GG]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { aggiornaStato, esitoDaPasso, FONTI_SEGUITE } from "../src/lib/stato-fonti.ts";

const FILE = "src/data/comune/registro/stato-fonti.json";
const args = process.argv.slice(2);
const i = args.indexOf("--data");
const oggi = i >= 0 ? args[i + 1] : new Date().toISOString().slice(0, 10);

const esiti = {};
for (const a of args.filter((x, j) => x.includes("=") && j !== i + 1)) {
  const [k, v] = a.split("=");
  if (!(k in FONTI_SEGUITE)) throw new Error(`Fonte sconosciuta: ${k} (attese: ${Object.keys(FONTI_SEGUITE).join(", ")})`);
  esiti[k] = esitoDaPasso(v);
}

const registro = existsSync(FILE)
  ? JSON.parse(readFileSync(FILE, "utf8"))
  : { id: "stato-fonti", spiegazione: "Esito dell'aggiornamento settimanale per le fonti che possono non rispondere: cambia solo quando una fonte smette o ricomincia di aggiornarsi.", fonti: {} };
const fonti = aggiornaStato(registro.fonti, esiti, oggi);
if (JSON.stringify(fonti) === JSON.stringify(registro.fonti)) {
  console.log("= stato-fonti.json: nessun cambiamento");
} else {
  mkdirSync("src/data/comune/registro", { recursive: true });
  writeFileSync(FILE, JSON.stringify({ ...registro, fonti }, null, 2) + "\n");
  for (const [k, s] of Object.entries(fonti)) console.log(`  ${k}: ${s.esito} dal ${s.dal}`);
}
