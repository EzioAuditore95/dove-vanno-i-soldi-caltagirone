#!/usr/bin/env node
// Calcola i promemoria per chi cura il sito e li stampa come JSON
// ([{chiave, titolo, corpo}]). Il workflow promemoria.yml apre una issue per
// ognuno, se non ne esiste già una con la stessa etichetta.
//
// Uso:  node scripts/promemoria.mjs [--data AAAA-MM-GG] [--senza-rete]
import { readFileSync, readdirSync } from "node:fs";
import { calcolaPromemoria } from "../src/lib/promemoria.ts";
import { ANNO_FISCALE } from "../src/lib/regole-fiscali.ts";

const arg = (nome, def) => {
  const i = process.argv.indexOf(nome);
  return i > 0 ? process.argv[i + 1] : def;
};
const oggi = arg("--data", new Date().toISOString().slice(0, 10));

const cartella = new URL("../src/data/comune/", import.meta.url);
const curati = readdirSync(cartella)
  .filter((f) => f.endsWith(".json"))
  .map((f) => JSON.parse(readFileSync(new URL(f, cartella), "utf8")))
  .filter((d) => d.curato?.prossimoControllo)
  .map((d) => ({ id: d.id, titolo: d.titolo, prossimoControllo: d.curato.prossimoControllo }));
// Il registro di Amministrazione trasparente, verificato a mano: stessa regola.
const trasparenza = JSON.parse(readFileSync(new URL("registro/trasparenza-verifica.json", cartella), "utf8"));
curati.push({ id: "registro/trasparenza-verifica", titolo: "Amministrazione trasparente: sezioni e date dei bilanci", prossimoControllo: trasparenza.prossimoControllo });
const debitiFb = JSON.parse(readFileSync(new URL("registro/debiti-fuori-bilancio.json", cartella), "utf8"));
curati.push({ id: "registro/debiti-fuori-bilancio", titolo: debitiFb.titolo, prossimoControllo: debitiFb.prossimoControllo });
for (const f of ["rendiconto-verifica", "incarichi-legali", "atti-verifica"]) {
  const r = JSON.parse(readFileSync(new URL(`registro/${f}.json`, cartella), "utf8"));
  curati.push({ id: `registro/${f}`, titolo: r.titolo, prossimoControllo: r.prossimoControllo });
}

async function openBdap() {
  if (process.argv.includes("--senza-rete")) return null;
  try {
    const r = await fetch("https://openbdap.rgs.mef.gov.it/", { signal: AbortSignal.timeout(30_000), headers: { "user-agent": "Mozilla/5.0" } });
    return r.ok ? await r.text() : null;
  } catch {
    return null;
  }
}

const promemoria = calcolaPromemoria({ oggi, annoFiscale: ANNO_FISCALE, curati, openBdap: await openBdap() });
process.stdout.write(JSON.stringify(promemoria, null, 2) + "\n");
