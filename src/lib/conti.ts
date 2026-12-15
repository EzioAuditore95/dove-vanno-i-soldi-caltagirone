// Calcoli sui conti di cassa SIOPE, senza dipendenze: usati sia dalle pagine
// sia dallo specchietto "Cosa non va" (e quindi anche dai test con Node).

export type Titolo = { codice: string; voce: string; centesimi: number | null };
export type EnteSiope = { nome: string; popolazione: number; totaleCentesimi: number; perTitolo: Titolo[] };

// Titoli che sono soldi "di passaggio" e non spesa/entrata propria del Comune:
// movimenti da regolarizzare, anticipazioni di tesoreria, partite di giro e conto terzi.
const DI_PASSAGGIO = {
  pagamenti: new Set(["0", "5", "7"]),
  incassi: new Set(["0", "7", "9"]),
} as const;

/** Totale in euro al netto dei soldi di passaggio. */
export function totaleProprio(ente: EnteSiope, tipo: "pagamenti" | "incassi"): number {
  return ente.perTitolo.filter((t) => !DI_PASSAGGIO[tipo].has(t.codice)).reduce((a, t) => a + (t.centesimi ?? 0), 0) / 100;
}

/** Importo in euro di un titolo (es. "1" = tributi negli incassi, spese correnti nei pagamenti). */
export function titolo(ente: EnteSiope, codice: string): number {
  return (ente.perTitolo.find((t) => t.codice === codice)?.centesimi ?? 0) / 100;
}

// ------------------------------------------------------------------ Voci economiche (SIOPE)
// Per la Sicilia non esiste il confronto OpenCivitas con il fabbisogno
// standard: la spesa si legge per voce economica (cosa paga il Comune) e si
// confronta con la mediana dei Comuni simili, sempre per abitante.

export type Macro = { codice: string; centesimi: number };
export type EnteVoci = { nome: string; istat: string; popolazione: number; totaleCentesimi: number; macro: Macro[] };

/** Gruppi dello scontrino, fatti dei macroaggregati del piano dei conti (allegato 6/1 al D.Lgs. 118/2011). */
export const GRUPPI = [
  { id: "personale", voce: "Personale", spiegazione: "Stipendi e contributi dei dipendenti", codici: ["1.01"] },
  { id: "beni-servizi", voce: "Beni e servizi", spiegazione: "Rifiuti, energia, servizi sociali in appalto, manutenzioni, contratti", codici: ["1.03"] },
  { id: "trasferimenti", voce: "Contributi e trasferimenti", spiegazione: "Soldi girati a famiglie, associazioni, consorzi e altri enti", codici: ["1.04"] },
  { id: "interessi", voce: "Interessi sui debiti", spiegazione: "Interessi su mutui e prestiti", codici: ["1.07"] },
  { id: "mutui", voce: "Rate dei mutui", spiegazione: "Quota capitale dei mutui e dei prestiti restituita", codici: ["4.01", "4.02", "4.03", "4.04"] },
  { id: "investimenti", voce: "Opere e investimenti", spiegazione: "Lavori pubblici, acquisto di beni durevoli, contributi agli investimenti", codici: ["2.01", "2.02", "2.03", "2.04", "2.05"] },
  { id: "altro", voce: "Tasse, rimborsi e altre spese", spiegazione: "IRAP, rimborsi, assicurazioni, sentenze e altre spese", codici: ["1.02", "1.05", "1.06", "1.08", "1.09", "1.10", "3.01", "3.02", "3.03", "3.04"] },
] as const;

export type IdGruppo = (typeof GRUPPI)[number]["id"];

/** Euro pagati per un gruppo di voci. */
export function importoGruppo(ente: { macro: Macro[] }, id: IdGruppo): number {
  const codici: readonly string[] = GRUPPI.find((g) => g.id === id)!.codici;
  return ente.macro.filter((m) => codici.includes(m.codice)).reduce((a, m) => a + m.centesimi, 0) / 100;
}

export function mediana(valori: number[]): number {
  const v = [...valori].sort((a, b) => a - b);
  if (v.length === 0) return Number.NaN;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

export type VoceScontrino = { id: IdGruppo; voce: string; spiegazione: string; perAbitante: number; medianaConfronto: number; scartoPercentuale: number; quota: number };

/** Lo "scontrino": pagamenti propri per abitante per gruppo di voci, con la mediana dei Comuni di confronto. */
export function calcolaScontrino(anno: { anno: number; citta: EnteVoci; confronto: EnteVoci[] }) {
  const perAb = (e: EnteVoci, id: IdGruppo) => importoGruppo(e, id) / e.popolazione;
  const righe = GRUPPI.map((g) => {
    const perAbitante = perAb(anno.citta, g.id);
    const medianaConfronto = mediana(anno.confronto.map((e) => perAb(e, g.id)));
    return { id: g.id, voce: g.voce, spiegazione: g.spiegazione, perAbitante, medianaConfronto, scartoPercentuale: medianaConfronto > 0 ? ((perAbitante - medianaConfronto) / medianaConfronto) * 100 : 0, quota: 0 };
  });
  const totale = righe.reduce((a, r) => a + r.perAbitante, 0);
  const voci: VoceScontrino[] = righe.map((r) => ({ ...r, quota: r.perAbitante / totale })).sort((a, b) => b.perAbitante - a.perAbitante);
  return { anno: anno.anno, totale, voci };
}

/**
 * Incassi e pagamenti della città per titolo, anno per anno, dai nostri estratti SIOPE
 * (entrate.json e voci.json). Arrivano all'ultimo mese pubblicato, mentre siope.json viene
 * dalla copia del progetto originale e può fermarsi prima. Negli anni interi i totali
 * coincidono con siope.json (tests/anno-per-anno.test.mjs).
 */
const TITOLI_ENTRATE: Record<string, string[]> = {
  "1": ["imu", "tari", "irpef", "altriTributi", "perequativi"],
  "2": ["stato", "regione", "altriTrasferimenti"],
  "3": ["extratributarie"],
  "4": ["capitale"],
};
export type TitoliAnno = { anno: number; completo: boolean; pubblicato: string | null; incassi: Record<string, number>; pagamenti: Record<string, number> };
type AnnoUscite = { anno: number; completo: boolean; pubblicato?: string | null; citta: { macro: { codice: string; centesimi: number }[] } };
type AnnoIncassi = { anno: number; completo: boolean; pubblicato: string | null; citta: { gruppi: Record<string, number> } };
export function calcolaTitoliPerAnno(uscite: AnnoUscite[], entrate: AnnoIncassi[]): TitoliAnno[] {
  return uscite.map((v) => {
    const e = entrate.find((x) => x.anno === v.anno);
    if (!e) throw new Error(`Entrate SIOPE ${v.anno} non disponibili`);
    const pagamenti: Record<string, number> = {};
    for (const m of v.citta.macro) {
      const t = m.codice.split(".")[0];
      if (t !== "0") pagamenti[t] = (pagamenti[t] ?? 0) + m.centesimi;
    }
    const incassi = Object.fromEntries(Object.entries(TITOLI_ENTRATE).map(([t, g]) => [t, g.reduce((a, id) => a + (e.citta.gruppi[id] ?? 0), 0)]));
    return { anno: v.anno, completo: v.completo && e.completo, pubblicato: v.pubblicato ?? e.pubblicato, incassi, pagamenti };
  });
}
