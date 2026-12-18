// Controlli sui progetti delle politiche di coesione gestiti dal Comune, con
// regole fisse: progetti vicini alla fine prevista ma quasi senza pagamenti, e
// progetti dei cicli di programmazione già chiusi che risultano ancora aperti.
// Ogni controllo indica dove guardare, non un'irregolarità: spesso i dati del
// sistema di monitoraggio non sono aggiornati.
//
// Funzioni pure: i test le eseguono con Node sui dati reali.

export const REGOLE_COESIONE = {
  /** Fine prevista entro questi mesi dalla data dei dati... */
  mesiScadenza: 6,
  /** ...e pagata meno di questa quota del finanziamento (per cento). */
  quotaPagata: 25,
  /** Cicli di programmazione chiusi: i loro progetti dovrebbero essere conclusi. */
  cicliChiusi: ["2000-2006", "2007-2013"],
} as const;

/** Il minimo di un progetto che serve ai controlli. */
export type ProgettoControllo = {
  titolo?: string;
  ciclo?: string;
  stato: string | null;
  finePrevista: string | null;
  comuni: number;
  delComune: boolean;
  finanziamentoCentesimi: number | null;
  pagamentiCentesimi: number | null;
};

const APERTO = new Set(["In corso", "Non avviato"]);
const fin = (p: ProgettoControllo) => (p.finanziamentoCentesimi ?? 0) / 100;
const pag = (p: ProgettoControllo) => (p.pagamentiCentesimi ?? 0) / 100;
/** Solo i progetti del Comune localizzati unicamente in città: gli altri non hanno una quota attribuibile. */
const delComuneQui = (p: ProgettoControllo) => p.delComune && p.comuni === 1;

/** Aggiunge mesi a una data AAAA-MM-GG (fine mese se il giorno non esiste). */
export function piuMesi(dataIso: string, mesi: number): string {
  const [a, m, g] = dataIso.split("-").map(Number);
  const fine = new Date(Date.UTC(a, m - 1 + mesi + 1, 0)).getUTCDate();
  return new Date(Date.UTC(a, m - 1 + mesi, Math.min(g, fine))).toISOString().slice(0, 10);
}

export type Riepilogo<T> = { progetti: T[]; finanziamento: number; pagato: number };

const riepilogo = <T extends ProgettoControllo>(l: T[]): Riepilogo<T> => ({
  progetti: [...l].sort((a, b) => fin(b) - fin(a)),
  finanziamento: l.reduce((s, p) => s + fin(p), 0),
  pagato: l.reduce((s, p) => s + pag(p), 0),
});

/** Progetti aperti del Comune con la fine prevista nei prossimi mesi e pagati per meno della quota. */
export function inScadenza<T extends ProgettoControllo>(progetti: T[], dataDati: string) {
  const limite = piuMesi(dataDati, REGOLE_COESIONE.mesiScadenza);
  return {
    limite,
    ...riepilogo(
      progetti.filter(
        (p) =>
          delComuneQui(p) &&
          APERTO.has(p.stato ?? "") &&
          p.finePrevista !== null &&
          p.finePrevista >= dataDati &&
          p.finePrevista <= limite &&
          fin(p) > 0 &&
          (pag(p) / fin(p)) * 100 < REGOLE_COESIONE.quotaPagata,
      ),
    ),
  };
}

/** Progetti del Comune dei cicli già chiusi ancora "in corso" o "non avviati". */
export function vecchiCicli<T extends ProgettoControllo>(progetti: T[]) {
  const chiusi: readonly string[] = REGOLE_COESIONE.cicliChiusi;
  return riepilogo(progetti.filter((p) => delComuneQui(p) && APERTO.has(p.stato ?? "") && chiusi.includes(p.ciclo ?? "")));
}
