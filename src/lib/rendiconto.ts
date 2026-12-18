// Rendiconto dell'ultimo anno chiuso: numeri letti a mano negli allegati
// (relazione dei revisori, parametri di deficitarietà, equilibri), dal registro
// src/data/comune/registro/rendiconto-verifica.json.
//
// Funzioni pure: i test le eseguono con Node sui dati reali.

export type Fonte = { nome: string; url: string };

export type Parametro = { codice: string; descrizione: string; fuoriSoglia: boolean };
export type RecuperoEvasione = {
  tributo: string;
  previsioneCentesimi: number;
  accertamentiCentesimi: number;
  riscossioniCentesimi: number;
  fondoCreditiCentesimi: number;
};
export type VoceSpesa = { codice: string; voce: string; precedenteCentesimi: number; annoCentesimi: number };
export type Discordanza = { tema: string; a: { valore: string; fonte: string }; b: { valore: string; fonte: string }; nota: string };
export type Partecipata = { nome: string; quotaPercentuale: number; ultimoBilancio: number | null; inLiquidazione: boolean };
export type AttoPersonale = { numero: number; data: string; descrizione: string };
export type AttoRiscossione = { numero: number; data: string; organo: string; descrizione: string };
export type Concessione = { nome: string; tipo: string; dal: number | null; cosa: string; fatti: string[] };

export type VerificaRendiconto = {
  titolo: string;
  anno: number;
  verificatoIl: string;
  prossimoControllo: string;
  atto: string;
  fonti: Record<string, Fonte>;
  nota: string;
  parametri: Parametro[];
  recuperoEvasione: RecuperoEvasione[];
  anticipazione: { usataCentesimi: number; nonRestituitaCentesimi: number; giorni: number; concedibileCentesimi: number };
  fondoContenziosoCentesimi: number;
  spesaCorrente: VoceSpesa[];
  previsioniInvariate: { correntiCentesimi: number; investimentiCentesimi: number; investimentiImpegnatiPercentuale: number };
  discordanze: Discordanza[];
  riscossioneEsterna: { atti: AttoRiscossione[]; affidata: boolean; revisori: string };
  tari: { anno: number; pagoPA: boolean; pianoFinanziarioApprovato: boolean; gettitoPrevistoCentesimi: number; nota: string };
  concessioni: Concessione[];
  partecipate: Partecipata[];
  personaleCondiviso: AttoPersonale[];
};

/** Mesi dalla prima decisione di affidare all'esterno la riscossione, se non è ancora affidata. */
export const MESI_RISCOSSIONE = 12;

export function riscossioneFerma(r: VerificaRendiconto) {
  const atti = [...r.riscossioneEsterna.atti].sort((a, b) => a.data.localeCompare(b.data));
  if (r.riscossioneEsterna.affidata || !atti.length) return null;
  const da = new Date(atti[0].data);
  const a = new Date(r.verificatoIl);
  const mesi = (a.getUTCFullYear() - da.getUTCFullYear()) * 12 + (a.getUTCMonth() - da.getUTCMonth());
  return { prima: atti[0], ultima: atti.at(-1)!, atti: atti.length, mesi };
}

/** Con almeno la metà dei parametri fuori soglia il Comune è strutturalmente deficitario (art. 242 TUEL). */
export const sogliaDeficitario = (r: VerificaRendiconto) => Math.ceil(r.parametri.length / 2);

/** Parametri fuori soglia, e quanti ne mancano per diventare strutturalmente deficitario. */
export function parametriDeficitari(r: VerificaRendiconto) {
  const fuori = r.parametri.filter((p) => p.fuoriSoglia);
  const soglia = sogliaDeficitario(r);
  return { fuori, totale: r.parametri.length, soglia, mancano: Math.max(0, soglia - fuori.length), deficitario: fuori.length >= soglia };
}

/** Totali del recupero dell'evasione: previsto, accertato, incassato e fondo per i crediti vecchi. */
export function recuperoEvasione(r: VerificaRendiconto) {
  const somma = (k: keyof Omit<RecuperoEvasione, "tributo">) => r.recuperoEvasione.reduce((s, x) => s + x[k], 0);
  return {
    previsioneCentesimi: somma("previsioneCentesimi"),
    accertamentiCentesimi: somma("accertamentiCentesimi"),
    riscossioniCentesimi: somma("riscossioniCentesimi"),
    fondoCreditiCentesimi: somma("fondoCreditiCentesimi"),
  };
}

/** Spesa corrente per voce: totale dei due anni e differenza. */
export function variazioneSpesa(r: VerificaRendiconto) {
  const precedente = r.spesaCorrente.reduce((s, v) => s + v.precedenteCentesimi, 0);
  const anno = r.spesaCorrente.reduce((s, v) => s + v.annoCentesimi, 0);
  return { precedente, anno, differenza: anno - precedente, percentuale: precedente ? ((anno - precedente) / precedente) * 100 : 0 };
}
