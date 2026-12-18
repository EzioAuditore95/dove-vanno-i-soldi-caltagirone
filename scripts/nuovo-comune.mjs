#!/usr/bin/env node
// Prepara la configurazione per un altro Comune a partire dal codice ISTAT,
// usando gli snapshot del progetto originale (npm run dati:scarica):
// - IRPEF MEF: nome, codice catastale, provincia e regione;
// - SIOPE: codice fiscale, codice IPA e popolazione;
// - Conto annuale RGS: codice istituzione (per tempi di pagamento e personale).
// Propone anche i Comuni di confronto: stessa regione, popolazione tra la metà
// e il doppio, i 13 più vicini.
//
// Uso:  node scripts/nuovo-comune.mjs <codice ISTAT a 6 cifre> [--scrivi]
// Senza --scrivi stampa la configurazione; con --scrivi sostituisce
// scripts/comune.config.json. I campi DA_COMPLETARE vanno riempiti a mano
// (vedi la guida nel README).
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { gunzipSync } from "node:zlib";
import { nomeLeggibile, scegliConfronto, slugOpenCoesione } from "../src/lib/nuovo-comune.ts";

const ROOT = resolve(import.meta.dirname, "..");
const GEN = join(resolve(ROOT, process.env.UPSTREAM_DIR ?? ".cache/upstream"), "src/data/generated");
const DA_COMPLETARE = "DA_COMPLETARE";

const istat = process.argv[2];
if (!/^\d{6}$/.test(istat ?? "")) {
  console.error("Uso: node scripts/nuovo-comune.mjs <codice ISTAT a 6 cifre> [--scrivi]");
  process.exit(1);
}
if (!existsSync(GEN)) {
  console.error(`Snapshot non trovati in ${GEN}: lancia prima npm run dati:scarica.`);
  process.exit(1);
}

const files = readdirSync(GEN);
const ultimo = (re) => files.filter((f) => re.test(f)).sort().at(-1);
const leggi = (f) => JSON.parse(readFileSync(join(GEN, f), "utf8"));

// IRPEF: [istat, catastale, nome, codProv, siglaProv, codReg, contribuenti, ...]
const irpef = leggi(ultimo(/^mef-irpef-\d{4}\.data\.json$/));
const regioni = Array.isArray(irpef.regions) ? irpef.regions : Object.values(irpef.regions);
const nomeRegione = new Map(regioni.map((r) => [r.code, r.name]));
const rigaIrpef = irpef.municipalities.find((r) => r[0] === istat);
if (!rigaIrpef) {
  console.error(`Codice ISTAT ${istat} non trovato nei dati IRPEF.`);
  process.exit(1);
}

// SIOPE: [codice fiscale, IPA, "COMUNE DI NOME", provincia, regione, popolazione, ...]
const siope = leggi(ultimo(/^siope-municipal-detail-\d{4}\.json$/));
const siopeDi = new Map(siope.municipalities.map((r) => [`${r[2]}|${r[4]}`, r]));
const candidati = irpef.municipalities
  .map((r) => {
    const regione = nomeRegione.get(r[5]);
    const s = siopeDi.get(`COMUNE DI ${r[2]}|${regione}`);
    return s && typeof s[5] === "number" ? { istat: r[0], nome: nomeLeggibile(r[2]), catastale: r[1], regione, popolazione: s[5], siope: s, irpef: r } : null;
  })
  .filter(Boolean);
const citta = candidati.find((c) => c.istat === istat);
if (!citta) {
  console.error(`Il Comune ${istat} (${rigaIrpef[2]}) non ha una riga SIOPE con la popolazione.`);
  process.exit(1);
}

// Codice istituzione RGS: il nome dell'ente nel Conto annuale è «NOME» o «COMUNE DI NOME».
function codiceRgs(nomeFonte) {
  const dir = join(GEN, "integrated/rows");
  const parti = readdirSync(dir).filter((f) => /^rgs-conto-annuale-occupazione-ente-\d{4}-\d{4}\.part-/.test(f));
  const nomi = new Set([nomeFonte, `COMUNE DI ${nomeFonte}`]);
  const codici = new Set();
  for (const p of parti) {
    for (const riga of gunzipSync(readFileSync(join(dir, p))).toString("utf8").split("\n")) {
      if (!riga.includes(nomeFonte)) continue;
      const c = JSON.parse(riga).cells;
      if (nomi.has(c.Ente) && c["Tipo istituzione"] === "COMUNI") codici.add(c["Codice istituzione"]);
    }
  }
  return codici.size === 1 ? [...codici][0] : codici.size === 0 ? DA_COMPLETARE : `${DA_COMPLETARE}: uno tra ${[...codici].join(", ")}`;
}

const confronto = scegliConfronto(citta, candidati);
const [codiceFiscale, ipa, , provincia] = citta.siope;
const config = {
  _nota:
    "Unico punto in cui si sceglie il Comune: lo leggono gli script di estrazione e le pagine del sito. Generata da scripts/nuovo-comune.mjs: i campi DA_COMPLETARE vanno riempiti a mano, i Comuni di confronto vanno rivisti (vedi README, «Il tuo Comune in 10 passi»).",
  // Il dominio del sito si mette quando c'è: fino ad allora su Vercel si usa l'indirizzo del progetto.
  // Credits a fondo pagina (chi ha fatto il sito e dove sta il codice): null finché non si compilano.
  sito: { dominio: null, autore: null, repository: null },
  citta: {
    nome: citta.nome,
    abitanti: `abitanti di ${citta.nome}`,
    abitante: "abitante",
    iAbitanti: `gli abitanti di ${citta.nome}`,
    deiAbitanti: `di ${citta.nome}`,
    istat,
    catastale: citta.catastale,
    codiceFiscale,
    ipa,
    cap: DA_COMPLETARE,
    pec: DA_COMPLETARE,
    accessoCivicoUrl: DA_COMPLETARE,
    incarichiUrl: DA_COMPLETARE,
    perlapa: DA_COMPLETARE,
    rgsIstituzione: codiceRgs(citta.irpef[2]),
    regione: { nome: citta.regione, codice: citta.irpef[5] },
    provincia: { nome: provincia, sigla: citta.irpef[4], codice: citta.irpef[3] },
    opencoesione: { regione: DA_COMPLETARE, slug: slugOpenCoesione(citta.nome) },
  },
  confronto: confronto.map((c) => ({ nome: c.nome, istat: c.istat, catastale: c.catastale })),
};

const testo = JSON.stringify(config, null, 2) + "\n";
if (process.argv.includes("--scrivi")) {
  writeFileSync(join(ROOT, "scripts/comune.config.json"), testo);
  console.error(`Scritto scripts/comune.config.json per ${citta.nome} (${confronto.length} Comuni di confronto).`);
} else {
  process.stdout.write(testo);
}
const mancanti = testo.match(/DA_COMPLETARE/g)?.length ?? 0;
console.error(`Popolazione ${citta.popolazione}. Campi da completare a mano: ${mancanti}. Poi: npm run dati:aggiorna.`);
