// Età della popolazione (eta.json, ISTAT). Funzione pura, provata nei test con Node.

export type Indicatori = { vecchiaia: number[]; dipendenza: number[]; anziani: number[] };

/**
 * Per cento di ragazzi (0-14), adulti (15-64) e anziani (65 e più) dai rapporti ISTAT,
 * che sono calcolati ogni 100 persone tra 15 e 64 anni.
 */
export function fasceEta(d: Indicatori, i: number) {
  const totale = 100 + d.dipendenza[i];
  return {
    ragazzi: ((d.dipendenza[i] - d.anziani[i]) / totale) * 100,
    adulti: (100 / totale) * 100,
    anziani: (d.anziani[i] / totale) * 100,
  };
}
