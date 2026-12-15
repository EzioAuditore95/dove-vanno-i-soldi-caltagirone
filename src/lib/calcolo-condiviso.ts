// Link a un calcolo del calcolatore: i valori stanno nell'indirizzo
// (/?reddito=22500&tipo=pensionato#tu), così chi apre il link vede lo stesso calcolo.
// Il reddito finisce nell'indirizzo solo quando chi usa il calcolatore sceglie di
// condividerlo: la pagina non lo scrive da sola.
//
// Funzioni pure: i test le eseguono con Node.

import type { TipoImmobile, TipoReddito } from "./calcolatore.ts";

export type Calcolo = { reddito: number; tipo: TipoReddito; mq: number; persone: number; rendita: number; immobile: TipoImmobile };

const TIPI: TipoReddito[] = ["dipendente", "pensionato", "autonomo"];
const IMMOBILI: TipoImmobile[] = ["seconda-casa", "comodato", "principale-lusso"];
const MASSIMO = 10_000_000;

const numeroValido = (s: string | null, max = MASSIMO): number | undefined => {
  if (s === null || !/^\d+(\.\d+)?$/.test(s)) return undefined;
  const n = Number(s);
  return n > 0 && n <= max ? n : undefined;
};

/** Indirizzo del calcolo: solo i valori che contano (niente TARI senza metri quadri, niente IMU senza rendita). */
export function indirizzoCalcolo(c: Calcolo): string {
  const p = new URLSearchParams();
  p.set("reddito", String(Math.round(c.reddito)));
  p.set("tipo", c.tipo);
  if (c.mq > 0) {
    p.set("mq", String(Math.round(c.mq)));
    p.set("persone", String(c.persone));
  }
  if (c.rendita > 0) {
    p.set("rendita", String(Math.round(c.rendita * 100) / 100));
    p.set("immobile", c.immobile);
  }
  return `?${p.toString()}#tu`;
}

/** Valori letti dall'indirizzo; quelli mancanti o non validi restano fuori. */
export function calcoloDaIndirizzo(search: string): Partial<Calcolo> {
  const p = new URLSearchParams(search);
  const out: Partial<Calcolo> = {};
  const reddito = numeroValido(p.get("reddito"));
  if (reddito !== undefined) out.reddito = reddito;
  const tipo = p.get("tipo") as TipoReddito | null;
  if (tipo && TIPI.includes(tipo)) out.tipo = tipo;
  const mq = numeroValido(p.get("mq"), 10_000);
  if (mq !== undefined) out.mq = mq;
  const persone = Number(p.get("persone"));
  if (Number.isInteger(persone) && persone >= 1 && persone <= 6) out.persone = persone;
  const rendita = numeroValido(p.get("rendita"), 1_000_000);
  if (rendita !== undefined) out.rendita = rendita;
  const immobile = p.get("immobile") as TipoImmobile | null;
  if (immobile && IMMOBILI.includes(immobile)) out.immobile = immobile;
  return out;
}
