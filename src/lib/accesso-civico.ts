// Testo pronto di una richiesta di accesso civico generalizzato (FOIA, art. 5,
// comma 2, D.Lgs. 33/2013) per ogni punto critico. Il sito non invia nulla e non
// raccoglie dati: prepara il testo, che il cittadino completa e invia da sé.
import type { Area, Segnale } from "./segnali.ts";

/** Documenti da chiedere per ogni area, oltre alla risposta alla domanda del punto critico. */
export const DOCUMENTI_PER_AREA: Record<Area, string[]> = {
  Spesa: [
    "l'elenco dei contratti, affidamenti e convenzioni che compongono questa voce di spesa nell'ultimo anno, con oggetto, operatore, importo e durata",
    "la parte del Documento unico di programmazione (DUP) e del bilancio di previsione che riguarda la stessa voce",
  ],
  Debiti: [
    "l'elenco dei debiti verso fornitori scaduti e non pagati, con importo e data di scadenza, e le misure adottate per ridurli",
    "lo stato della liquidazione dei debiti del dissesto: massa passiva accertata, somme pagate e somme ancora da pagare",
  ],
  Entrate: [
    "gli importi accertati e riscossi per IMU, TARI e addizionale comunale IRPEF negli ultimi tre anni",
    "gli atti e i risultati dell'attività di recupero dell'evasione tributaria negli ultimi tre anni",
  ],
  PNRR: [
    "il cronoprogramma aggiornato di ciascun progetto, con lo stato di avanzamento, le scadenze già superate e le relative cause",
    "gli atti di aggiudicazione e gli eventuali provvedimenti di proroga",
  ],
  "Fondi europei": [
    "il cronoprogramma aggiornato dei progetti in ritardo, con le cause del ritardo e le scadenze previste",
    "gli atti di aggiudicazione e gli eventuali provvedimenti di proroga",
  ],
  Appalti: [
    "l'elenco degli affidamenti diretti dell'ultimo anno, con oggetto, operatore, importo e motivazione della scelta dell'operatore",
    "gli atti con cui il Comune applica il principio di rotazione degli affidamenti (art. 49 del D.Lgs. 36/2023) e l'elenco degli operatori consultati",
  ],
  Trasparenza: [
    "i dati e i documenti mancanti nelle sezioni di Amministrazione trasparente indicate, oppure l'indicazione della pagina in cui sono già pubblicati",
    "le delibere di approvazione dei bilanci e dei rendiconti degli ultimi cinque anni, con i pareri dell'organo di revisione",
  ],
  Personale: [
    "il piano triennale dei fabbisogni di personale (sezione del PIAO) in vigore e la dotazione organica",
    "le cessazioni e le assunzioni degli ultimi tre anni, per area e categoria",
  ],
  Patrimonio: [
    "l'elenco degli immobili comunali non utilizzati, con superficie, stato di conservazione e destinazione prevista",
    "il piano delle alienazioni e valorizzazioni immobiliari in vigore",
  ],
  Pagamenti: [
    "gli indicatori trimestrali e annuali di tempestività dei pagamenti degli ultimi tre anni",
    "le misure adottate per ridurre i tempi di pagamento ai fornitori",
  ],
  Rifiuti: [
    "il piano economico finanziario (PEF) del servizio rifiuti in vigore, con la ripartizione dei costi tra le voci",
    "il contratto di affidamento del servizio di raccolta e la relazione annuale sulla qualità del servizio",
  ],
  Incarichi: [
    "l'elenco degli incarichi di consulenza e collaborazione conferiti negli ultimi tre anni, con atto di conferimento, compenso previsto e somme già pagate",
    "le ricevute della comunicazione di ciascun incarico al Dipartimento della funzione pubblica (art. 53, comma 14, del D.Lgs. 165/2001)",
  ],
  Contesto: ["i documenti di programmazione che tengono conto di questo dato, con le misure previste"],
};

export type Richiesta = { oggetto: string; testo: string; mailto: string };

/** Richiesta di accesso civico generalizzato per un punto critico, indirizzata alla PEC del Comune. */
export function richiestaAccesso(s: Segnale, citta: { nome: string; pec: string }): Richiesta {
  const oggetto = `Richiesta di accesso civico generalizzato (art. 5, c. 2, D.Lgs. 33/2013) - ${s.titolo}`;
  const documenti = [`le informazioni che rispondono a questa domanda: «${s.domanda}»`, ...DOCUMENTI_PER_AREA[s.area]];
  const testo = [
    `Al Comune di ${citta.nome}`,
    `PEC: ${citta.pec}`,
    "",
    `Oggetto: ${oggetto}`,
    "",
    "Il/La sottoscritto/a [nome e cognome], nato/a a [luogo] il [data], residente a [comune], recapito [e-mail o PEC],",
    "",
    `premesso che, secondo i dati pubblici ufficiali (${s.fonte}), ${s.dato} (${s.confronto}),`,
    "",
    "CHIEDE",
    "",
    "ai sensi dell'art. 5, comma 2, del D.Lgs. 14 marzo 2013, n. 33, di ricevere i seguenti dati, documenti o informazioni:",
    ...documenti.map((d, i) => `${i + 1}. ${d};`),
    "",
    "La richiesta non richiede motivazione (art. 5, comma 3). Chiede di ricevere la risposta in formato elettronico all'indirizzo indicato, entro 30 giorni (art. 5, comma 6).",
    "",
    "[luogo e data]",
    "[firma]",
    "",
    "Allegato: copia di un documento d'identità (non serve se la richiesta è firmata digitalmente o inviata dalla propria PEC).",
  ].join("\n");
  const mailto = `mailto:${citta.pec}?subject=${encodeURIComponent(oggetto)}&body=${encodeURIComponent(testo)}`;
  return { oggetto, testo, mailto };
}
