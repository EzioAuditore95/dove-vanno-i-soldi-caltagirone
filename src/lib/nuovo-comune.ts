// Funzioni pure per scripts/nuovo-comune.mjs: dal nome come lo scrivono le fonti
// al nome da mostrare, e la scelta dei Comuni di confronto.

const PARTICELLE = new Set(["di", "del", "della", "delle", "dei", "degli", "de", "da", "li", "la", "le", "lo", "il", "in", "sul", "sulla", "e", "al", "alla", "a"]);
const VOCALE_ACCENTATA: Record<string, string> = { A: "à", E: "è", I: "ì", O: "ò", U: "ù" };

/** «PATERNO'» → «Paternò», «PIAZZA ARMERINA» → «Piazza Armerina», «SANT'AGATA LI BATTIATI» → «Sant'Agata li Battiati». */
export function nomeLeggibile(nomeFonte: string): string {
  return nomeFonte
    .trim()
    .replace(/([AEIOU])'(?=\s|$)/g, (_, v: string) => VOCALE_ACCENTATA[v])
    .toLowerCase()
    .split(/\s+/)
    .map((parola, i) => {
      if (i > 0 && PARTICELLE.has(parola)) return parola;
      return parola.replace(/(^|['-])(\p{L})/gu, (_, prima: string, lettera: string) => prima + lettera.toUpperCase());
    })
    .join(" ");
}

/** «Paternò» → «paterno-comune»: lo schema degli indirizzi dei territori su OpenCoesione (da verificare). */
export function slugOpenCoesione(nome: string): string {
  const base = nome
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${base}-comune`;
}

export type Candidato = { istat: string; nome: string; catastale: string; regione: string; popolazione: number };

/**
 * Comuni di confronto: stessa regione, popolazione tra la metà e il doppio,
 * i più vicini per popolazione (in scala logaritmica), al massimo `quanti`.
 */
export function scegliConfronto(citta: Candidato, tutti: Candidato[], quanti = 13): Candidato[] {
  return tutti
    .filter((c) => c.istat !== citta.istat && c.regione === citta.regione)
    .filter((c) => c.popolazione >= citta.popolazione / 2 && c.popolazione <= citta.popolazione * 2)
    .sort((a, b) => Math.abs(Math.log(a.popolazione / citta.popolazione)) - Math.abs(Math.log(b.popolazione / citta.popolazione)) || a.istat.localeCompare(b.istat))
    .slice(0, quanti);
}
