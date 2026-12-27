// Soldi assegnati e versati dallo Stato (trasferimenti.json, dalle banche dati
// della finanza locale del Ministero dell'Interno) e decreti della Regione
// (registro/decreti-regione.json, curato a mano).
// Funzioni pure: i test le eseguono con Node.

export type VoceAssegnata = { codice: string; nome: string; centesimi: number; dettaglio: { nome: string; centesimi: number }[] };
export type AnnoAssegnato = {
  anno: number;
  inCorso: boolean;
  citta: { nome: string; istat: string; totaleCentesimi: number; voci: VoceAssegnata[] };
  confronto: { nome: string; istat: string; totaleCentesimi: number }[];
};
export type PagamentoStato = { data: string; nome: string; annoSpettanza: number; centesimi: number };
export type RelazioneMulte = {
  anno: number;
  presentata: string;
  documento: number;
  altreViolazioniCentesimi: number;
  velocitaCentesimi: number;
  totaleCentesimi: number;
  rendicontoApprovato: boolean | null;
  url: string;
};
export type Trasferimenti = { anni: AnnoAssegnato[]; pagamenti: PagamentoStato[]; multe: RelazioneMulte[] };

export type DecretoRegione = {
  id: string;
  titolo: string;
  spiegazione: string;
  tipo: "corrente" | "investimenti";
  centesimi: number;
  stato: string;
  atti: { nome: string; data: string; url: string }[];
};
export type RegistroDecreti = {
  titolo: string;
  anno: number;
  verificatoIl: string;
  prossimoControllo: string;
  fonte: { nome: string; url: string };
  nota: string;
  decreti: DecretoRegione[];
};

/**
 * Per cosa sono i soldi, letto dal nome di ogni dettaglio. Il Ministero sposta
 * le stesse somme da una voce all'altra (asili nido e servizi sociali stavano
 * nel fondo di solidarietà, dal 2025 sono in un fondo a parte): raggruppando i
 * dettagli gli anni si possono confrontare. Vince la prima regola che va bene.
 */
export const SCOPI = [
  { id: "sociale", nome: "Servizi sociali", spiegazione: "Quota per potenziare i servizi sociali dei Comuni siciliani e sardi", regola: /FUNZIONI SOCIALI|SERVIZI SOCIAL/i },
  { id: "asili", nome: "Asili nido", spiegazione: "Per aumentare i posti negli asili nido", regola: /ASILI NIDO/i },
  { id: "disabili", nome: "Trasporto degli alunni con disabilità", spiegazione: "Per potenziare il servizio", regola: /ALUNNI CON DISABILITA/i },
  { id: "minori", nome: "Minori allontanati dalla famiglia", spiegazione: "Per l'assistenza decisa dal tribunale", regola: /MINORI ALLONTANATI/i },
  { id: "elezioni", nome: "Elezioni e referendum", spiegazione: "Rimborso delle spese per i seggi", regola: /ELETTOR|ELEZION/i },
  { id: "fondo", nome: "Fondo di solidarietà comunale", spiegazione: "Soldi senza un vincolo di spesa, per ridurre le differenze tra Comuni", regola: /\bFSC\b(?!\s*\))|FONDO (DI )?SOLIDARIETA/i },
  { id: "imposte", nome: "Rimborso di tasse locali ridotte o abolite", spiegazione: "IMU, TASI e addizionale IRPEF che il Comune non incassa più per scelta dello Stato", regola: /\b(IMU|TASI|ADDIZIONALE IRPEF)\b/i },
  { id: "investimenti", nome: "Investimenti", spiegazione: "Risparmio energetico, strade e marciapiedi", regola: /EFFICIENTAMENTO ENERGETICO|MANUTENZIONE STRAORDINARIA/i },
] as const;
const TRATTENUTE = { id: "trattenute", nome: "Somme trattenute dallo Stato", spiegazione: "Recuperi e contributi alla finanza pubblica, tolti dal totale" } as const;
const ALTRO = { id: "altro", nome: "Altro", spiegazione: "Cinque per mille, mobilità del personale e contributi una tantum" } as const;

/** Lo scopo di un dettaglio: le somme negative fuori dal fondo di solidarietà sono trattenute, qualunque sia il nome. */
export function scopo(nome: string, codiceVoce: string, centesimi: number): string {
  if (centesimi < 0 && codiceVoce !== VOCE_FONDO) return TRATTENUTE.id;
  return SCOPI.find((s) => s.regola.test(nome))?.id ?? (codiceVoce === VOCE_FONDO ? "fondo" : ALTRO.id);
}
/** Codice del Ministero per la voce del fondo di solidarietà. */
const VOCE_FONDO = "003691";

export type RigaScopo = { id: string; nome: string; spiegazione: string; perAnno: number[] };

/** Importi assegnati (euro) per scopo e per anno; le righe sono ordinate per importo dell'ultimo anno, con «altro» e le trattenute in fondo. */
export function assegnatoPerScopo(anni: AnnoAssegnato[]): RigaScopo[] {
  const tutti = [...SCOPI, ALTRO, TRATTENUTE];
  const righe = tutti.map(({ id, nome, spiegazione }) => ({
    id: id as string,
    nome: nome as string,
    spiegazione: spiegazione as string,
    perAnno: anni.map((a) => a.citta.voci.flatMap((v) => v.dettaglio.filter((d) => scopo(d.nome, v.codice, d.centesimi) === id)).reduce((t, d) => t + d.centesimi, 0) / 100),
  }));
  const ultimo = (r: RigaScopo) => r.perAnno.at(-1) ?? 0;
  const coda = (r: RigaScopo) => (r.id === TRATTENUTE.id ? 2 : r.id === ALTRO.id ? 1 : 0);
  return righe.filter((r) => r.perAnno.some((v) => v !== 0)).sort((a, b) => coda(a) - coda(b) || ultimo(b) - ultimo(a));
}

export type AnnoPagato = { anno: number; totale: number; dellAnno: number; arretrati: number; versamenti: PagamentoStato[] };

/** Versamenti per anno di pagamento, divisi fra somme dell'anno e di anni precedenti. */
export function pagatoPerAnno(pagamenti: PagamentoStato[]): AnnoPagato[] {
  const anni = [...new Set(pagamenti.map((p) => Number(p.data.slice(0, 4))))].sort();
  return anni.map((anno) => {
    const versamenti = pagamenti.filter((p) => Number(p.data.slice(0, 4)) === anno);
    const somma = (x: PagamentoStato[]) => x.reduce((t, p) => t + p.centesimi, 0) / 100;
    return {
      anno,
      totale: somma(versamenti),
      dellAnno: somma(versamenti.filter((p) => p.annoSpettanza >= anno)),
      arretrati: somma(versamenti.filter((p) => p.annoSpettanza < anno)),
      versamenti,
    };
  });
}

/** Versamenti del fondo di solidarietà, dal più recente. */
export const versamentiFondo = (pagamenti: PagamentoStato[]) =>
  pagamenti.filter((p) => /^FONDO DI SOLIDARIETA/i.test(p.nome)).sort((a, b) => b.data.localeCompare(a.data));

export type AssegnatoAbitante = { nome: string; istat: string; euro: number; perAbitante: number; me: boolean };

/** Assegnato per abitante in un anno, per la città e i Comuni di confronto, dal più alto. Chi non ha la popolazione resta fuori. */
export function assegnatoPerAbitante(a: AnnoAssegnato, abitanti: Record<string, number>): AssegnatoAbitante[] {
  return [{ ...a.citta, me: true }, ...a.confronto.map((c) => ({ ...c, me: false }))]
    .filter((c) => abitanti[c.istat] > 0)
    .map((c) => ({ nome: c.nome, istat: c.istat, euro: c.totaleCentesimi / 100, perAbitante: c.totaleCentesimi / 100 / abitanti[c.istat], me: c.me }))
    .sort((x, y) => y.perAbitante - x.perAbitante);
}

/** Totale dei decreti della Regione, in euro. */
export const totaleDecreti = (r: RegistroDecreti) => r.decreti.reduce((t, d) => t + d.centesimi, 0) / 100;
