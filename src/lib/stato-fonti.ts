// Stato delle fonti che l'aggiornamento settimanale può saltare senza fermarsi
// (OpenCoesione, ISPRA, società d'ambito dei rifiuti, Ragioneria, Ministero dell'Interno, OpenBDAP, Ministero dell'Istruzione, ANAC, mappa dei Comuni): se una non risponde restano i dati
// della settimana prima, e qui si registra da quando.
//
// Il registro cambia solo quando cambia l'esito di una fonte, così le settimane
// in cui tutto va come prima non producono commit.
//
// Funzione pura: i test la eseguono con Node.

export type Esito = "ok" | "non-aggiornato";
export type StatoFonte = { esito: Esito; dal: string };
export type RegistroStato = Record<string, StatoFonte>;

/** Fonti seguite, con il dataset che aggiornano e il nome da mostrare. */
export const FONTI_SEGUITE = {
  coesione: { dataset: "opencoesione", nome: "OpenCoesione (fondi europei)" },
  rifiuti: { dataset: "rifiuti", nome: "ISPRA (rifiuti)" },
  differenziata: { dataset: "differenziata", nome: "Società d'ambito dei rifiuti (differenziata mese per mese)" },
  pagamenti: { dataset: "pagamenti", nome: "Ragioneria dello Stato (tempi di pagamento)" },
  trasferimenti: { dataset: "trasferimenti", nome: "Ministero dell'Interno (soldi dallo Stato e multe)" },
  rendiconti: { dataset: "rendiconti", nome: "OpenBDAP (rendiconti dei Comuni)" },
  anac: { dataset: "appalti", nome: "ANAC (appalti, file mensili)" },
  scuole: { dataset: "edifici-scolastici", nome: "Ministero dell'Istruzione (edifici scolastici)" },
  sede: { dataset: "sede-appalti", nome: "DoveVannoINostriSoldi (sede delle imprese)" },
  eta: { dataset: "eta", nome: "DoveVannoINostriSoldi (dati ISTAT sull'età)" },
  mappa: { dataset: "mappa", nome: "DoveVannoINostriSoldi (mappa dei Comuni)" },
  amministratori: { dataset: "amministratori", nome: "Ministero dell'Interno (amministratori)" },
  perlapa: { dataset: "incarichi", nome: "Funzione pubblica (PerlaPA, incarichi comunicati)" },
} as const;
export type ChiaveFonte = keyof typeof FONTI_SEGUITE;

/** Esito di un passo di GitHub Actions ("success", "failure", "skipped"...) come esito della fonte; null se il passo non ha girato. */
export function esitoDaPasso(outcome: string): Esito | null {
  if (outcome === "success") return "ok";
  if (outcome === "failure") return "non-aggiornato";
  return null;
}

/** Aggiorna il registro: una fonte cambia data solo quando cambia esito. */
export function aggiornaStato(registro: RegistroStato, esiti: Partial<Record<string, Esito | null>>, oggi: string): RegistroStato {
  const out: RegistroStato = { ...registro };
  for (const [k, esito] of Object.entries(esiti)) {
    if (!esito) continue;
    if (out[k]?.esito === esito) continue;
    out[k] = { esito, dal: oggi };
  }
  return out;
}

/** Fonti che oggi non si aggiornano, con il dataset e da quando. */
export function fontiFerme(registro: RegistroStato) {
  return (Object.keys(FONTI_SEGUITE) as ChiaveFonte[])
    .filter((k) => registro[k]?.esito === "non-aggiornato")
    .map((k) => ({ chiave: k, ...FONTI_SEGUITE[k], dal: registro[k].dal }));
}
