// Controlli sulle entrate SIOPE con regole fisse: voci confrontate una per una
// con i Comuni di confronto, entrate che quasi spariscono da un anno all'altro e
// tributi propri al netto del fondo dello Stato, che può arrivare in anni diversi.
// Ogni controllo indica dove guardare negli atti, non un'irregolarità.
//
// Funzioni pure: i test le eseguono con Node sui dati reali.

import { mediana } from "./conti.ts";

export const REGOLE_ENTRATE = {
  /** Entrate sparite: almeno questi euro nell'anno prima... */
  minimoSparite: 100_000,
  /** ...e nell'anno dopo al massimo questa quota (per cento). */
  quotaSparite: 20,
  /** Solo tributi (senza il fondo perequativo) ed entrate extratributarie: trasferimenti e contributi arrivano a blocchi. */
  prefissiSparite: ["1.01", "3."],
  /** Sanzioni per abitante almeno questo multiplo della mediana dei Comuni di confronto. */
  multiploSanzioni: 3,
} as const;

type EnteEntrata = { nome: string; popolazione: number; gruppi: Record<string, number>; vociConfronto?: Record<string, number> };
export type AnnoEntrataControllo = {
  anno: number;
  ultimoMese: number;
  completo: boolean;
  citta: EnteEntrata & { voci: { codice: string; voce: string; centesimi: number }[]; vociMesi?: Record<string, number[]> };
  confronto: EnteEntrata[];
};

export type EntrataConfrontata = {
  anno: number;
  ultimoMese: number;
  completo: boolean;
  euro: number;
  perAbitante: number;
  /** Mediana dei Comuni di confronto con incassi nella voce. */
  mediana: number;
  /** Quanti Comuni di confronto hanno incassi nella voce. */
  conIncassi: number;
  enti: number;
  multiplo: number;
};

/** Una voce di vociConfronto, anno per anno, per abitante, contro la mediana di chi ha incassi. */
export function entrataConfrontata(anni: AnnoEntrataControllo[], id: string): EntrataConfrontata[] {
  const out: EntrataConfrontata[] = [];
  for (const a of anni) {
    const c = a.citta.vociConfronto?.[id];
    if (c === undefined) continue;
    const pa = c / 100 / a.citta.popolazione;
    const altri = a.confronto.map((e) => (e.vociConfronto?.[id] ?? 0) / 100 / e.popolazione).filter((v) => v > 0);
    const med = altri.length >= 5 ? mediana(altri) : Number.NaN;
    out.push({
      anno: a.anno,
      ultimoMese: a.ultimoMese,
      completo: a.completo,
      euro: c / 100,
      perAbitante: pa,
      mediana: med,
      conIncassi: altri.length,
      enti: a.confronto.length,
      multiplo: med > 0 ? pa / med : Number.NaN,
    });
  }
  return out;
}

/** Voce generica delle sanzioni: non dice da quali violazioni vengono i soldi. */
export const VOCE_SANZIONI_GENERICA = "3.02.02.01.999";

export type SanzioniConcentrate = { anno: number; euro: number; mesi: { mese: number; euro: number }[]; quota: number };

/**
 * Le sanzioni nella voce generica dell'ultimo anno, se almeno il 90% è arrivato
 * in al massimo tre mesi: un andamento da chiarire con il Comune.
 */
export function sanzioniConcentrate(anni: AnnoEntrataControllo[]): SanzioniConcentrate | null {
  const a = anni.at(-1);
  const mesi = a?.citta.vociMesi?.[VOCE_SANZIONI_GENERICA];
  if (!a || !mesi) return null;
  const totale = mesi.reduce((t, c) => t + c, 0);
  if (totale / 100 < REGOLE_ENTRATE.minimoSparite) return null;
  const primi = mesi
    .map((c, i) => ({ mese: i + 1, euro: c / 100 }))
    .sort((x, y) => y.euro - x.euro)
    .slice(0, 3)
    .filter((m) => m.euro > 0);
  const quota = (primi.reduce((t, m) => t + m.euro, 0) / (totale / 100)) * 100;
  if (quota < 90) return null;
  return { anno: a.anno, euro: totale / 100, mesi: primi.sort((x, y) => x.mese - y.mese), quota };
}

export type EntrataSparita = { codice: string; voce: string; prima: number; dopo: number; ancoraDopo: number | null };

/** Voci di entrata della città sopra il minimo in un anno completo e quasi a zero nel successivo. */
export function entrateSparite(anni: AnnoEntrataControllo[]) {
  const completi = anni.filter((a) => a.completo);
  const dopo = completi.at(-1);
  const prima = completi.at(-2);
  if (!dopo || !prima) return null;
  const successivo = anni.find((a) => a.anno === dopo.anno + 1) ?? null;
  const valore = (a: AnnoEntrataControllo | null, codice: string) => (a ? (a.citta.voci.find((v) => v.codice === codice)?.centesimi ?? 0) / 100 : null);
  const voci: EntrataSparita[] = prima.citta.voci
    .filter((v) => REGOLE_ENTRATE.prefissiSparite.some((p) => v.codice.startsWith(p)) && v.centesimi / 100 >= REGOLE_ENTRATE.minimoSparite)
    .map((v) => ({ codice: v.codice, voce: v.voce.replace(/ riscoss[ae] a seguito.*$/i, ""), prima: v.centesimi / 100, dopo: valore(dopo, v.codice) ?? 0, ancoraDopo: valore(successivo, v.codice) }))
    // Se l'anno dopo la voce è già tornata ai livelli di prima, era solo un incasso spostato.
    .filter((v) => (v.dopo / v.prima) * 100 <= REGOLE_ENTRATE.quotaSparite && (v.ancoraDopo === null || v.ancoraDopo < v.prima))
    .sort((a, b) => b.prima - b.dopo - (a.prima - a.dopo));
  return {
    annoPrima: prima.anno,
    annoDopo: dopo.anno,
    successivo: successivo ? { anno: successivo.anno, ultimoMese: successivo.ultimoMese, completo: successivo.completo } : null,
    voci,
    persi: voci.reduce((t, v) => t + v.prima - v.dopo, 0),
  };
}

/** Tributi del titolo 1 al netto del fondo perequativo dello Stato (gruppo "perequativi"). */
export const perequativi = (a: AnnoEntrataControllo | undefined) => (a ? (a.citta.gruppi.perequativi ?? 0) / 100 : 0);
