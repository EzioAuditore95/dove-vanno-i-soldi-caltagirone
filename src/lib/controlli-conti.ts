// Controlli sui conti con regole fisse: spese registrate senza una voce
// precisa, anticipazioni di cassa, incassi ancora da regolarizzare e debito
// commerciale non comunicato dal Comune. Ogni controllo indica dove guardare
// negli atti, non un'irregolarità.
//
// Funzioni pure: i test le eseguono con Node sui dati reali.

import { mediana, titolo, type EnteSiope, type EnteVoci } from "./conti.ts";

export const REGOLE_CONTI = {
  /** "Altre spese in conto capitale" (2.05): almeno questo multiplo della mediana dei Comuni di confronto... */
  multiploSenzaVoce: 3,
  /** ...e almeno questi euro per abitante, perché su importi piccoli il multiplo non dice nulla. */
  minimoSenzaVoceAbitante: 20,
  /** Incassi da regolarizzare: almeno questa quota del totale... */
  quotaRegolarizzare: 10,
  /** ...e almeno questo multiplo della mediana dei Comuni di confronto. */
  multiploRegolarizzare: 2,
} as const;

/** Macroaggregato SIOPE delle "Altre spese in conto capitale" e la sua voce residua. */
export const MACRO_SENZA_VOCE = "2.05";
export const VOCE_NAC = "2.05.99.99.999";

type AnnoVoci = { anno: number; completo: boolean; citta: EnteVoci & { voci?: { codice: string; centesimi: number }[] }; confronto: EnteVoci[] };

const perAbitante = (e: EnteVoci, codice: string) => e.macro.filter((m) => m.codice === codice).reduce((a, m) => a + m.centesimi, 0) / 100 / e.popolazione;

export type SpeseSenzaVoce = {
  anno: number;
  completo: boolean;
  /** Euro pagati nel macroaggregato 2.05. */
  euro: number;
  /** Di cui nella voce residua "Altre spese in conto capitale n.a.c.", se la fonte la dà. */
  euroNac: number | null;
  perAbitante: number;
  mediana: number;
  /** Posizione del Comune tra tutti (1 = spende di più per abitante). */
  posizione: number;
  enti: number;
  sopraSoglia: boolean;
};

/** "Altre spese in conto capitale" per abitante, contro i Comuni di confronto. */
export function speseSenzaVoce(a: AnnoVoci): SpeseSenzaVoce | null {
  if (a.confronto.length < 5) return null;
  const pa = perAbitante(a.citta, MACRO_SENZA_VOCE);
  const altri = a.confronto.map((e) => perAbitante(e, MACRO_SENZA_VOCE));
  const med = mediana(altri);
  const nac = a.citta.voci?.find((v) => v.codice === VOCE_NAC)?.centesimi;
  return {
    anno: a.anno,
    completo: a.completo,
    euro: pa * a.citta.popolazione,
    euroNac: nac === undefined ? null : nac / 100,
    perAbitante: pa,
    mediana: med,
    posizione: 1 + altri.filter((v) => v > pa).length,
    enti: altri.length + 1,
    sopraSoglia: pa >= REGOLE_CONTI.minimoSenzaVoceAbitante && pa >= med * REGOLE_CONTI.multiploSenzaVoce,
  };
}

type AnnoSiope = { anno: number; completo: boolean; ultimoMese?: number; tipo: "pagamenti" | "incassi"; citta: EnteSiope; confronto: EnteSiope[] };

export type CassaAnno = {
  anno: number;
  completo: boolean;
  ultimoMese: number | null;
  /** Anticipazioni ricevute dal tesoriere (incassi, titolo 7). */
  anticipazioniRicevute: number;
  /** Anticipazioni restituite al tesoriere (pagamenti, titolo 5). */
  anticipazioniRestituite: number;
  /** Incassi non ancora attribuiti a una voce (titolo 0). */
  daRegolarizzare: number;
  quotaRegolarizzare: number;
  medianaRegolarizzare: number;
  /** Comuni di confronto che nello stesso anno hanno ricevuto anticipazioni. */
  confrontoConAnticipazioni: number;
  enti: number;
  regolarizzareSopraSoglia: boolean;
};

const quotaZero = (e: EnteSiope) => (e.totaleCentesimi > 0 ? (titolo(e, "0") * 100 * 100) / e.totaleCentesimi : 0);

/** Anticipazioni di tesoreria e incassi da regolarizzare, anno per anno. */
export function cassaTesoreria(anni: AnnoSiope[]): CassaAnno[] {
  const out: CassaAnno[] = [];
  for (const inc of anni.filter((a) => a.tipo === "incassi").sort((a, b) => a.anno - b.anno)) {
    const pag = anni.find((a) => a.tipo === "pagamenti" && a.anno === inc.anno);
    const q = quotaZero(inc.citta);
    const med = inc.confronto.length ? mediana(inc.confronto.map(quotaZero)) : Number.NaN;
    out.push({
      anno: inc.anno,
      completo: inc.completo,
      ultimoMese: inc.ultimoMese ?? null,
      anticipazioniRicevute: titolo(inc.citta, "7"),
      anticipazioniRestituite: pag ? titolo(pag.citta, "5") : 0,
      daRegolarizzare: titolo(inc.citta, "0"),
      quotaRegolarizzare: q,
      medianaRegolarizzare: med,
      confrontoConAnticipazioni: inc.confronto.filter((e) => titolo(e, "7") > 0).length,
      enti: inc.confronto.length,
      regolarizzareSopraSoglia: inc.confronto.length >= 5 && q >= REGOLE_CONTI.quotaRegolarizzare && q >= med * REGOLE_CONTI.multiploRegolarizzare,
    });
  }
  return out;
}

type PeriodoDebito = { periodo: string; anno: number; completo: boolean; centesimi: number | null; tipo?: string };
type ComuneDebito = { ipa: string; nome: string; debito: PeriodoDebito[] };

export const NON_COMUNICATO = "calcolato dalla piattaforma";

export type DebitoNonComunicato = {
  periodo: string;
  centesimi: number | null;
  /** Comuni di confronto che per lo stesso periodo hanno comunicato il debito. */
  comunicatoDa: number;
  enti: number;
};

/**
 * Fine anno per cui lo stock di debito commerciale non è stato comunicato
 * dal Comune ma calcolato dalla piattaforma (la comunicazione dello stock al
 * 31 dicembre è dovuta entro il 31 gennaio). I semestri non contano: per quelli
 * la comunicazione non è dovuta.
 */
export function debitoNonComunicato(comuni: ComuneDebito[], ipa: string): DebitoNonComunicato[] {
  const citta = comuni.find((c) => c.ipa === ipa);
  if (!citta) return [];
  const altri = comuni.filter((c) => c.ipa !== ipa);
  return citta.debito
    .filter((x) => x.periodo.startsWith("31/12/") && x.tipo === NON_COMUNICATO)
    .map((x) => {
      const stesso = altri.map((c) => c.debito.find((y) => y.periodo === x.periodo)).filter((y): y is PeriodoDebito => !!y);
      return { periodo: x.periodo, centesimi: x.centesimi, comunicatoDa: stesso.filter((y) => y.tipo && y.tipo !== NON_COMUNICATO).length, enti: stesso.length };
    });
}

/** Una voce del quinto livello pagata dal Comune e dai Comuni di confronto (voci.json, vociConfronto). */
export type VoceConfrontata = {
  anno: number;
  completo: boolean;
  euro: number;
  perAbitante: number;
  /** Mediana dei Comuni di confronto che hanno pagamenti nella voce: chi ha zero la registra altrove. */
  mediana: number;
  /** Scarto dalla mediana, per cento. */
  scarto: number;
  /** Posizione del Comune tra chi ha pagamenti nella voce (1 = spende di più per abitante). */
  posizione: number;
  enti: number;
  /** Comuni di confronto senza pagamenti nella voce. */
  senzaVoce: number;
};

type EnteConVoci = EnteVoci & { vociConfronto?: { codice: string; centesimi: number }[] };

const voceAbitante = (e: EnteConVoci, codice: string) => {
  const c = e.vociConfronto?.find((v) => v.codice === codice);
  return c === undefined ? null : c.centesimi / 100 / e.popolazione;
};

/** La voce per abitante, anno per anno, contro la mediana dei Comuni di confronto. */
export function voceConfrontata(anni: { anno: number; completo: boolean; citta: EnteConVoci; confronto: EnteConVoci[] }[], codice: string): VoceConfrontata[] {
  const out: VoceConfrontata[] = [];
  for (const a of anni) {
    const pa = voceAbitante(a.citta, codice);
    if (pa === null) continue;
    const tutti = a.confronto.map((e) => voceAbitante(e, codice)).filter((v): v is number => v !== null);
    const altri = tutti.filter((v) => v > 0);
    if (altri.length < 5) continue;
    const med = mediana(altri);
    out.push({
      anno: a.anno,
      completo: a.completo,
      euro: pa * a.citta.popolazione,
      perAbitante: pa,
      mediana: med,
      scarto: ((pa - med) / med) * 100,
      posizione: 1 + altri.filter((v) => v > pa).length,
      enti: altri.length + 1,
      senzaVoce: tutti.length - altri.length,
    });
  }
  return out;
}

/** Oggetto dei CIG di fornitura di energia elettrica (edifici e illuminazione pubblica). */
export const OGGETTO_ENERGIA = /ENERGIA ELETTRICA|CONSIP ENERGIA/i;
/** Voce SIOPE dell'energia elettrica. */
export const VOCE_ENERGIA = "1.03.02.05.004";
