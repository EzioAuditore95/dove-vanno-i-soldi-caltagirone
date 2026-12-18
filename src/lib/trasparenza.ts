// Obblighi di pubblicazione di Amministrazione trasparente e date dei bilanci,
// verificati a mano sul sito del Comune (registro/trasparenza-verifica.json).
// Funzioni pure: i test le eseguono con Node.

export type StatoObbligo = "vuota" | "ferma" | "incompleta" | "in ritardo" | "in regola";

export type Obbligo = {
  id: string;
  sezione: string;
  norma: string;
  chiede: string;
  stato: StatoObbligo;
  trovato: string;
  ultimoAtto: string | null;
  url: string;
};

export type DataBilancio = { documento: string; scadenza: string; approvato: string; atto: string };

export type VerificaTrasparenza = {
  nota: string;
  verificatoIl: string;
  prossimoControllo: string;
  url: string;
  obblighi: Obbligo[];
  bilanci: DataBilancio[];
  fonteBilanci: string;
  tempestivita: {
    anno: number;
    indicatoreGiorni: number;
    fatture: number;
    importoCentesimi: number;
    pubblicato: string;
    scadenza: string;
    formato: string;
    url: string;
  };
};

/** Oltre quanti giorni dalla scadenza un bilancio conta come approvato in ritardo (i rinvii per decreto sono di solito di due mesi). */
export const TOLLERANZA_BILANCI_GIORNI = 60;

export const ETICHETTE_STATO: Record<StatoObbligo, string> = {
  vuota: "Vuota",
  ferma: "Ferma",
  incompleta: "Incompleta",
  "in ritardo": "In ritardo",
  "in regola": "In regola",
};

const giorno = (s: string) => Date.parse(`${s}T00:00:00Z`) / 86_400_000;

/** Giorni tra la scadenza di legge e l'approvazione (negativo: in anticipo). */
export const ritardoGiorni = (b: DataBilancio) => giorno(b.approvato) - giorno(b.scadenza);

/** I bilanci approvati oltre la tolleranza, dal ritardo più lungo. */
export function bilanciInRitardo(v: VerificaTrasparenza) {
  return v.bilanci
    .map((b) => ({ ...b, giorni: ritardoGiorni(b) }))
    .filter((b) => b.giorni > TOLLERANZA_BILANCI_GIORNI)
    .sort((a, b) => b.giorni - a.giorni);
}

/** Le sezioni non in regola, nell'ordine del registro. */
export const obblighiDaGuardare = (v: VerificaTrasparenza) => v.obblighi.filter((o) => o.stato !== "in regola");

/** Mesi e giorni scritti per esteso, per dire quanto è durato un ritardo. */
export function durata(giorni: number): string {
  if (giorni < 60) return `${giorni} giorni`;
  const mesi = Math.round(giorni / 30.44);
  if (mesi < 24) return `${mesi} mesi`;
  const anni = Math.floor(mesi / 12);
  const resto = mesi % 12;
  return `${anni} anni${resto ? ` e ${resto} ${resto === 1 ? "mese" : "mesi"}` : ""}`;
}
