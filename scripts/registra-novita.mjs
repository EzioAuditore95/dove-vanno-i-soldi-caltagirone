#!/usr/bin/env node
// Registra "cosa è cambiato" nei dati: confronta i JSON appena estratti con
// quelli di un commit (di solito HEAD, cioè la settimana prima) e aggiunge una
// voce in testa a src/data/<comune>/registro/novita.json.
//
// Uso:  node scripts/registra-novita.mjs [--da <commit>] [--data AAAA-MM-GG]
// Se non è cambiato niente il registro resta com'è.
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { calcolaSegnali } from "../src/lib/segnali.ts";
import { aggiungi, confronta } from "../src/lib/novita.ts";

const arg = (nome, def) => {
  const i = process.argv.indexOf(nome);
  return i > 0 ? process.argv[i + 1] : def;
};
const rif = arg("--da", "HEAD");
const oggi = arg("--data", new Date().toISOString().slice(0, 10));

const CONFIG = JSON.parse(readFileSync(new URL("./comune.config.json", import.meta.url), "utf8"));
const DIR = "src/data/caltagirone";
const REGISTRO = `${DIR}/registro/novita.json`;

const file = readdirSync(DIR).filter((f) => f.endsWith(".json"));
const leggiOra = (f) => JSON.parse(readFileSync(`${DIR}/${f}`, "utf8"));
const leggiPrima = (f) => {
  try {
    return JSON.parse(execFileSync("git", ["show", `${rif}:${DIR}/${f}`], { encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] }));
  } catch {
    return null; // file che a quel commit non esisteva
  }
};

const perId = (lettore) => Object.fromEntries(file.map((f) => [f.replace(/\.json$/, ""), lettore(f)]).filter(([, d]) => d));
const prima = perId(leggiPrima);
const dopo = perId(leggiOra);

const segnali = (d) => {
  try {
    return calcolaSegnali({ citta: { nome: CONFIG.citta.nome, ipa: CONFIG.citta.ipa }, ...d });
  } catch {
    return []; // dati di prima in una forma che le regole di oggi non leggono
  }
};

const cambiamenti = confronta(prima, dopo, segnali(prima), segnali(dopo), CONFIG.citta.ipa);
const registro = existsSync(REGISTRO)
  ? JSON.parse(readFileSync(REGISTRO, "utf8"))
  : { id: "novita", titolo: "Cosa è cambiato nei dati", spiegazione: "Registro settimanale dei cambiamenti nei dati del sito, generato dal confronto con la versione precedente.", voci: [] };

const voci = aggiungi(registro.voci, { data: oggi, cambiamenti });
if (voci === registro.voci) {
  console.log(`= novita.json: nessun cambiamento rispetto a ${rif}`);
} else {
  mkdirSync(`${DIR}/registro`, { recursive: true });
  writeFileSync(REGISTRO, JSON.stringify({ ...registro, voci }, null, 2) + "\n");
  console.log(`✓ novita.json: ${cambiamenti.length} cambiamenti al ${oggi} rispetto a ${rif}`);
  for (const c of cambiamenti) console.log(`  - [${c.area}] ${c.testo}`);
}
