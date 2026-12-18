// Debiti fuori bilancio riconosciuti dal Consiglio (art. 194 TUEL), dal
// registro curato a mano in src/data/comune/registro/debiti-fuori-bilancio.json.
//
// Funzioni pure: i test le eseguono con Node sui dati reali.

export type AttoDebito = {
  numero: number;
  data: string;
  /** Lettera del comma 1 dell'art. 194: a) sentenze esecutive, e) acquisizioni di beni e servizi senza impegno di spesa; null se l'atto non la indica. */
  lettera: "a" | "b" | "c" | "d" | "e" | null;
  tipo: string;
  causa: string;
  importoCentesimi: number | null;
};

export type RegistroDebiti = {
  titolo: string;
  verificatoIl: string;
  prossimoControllo: string;
  fonte: { nome: string; url: string };
  nota: string;
  atti: AttoDebito[];
};

/** Atti per anno: un Comune che ne riconosce molti ha un contenzioso o una gestione della spesa da chiarire. */
export const SOGLIA_DEBITI_ANNO = 10;

export type AnnoDebiti = { anno: number; atti: number; sentenze: number; senzaImpegno: number; commissari: number; pignoramenti: number; importoNotoCentesimi: number; conImporto: number };

export function debitiPerAnno(r: RegistroDebiti): AnnoDebiti[] {
  const m = new Map<number, AnnoDebiti>();
  for (const a of r.atti) {
    const anno = Number(a.data.slice(0, 4));
    const x = m.get(anno) ?? { anno, atti: 0, sentenze: 0, senzaImpegno: 0, commissari: 0, pignoramenti: 0, importoNotoCentesimi: 0, conImporto: 0 };
    x.atti += 1;
    if (a.lettera === "a") x.sentenze += 1;
    if (a.lettera === "e") x.senzaImpegno += 1;
    if (a.tipo === "commissario ad acta") x.commissari += 1;
    if (a.tipo === "pignoramento") x.pignoramenti += 1;
    if (a.importoCentesimi !== null) {
      x.importoNotoCentesimi += a.importoCentesimi;
      x.conImporto += 1;
    }
    m.set(anno, x);
  }
  return [...m.values()].sort((a, b) => a.anno - b.anno);
}
