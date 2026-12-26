// Rendiconti dei Comuni da OpenBDAP (rendiconti.json): quota incassata di IMU,
// TARI e multe, e spesa impegnata per settore (le «missioni» del bilancio).
// I numeri letti a mano negli allegati stanno invece in rendiconto.ts.
//
// Funzioni pure: i test le eseguono con Node sui dati reali.

import { mediana } from "./conti.ts";

export type Cella = { accertatoCentesimi: number; riscossoCentesimi: number; arretratiCentesimi: number };
export type IdVoce = "imu" | "tari" | "multe";
export type Riscossione = Record<IdVoce, Cella | null>;
export type Programma = { codice: string; nome: string; impegniCentesimi: number };
export type Missione = { codice: string; impegniCentesimi: number; correnteCentesimi: number; investimentiCentesimi: number; programmi: Programma[] };
export type EnteRendiconto = { nome: string; istat: string; riscossione: Riscossione; missioni: Missione[] };
export type AnnoRendiconto = {
  anno: number;
  citta: EnteRendiconto;
  confronto: EnteRendiconto[];
  senzaRendiconto: string[];
  regione: { nome: string; comuni: number; riscossione: Riscossione };
  italia: { comuni: number; riscossione: Riscossione };
};
export type Rendiconti = { voci: Record<IdVoce, string>; missioni: Record<string, string>; fuoriSettore: string[]; anni: AnnoRendiconto[] };

/** Con meno Comuni di così la mediana non è affidabile. */
export const MINIMO_CONFRONTO = 5;

const VOCI: IdVoce[] = ["imu", "tari", "multe"];

/** Somma delle voci che hanno un accertato. */
export function totaleRiscossione(r: Riscossione): Cella | null {
  const celle = VOCI.map((v) => r[v]).filter((c): c is Cella => c !== null);
  if (!celle.length) return null;
  const somma = (k: keyof Cella) => celle.reduce((s, c) => s + c[k], 0);
  return { accertatoCentesimi: somma("accertatoCentesimi"), riscossoCentesimi: somma("riscossoCentesimi"), arretratiCentesimi: somma("arretratiCentesimi") };
}

/** Per cento dell'accertato dell'anno incassato entro il 31 dicembre (senza gli arretrati degli anni prima). */
export const quota = (c: Cella | null) => (c && c.accertatoCentesimi > 0 ? (c.riscossoCentesimi / c.accertatoCentesimi) * 100 : null);

const cella = (r: Riscossione, id: IdVoce | "totale") => (id === "totale" ? totaleRiscossione(r) : r[id]);

/** Una riga per voce, più il totale: la quota della città anno per anno e i confronti nell'ultimo anno. */
export function quoteIncassate(d: Rendiconti) {
  const ultimo = d.anni.at(-1)!;
  return ([...VOCI, "totale"] as const).map((id) => {
    // Nel totale entrano solo i Comuni con tutte e tre le voci, altrimenti si confrontano somme diverse.
    const altri = ultimo.confronto
      .filter((e) => id !== "totale" || VOCI.every((v) => e.riscossione[v]))
      .map((e) => quota(cella(e.riscossione, id)))
      .filter((q): q is number => q !== null);
    return {
      id,
      nome: id === "totale" ? "Totale" : d.voci[id],
      ultimo: cella(ultimo.citta.riscossione, id),
      anni: d.anni.map((a) => ({ anno: a.anno, quota: quota(cella(a.citta.riscossione, id)) })),
      mediana: altri.length >= MINIMO_CONFRONTO ? mediana(altri) : null,
      regione: quota(cella(ultimo.regione.riscossione, id)),
      italia: quota(cella(ultimo.italia.riscossione, id)),
    };
  });
}

/** Spesa impegnata per settore: anno per anno e, nell'ultimo anno, per abitante contro la mediana dei Comuni di confronto. */
export function spesaPerSettore(d: Rendiconti, popolazione: Record<string, number>) {
  const ultimo = d.anni.at(-1)!;
  const settore = (e: EnteRendiconto, codice: string) => e.missioni.find((m) => m.codice === codice);
  const perAbitante = (e: EnteRendiconto, codice: string) => (settore(e, codice)?.impegniCentesimi ?? 0) / 100 / popolazione[e.istat];
  const confronto = ultimo.confronto.filter((e) => popolazione[e.istat] > 0);
  const settori = Object.keys(d.missioni)
    .filter((c) => !d.fuoriSettore.includes(c) && d.anni.some((a) => settore(a.citta, c)))
    .map((codice) => {
      const m = settore(ultimo.citta, codice);
      return {
        codice,
        nome: d.missioni[codice],
        anni: d.anni.map((a) => ({ anno: a.anno, centesimi: settore(a.citta, codice)?.impegniCentesimi ?? 0 })),
        centesimi: m?.impegniCentesimi ?? 0,
        investimentiCentesimi: m?.investimentiCentesimi ?? 0,
        programmi: [...(m?.programmi ?? [])].sort((a, b) => b.impegniCentesimi - a.impegniCentesimi),
        perAbitante: perAbitante(ultimo.citta, codice),
        mediana: confronto.length >= MINIMO_CONFRONTO ? mediana(confronto.map((e) => perAbitante(e, codice))) : null,
      };
    })
    .sort((a, b) => b.centesimi - a.centesimi);
  const totaliAnno = d.anni.map((a, i) => ({ anno: a.anno, centesimi: settori.reduce((s, x) => s + x.anni[i].centesimi, 0) }));
  return { anno: ultimo.anno, settori, totaliAnno, totaleCentesimi: totaliAnno.at(-1)!.centesimi, confronto: confronto.map((e) => e.nome) };
}
