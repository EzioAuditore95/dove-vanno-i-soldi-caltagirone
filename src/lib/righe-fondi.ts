// Righe della tabella dei progetti di coesione: servono alla pagina (prime righe)
// e al file /fondi-europei/progetti.json che la tabella scarica per cercare in tutti.
import { CITTA } from "./comune";
import { linkAppalti, opencoesione, type ProgettoCoesione } from "./dati";
import { data, euro, leggibile, numero } from "./format";
import { dataOrdinabile, filtraRighe, opzioniFiltro, type Ordine, type Riga } from "./tabella";

const fin = (p: ProgettoCoesione) => (p.finanziamentoCentesimi ?? 0) / 100;
const pag = (p: ProgettoCoesione) => (p.pagamentiCentesimi ?? 0) / 100;

export const FILTRI_FONDI = ["dove", "gestione", "stato", "tema", "ciclo"] as const;
export const ORDINE_FONDI: Ordine = { col: 2, dir: -1 };

export function righeFondiEuropei(): Riga[] {
  return opencoesione.progetti.map((p) => {
    const fine = p.fineEffettiva ?? p.finePrevista;
    return {
      id: p.codice,
      me: p.delComune,
      importo: p.comuni === 1 ? fin(p) : undefined,
      filtri: {
        dove: p.comuni === 1 ? `Solo a ${CITTA.nome}` : "Anche in altri Comuni",
        gestione: p.delComune ? "Il Comune" : "Altri enti",
        stato: p.stato ?? "Non indicato",
        tema: p.tema ?? "Non indicato",
        ciclo: p.ciclo || "Non indicato",
      },
      celle: [
        { t: p.titolo, href: p.link ?? undefined, tag: p.delComune ? "Comune" : undefined, nota: [p.tema, `${p.fondo} ${p.ciclo}`, p.cup && `CUP ${p.cup}`].filter(Boolean).join(" · "), extra: linkAppalti(p.cup) },
        { t: p.soggetto ? leggibile(p.soggetto) : "Non indicato" },
        { t: euro(fin(p)), v: fin(p), nota: p.comuni > 1 ? `intero progetto, ${numero(p.comuni)} Comuni` : undefined },
        { t: euro(pag(p)), v: pag(p) },
        { t: p.stato ?? "Non indicato" },
        { t: data(fine), v: dataOrdinabile(fine) },
      ],
    };
  });
}

/** Riepilogo per disegnare la tabella prima di avere tutte le righe: totale, somma, opzioni dei filtri e prime righe. */
export function anteprimaFondi(prime = 25) {
  const righe = righeFondiEuropei();
  return {
    righe: filtraRighe(righe, { q: "", filtri: {}, ordine: ORDINE_FONDI }).slice(0, prime),
    n: righe.length,
    somma: righe.reduce((s, r) => s + (r.importo ?? 0), 0),
    opzioni: Object.fromEntries(FILTRI_FONDI.map((k) => [k, opzioniFiltro(righe, k)])),
  };
}
