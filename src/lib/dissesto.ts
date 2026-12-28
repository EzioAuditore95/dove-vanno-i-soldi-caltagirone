// Pagamenti della gestione commissariale: dissesto.json li ha raccolti a mano,
// voci.json li riscarica da SIOPE ogni settimana per gli ultimi anni.

type PagamentiGestione = { dal: string; anni: { anno: number; centesimi: number; completo: boolean; pubblicato?: string }[] };
type AnnoVociGestione = { anno: number; completo: boolean; pubblicato: string | null; gestioneCommissariale: { dal: string; totaleCentesimi: number }[] };

/** Gli anni raccolti a mano, con i valori più recenti di SIOPE dove ci sono. */
export function pagamentiAggiornati<P extends PagamentiGestione>(pg: P, anniVoci: AnnoVociGestione[]): P {
  const anni = new Map(pg.anni.map((a) => [a.anno, a]));
  for (const a of anniVoci) {
    const g = a.gestioneCommissariale.find((x) => x.dal === pg.dal);
    if (!g) continue;
    anni.set(a.anno, { anno: a.anno, centesimi: g.totaleCentesimi, completo: a.completo, ...(!a.completo && a.pubblicato ? { pubblicato: a.pubblicato } : {}) });
  }
  return { ...pg, anni: [...anni.values()].sort((x, y) => x.anno - y.anno) };
}
