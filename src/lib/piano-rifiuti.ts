// Piano dei costi del servizio rifiuti (registro/piano-rifiuti.json, curato a mano
// dalla delibera sulla TARI e dalla relazione allegata).
// Funzione pura: i test la eseguono con Node.

export type PianoRifiuti = {
  titolo: string;
  verificatoIl: string;
  prossimoControllo: string;
  annoPiano: number;
  delibera: { nome: string; data: string; url: string };
  relazione: { nome: string; url: string };
  anni: { anno: number; euro: number }[];
  /** Soldi messi da parte per la TARI che potrebbe non essere pagata (fondo crediti di dubbia esigibilità). */
  accantonamentoEuro: number;
  /** Crescita massima in un anno secondo il metodo ARERA. */
  limiteCrescitaPercentuale: number;
  nota: string;
};

/** Costo dell'anno del piano, di quello prima e crescita, con e senza l'accantonamento. */
export function crescitaPiano(p: PianoRifiuti) {
  const costo = (anno: number) => {
    const a = p.anni.find((x) => x.anno === anno);
    if (!a) throw new Error(`Piano dei rifiuti: manca il ${anno}`);
    return a.euro;
  };
  const euro = costo(p.annoPiano);
  const primaEuro = costo(p.annoPiano - 1);
  const crescita = (n: number) => (100 * (n - primaEuro)) / primaEuro;
  return { euro, primaEuro, percentuale: crescita(euro), senzaAccantonamento: crescita(euro - p.accantonamentoEuro) };
}
