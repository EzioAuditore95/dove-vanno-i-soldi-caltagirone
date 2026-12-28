// Quanto si paga per portare i rifiuti indifferenziati in discarica e premi regionali
// (registro/costi-discarica.json, curato a mano da determine e decreti).
// Funzioni pure: i test le eseguono con Node.

export type Atto = { nome: string; data: string; url: string };
/** Importo pagato, IVA inclusa. */
export type Fattura = { centesimi: number; atti: Atto[] };
export type Impianto = { nome: string; gestore: string; /** IVA esclusa. */ centesimiTonnellata: number; dettaglio: string; atto: Atto };
export type Premio = {
  /** Anno della raccolta differenziata premiata, non del pagamento. */
  anno: number;
  soglia: number | null;
  percentuale: number;
  esito: "si" | "no" | "non-trovato";
  centesimi?: number;
  fonte?: { nome: string; url: string };
};
export type CostiDiscarica = {
  titolo: string;
  verificatoIl: string;
  prossimoControllo: string;
  anno: number;
  ivaPercentuale: number;
  /** L'impianto di ogni giorno e quello usato quando il primo non riceve i rifiuti. */
  impianti: { abituale: Impianto & { /** Tributo regionale, compreso nella cifra a tonnellata. */ tributoCentesimi: number }; sostitutivo: Impianto };
  mesi: { mese: number; abituale: Fattura; sostitutivo?: Fattura }[];
  motivo: string;
  /** Percentuale dell'anno in corso pubblicata dalla Regione, che non dice fino a quale mese: il mese è dedotto dalle tonnellate. */
  datoRegione: { percentuale: number; finoAlMese: number; nome: string; url: string };
  note: string[];
  contributo: { testo: string; nome: string; url: string };
  premi: Premio[];
  notaPremi: string;
};

/** Tonnellate di ogni mese, ricavate da fattura e tariffa, e spesa in più per l'impianto sostitutivo. */
export function confrontoDiscarica(c: Pick<CostiDiscarica, "ivaPercentuale" | "impianti" | "mesi">) {
  const iva = 1 + c.ivaPercentuale / 100;
  const { abituale, sostitutivo } = c.impianti;
  const con = (f: Fattura, i: Impianto) => ({ ...f, tonnellate: f.centesimi / iva / i.centesimiTonnellata });
  const mesi = c.mesi.map((m) => ({
    mese: m.mese,
    abituale: con(m.abituale, abituale),
    sostitutivo: m.sostitutivo ? con(m.sostitutivo, sostitutivo) : null,
  }));
  const somma = (f: (m: (typeof mesi)[number]) => number) => mesi.reduce((s, m) => s + f(m), 0);
  const sostitutivoTonnellate = somma((m) => m.sostitutivo?.tonnellate ?? 0);
  const sostitutivoCentesimi = somma((m) => m.sostitutivo?.centesimi ?? 0);
  return {
    mesi,
    totaleCentesimi: somma((m) => m.abituale.centesimi) + sostitutivoCentesimi,
    tonnellate: somma((m) => m.abituale.tonnellate) + sostitutivoTonnellate,
    sostitutivoCentesimi,
    sostitutivoTonnellate,
    extraCentesimi: sostitutivoCentesimi - sostitutivoTonnellate * abituale.centesimiTonnellata * iva,
    rincaroPercentuale: (100 * (sostitutivo.centesimiTonnellata - abituale.centesimiTonnellata)) / abituale.centesimiTonnellata,
  };
}
