// Incarichi ad avvocati conferiti dal Comune (difesa in giudizio e consulenza
// legale), dal registro curato a mano in src/data/comune/registro/incarichi-legali.json.
//
// Funzioni pure: i test le eseguono con Node sui dati reali.
import type { Incarico } from "./incarichi.ts";

export type TipoCausa = "multe e riscossione" | "amministrativo" | "civile" | "lavoro" | "penale" | "consulenza";
export type AttoLegale = { numero: number; data: string; tipo: TipoCausa };

export type RegistroLegali = {
  titolo: string;
  verificatoIl: string;
  prossimoControllo: string;
  fonte: { nome: string; url: string };
  nota: string;
  /** Primo giorno coperto dal registro degli atti. */
  dal: string;
  atti: AttoLegale[];
};

/** Incarichi legali in un anno da cui il punto in «Cosa non va» scatta, se nessuno è pubblicato tra i consulenti. */
export const SOGLIA_LEGALI_ANNO = 10;

export const ETICHETTE_CAUSA: Record<TipoCausa, string> = {
  "multe e riscossione": "Multe e riscossione (Giudice di pace, ingiunzioni)",
  amministrativo: "TAR e giustizia amministrativa",
  civile: "Cause civili",
  lavoro: "Cause di lavoro",
  penale: "Processi penali",
  consulenza: "Consulenza legale",
};

export type AnnoLegali = { anno: number; atti: number; mesi: number; perTipo: Partial<Record<TipoCausa, number>> };

/** Atti per anno e per tipo di causa; `mesi` dice quanti mesi dell'anno copre il registro. */
export function legaliPerAnno(r: RegistroLegali): AnnoLegali[] {
  const m = new Map<number, AnnoLegali>();
  const inizio = new Date(r.dal);
  for (const a of r.atti) {
    const anno = Number(a.data.slice(0, 4));
    const mesi = anno === inizio.getUTCFullYear() ? 12 - inizio.getUTCMonth() : 12;
    const x = m.get(anno) ?? { anno, atti: 0, mesi, perTipo: {} };
    x.atti += 1;
    x.perTipo[a.tipo] = (x.perTipo[a.tipo] ?? 0) + 1;
    m.set(anno, x);
  }
  return [...m.values()].sort((a, b) => a.anno - b.anno);
}

// Conta l'oggetto dell'incarico, non il titolo della persona: un avvocato può essere incaricato anche come esperto per i progetti.
const LEGALE = /patrocinio|difesa|incarico legale|consulenza legale|in giudizio|contenzios|ricorso/i;

/** Incarichi legali (difesa o consulenza legale) pubblicati nell'elenco dei consulenti di Amministrazione trasparente. */
export const legaliPubblicati = (incarichi: Incarico[]) => incarichi.filter((i) => LEGALE.test(i.descrizione));

const SERVIZI_LEGALI = /legal|patrocin|avvocat/i;

/** CIG per servizi legali nella banca dati ANAC dalla data da cui il registro copre gli atti. */
export const cigLegali = (aggiudicazioni: { data: string | null; oggetto?: string }[], dal: string) =>
  aggiudicazioni.filter((a) => !!a.data && a.data >= dal && SERVIZI_LEGALI.test(a.oggetto ?? ""));
