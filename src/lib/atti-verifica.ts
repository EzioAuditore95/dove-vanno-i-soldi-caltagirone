// Atti letti a mano nel registro degli organi politici del Comune
// (registro/atti-verifica.json): servizi tirati avanti con proroghe,
// indennità degli amministratori, atti adottati in regime di dissesto e
// transazioni. Funzioni pure: i test le eseguono con Node.

import { SOGLIE_DIRETTI, type AggiudicazioneControllo } from "./controlli-appalti.ts";

export type Atto = { tipo: string; numero: number; data: string; oggetto: string };

export type ServizioInProroga = {
  id: string;
  servizio: string;
  /** Espressione regolare sull'oggetto dei CIG in ANAC. */
  cercaInAnac: string;
  ricerche: string[];
  atti: Atto[];
  /** Mesi coperti dall'ultimo affidamento, quando l'oggetto lo dice. */
  ultimoAffidamentoMesi: number | null;
  /** L'atto con cui è stata decisa la gara, se c'è. */
  gara?: Atto | null;
};

export type Transazione = { numero: number; data: string; controparte: string; nota: string | null };

/** Quanto il Comune prevede di incassare dalle multe stradali: previsioni di bilancio, non incassi. */
export type PrevisioniMulte = {
  anni: {
    anno: number;
    entrataCentesimi: number;
    velocitaCentesimi: number;
    altreViolazioniCentesimi: number;
    /** Fondo crediti di dubbia esigibilità: multe che potrebbero non essere pagate. */
    accantonatoCentesimi: number;
    disponibileCentesimi: number;
    atto: string;
    url: string;
  }[];
  velocita: { anno: number; disponibileCentesimi: number; destinazioni: { nome: string; centesimi: number }[] };
};

/** Canone per gestire gli impianti di illuminazione, senza i consumi: almeno in parte è registrato nella voce SIOPE dell'energia. */
export type EnergiaVerifica = {
  verificatoIl: string;
  canoneIlluminazione: { anno: number; centesimi: number; mensileCentesimi: number; /** I due aggiornamenti SIOPE tra cui la voce è cresciuta di una rata esatta. */ riscontro: { datiPrima: string; datiDopo: string; mese: string }; atti: (Atto & { url: string })[] };
};

export type VerificaAtti = {
  titolo: string;
  verificatoIl: string;
  prossimoControllo: string;
  fonte: { nome: string; url: string };
  nota: string;
  serviziInProroga: ServizioInProroga[];
  sanzioni: { verificatoIl: string; spiegazione: string; fonteParere: { nome: string; url: string }; atti: Atto[]; previsioni: PrevisioniMulte };
  energia?: EnergiaVerifica;
  indennita: { voce: string; norma: string; spiegazione: string; atti: Atto[] };
  attiDissesto: { ricerca: string; spiegazione: string; perAnno: { anno: number; atti: number }[] };
  transazioni: { ricerca: string; atti: Transazione[] };
};

const DIRETTO = /^AFFIDAMENTO DIRETTO/i;

export type StoriaServizio = {
  servizio: ServizioInProroga;
  affidamenti: AggiudicazioneControllo[];
  diretti: number;
  conGara: number;
  totaleCentesimi: number;
  /** Ultimo affidamento riportato a dodici mesi, se si sa quanti mesi copre. */
  costoAnnuoCentesimi: number | null;
  /** Il costo annuo stimato supera la soglia dell'affidamento diretto per servizi e forniture. */
  sopraSoglia: boolean;
};

/** Gli affidamenti ANAC del servizio, dal più vecchio, e il costo annuo stimato dall'ultimo. */
export function storiaServizio(s: ServizioInProroga, aggiudicazioni: AggiudicazioneControllo[]): StoriaServizio {
  const re = new RegExp(s.cercaInAnac, "i");
  const affidamenti = aggiudicazioni
    .filter((a) => re.test(a.oggetto ?? ""))
    .sort((a, b) => (a.data ?? "").localeCompare(b.data ?? "") || a.cig.localeCompare(b.cig));
  const ultimo = affidamenti.at(-1);
  const costoAnnuoCentesimi = ultimo && s.ultimoAffidamentoMesi ? Math.round(((ultimo.importoCentesimi ?? 0) / s.ultimoAffidamentoMesi) * 12) : null;
  const diretti = affidamenti.filter((a) => DIRETTO.test(a.procedura ?? "")).length;
  return {
    servizio: s,
    affidamenti,
    diretti,
    conGara: affidamenti.length - diretti,
    totaleCentesimi: affidamenti.reduce((t, a) => t + (a.importoCentesimi ?? 0), 0),
    costoAnnuoCentesimi,
    sopraSoglia: costoAnnuoCentesimi !== null && costoAnnuoCentesimi >= SOGLIE_DIRETTI.altri,
  };
}

/** Transazioni per anno, dal più vecchio. */
export function transazioniPerAnno(v: VerificaAtti) {
  const m = new Map<number, number>();
  for (const t of v.transazioni.atti) m.set(Number(t.data.slice(0, 4)), (m.get(Number(t.data.slice(0, 4))) ?? 0) + 1);
  return [...m].sort((a, b) => a[0] - b[0]).map(([anno, n]) => ({ anno, n }));
}
