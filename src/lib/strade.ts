// Quanto spende il Comune per le strade (/comune#strade): i pagamenti SIOPE per
// opere stradali e i contratti di lavori sulle strade registrati in ANAC.
import type { AggiudicazioneControllo } from "./controlli-appalti.ts";

/** Voce SIOPE delle opere stradali: è spesa di investimento, senza la manutenzione ordinaria. */
export const VOCE_STRADE = "2.02.01.09.012";
/** Parole che identificano i lavori sulle strade nell'oggetto di un contratto. */
export const OGGETTO_STRADE = /STRAD[AE]|SEGNALETICA|VIABILIT/i;

type AnnoConVoci = { anno: number; completo: boolean; ultimoMese: number | null; citta: { popolazione: number; voci: { codice: string; centesimi: number }[] } };

export type AnnoStrade = { anno: number; completo: boolean; ultimoMese: number | null; euro: number; perAbitante: number };

/** Pagamenti per opere stradali, anno per anno. Salta gli anni in cui la voce non è tra quelle estratte. */
export function pagamentiStrade(anni: AnnoConVoci[]): AnnoStrade[] {
  return anni.flatMap((a) => {
    const v = a.citta.voci.find((x) => x.codice === VOCE_STRADE);
    if (!v) return [];
    const euro = v.centesimi / 100;
    return [{ anno: a.anno, completo: a.completo, ultimoMese: a.ultimoMese, euro, perAbitante: euro / a.citta.popolazione }];
  });
}

/** Contratti di lavori (non servizi né forniture) che nell'oggetto parlano di strade, dal più recente. */
export function contrattiStrade<T extends AggiudicazioneControllo>(aggiudicazioni: T[]): T[] {
  return aggiudicazioni
    .filter((a) => /^LAVORI/i.test(a.contratto ?? "") && OGGETTO_STRADE.test(a.oggetto ?? ""))
    .sort((a, b) => (b.data ?? "").localeCompare(a.data ?? ""));
}
