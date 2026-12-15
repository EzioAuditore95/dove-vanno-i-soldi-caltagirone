// Ricerca in tutto il sito (/cerca). L'indice si costruisce al build
// (src/app/cerca/indice.json) e si scarica quando si apre la pagina; qui c'è solo
// la logica, senza React, così i test la eseguono con Node.
import { normalizza } from "./tabella.ts";

export type TipoVoce = "Pagina" | "Domanda" | "Cosa non va" | "Operatore" | "Amministratore" | "Voce di bilancio";

/** Una voce dell'indice: titolo, testo sotto il titolo, indirizzo e altre parole in cui cercare. */
export type VoceRicerca = { tipo: TipoVoce; titolo: string; testo?: string; url: string; parole?: string };

/** Ordine dei tipi a parità di punteggio: prima le pagine, poi spiegazioni e segnali. */
const PESO_TIPO: Record<TipoVoce, number> = { Pagina: 5, "Cosa non va": 4, Domanda: 3, "Voce di bilancio": 2, Operatore: 1, Amministratore: 1 };

/**
 * Voci che contengono tutte le parole cercate (nel titolo, nel testo o nelle
 * parole chiave), senza badare ad accenti e maiuscole. Prima quelle con le parole
 * nel titolo, poi quelle in cui il titolo comincia con la prima parola.
 */
export function cerca(indice: readonly VoceRicerca[], q: string, max = 50): VoceRicerca[] {
  const parole = normalizza(q).split(" ").filter(Boolean);
  if (parole.length === 0) return [];
  const trovate: { v: VoceRicerca; punti: number; i: number }[] = [];
  indice.forEach((v, i) => {
    const titolo = normalizza(v.titolo);
    const tutto = `${titolo} ${normalizza(v.testo ?? "")} ${normalizza(v.parole ?? "")}`;
    if (!parole.every((p) => tutto.includes(p))) return;
    let punti = PESO_TIPO[v.tipo];
    for (const p of parole) if (titolo.includes(p)) punti += 10;
    if (titolo.startsWith(parole[0]) || titolo.includes(` ${parole[0]}`)) punti += 5;
    trovate.push({ v, punti, i });
  });
  return trovate
    .sort((a, b) => b.punti - a.punti || a.i - b.i)
    .slice(0, max)
    .map((x) => x.v);
}
