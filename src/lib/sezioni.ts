// Pagine e sezioni del sito per la ricerca (/cerca): titolo, indirizzo e parole
// con cui la gente le cerca. Testi generici, senza il nome del Comune.
// Le ancore (#id) devono esistere nella pagina: lo controlla tests/ricerca.test.mjs.

export type Sezione = { url: string; titolo: string; parole: string };

export const SEZIONI: readonly Sezione[] = [
  { url: "/", titolo: "Calcola quanto versi", parole: "calcolatore tasse irpef addizionale reddito stipendio pensione quanto pago" },
  { url: "/cosa-non-va", titolo: "Cosa non va (o va capito meglio)", parole: "segnali problemi anomalie spesa alta confronto domande al comune" },
  { url: "/comune", titolo: "Conti del Comune: quanto entra e quanto esce", parole: "bilancio cassa siope incassi pagamenti spesa entrate uscite" },
  { url: "/comune#anni", titolo: "Conti del Comune, anno per anno", parole: "tributi trasferimenti investimenti spese correnti mutui andamento" },
  { url: "/comune#entrate", titolo: "Da dove arrivano i soldi, voce per voce", parole: "entrate imu tari addizionale irpef tasse tributi multe recupero evasione" },
  { url: "/comune#voci", titolo: "Per cosa paga il Comune, voce per voce", parole: "spese uscite personale beni servizi rifiuti energia contributi mutui scontrino" },
  { url: "/comune#dissesto", titolo: "Il dissesto: debiti e pagamenti", parole: "dissesto finanziario debiti commissione straordinaria liquidazione osl" },
  { url: "/comune#corte-conti", titolo: "Cosa ha detto la Corte dei conti", parole: "corte dei conti delibere pronunce rilievi controllo" },
  { url: "/comune#pagamenti", titolo: "Paga in tempo i fornitori?", parole: "tempi di pagamento ritardo fatture debito commerciale fornitori" },
  { url: "/appalti", titolo: "Appalti: a chi affida lavori e servizi il Comune", parole: "gare contratti anac cig aggiudicazioni operatori imprese ditte" },
  { url: "/appalti#procedure", titolo: "Affidamenti diretti: il confronto con i Comuni simili", parole: "affidamento diretto procedura aperta negoziata" },
  { url: "/appalti#elenco", titolo: "Tutte le aggiudicazioni", parole: "elenco appalti cig cup importo aggiudicatario" },
  { url: "/incarichi", titolo: "Incarichi di consulenza e collaborazione", parole: "consulenti consulenze collaboratori esperti incarichi professionali compensi perlapa" },
  { url: "/incarichi#perlapa", titolo: "Incarichi comunicati alla banca dati nazionale", parole: "perlapa funzione pubblica anagrafe prestazioni comunicazione" },
  { url: "/incarichi#elenco", titolo: "Tutti gli incarichi di consulenza", parole: "elenco consulenti compenso atto di conferimento commissioni concorso pnrr" },
  { url: "/appalti#controlli", titolo: "Affidamenti diretti da controllare", parole: "frazionamento soglia stesso cup stesso operatore rotazione proroghe cig doppi" },
  { url: "/trasparenza", titolo: "Cosa manca in Amministrazione trasparente", parole: "trasparenza obblighi pubblicazione sezioni vuote accesso civico d.lgs 33" },
  { url: "/trasparenza#bilanci", titolo: "Quando sono stati approvati i bilanci", parole: "rendiconto bilancio di previsione ritardo approvazione commissario ad acta" },
  { url: "/trasparenza#tempestivita", titolo: "I tempi di pagamento secondo il Comune", parole: "indicatore tempestività pagamenti fatture ritardo" },
  { url: "/personale", titolo: "Personale del Comune", parole: "dipendenti stipendi assunzioni costo del personale" },
  { url: "/patrimonio", titolo: "Patrimonio: immobili pubblici", parole: "fabbricati immobili edifici terreni beni comunali" },
  { url: "/rifiuti", titolo: "Rifiuti: raccolta differenziata e costo", parole: "differenziata tari spazzatura ispra costo per abitante" },
  { url: "/amministratori", titolo: "Chi governa il Comune", parole: "sindaco giunta assessori consiglio comunale consiglieri liste elezioni" },
  { url: "/amministratori#documenti", titolo: "Documenti degli amministratori in Amministrazione trasparente", parole: "curriculum dichiarazioni redditi patrimoniali atto di nomina trasparenza" },
  { url: "/pnrr", titolo: "Il PNRR in città", parole: "piano nazionale ripresa resilienza progetti finanziamenti cup" },
  { url: "/pnrr#elenco", titolo: "Tutti i progetti PNRR", parole: "elenco progetti pnrr scuole asili opere" },
  { url: "/fondi-europei", titolo: "Fondi europei e coesione", parole: "opencoesione fesr fse progetti europei programmazione" },
  { url: "/fondi-europei#elenco", titolo: "Tutti i progetti dei fondi europei", parole: "elenco progetti coesione" },
  { url: "/redditi", titolo: "Quanto dichiarano gli abitanti", parole: "redditi irpef contribuenti reddito medio fasce" },
  { url: "/confronto", titolo: "Confronto con i Comuni simili", parole: "confronto comuni simili spesa per abitante classifica" },
  { url: "/domande", titolo: "Domande frequenti: cosa vogliono dire le parole", parole: "glossario faq spiegazioni" },
  { url: "/novita", titolo: "Cosa è cambiato nel sito", parole: "novità aggiornamenti cronologia" },
  { url: "/fonti", titolo: "Fonti e metodo", parole: "fonti metodo dati ufficiali licenze aggiornamento" },
  { url: "/fonti#stato", titolo: "Stato degli aggiornamenti delle fonti", parole: "aggiornamento lunedì fonti ferme" },
  { url: "/fonti#calcolatore", titolo: "Le regole del calcolatore", parole: "aliquote scaglioni detrazioni addizionale" },
  { url: "/dati", titolo: "Scarica i dati", parole: "download csv json open data riuso" },
];
