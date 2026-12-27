// Raccolta differenziata mese per mese (differenziata.json, dalle tabelle della
// società che organizza il servizio rifiuti della zona).
// Funzioni pure: i test le eseguono con Node.

export type Quantita = { differenziataKg: number; totaleKg: number };
export type MeseDifferenziata = { mese: number; citta: Quantita; zona: Quantita };
export type AnnoDifferenziata = { anno: number; mesi: MeseDifferenziata[] };
/** Due anni in ordine: quello prima, intero, e l'ultimo con dati. */
export type DifferenziataMensile = { istat: string; comuniZona: number; anni: AnnoDifferenziata[] };

export const quota = (q: Quantita) => (100 * q.differenziataKg) / q.totaleKg;

/** Somma dei primi `mesi` mesi dell'anno: la percentuale va calcolata sui chili, non come media dei mesi. */
export function cumulato(a: AnnoDifferenziata, mesi: number, chi: "citta" | "zona" = "citta"): Quantita {
  return a.mesi
    .filter((m) => m.mese <= mesi)
    .reduce((s, m) => ({ differenziataKg: s.differenziataKg + m[chi].differenziataKg, totaleKg: s.totaleKg + m[chi].totaleKg }), { differenziataKg: 0, totaleKg: 0 });
}

/** L'ultimo anno finora, contro gli stessi mesi dell'anno prima. */
export function annoInCorso(d: DifferenziataMensile) {
  const [prima, ultimo] = d.anni.slice(-2);
  const finoA = ultimo.mesi.length;
  return { prima, ultimo, finoA, citta: cumulato(ultimo, finoA), cittaPrima: cumulato(prima, finoA), zona: cumulato(ultimo, finoA, "zona") };
}
