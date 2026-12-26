// Pagina /mappa: classi di colore, posizione e formato dei valori.
// Funzioni pure: i test le eseguono con Node sui dati reali.

import { mediana } from "./conti.ts";
import { euro, numero, percentuale } from "./format.ts";

export type Unita = "euro" | "percento" | "giorni" | "stato" | "numero";
export type Indicatore = { id: string; nome: string; unita: Unita; ente: string; spiegazione: string; anno: number; conDato: number };
export type ComuneMappa = { istat: string; nome: string; provincia: string; abitanti: number; valori: Record<string, number | null> };
export type Confini = { larghezza: number; altezza: number; riquadri: { x: number; y: number; w: number; h: number }[]; province: string; comuni: Record<string, string> };

/** Significato dei valori degli indicatori di tipo «stato». */
export const STATI = ["Nessuna procedura", "Piano di riequilibrio", "Dissesto"] as const;
export const CLASSI = 5;

export function formatta(v: number | null | undefined, unita: Unita): string {
  if (v === null || v === undefined) return "dato assente";
  if (unita === "stato") return STATI[v] ?? "dato assente";
  if (unita === "euro") return euro(v);
  if (unita === "percento") return percentuale(v);
  if (unita === "giorni") return Math.round(v) === 1 ? "1 giorno" : `${numero(Math.round(v))} giorni`;
  return numero(Math.round(v));
}

const presenti = (comuni: ComuneMappa[], id: string) => comuni.map((c) => c.valori[id]).filter((v): v is number => v !== null && v !== undefined);

/** Le soglie che dividono i Comuni in cinque gruppi di dimensione simile. */
export function soglie(comuni: ComuneMappa[], id: string): number[] {
  const v = presenti(comuni, id).sort((a, b) => a - b);
  return Array.from({ length: CLASSI - 1 }, (_, i) => v[Math.floor(((i + 1) * v.length) / CLASSI)]);
}

/** Classe di colore da 1 a 5, 0 senza dato. Gli stati usano le classi 1, 3 e 5, così si distinguono bene. */
export function classe(v: number | null | undefined, unita: Unita, limiti: number[]): number {
  if (v === null || v === undefined) return 0;
  if (unita === "stato") return v * 2 + 1;
  return 1 + limiti.filter((l) => v >= l).length;
}

/** Voci della legenda, dalla classe più bassa. */
export function legenda(ind: Indicatore, comuni: ComuneMappa[]): { classe: number; testo: string; comuni: number }[] {
  const limiti = ind.unita === "stato" ? [] : soglie(comuni, ind.id);
  const quanti = (k: number) => comuni.filter((c) => classe(c.valori[ind.id], ind.unita, limiti) === k).length;
  const voci =
    ind.unita === "stato"
      ? STATI.map((testo, i) => ({ classe: i * 2 + 1, testo }))
      : Array.from({ length: CLASSI }, (_, i) => ({
          classe: i + 1,
          testo:
            i === 0
              ? `meno di ${formatta(limiti[0], ind.unita)}`
              : i === CLASSI - 1
                ? `da ${formatta(limiti[i - 1], ind.unita)} in su`
                : `da ${formatta(limiti[i - 1], ind.unita)} a ${formatta(limiti[i], ind.unita)}`,
        }));
  const righe = voci.map((v) => ({ ...v, comuni: quanti(v.classe) }));
  const senza = quanti(0);
  return senza > 0 ? [...righe, { classe: 0, testo: "dato assente", comuni: senza }] : righe;
}

export const medianaRegione = (comuni: ComuneMappa[], id: string) => mediana(presenti(comuni, id));

/** Dove sta un Comune tra quelli con il dato: quanti hanno un valore più alto e quanti più basso. */
export function posizione(comuni: ComuneMappa[], id: string, valore: number | null) {
  if (valore === null || valore === undefined) return null;
  const v = presenti(comuni, id);
  return { sopra: v.filter((x) => x > valore).length, sotto: v.filter((x) => x < valore).length, totale: v.length };
}
