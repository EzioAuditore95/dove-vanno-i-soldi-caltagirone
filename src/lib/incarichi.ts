// Incarichi di consulenza e collaborazione: l'elenco che il Comune pubblica in
// Amministrazione trasparente, messo accanto ai totali che risultano nella banca
// dati nazionale Consulenti pubblici (PerlaPA, Dipartimento della funzione pubblica).
//
// Funzioni pure: i test le eseguono con Node.

export type Incarico = {
  nominativo: string;
  descrizione: string;
  tipo: string;
  rapporto: string | null;
  inizio: string | null;
  fine: string | null;
  anno: number | null;
  compensoCentesimi: number | null;
  liquidatoCentesimi: number | null;
  atto: string | null;
};

/** Per anno di conferimento: incarichi a consulenti comunicati dal Comune, autorizzazioni ai suoi dipendenti, incarichi che altre amministrazioni dichiarano conferiti dal Comune ai loro dipendenti. */
export type AnnoPerlapa = { anno: number; consulenti: number; dipendentiAutorizzati: number; conferitiADipendentiPa: number };

export type DatiIncarichi = {
  incarichi: Incarico[];
  perlapa: { controllatoIl: string; anni: AnnoPerlapa[] };
};

export type RigaAnno = {
  anno: number;
  pubblicati: number;
  centesimi: number;
  /** null se l'anno non è stato cercato su PerlaPA. */
  perlapa: AnnoPerlapa | null;
};

/** Una riga per anno (dal più recente) con incarichi pubblicati dal Comune o comunicati da lui a PerlaPA. */
export function perAnno(d: DatiIncarichi): RigaAnno[] {
  const anni = new Set<number>([...d.incarichi.map((x) => x.anno).filter((a): a is number => a !== null), ...d.perlapa.anni.map((a) => a.anno)]);
  return [...anni]
    .sort((a, b) => b - a)
    .map((anno) => {
      const del = d.incarichi.filter((x) => x.anno === anno);
      return {
        anno,
        pubblicati: del.length,
        centesimi: del.reduce((s, x) => s + (x.compensoCentesimi ?? 0), 0),
        perlapa: d.perlapa.anni.find((a) => a.anno === anno) ?? null,
      };
    })
    .filter((r) => r.pubblicati > 0 || (r.perlapa && (r.perlapa.consulenti || r.perlapa.dipendentiAutorizzati)));
}

/**
 * Incarichi pubblicati dal Comune negli anni in cui PerlaPA non ne riporta nessuno
 * comunicato dal Comune. Null se non ce ne sono.
 */
export function nonComunicati(d: DatiIncarichi) {
  const anni = perAnno(d).filter((r) => r.pubblicati > 0 && r.perlapa && r.perlapa.consulenti === 0);
  if (!anni.length) return null;
  const sommaPerlapa = (k: "dipendentiAutorizzati" | "conferitiADipendentiPa") => anni.reduce((s, r) => s + (r.perlapa?.[k] ?? 0), 0);
  return {
    anni: anni.map((r) => r.anno).sort((a, b) => a - b),
    dal: Math.min(...anni.map((r) => r.anno)),
    al: Math.max(...anni.map((r) => r.anno)),
    incarichi: anni.reduce((s, r) => s + r.pubblicati, 0),
    centesimi: anni.reduce((s, r) => s + r.centesimi, 0),
    /** Negli stessi anni il Comune ha usato PerlaPA per i propri dipendenti: il portale lo conosce. */
    dipendentiAutorizzati: sommaPerlapa("dipendentiAutorizzati"),
    controllatoIl: d.perlapa.controllatoIl,
  };
}

/** Totali per tipo di incarico, dal più grande per compenso. */
export function perTipo(incarichi: Incarico[]) {
  const m = new Map<string, { tipo: string; n: number; centesimi: number }>();
  for (const x of incarichi) {
    const t = m.get(x.tipo) ?? { tipo: x.tipo, n: 0, centesimi: 0 };
    t.n++;
    t.centesimi += x.compensoCentesimi ?? 0;
    m.set(x.tipo, t);
  }
  return [...m.values()].sort((a, b) => b.centesimi - a.centesimi);
}
