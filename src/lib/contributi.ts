// Contributi dati dal Comune (registro/contributi.json, letto a mano in
// Amministrazione trasparente). Funzioni pure: i test le eseguono con Node.

export type GruppoContributi = {
  id: string;
  nome: string;
  spiegazione: string;
  contributi: number;
  centesimi: number;
  /** Solo organizzazioni: mai persone. Vuoto quando i beneficiari sono persone o chi incassa per loro. */
  beneficiari: { nome: string; contributi: number; centesimi: number }[];
};
export type RegistroContributi = {
  titolo: string;
  verificatoIl: string;
  prossimoControllo: string;
  fonte: { nome: string; url: string };
  anno: number;
  nota: string;
  gruppi: GruppoContributi[];
};

/** Voci SIOPE dei contributi alle famiglie. */
export const VOCE_FAMIGLIE = "1.04.02";

export const totaleContributi = (r: RegistroContributi) => ({
  contributi: r.gruppi.reduce((s, g) => s + g.contributi, 0),
  euro: r.gruppi.reduce((s, g) => s + g.centesimi, 0) / 100,
});

/** Quanto ha pagato il Comune alle famiglie nell'anno, secondo SIOPE; null se l'anno non c'è. */
export function pagatoAlleFamiglie(anni: { anno: number; citta: { voci: { codice: string; centesimi: number }[] } }[], anno: number): number | null {
  const a = anni.find((x) => x.anno === anno);
  return a ? a.citta.voci.filter((v) => v.codice.startsWith(`${VOCE_FAMIGLIE}.`)).reduce((s, v) => s + v.centesimi, 0) / 100 : null;
}
