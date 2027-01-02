// Domande frequenti: spiegano i termini tecnici usati nel sito senza
// sostituirli. Ogni domanda ha un id stabile: le pagine ci rimandano con
// /domande#<id> (componente Spiega). Testi generici, senza il nome del Comune.

export type Domanda = {
  id: string;
  domanda: string;
  /** Paragrafi della risposta. */
  risposta: string[];
  /** Pagina del sito dove il termine si vede all'opera. */
  vedi?: { href: string; testo: string };
};

export type Gruppo = { id: string; titolo: string; domande: Domanda[] };

export const FAQ: Gruppo[] = [
  {
    id: "leggere",
    titolo: "Come leggere i numeri",
    domande: [
      {
        id: "siope",
        domanda: "Che cos'è SIOPE?",
        risposta: [
          "Il Sistema informativo sulle operazioni degli enti pubblici. Ogni volta che un Comune incassa o paga, la banca che gli fa da tesoriere registra l'operazione con un codice che dice di che cosa si tratta.",
          "SIOPE è gestito dalla Banca d'Italia e dalla Ragioneria Generale dello Stato, che pubblicano i dati come open data, aggiornati ogni mese.",
        ],
        vedi: { href: "/comune", testo: "Il Comune: entrate e uscite" },
      },
      {
        id: "cassa",
        domanda: "Cosa sono i «movimenti di cassa»? E la «competenza»?",
        risposta: [
          "Cassa: i soldi effettivamente entrati o usciti dalla tesoreria del Comune in un anno, qualunque sia l'anno a cui si riferiscono. Una fattura del 2024 pagata nel 2025 conta nel 2025.",
          "Competenza: gli impegni di spesa e gli accertamenti di entrata assunti nell'anno, anche se il pagamento o l'incasso arriva dopo. È il criterio dei bilanci approvati dal Consiglio comunale.",
          "SIOPE registra la cassa: per questo i totali del sito possono non coincidere con quelli del bilancio di previsione o del rendiconto.",
        ],
      },
      {
        id: "incassi-propri",
        domanda: "Cosa vuol dire «incassi propri» e «pagamenti propri»?",
        risposta: [
          "Sono gli incassi e i pagamenti del Comune senza i soldi solo di passaggio: partite di giro, entrate e uscite per conto terzi, anticipazioni di tesoreria e movimenti ancora da regolarizzare.",
          "Togliendoli resta quello che il Comune incassa per sé e spende per i suoi compiti.",
        ],
      },
      {
        id: "partite-di-giro",
        domanda: "Cosa sono le «partite di giro» e le «entrate per conto terzi»?",
        risposta: [
          "Soldi che il Comune incassa per girarli ad altri. Per esempio le ritenute fiscali e previdenziali trattenute dagli stipendi e versate allo Stato e agli enti di previdenza, i depositi cauzionali poi restituiti, l'IVA versata all'Erario (split payment).",
          "Compaiono uguali tra le entrate e tra le uscite: non sono né un'entrata né una spesa del Comune.",
        ],
      },
      {
        id: "da-regolarizzare",
        domanda: "Cosa sono i movimenti «da regolarizzare»?",
        risposta: [
          "Incassi o pagamenti già passati dalla tesoreria ma non ancora attribuiti dal Comune a una voce del bilancio. Vengono sistemati nei mesi successivi.",
          "Nell'anno in corso possono essere molti: finché non sono regolarizzati, le voci a cui appartengono sembrano più basse.",
        ],
      },
      {
        id: "anticipazione-tesoreria",
        domanda: "Cos'è un'«anticipazione di tesoreria»?",
        risposta: [
          "Un prestito a breve termine della banca che gestisce la cassa del Comune (il tesoriere). Il Comune lo chiede quando in cassa non ci sono abbastanza soldi per pagare stipendi e fornitori, e lo restituisce appena arrivano gli incassi.",
          "La legge lo permette entro un limite, ma costa interessi: usarlo spesso indica che la cassa è in difficoltà. In SIOPE si vede tra gli incassi (titolo 7) quando arriva e tra i pagamenti (titolo 5) quando viene restituito.",
        ],
      },
      {
        id: "mediana",
        domanda: "Che cos'è la «mediana» dei Comuni simili?",
        risposta: [
          "È il valore che sta nel mezzo: si mettono in fila i Comuni simili dal valore più basso al più alto e si prende quello centrale. Metà dei Comuni sta sopra, metà sotto.",
          "La usiamo al posto della media perché non si fa spostare da un solo Comune con un valore molto alto o molto basso.",
        ],
      },
      {
        id: "comuni-simili",
        domanda: "Quali sono i «Comuni simili» o «Comuni di confronto»?",
        risposta: [
          "Sono i Comuni della stessa regione, di dimensione simile, con cui confrontiamo i valori per abitante. L'elenco è nella pagina Confronto e nel file di configurazione del sito.",
          "La scelta è nostra: un elenco diverso può dare mediane diverse. Un valore lontano dalla mediana indica dove fare domande, non che una spesa sia giusta o sbagliata.",
        ],
        vedi: { href: "/confronto", testo: "Confronto con i Comuni simili" },
      },
      {
        id: "per-abitante",
        domanda: "Come si calcolano i valori «per abitante»?",
        risposta: [
          "Dividendo l'importo per la popolazione del Comune indicata dalla fonte (per SIOPE, la popolazione dell'anagrafe degli enti). Così si possono confrontare Comuni di dimensioni diverse.",
        ],
      },
      {
        id: "anno-in-corso",
        domanda: "Perché l'anno in corso è «parziale»?",
        risposta: [
          "Perché arriva solo fino all'ultimo mese pubblicato dalla fonte. Molti incassi e pagamenti si concentrano in alcuni mesi (le scadenze di IMU e TARI, i trasferimenti dello Stato): un anno a metà non si può confrontare con un anno intero.",
        ],
      },
    ],
  },
  {
    id: "bilancio",
    titolo: "Le voci del bilancio",
    domande: [
      {
        id: "titoli",
        domanda: "Cosa sono i «titoli» del bilancio e i codici come 1.03.02.15.004?",
        risposta: [
          "Dal 2016 tutti i Comuni usano lo stesso schema di bilancio (bilancio armonizzato, decreto legislativo 118/2011). Entrate e spese sono divise in titoli, cioè i grandi gruppi: per esempio entrate tributarie, trasferimenti, spese correnti, spese in conto capitale.",
          "I codici come 1.03.02.15.004 sono quelli del piano dei conti integrato: ogni gruppo di cifre scende di un livello di dettaglio, dal titolo fino alla singola voce. Li riportiamo perché permettono di ritrovare la voce nei dati ufficiali.",
        ],
      },
      {
        id: "nac",
        domanda: "Cosa vuol dire «n.a.c.»?",
        risposta: ["«Non altrimenti classificati»: la voce raccoglie quello che non rientra in nessuna delle voci più specifiche dello stesso gruppo."],
      },
      {
        id: "entrate-tributarie",
        domanda: "Cosa sono le «entrate correnti di natura tributaria, contributiva e perequativa»?",
        risposta: [
          "È il titolo 1 delle entrate: le imposte e le tasse del Comune (IMU, TARI, addizionale comunale IRPEF, imposta di soggiorno e altri tributi locali) e i fondi perequativi, cioè il Fondo di solidarietà comunale.",
        ],
      },
      {
        id: "fondo-solidarieta",
        domanda: "Cos'è il «Fondo di solidarietà comunale» e cosa vuol dire «perequativo»?",
        risposta: [
          "Perequare vuol dire rendere più uguali. Il Fondo di solidarietà comunale è il fondo con cui lo Stato ridistribuisce risorse tra i Comuni, in parte con l'IMU versata dagli stessi Comuni, per compensare le differenze tra chi ha più gettito e chi ne ha meno rispetto ai propri bisogni.",
          "L'importo può cambiare molto da un anno all'altro anche per i tempi con cui lo Stato lo versa.",
        ],
      },
      {
        id: "trasferimenti",
        domanda: "Cosa sono i «trasferimenti correnti»?",
        risposta: [
          "È il titolo 2 delle entrate: i contributi che il Comune riceve da Stato, Regione, altri enti, imprese, famiglie o Unione europea per le spese di ogni giorno, non per gli investimenti.",
        ],
      },
      {
        id: "extratributarie",
        domanda: "Cosa sono le «entrate extratributarie»?",
        risposta: [
          "È il titolo 3 delle entrate: tutto quello che il Comune incassa senza che sia un tributo. Tariffe dei servizi (mense, asili, impianti sportivi), affitti e concessioni dei suoi beni, multe, interessi, rimborsi.",
        ],
      },
      {
        id: "conto-capitale",
        domanda: "Cosa vogliono dire «spesa corrente» e «in conto capitale»?",
        risposta: [
          "Spesa corrente: quella per il funzionamento di ogni giorno, che si ripete ogni anno. Stipendi, contratti di servizio (rifiuti, pulizie, illuminazione), energia, contributi, interessi sui mutui.",
          "Spesa in conto capitale: quella per gli investimenti, che lasciano qualcosa di durevole. Opere pubbliche, manutenzioni straordinarie, acquisto di edifici, mezzi e attrezzature.",
          "Allo stesso modo le entrate in conto capitale sono i soldi destinati agli investimenti: contributi per opere pubbliche (compresi molti fondi PNRR), vendite di beni, oneri dei permessi di costruire.",
        ],
      },
      {
        id: "anticipazioni",
        domanda: "Cosa sono le «anticipazioni da istituto tesoriere/cassiere»?",
        risposta: [
          "Un prestito di breve durata che la banca tesoriera concede al Comune quando in cassa non ci sono abbastanza soldi per pagare. Va restituito entro l'anno e costa interessi.",
          "Sono soldi di passaggio, per questo non li contiamo tra gli incassi propri. Ricorrervi spesso o per importi alti è però un segnale di difficoltà di cassa.",
        ],
      },
      {
        id: "quota-capitale",
        domanda: "Cosa sono «rimborso prestiti», «quota capitale» e «interessi»?",
        risposta: [
          "La rata di un mutuo ha due parti. La quota capitale restituisce una parte della somma presa in prestito; gli interessi sono il costo del prestito.",
          "Nel bilancio la quota capitale sta nel titolo «rimborso prestiti», gli interessi tra le spese correnti. Nel sito le trovi come «Rate dei mutui» e «Interessi sui debiti».",
        ],
      },
      {
        id: "voce-economica",
        domanda: "Cosa vuol dire «voce economica» (o «macroaggregato»)?",
        risposta: [
          "È la classificazione delle spese secondo che cosa si paga: personale, acquisto di beni e servizi, trasferimenti, interessi, investimenti. Non dice per quale servizio (scuole, strade, sociale): quella è la classificazione per missioni e programmi, che SIOPE non pubblica per Comune.",
        ],
      },
      {
        id: "accertato",
        domanda: "Cosa vuol dire «accertato», e perché è diverso da «incassato»?",
        risposta: [
          "Una somma è accertata quando il Comune ha stabilito chi la deve e quanto: da quel momento è un suo credito e va scritta nel bilancio, anche se i soldi non sono ancora arrivati. È incassata, o riscossa, quando i soldi arrivano davvero.",
          "La quota incassata nell'anno è il rapporto tra le due. Quello che manca al 31 dicembre diventa un arretrato: una parte arriva negli anni dopo, una parte può andare persa. Nel linguaggio dei bilanci l'accertamento non è l'avviso mandato a chi non ha pagato.",
        ],
        vedi: { href: "/comune#quota-incassata", testo: "Quanto si incassa di IMU, TARI e multe" },
      },
      {
        id: "recupero-evasione",
        domanda: "Cos'è il «recupero dell'evasione»?",
        risposta: [
          "Sono i tributi locali (IMU, TARI e altri) che il Comune riscuote dopo aver controllato chi non li aveva pagati o li aveva pagati in parte, con avvisi di accertamento. In SIOPE hanno codici distinti da quelli della riscossione ordinaria.",
        ],
      },
    ],
  },
  {
    id: "il-dissesto",
    titolo: "Il dissesto",
    domande: [
      {
        id: "dissesto",
        domanda: "Cosa vuol dire che un Comune è in «dissesto finanziario»?",
        risposta: [
          "Che non riesce più a garantire le funzioni e i servizi indispensabili, oppure ha debiti verso terzi che non può pagare con i mezzi ordinari (articolo 244 del Testo unico degli enti locali). Lo dichiara il Consiglio comunale.",
          "Da quel momento i debiti nati fino al 31 dicembre dell'anno prima del bilancio riequilibrato passano a un organismo straordinario di liquidazione (articolo 252), mentre il Comune riparte con un bilancio stabilmente riequilibrato. Per cinque anni le imposte e le tariffe locali restano al massimo consentito (articolo 251).",
        ],
        vedi: { href: "/comune#dissesto", testo: "Il dissesto: debiti e pagamenti" },
      },
      {
        id: "missioni",
        domanda: "Cosa sono le «missioni» e gli «impegni» del bilancio?",
        risposta: [
          "Le missioni sono i settori in cui la legge divide la spesa di tutti gli enti locali: istruzione, sociale, ambiente, trasporti e così via. Ogni missione è divisa in programmi, per esempio i rifiuti dentro l'ambiente.",
          "Un impegno è una spesa decisa e vincolata: il Comune sa a chi deve pagare e quanto. Il pagamento può arrivare l'anno dopo, quindi gli impegni di un anno non coincidono con i pagamenti di cassa dello stesso anno.",
        ],
        vedi: { href: "/comune#settori", testo: "Spesa per settore" },
      },
      {
        id: "rendiconto",
        domanda: "Cos'è il «rendiconto» (o «conto consuntivo»)?",
        risposta: [
          "Il documento che chiude l'anno: dice quanto il Comune ha davvero accertato, impegnato, incassato e pagato, e con quale risultato. Lo approva il Consiglio comunale entro il 30 aprile dell'anno dopo.",
        ],
      },
      {
        id: "disavanzo",
        domanda: "Cos'è il «disavanzo»?",
        risposta: [
          "Il risultato negativo del rendiconto: i soldi in cassa più i crediti da riscuotere non bastano a coprire i debiti da pagare e le somme che la legge obbliga a mettere da parte. Il disavanzo va ripianato negli anni successivi; se è troppo grande per farlo, si arriva al dissesto.",
        ],
      },
      {
        id: "organismo-liquidazione",
        domanda: "Cosa sono l'«organismo straordinario di liquidazione» e la «gestione commissariale»?",
        risposta: [
          "L'organismo straordinario di liquidazione è una commissione nominata con decreto del Presidente della Repubblica dopo la dichiarazione di dissesto. Raccoglie le domande dei creditori, decide quali debiti riconoscere e li paga con le risorse che gli vengono assegnate.",
          "Lavora con un conto separato da quello del Comune: in SIOPE compare come «gestione commissariale». Nel sito i due nomi indicano la stessa cosa, e i suoi pagamenti non sono nei totali del Comune.",
        ],
      },
      {
        id: "debito-fuori-bilancio",
        domanda: "Cos'è un «debito fuori bilancio»?",
        risposta: [
          "Una spesa che il Comune deve pagare senza averla prevista e impegnata nel bilancio: per esempio una condanna in tribunale (art. 194, comma 1, lettera a, del TUEL) o un servizio ricevuto senza un impegno di spesa (lettera e).",
          "Il Consiglio comunale deve riconoscerlo con una delibera e trovare i soldi per pagarlo. Pochi casi sono normali; molti ogni anno indicano un contenzioso pesante o una spesa gestita fuori dalle regole.",
        ],
      },
      {
        id: "ente-deficitario",
        domanda: "Cosa vuol dire Comune «strutturalmente deficitario»?",
        risposta: [
          "Ogni anno il rendiconto riporta 8 parametri fissati dalla legge (decreto del 4 agosto 2023): spese rigide, incassi delle entrate proprie, anticipazioni di cassa non restituite, debiti, disavanzo, debiti fuori bilancio, capacità di riscossione.",
          "Un Comune con almeno la metà dei parametri fuori soglia è «strutturalmente deficitario» (art. 242 del TUEL) e passa sotto controlli più stretti, per esempio sulla copertura dei costi dei servizi e sulle assunzioni. Non è il dissesto, ma un segnale di conti fragili.",
        ],
      },
      {
        id: "debiti-accertati",
        domanda: "Cosa sono i «debiti accertati» (o «massa passiva»)?",
        risposta: [
          "L'insieme dei debiti che l'organismo di liquidazione ha riconosciuto dopo aver esaminato le domande dei creditori. Può cambiare finché l'esame non è concluso.",
        ],
      },
      {
        id: "piano-estinzione",
        domanda: "Cos'è il «piano di estinzione»?",
        risposta: [
          "Il documento con cui l'organismo di liquidazione stabilisce come e quando pagare i debiti riconosciuti, spesso con transazioni che riducono l'importo dovuto. Lo approva il Ministero dell'Interno.",
        ],
      },
      {
        id: "bilancio-riequilibrato",
        domanda: "Cos'è il «bilancio stabilmente riequilibrato»?",
        risposta: [
          "Il bilancio che il Comune presenta dopo il dissesto per dimostrare che, senza i vecchi debiti, entrate e spese tornano in equilibrio. Lo approva il Ministero dell'Interno, che può chiedere correzioni.",
        ],
      },
      {
        id: "commissario-ad-acta",
        domanda: "Chi è il «commissario ad acta»?",
        risposta: [
          "Un commissario nominato per un singolo atto (ad acta, «per l'atto»), quando l'organo che dovrebbe approvarlo, per esempio il Consiglio comunale, non lo fa entro i termini. In Sicilia lo nomina la Regione. Spesso prima diffida il Consiglio a provvedere.",
        ],
      },
      {
        id: "cga",
        domanda: "Cos'è il «CGA»?",
        risposta: [
          "Il Consiglio di giustizia amministrativa per la Regione Siciliana: il giudice amministrativo d'appello per la Sicilia, che ha lo stesso ruolo del Consiglio di Stato nel resto d'Italia.",
        ],
      },
    ],
  },
  {
    id: "fornitori",
    titolo: "I pagamenti ai fornitori",
    domande: [
      {
        id: "tempi-pagamento",
        domanda: "Cosa sono il «tempo medio ponderato di pagamento» e di ritardo?",
        risposta: [
          "Il tempo di pagamento è la media dei giorni tra l'arrivo di una fattura e il suo pagamento. Il tempo di ritardo è la media dei giorni tra la scadenza della fattura (di solito 30 giorni) e il pagamento: se è negativo, il Comune paga prima della scadenza.",
          "«Ponderato» vuol dire che ogni fattura pesa per il suo importo: una fattura da 100.000 € conta più di una da 100 €.",
        ],
      },
      {
        id: "debito-scaduto",
        domanda: "Cos'è il «debito commerciale scaduto»?",
        risposta: [
          "Le fatture dei fornitori già scadute e non ancora pagate a una certa data. Il dato viene dalla Piattaforma dei crediti commerciali della Ragioneria Generale dello Stato, dove passano tutte le fatture elettroniche ricevute dalle amministrazioni e i loro pagamenti.",
        ],
      },
    ],
  },
  {
    id: "fondi",
    titolo: "PNRR e fondi europei",
    domande: [
      {
        id: "pnrr",
        domanda: "Cos'è il PNRR e cos'è ReGiS?",
        risposta: [
          "Il Piano nazionale di ripresa e resilienza: il piano con cui l'Italia usa i fondi europei di Next Generation EU, con progetti da concludere entro il 2026. È diviso in missioni, cioè grandi obiettivi (digitalizzazione, transizione ecologica, infrastrutture, istruzione, inclusione, salute), a loro volta divise in componenti e misure.",
          "ReGiS è il sistema informatico della Ragioneria Generale dello Stato in cui si registrano i progetti PNRR, con importi, scadenze e avanzamento. I dati pubblici di Italia Domani vengono da lì.",
        ],
        vedi: { href: "/pnrr", testo: "Il PNRR in città" },
      },
      {
        id: "cup",
        domanda: "Cos'è il CUP?",
        risposta: [
          "Il Codice unico di progetto: identifica ogni investimento pubblico in tutta Italia. Con il CUP si ritrova il progetto su OpenCUP, Italia Domani e OpenCoesione.",
        ],
      },
      {
        id: "soggetto-attuatore",
        domanda: "Cos'è il «soggetto attuatore»?",
        risposta: [
          "L'ente che realizza il progetto e ne risponde: può essere il Comune, ma anche la Regione, un ministero, un'azienda sanitaria, una scuola o un'impresa. Nel sito sono evidenziati i progetti che il Comune gestisce direttamente.",
        ],
      },
      {
        id: "coesione",
        domanda: "Cosa sono le politiche di coesione e le sigle FESR, FSE, FSC, POC, PAC?",
        risposta: [
          "Le politiche di coesione finanziano progetti per ridurre le differenze tra territori. I fondi principali sono:",
          "FESR, Fondo europeo di sviluppo regionale (infrastrutture, imprese, ambiente); FSE, Fondo sociale europeo (lavoro, formazione, inclusione); FSC, Fondo per lo sviluppo e la coesione, nazionale; POC, Programmi operativi complementari e PAC, Piano di azione e coesione, nazionali, nati per affiancare i programmi europei.",
          "I fondi si programmano per cicli di sette anni (2007-2013, 2014-2020, 2021-2027); i pagamenti di un ciclo possono continuare per qualche anno dopo la sua fine. OpenCoesione pubblica i progetti finanziati da tutti questi fondi.",
        ],
        vedi: { href: "/fondi-europei", testo: "Fondi europei e di coesione" },
      },
    ],
  },
  {
    id: "appalti",
    titolo: "Appalti",
    domande: [
      {
        id: "aggiudicazione",
        domanda: "Cosa sono «aggiudicazione», «operatore economico» e CIG?",
        risposta: [
          "L'aggiudicazione è l'atto con cui il Comune assegna un appalto di lavori, servizi o forniture. L'operatore economico è chi lo vince: un'impresa, un consorzio, un professionista.",
          "Il CIG (Codice identificativo di gara) identifica ogni procedura nella banca dati dell'ANAC, l'Autorità nazionale anticorruzione, da cui vengono i dati del sito.",
        ],
        vedi: { href: "/appalti", testo: "Appalti del Comune" },
      },
      {
        id: "sede-legale",
        domanda: "Cos'è la sede legale, e perché non dice tutto?",
        risposta: [
          "È l'indirizzo ufficiale di un'impresa, scritto nel registro delle imprese. Serve a capire dove si trova chi ha vinto un appalto.",
          "Non dice dove si svolge il lavoro né chi ci lavora: un'impresa con sede in un'altra regione può assumere persone del posto. E il Comune non può scegliere un'impresa solo perché è della città: le regole sugli appalti vietano di favorirla.",
        ],
        vedi: { href: "/appalti#sede", testo: "Quanti appalti restano in città" },
      },
      {
        id: "affidamento-diretto",
        domanda: "Cos'è un «affidamento diretto»? È legale?",
        risposta: [
          "Nell'affidamento diretto il Comune sceglie l'operatore senza una gara, anche senza confrontare più preventivi. Il Codice dei contratti pubblici (decreto legislativo 36/2023, articolo 50) lo ammette sotto 150.000 euro per i lavori e sotto 140.000 euro per servizi e forniture: è una procedura legale e molto usata.",
          "Nelle altre procedure (aperta, ristretta, negoziata) più operatori presentano un'offerta. Se una quota molto alta degli appalti passa per affidamento diretto, conta meno la concorrenza: vale la pena chiedere come il Comune sceglie a chi affidare e se ruota gli operatori, come chiede il Codice.",
          "Non va confuso con l'adesione a una convenzione o a un accordo quadro, per esempio quelli Consip per luce, gas o carburanti: ad ANAC a volte risulta come affidamento diretto, ma la gara l'ha già fatta la centrale di acquisto e il Comune fa solo l'ordine alle condizioni fissate. Per molti acquisti la legge obbliga a passare da lì. Su questo sito le adesioni si riconoscono dal CIG «padre» registrato in ANAC e non contano come affidamenti diretti.",
        ],
        vedi: { href: "/appalti", testo: "Appalti del Comune" },
      },
      {
        id: "frazionamento",
        domanda: "Cosa vuol dire «frazionare» un appalto?",
        risposta: [
          "Dividere in più parti un lavoro, un servizio o una fornitura che è in realtà uno solo, così che ogni parte resti sotto la soglia dell'affidamento diretto e non serva una gara. Il Codice dei contratti lo vieta (decreto legislativo 36/2023, articolo 14, comma 6).",
          "Non ogni divisione è un frazionamento: un progetto può avere parti davvero diverse (una fornitura, un servizio, una progettazione) affidate a operatori diversi. Per capirlo servono gli atti, a partire dalla determina a contrarre.",
        ],
        vedi: { href: "/appalti#controlli", testo: "Controlli sugli affidamenti" },
      },
      {
        id: "incarichi-perlapa",
        domanda: "Cosa sono gli incarichi di consulenza e cos'è PerlaPA?",
        risposta: [
          "Sono gli incarichi che il Comune dà a professionisti esterni: consulenti, esperti per gestire i progetti, componenti esterni delle commissioni di concorso. Non sono appalti e non hanno un CIG, quindi nella banca dati dell'ANAC di solito non compaiono.",
          "Per legge il Comune deve pubblicarli in Amministrazione trasparente, con nome, compenso e atto (art. 15 del D.Lgs. 33/2013), e comunicarli al Dipartimento della funzione pubblica (art. 53, comma 14, del D.Lgs. 165/2001), che li raccoglie nella banca dati Consulenti pubblici del portale PerlaPA. Pubblicazione e comunicazione sono condizioni perché l'incarico sia efficace e il compenso si possa pagare.",
        ],
        vedi: { href: "/incarichi", testo: "Incarichi di consulenza" },
      },
      {
        id: "incarichi-legali",
        domanda: "Perché contano gli incarichi agli avvocati?",
        risposta: [
          "Quando il Comune è chiamato in causa, o vuole fare causa, si affida di solito a un avvocato esterno con un provvedimento del Sindaco o della Giunta. Ogni incarico ha un costo, e se la causa è persa si aggiungono le spese di lite e i debiti fuori bilancio.",
          "L'incarico legale è un contratto di servizi: ha un CIG e va pubblicato in Amministrazione trasparente con il compenso, tra i consulenti o tra i contratti pubblici secondo il tipo di incarico (D.Lgs. 33/2013 e D.Lgs. 36/2023). Senza questi dati non si può sapere quanto spende il Comune per il contenzioso.",
        ],
        vedi: { href: "/incarichi#legali", testo: "Incarichi agli avvocati" },
      },
    ],
  },
  {
    id: "tasse",
    titolo: "Tasse e calcolatore",
    domande: [
      {
        id: "reddito-imponibile",
        domanda: "Cos'è il «reddito imponibile»?",
        risposta: [
          "Il reddito su cui si calcola l'IRPEF: il reddito lordo meno i contributi previdenziali e gli oneri deducibili. Per un dipendente o un pensionato è indicato nella Certificazione Unica.",
        ],
      },
      {
        id: "irpef",
        domanda: "Come funzionano IRPEF, scaglioni e detrazioni?",
        risposta: [
          "L'IRPEF è l'imposta sul reddito delle persone fisiche. Si calcola a scaglioni: ogni fascia di reddito ha la sua aliquota, e quella più alta si applica solo alla parte di reddito che supera la soglia.",
          "Dall'imposta così calcolata (IRPEF lorda) si tolgono le detrazioni: per tipo di reddito (lavoro dipendente, pensione), per familiari a carico, per alcune spese. Gli oneri deducibili invece si tolgono prima, dal reddito.",
        ],
      },
      {
        id: "indice-vecchiaia",
        domanda: "Cos'è l'indice di vecchiaia?",
        risposta: [
          "È il numero di persone di 65 anni e più ogni 100 ragazzi fino a 14 anni. Sopra 100 gli anziani sono più dei ragazzi.",
          "Conta per i soldi pubblici perché l'età cambia i bisogni: più assistenza e trasporti dove ci sono molti anziani, più nidi e scuole dove ci sono molti bambini.",
        ],
        vedi: { href: "/redditi#eta", testo: "L'età della popolazione" },
      },
      {
        id: "redditi-dichiarati",
        domanda: "Cosa sono «reddito complessivo», «IRPEF netta» e «contribuenti»?",
        risposta: [
          "Sono i dati delle dichiarazioni dei redditi pubblicati dal Dipartimento delle Finanze per ogni Comune, in base al domicilio fiscale. I contribuenti sono le persone che hanno presentato la dichiarazione o la Certificazione Unica.",
          "Il reddito complessivo è la somma dei redditi dichiarati (lavoro, pensione, impresa, fabbricati e altri) prima delle imposte. L'IRPEF netta è l'imposta dovuta dopo le detrazioni.",
          "Sono importi dovuti secondo le dichiarazioni, non incassati: quanto arriva davvero allo Stato, alla Regione e al Comune può essere diverso.",
        ],
        vedi: { href: "/redditi", testo: "Redditi e IRPEF" },
      },
      {
        id: "addizionali",
        domanda: "Cosa sono le addizionali regionale e comunale?",
        risposta: [
          "Imposte che si aggiungono all'IRPEF, calcolate sullo stesso reddito imponibile, con aliquote decise da Regione e Comune entro i limiti di legge. Vanno alla Regione e al Comune. Il Comune può fissare una soglia di esenzione: sotto quel reddito l'addizionale non si paga.",
        ],
      },
      {
        id: "tari",
        domanda: "Come si calcola la TARI: quota fissa, quota variabile, TEFA?",
        risposta: [
          "La TARI paga il servizio rifiuti. Per le famiglie ha una quota fissa, in euro per metro quadrato dell'abitazione, e una quota variabile, in euro all'anno secondo il numero di occupanti. Le tariffe le delibera ogni anno il Consiglio comunale.",
          "Si aggiungono la TEFA, un tributo per le funzioni ambientali della Provincia o Città metropolitana calcolato in percentuale sulla TARI, e le componenti perequative fissate dall'ARERA, l'autorità che regola il servizio rifiuti, uguali per ogni utenza in tutta Italia.",
        ],
        vedi: { href: "/rifiuti", testo: "Rifiuti" },
      },
      {
        id: "imu",
        domanda: "Cosa sono IMU e «rendita catastale»?",
        risposta: [
          "L'IMU è l'imposta municipale sugli immobili. Sulla prima casa non si paga, tranne che per le abitazioni di lusso (categorie A/1, A/8, A/9).",
          "Si calcola dalla rendita catastale, il valore attribuito all'immobile dal catasto: la rendita rivalutata del 5% e moltiplicata per un coefficiente (160 per le abitazioni) dà la base su cui si applica l'aliquota decisa dal Comune.",
        ],
      },
    ],
  },
  {
    id: "persone-e-beni",
    titolo: "Personale e patrimonio",
    domande: [
      {
        id: "personale-stabile",
        domanda: "Chi sono i «dipendenti stabili» e cos'è il «lavoro flessibile»?",
        risposta: [
          "I dipendenti stabili sono quelli a tempo indeterminato, anche part-time, contati al 31 dicembre di ogni anno.",
          "Il lavoro flessibile comprende i contratti a tempo determinato, il lavoro interinale (somministrato da un'agenzia) e i lavoratori socialmente utili (LSU). Dal 2021 la fonte lo misura in unità annue: due persone che lavorano sei mesi ciascuna valgono un'unità, per questo il numero può avere decimali.",
        ],
        vedi: { href: "/personale", testo: "Chi lavora per il Comune" },
      },
      {
        id: "conto-annuale",
        domanda: "Cos'è il «Conto annuale» della Ragioneria?",
        risposta: [
          "La rilevazione con cui ogni amministrazione pubblica comunica ogni anno alla Ragioneria Generale dello Stato quante persone ha in servizio e quanto spende per loro: stipendi, indennità, straordinari, contributi, IRAP.",
          "L'IRAP è l'imposta regionale sulle attività produttive: per gli enti pubblici si paga sulle retribuzioni del personale.",
        ],
      },
      {
        id: "censimento-immobili",
        domanda: "Cos'è il censimento degli immobili pubblici?",
        risposta: [
          "La rilevazione con cui il Dipartimento del Tesoro del Ministero dell'Economia raccoglie ogni anno, dalle amministrazioni, l'elenco dei loro beni: fabbricati, terreni, abitazioni, uffici, con il loro uso.",
          "Lo stato d'uso («utilizzato», «non utilizzato», «inutilizzabile», «in ristrutturazione») è quello dichiarato dall'ente proprietario. Un bene non dichiarato non compare.",
        ],
        vedi: { href: "/patrimonio", testo: "Il patrimonio" },
      },
      {
        id: "certificati-scuole",
        domanda: "Cosa sono il certificato di agibilità e quello di prevenzione incendi?",
        risposta: [
          "L'agibilità attesta che un edificio rispetta le condizioni di sicurezza, igiene e salubrità per essere usato; oggi la segnala il tecnico incaricato. Il certificato di prevenzione incendi riguarda le norme antincendio ed è rilasciato dai Vigili del fuoco.",
          "Se un certificato non risulta nell'anagrafe degli edifici scolastici può mancare davvero, oppure esistere e non essere stato registrato. Da solo non dice che la scuola è pericolosa: dice che conviene chiedere.",
          "Per legge (n. 23 del 1996) il Comune si occupa degli edifici di infanzia, primaria e media, la Provincia o la Città metropolitana di quelli delle superiori.",
        ],
        vedi: { href: "/scuole", testo: "Gli edifici scolastici" },
      },
    ],
  },
  {
    id: "i-rifiuti",
    titolo: "Rifiuti",
    domande: [
      {
        id: "raccolta-differenziata",
        domanda: "Come si calcola la percentuale di raccolta differenziata?",
        risposta: [
          "È la quota dei rifiuti urbani raccolti separatamente (carta, plastica, vetro, organico e altri) sul totale dei rifiuti urbani prodotti, calcolata da ISPRA con un metodo uguale per tutti i Comuni.",
          "ISPRA pubblica i dati di un anno alla fine dell'anno successivo: per l'anno in corso mostriamo quelli mensili, provvisori, della società che organizza il servizio.",
        ],
        vedi: { href: "/rifiuti", testo: "Rifiuti" },
      },
      {
        id: "obiettivo-differenziata",
        domanda: "Cos'è l'obiettivo di legge del 65% di differenziata?",
        risposta: [
          "È la quota minima di raccolta differenziata chiesta dal Codice dell'ambiente (articolo 205 del decreto legislativo 152/2006): almeno il 65% del peso dei rifiuti urbani, da raggiungere entro il 31 dicembre 2012. Da allora resta il minimo da rispettare.",
          "Chi resta sotto paga il 20% in più sul tributo regionale per i rifiuti portati in discarica. Chi lo supera ha uno sconto sullo stesso tributo: dal 30%, se lo supera di meno di 10 punti, fino al 70%, se lo supera di almeno 25. Conta la percentuale dell'anno prima.",
          "L'aumento non si applica ai Comuni che hanno ottenuto una deroga o che producono molti meno rifiuti per abitante degli altri della stessa zona (almeno il 30% in meno). Il tributo è solo una parte del costo del servizio: la TARI non sale o scende da sola del 20%.",
        ],
        vedi: { href: "/rifiuti#obiettivo-di-legge", testo: "L'obiettivo di legge nella pagina Rifiuti" },
      },
      {
        id: "costo-rifiuti",
        domanda: "Da dove viene il «costo del servizio» rifiuti per abitante?",
        risposta: [
          "Dai costi che i Comuni dichiarano a ISPRA: raccolta e trasporto, trattamento e smaltimento, spazzamento delle strade, gestione amministrativa e altri. Diviso per gli abitanti, dà il costo per abitante.",
          "Non è la TARI pagata da una famiglia: la TARI copre questo costo, ma si divide tra famiglie e attività secondo superficie e numero di occupanti. Non tutti i Comuni dichiarano i costi ogni anno.",
        ],
      },
    ],
  },
  {
    id: "controlli",
    titolo: "Confronti e controlli",
    domande: [
      {
        id: "fabbisogno-standard",
        domanda: "Cosa sono il «fabbisogno standard» e OpenCivitas?",
        risposta: [
          "Il fabbisogno standard è quanto dovrebbe spendere un Comune per i suoi servizi, stimato dallo Stato in base alle sue caratteristiche (popolazione, territorio, servizi offerti). OpenCivitas pubblica il confronto tra spesa storica e fabbisogno standard.",
          "Esiste solo per i Comuni delle Regioni a statuto ordinario. Sicilia, Sardegna, Valle d'Aosta, Trentino-Alto Adige e Friuli Venezia Giulia sono Regioni a statuto speciale, con regole proprie sulla finanza locale. Per questo il sito confronta la spesa con i Comuni simili.",
        ],
      },
      {
        id: "corte-conti",
        domanda: "Cosa fa la Sezione di controllo della Corte dei conti?",
        risposta: [
          "Esamina i bilanci e i rendiconti dei Comuni, in base alle relazioni dei revisori dei conti, e segnala irregolarità e rischi per gli equilibri di bilancio. Esprime anche pareri sulle domande dei Comuni e controlla la gestione di fondi come il PNRR.",
          "È diversa dalle sezioni giurisdizionali, che giudicano la responsabilità di singole persone per i danni ai conti pubblici.",
        ],
        vedi: { href: "/comune#corte-conti", testo: "Cosa ha detto la Corte dei conti" },
      },
      {
        id: "amministrazione-trasparente",
        domanda: "Cos'è «Amministrazione trasparente»?",
        risposta: [
          "È la sezione che ogni Comune deve avere sul proprio sito, con le stesse sotto-sezioni in tutta Italia (decreto legislativo 33/2013): bilanci, pagamenti, debiti, appalti, consulenti, contributi, società partecipate, con cadenze di aggiornamento fissate dalla legge.",
          "Se una sezione è vuota o ferma, chiunque può chiedere i dati con l'accesso civico «semplice» (articolo 5, comma 1): il Comune deve pubblicarli entro 30 giorni. Sulle mancate pubblicazioni vigila l'ANAC.",
        ],
        vedi: { href: "/trasparenza", testo: "Cosa manca in Amministrazione trasparente" },
      },
      {
        id: "accesso-civico",
        domanda: "Cos'è l'«accesso civico»?",
        risposta: [
          "Il diritto di chiunque di chiedere a una pubblica amministrazione dati e documenti, senza dover spiegare perché (articolo 5, comma 2, del decreto legislativo 33/2013). La richiesta è gratuita e l'amministrazione deve rispondere entro 30 giorni.",
        ],
        vedi: { href: "/cosa-non-va", testo: "Cosa non va: chiedi gli atti al Comune" },
      },
    ],
  },
  {
    id: "dati-e-licenze",
    titolo: "Dati e licenze",
    domande: [
      {
        id: "licenze",
        domanda: "Cosa vogliono dire IODL 2.0 e CC BY?",
        risposta: [
          "Sono le licenze con cui le fonti pubblicano i dati: Italian Open Data License 2.0 e Creative Commons Attribuzione. Entrambe permettono a chiunque di usare, copiare e rielaborare i dati, anche per scopi commerciali, a patto di citare la fonte.",
        ],
        vedi: { href: "/dati", testo: "Scarica i dati" },
      },
    ],
  },
];

/** Le parole da capire per ogni area dei punti critici («Cosa non va»): [id della domanda, termine]. */
export const PAROLE_PER_AREA: Record<string, [string, string][]> = {
  Spesa: [["voce-economica", "voce economica"], ["cassa", "pagamenti di cassa"], ["mediana", "mediana"], ["comuni-simili", "Comuni simili"], ["fabbisogno-standard", "fabbisogno standard"], ["nac", "n.a.c."]],
  Debiti: [["debito-scaduto", "debito commerciale scaduto"], ["dissesto", "dissesto"], ["organismo-liquidazione", "gestione commissariale"], ["quota-capitale", "quota capitale e interessi"], ["anticipazione-tesoreria", "anticipazione di tesoreria"], ["debito-fuori-bilancio", "debito fuori bilancio"], ["ente-deficitario", "ente strutturalmente deficitario"]],
  Entrate: [["incassi-propri", "incassi propri"], ["partite-di-giro", "partite di giro"], ["cassa", "cassa"], ["recupero-evasione", "recupero dell'evasione"], ["accertato", "accertato e incassato"], ["da-regolarizzare", "da regolarizzare"]],
  PNRR: [["pnrr", "PNRR e ReGiS"], ["soggetto-attuatore", "soggetto attuatore"], ["cup", "CUP"]],
  Appalti: [["affidamento-diretto", "affidamento diretto"], ["frazionamento", "frazionamento"], ["aggiudicazione", "aggiudicazione e CIG"], ["cup", "CUP"], ["mediana", "mediana"]],
  "Fondi europei": [["coesione", "politiche di coesione"], ["soggetto-attuatore", "soggetto attuatore"], ["cup", "CUP"]],
  Personale: [["personale-stabile", "dipendenti stabili"], ["conto-annuale", "Conto annuale"]],
  Patrimonio: [["censimento-immobili", "censimento degli immobili pubblici"]],
  Contesto: [["redditi-dichiarati", "reddito e IRPEF dichiarati"], ["addizionali", "addizionali"]],
  Pagamenti: [["tempi-pagamento", "tempo medio ponderato"], ["debito-scaduto", "debito scaduto"]],
  Trasparenza: [["amministrazione-trasparente", "Amministrazione trasparente"], ["debito-scaduto", "debito commerciale"], ["rendiconto", "rendiconto"], ["accesso-civico", "accesso civico"]],
  Incarichi: [["incarichi-perlapa", "incarichi e PerlaPA"], ["incarichi-legali", "incarichi agli avvocati"], ["accesso-civico", "accesso civico"]],
  Rifiuti: [["raccolta-differenziata", "raccolta differenziata"], ["obiettivo-differenziata", "obiettivo di legge"], ["costo-rifiuti", "costo del servizio"], ["tari", "TARI"], ["mediana", "mediana"]],
};

/** Tutte le domande, in ordine. */
export const DOMANDE: Domanda[] = FAQ.flatMap((g) => g.domande);
