// Stato aggiornato dei progetti PNRR del Comune (registro/pnrr-stati.json, letto
// a mano da Italia Domani): il file generato dagli estrattori può avere
// un'estrazione più vecchia. Quando l'estrattore la supera, il registro non conta più.

export type RegistroStatiPnrr = {
  titolo: string;
  /** Data di estrazione del file di Italia Domani, AAAA-MM-GG. */
  estrazione: string;
  verificatoIl: string;
  prossimoControllo: string;
  fonte: { nome: string; url: string };
  nota: string;
  progetti: { cup: string; stato: string; finePrevista: string; fineEffettiva: string | null }[];
};

type Progetto = { cup: string; stato: string; finePrevista: string; fineEffettiva: string | null; statoAl?: string };

const iso = (d: string | null) => (d ? d.split("/").reverse().join("-") : "");

/** Vero se il registro è più recente dei dati generati. */
export const statiPiuRecenti = (dataEstrazione: string | null, registro: Pick<RegistroStatiPnrr, "estrazione">) => registro.estrazione > iso(dataEstrazione);

/** I progetti con stato e date del registro, se è più recente; `statoAl` dice a quale data si riferiscono. */
export function conStatiAggiornati<P extends Progetto, D extends { dataEstrazione: string | null; progetti: P[] }>(dati: D, registro: RegistroStatiPnrr): D {
  if (!statiPiuRecenti(dati.dataEstrazione, registro)) return dati;
  const nuovi = new Map(registro.progetti.map((p) => [p.cup, p]));
  return {
    ...dati,
    progetti: dati.progetti.map((p) => {
      const n = nuovi.get(p.cup);
      return n ? { ...p, stato: n.stato, finePrevista: n.finePrevista, fineEffettiva: n.fineEffettiva, statoAl: registro.estrazione } : p;
    }),
  };
}
