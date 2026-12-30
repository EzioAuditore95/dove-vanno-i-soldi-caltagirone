// Cosa prevede il Comune nello schema del prossimo bilancio: lavori pubblici e
// assunzioni, letti a mano negli atti (registro/previsioni-bilancio.json).
import { data } from "./format.ts";

export type Intervento = { nome: string; settore: string; centesimi: number[] };

export type PrevisioniBilancio = {
  titolo: string;
  nota: string;
  verificatoIl: string;
  prossimoControllo: string;
  anno: number;
  periodo: string;
  schemaGiunta: string;
  scadenza: string;
  /** Data del voto del Consiglio; null finché negli atti non c'è. */
  approvatoConsiglio: string | null;
  fonti: { bilancio: { nome: string; url: string }; dup: { nome: string; url: string } };
  opere: { anni: { anno: number; centesimi: number }[]; vincolateCentesimi: number; altreCentesimi: number; interventi: Intervento[] };
  personale: { stipendiCentesimi: number; oneriCentesimi: number; irapCentesimi: number; settori: string[] };
};

export const totaleIntervento = (i: Intervento) => i.centesimi.reduce((t, c) => t + c, 0);

export const totaleAssunzioni = ({ personale: p }: PrevisioniBilancio) => p.stipendiCentesimi + p.oneriCentesimi + p.irapCentesimi;

/** A che punto è l'approvazione, con la data dell'ultimo controllo. */
export function statoSchema(p: PrevisioniBilancio): string {
  const giunta = `La Giunta ha approvato lo schema il ${data(p.schemaGiunta)}`;
  return p.approvatoConsiglio
    ? `${giunta} e il Consiglio lo ha votato il ${data(p.approvatoConsiglio)}.`
    : `${giunta}; al ${data(p.verificatoIl)} tra gli atti pubblicati non c'è ancora il voto del Consiglio.`;
}
