// Beni pubblici non utilizzati, dal censimento del MEF: i fabbricati sono già
// in "fabbricatiFermi", qui si contano anche terreni e aree.
//
// Funzione pura: i test la eseguono con Node sui dati reali.

export type Bene = { ente: string; tipologiaBene: string; utilizzo: string; datoATerzi: string; beni: number | null; superficieMq: number | null };

export type BeniFermi = { tipologiaBene: string; beni: number; superficieMq: number };

/** Tipologie di terreni e aree (non fabbricati) del censimento. */
export const TERRENO = /^(Pascolo|Terreno|Area|Bosco|Verde)/i;

/** Terreni e aree di un ente non utilizzati e non dati a terzi, per tipologia, dal più esteso. */
export function terreniNonUtilizzati(beni: Bene[], dellEnte: (ente: string) => boolean): BeniFermi[] {
  const m = new Map<string, BeniFermi>();
  for (const b of beni) {
    if (!dellEnte(b.ente) || b.utilizzo !== "Non utilizzato" || b.datoATerzi === "Sì" || !TERRENO.test(b.tipologiaBene)) continue;
    const x = m.get(b.tipologiaBene) ?? { tipologiaBene: b.tipologiaBene, beni: 0, superficieMq: 0 };
    x.beni += b.beni ?? 0;
    x.superficieMq += b.superficieMq ?? 0;
    m.set(b.tipologiaBene, x);
  }
  return [...m.values()].sort((a, b) => b.superficieMq - a.superficieMq);
}
