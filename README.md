# Dove vanno i soldi dei caltagironesi

Sito civico che spiega ai cittadini di Caltagirone, con dati pubblici ufficiali, **dove vanno i soldi che versano** e quali altri soldi pubblici girano intorno alla città.

È derivato da [Dove vanno i soldi degli stabiesi](https://github.com/salvy99/dove-vanno-i-soldi-degli-stabiesi) (Castellammare di Stabia), la versione cittadina di [DoveVannoINostriSoldi](https://github.com/Italian-Builders-Org/DoveVannoINostriSoldi): ne riprende le regole (ogni numero con fonte, periodo e limiti; un dato insolito non è un'accusa) e ne usa gli snapshot verificati delle fonti ufficiali. Non è un sito del Comune.

## Cosa cambia rispetto a Castellammare

- **Niente OpenCivitas.** Spesa storica e fabbisogno standard esistono solo per i Comuni delle Regioni a statuto ordinario: la Sicilia non c'è. Al loro posto lo "scontrino" usa i **pagamenti SIOPE per voce economica** (personale, beni e servizi, trasferimenti, interessi, mutui, investimenti), confrontati con la **mediana di 13 Comuni siciliani** di dimensione simile (`scripts/estrai-siope-voci.py`).
- **Il dissesto.** Caltagirone ha una gestione commissariale con un conto SIOPE separato: i suoi pagamenti sono mostrati a parte e diventano un punto di "Cosa non va".
- **Il Comune si sceglie in un solo file**, `scripts/comune.config.json` (nome e abitanti, codici ISTAT, catastale, fiscale, IPA, RGS, OpenCoesione e Comuni di confronto). Tutti gli script e il sito lo leggono: vedi [Il tuo Comune in 10 passi](#il-tuo-comune-in-10-passi).

## Cosa c'è

| Pagina | Contenuto | Fonte |
| --- | --- | --- |
| `/` | 1) Calcolatore: quanto versi a Stato, Regione e Comune · 2) Lo "scontrino" dei pagamenti del Comune per abitante · riquadro "Cosa non va" · 3) Porte su tutto il resto | MEF Finanze, SIOPE |
| `/cosa-non-va` | Punti critici (e positivi) ricavati dai dati con regole e soglie fisse (`src/lib/segnali.ts`), con la domanda da fare al Comune | Tutte le fonti |
| `/comune` | Incassi e pagamenti per titolo; pagamenti per voce economica rispetto ai Comuni simili; gestione commissariale; tempi di pagamento e debito scaduto | SIOPE, MEF-RGS (PCC) |
| `/fondi-europei` | Progetti dei fondi di coesione localizzati in città | OpenCoesione |
| `/pnrr` | Progetti PNRR localizzati in città | Italia Domani (ReGiS) |
| `/appalti` | Aggiudicazioni del Comune con oggetto e procedura, operatori, appalti legati ai progetti PNRR e dei fondi europei (CUP) | ANAC |
| `/amministratori` | Sindaco, giunta e consiglio comunale in carica, con le liste di elezione e i documenti pubblicati in Amministrazione trasparente | Ministero dell'Interno; giunta e documenti verificati a mano sul sito del Comune |
| `/incarichi` | Incarichi di consulenza e collaborazione pubblicati dal Comune, con compensi e atti, e i totali comunicati alla banca dati nazionale | Amministrazione trasparente del Comune (salvata a mano); Funzione pubblica, PerlaPA |
| `/mappa` | I Comuni della regione colorati per nove indicatori, con il confronto con la città | DoveVannoINostriSoldi, da fonti ufficiali; confini ISTAT |
| `/appalti/operatori/<nome>` | Scheda di ogni operatore economico (non indicizzata dai motori di ricerca: fra gli operatori ci sono professionisti) | ANAC |
| `/personale` | Dipendenti del Comune 2010-2024 e costo del lavoro 2020 | RGS Conto annuale |
| `/redditi` | Redditi e IRPEF dichiarati dai caltagironesi | MEF Dipartimento Finanze |
| `/patrimonio` | Immobili pubblici in città | MEF censimento immobili 2023 |
| `/confronto` | Caltagirone e 13 Comuni siciliani simili, per abitante | SIOPE, MEF |
| `/fonti` | Fonti, licenze, limiti e regole del calcolatore | — |
| `/feedback` | Modulo «Scrivici»: errori, idee e domande dei visitatori, pubblicati come issue su GitHub | — |

## Avvio in locale

Serve Node.js 22.19 o successivo.

```bash
npm ci
npm run dev      # http://localhost:3000
npm test         # calcolatore, coerenza dei dati, segnali
npm run test:py  # funzioni degli estrattori Python (serve Python 3)
npm run build
npm start & npm run controlla:sito   # il sito costruito in Chromium: link, console, accessibilità, telefono
```

## Aggiornare i dati

Servono anche Python 3 e `pip install -r requirements.txt`. Su Windows gli script `npm run dati:*` chiamano `python3`: se non c'è, lanciare gli script con `python -I scripts/<nome>.py`.

| Comando | Cosa fa | Fonte |
| --- | --- | --- |
| `npm run dati:scarica` | Scarica solo i file necessari del repository originale (circa 200 MB) in `.cache/upstream` | DoveVannoINostriSoldi |
| `npm run dati:estrai` | Estrae le righe della città e dei Comuni di confronto; scopre da solo i nuovi anni | SIOPE, MEF, Italia Domani, ANAC, RGS, MIM |
| `npm run dati:voci` | Pagamenti per voce economica degli ultimi tre anni (circa 80 MB per anno) | SIOPE open data |
| `npm run dati:pagamenti` | Tempi di pagamento e debito commerciale | MEF-RGS, Piattaforma crediti commerciali |
| `npm run dati:entrate` | Incassi per voce (IMU, TARI, addizionale IRPEF, trasferimenti) | SIOPE open data |
| `npm run dati:rifiuti` | Raccolta differenziata e costi del servizio rifiuti | ISPRA, Catasto rifiuti |
| `npm run dati:rendiconti` | Quota incassata di IMU, TARI e multe e spesa per missione, dai rendiconti degli ultimi tre anni. Di ogni archivio annuale (350 MB) legge solo i due file che servono, e solo se sono cambiati | MEF-RGS, OpenBDAP |
| `npm run dati:mappa` | Sede legale delle imprese che vincono gli appalti, età della popolazione e pagina `/mappa` (indicatori e confini di tutti i Comuni della regione), dai file della mappa nazionale dei Comuni (circa 3 MB) | DoveVannoINostriSoldi, da ANAC, Consip e ISTAT |
| `npm run dati:coesione` | Progetti dei fondi di coesione localizzati in città | OpenCoesione (file della Sicilia) |
| `npm run dati:amministratori` | Amministratori in carica dall'Anagrafe del Ministero dell'Interno (file nazionale di circa 30 MB): tiene solo nome, carica, liste e date, non dati anagrafici | Ministero dell'Interno (DAIT) |
| `npm run dati:appalti` | Aggiunge agli appalti della base (copia completa ANAC di gennaio 2026) le aggiudicazioni dei file mensili ANAC; scarica solo i mesi nuovi (100-500 MB ciascuno) e salva le righe del Comune in `src/data/grezzi/anac-appalti.json`. Cerca oggetto e procedura dei CIG della base nei file annuali dei CIG (`cig-AAAA`, solo finché ne manca qualcuno), i CUP nel dataset `cup` (solo quando ANAC lo ripubblica) e, una volta l'anno, conta gli affidamenti diretti del Comune e dei Comuni di confronto per lo specchietto "Cosa non va" | ANAC open data (CC BY-SA 4.0) |
| `npm run dati:incarichi` | Legge l'elenco degli incarichi salvato dal sito del Comune (`src/data/comune/registro/incarichi-trasparenza.csv`) e conta, anno per anno, gli incarichi comunicati dal Comune alla banca dati Consulenti pubblici (solo i totali, con il codice `citta.perlapa`) | Comune, Amministrazione trasparente; Funzione pubblica (PerlaPA) |
| `npm run dati:aggiorna` | Tutti i precedenti, in ordine | |

Ogni file registra fonte ufficiale, licenza e provenienza (commit del repository originale oppure impronta SHA-256 del file scaricato) e viene riscritto solo se i dati cambiano.

Le aliquote del calcolatore sono in `src/lib/regole-fiscali.ts`, ognuna con il link alla fonte. Le tariffe TARI 2026 vengono dalla delibera di Consiglio n. 48 del 30/07/2026 (allegato B), pubblicata sul portale del Dipartimento delle Finanze tra gli "altri tributi comunali"; vanno aggiornate a mano ogni anno in `TARI_DOMESTICA` (con `null` il calcolatore non stima la TARI), insieme ad `ANNO_FISCALE`.

Alcuni file sono curati a mano dagli atti (`dissesto.json`, `corte-conti.json`) e hanno una data `curato.prossimoControllo`. Il primo di ogni mese il workflow **Promemoria** apre una issue quando: è agosto o dopo e `ANNO_FISCALE` è dell'anno prima; un file curato ha superato la data di controllo. Ogni promemoria si apre una volta sola (etichetta `promemoria:<chiave>`). Per provarlo in locale: `node scripts/promemoria.mjs --data 2027-08-01`.

Quando OpenCoesione, ISPRA, la Ragioneria, OpenBDAP o ANAC non rispondono, il workflow del lunedì tiene i dati precedenti e lo registra in `src/data/comune/registro/stato-fonti.json` (`scripts/stato-fonti.mjs`): la home, il riquadro "Fonte" e la pagina `/fonti` dicono da quando. Il file cambia solo quando una fonte smette o ricomincia di aggiornarsi.

La giunta della pagina `/amministratori` e i documenti di Amministrazione trasparente vengono da `src/data/comune/registro/amministratori-verifica.json`, compilato a mano: il sito del Comune non risponde ai server di GitHub e l'Anagrafe del Ministero resta indietro dopo i rimpasti. Va ricontrollato dopo ogni cambio in giunta e almeno una volta l'anno, quando escono le nuove dichiarazioni.

La pagina `/trasparenza` e i punti «Bilanci approvati molto dopo la scadenza» e «Sezioni di Amministrazione trasparente vuote o ferme» vengono da `src/data/comune/registro/trasparenza-verifica.json`, compilato a mano dallo stesso sito: per ogni sezione controllata lo stato, l'ultimo atto e il link; per ogni bilancio la scadenza e la delibera di approvazione. Il campo `prossimoControllo` fa aprire un promemoria quando scade.

Il punto «Molti debiti fuori bilancio» e la sezione `/comune#debiti-fuori-bilancio` vengono da `src/data/comune/registro/debiti-fuori-bilancio.json`, compilato a mano dalle delibere del Consiglio (ricerche «fuori bilancio» e «194» negli atti degli organi politici, dal 2023): numero, data, lettera dell'art. 194 TUEL, tipo e causa, senza nomi di persone; l'importo solo quando l'atto lo dice chiaramente.

Le sezioni `/comune#rendiconto`, `/comune#riscossione`, `/comune#partecipate` e `/comune#concessioni`, la tabella `/trasparenza#discordanze`, il riquadro `/personale#ultimo-anno` e i punti «a un passo dall'essere strutturalmente deficitario», «Nessun accertamento contro l'evasione», «La riscossione esterna è decisa ma non ancora affidata» e «La TARI non si paga con pagoPA» vengono da `src/data/comune/registro/rendiconto-verifica.json`, copiato a mano dagli allegati del rendiconto (relazione dei revisori, parametri di deficitarietà, equilibri), dal parere dei revisori sul bilancio di previsione e dagli atti di Giunta. La sezione `/incarichi#legali` e il punto sugli incarichi agli avvocati vengono da `src/data/comune/registro/incarichi-legali.json`: numero, data e tipo di causa di ogni incarico a un avvocato trovato negli atti degli organi politici, senza nomi.

Le sezioni `/appalti#proroga-<servizio>`, `/amministratori#indennita`, `/trasparenza#dissesto` e `/trasparenza#transazioni` e il punto sui servizi tirati avanti con proroghe vengono da `src/data/comune/registro/atti-verifica.json`, compilato a mano dal registro degli atti degli organi politici: proroghe di un servizio (con l'espressione per trovarne i CIG in ANAC), atti sulle indennità, conteggio degli atti che citano l'art. 250, comma 2 del TUEL e transazioni con il solo tipo di controparte. I punti sulle indennità e sull'energia elettrica confrontano due voci SIOPE del quinto livello con i Comuni di confronto: `scripts/estrai-siope-voci.py` le scrive in `vociConfronto` (elenco `VOCI_CONFRONTO`). I punti sui fondi di coesione in scadenza e sui vecchi cicli ancora aperti usano le regole di `src/lib/coesione.ts`. Le sezioni `/comune#sanzioni`, `/comune#entrate-sparite` e `/comune#voci-confrontate` e i punti su multe, entrate sparite e recupero dell'evasione usano `src/lib/controlli-entrate.ts`: `scripts/estrai-siope-entrate.py` scrive per ogni Comune le voci di `VOCI_CONFRONTO` (multe, canone unico, IMU e TARI dopo i controlli) in `vociConfronto`. Il punto sui tributi in calo guarda ai tributi propri, senza il fondo perequativo dello Stato.

Le regole sulle singole aggiudicazioni (`src/lib/controlli-appalti.ts`, sezione `/appalti#controlli`) non contano come affidamenti diretti le adesioni a convenzioni e accordi quadro (per esempio Consip): `scripts/estrai-appalti-anac.py` tiene il CIG «padre» (`cig_accordo_quadro`) e la modalità di realizzazione dei CIG, e lo stesso vale per la quota di affidamenti diretti confrontata con i Comuni simili. Lo stesso CUP conta come possibile frazionamento solo se gli oggetti degli affidamenti sono simili. Dalle aggiudicazioni dei file mensili lo script tiene anche criterio, offerte ammesse, imprese offerenti e ribasso, che servono al punto sulle gare con una sola offerta.

L'elenco degli incarichi (`src/data/comune/registro/incarichi-trasparenza.csv`) viene dallo stesso sito, per lo stesso motivo: dalla pagina [Consulenti e collaboratori](https://servizi.comune.caltagirone.ct.it/openweb/benefici/consulenti.php) si scarica «Elenco in formato aperto», si toglie la colonna del codice fiscale e si lancia `npm run dati:incarichi -- --salvato AAAA-MM-GG`. Il workflow del lunedì ricontrolla solo PerlaPA.

## Il modulo «Scrivici» (feedback)

La pagina `/feedback` raccoglie i commenti dei visitatori. Ogni messaggio diventa una issue **pubblica** nella repository indicata in `sito.repository` (`scripts/comune.config.json`), con l'etichetta `feedback`: il modulo non chiede nome né email e spegne le menzioni (`@nome`). Lo invia `src/app/api/feedback/route.ts`, con campo trappola, tempo minimo di compilazione e un limite di invii per indirizzo contro lo spam.

Per attivarlo su Vercel:

1. su GitHub crea un token *fine-grained* (Settings → Developer settings → Personal access tokens → Fine-grained tokens) limitato alla sola repository del sito, con il permesso **Issues: Read and write** e nient'altro;
2. su Vercel, in Settings → Environment Variables del progetto, aggiungi `FEEDBACK_GITHUB_TOKEN` con quel token (ambiente Production) e rifai il deploy.

Senza token il modulo resta visibile ma, all'invio, propone di aprire a mano la issue già compilata su GitHub.

## Il tuo Comune in 10 passi

Il sito funziona per qualsiasi Comune italiano: nome, abitanti e codici stanno solo in `scripts/comune.config.json`, e un test (`tests/nomi-comune.test.mjs`) fallisce se il nome del Comune compare scritto a mano nel codice di `src/`.

1. **Fai un fork** di questo repository e clonalo. Servono Node.js 22.19 o successivo e Python 3 (`pip install -r requirements.txt`).
2. **Scarica gli snapshot** del progetto originale: `npm run dati:scarica`.
3. **Genera la configurazione** dal codice ISTAT a 6 cifre del tuo Comune: `node scripts/nuovo-comune.mjs 085007 --scrivi` (senza `--scrivi` la stampa soltanto). Lo script ricava dagli snapshot nome, codice catastale, codice fiscale, codice IPA, provincia, regione e codice istituzione RGS, e propone 13 Comuni di confronto della stessa regione, con popolazione tra la metà e il doppio.
4. **Completa i campi `DA_COMPLETARE`**:
   - CAP e PEC dall'[Indice PA](https://www.indicepa.gov.it/), cercando il codice IPA;
   - `accessoCivicoUrl`: la pagina «Accesso civico» dell'Amministrazione trasparente del Comune;
   - `opencoesione.regione`: la sigla del file regionale di OpenCoesione (per esempio `SIC` per la Sicilia), da verificare insieme allo `slug` sulla pagina del territorio.
5. **Scegli come chiamare gli abitanti.** Lo script mette «abitanti di …» e «di …». Puoi usare il nome degli abitanti, con il suo articolo: `abitanti` («caltagironesi»), `abitante` («caltagironese»), `iAbitanti` («i caltagironesi»), `deiAbitanti` («dei caltagironesi», che dà il nome al sito).
6. **Rivedi i Comuni di confronto** con chi conosce la zona: contano più la somiglianza e la vicinanza che il solo numero di abitanti.
7. **Estrai i dati**: `npm run dati:aggiorna`, che riscarica anche gli snapshot per il nuovo Comune (su Windows lancia gli script Python con `python -I scripts/<nome>.py`). I file in `src/data/comune/` vengono riscritti per il nuovo Comune.
8. **Riscrivi i dati curati a mano.** `src/lib/regole-fiscali.ts` (aliquote, TARI e IMU dalle delibere del Comune), `dissesto.json` e `corte-conti.json` descrivono Caltagirone: vanno rifatti dagli atti del tuo Comune, con i loro test. Svuota anche i registri `novita.json` e `novita-sito.json` in `src/data/comune/registro/` (lascia `"voci": []`) e rifai `amministratori-verifica.json`, `trasparenza-verifica.json`, `debiti-fuori-bilancio.json`, `rendiconto-verifica.json`, `incarichi-legali.json` e `atti-verifica.json` (giunta e schede di Amministrazione trasparente, dal sito del tuo Comune). I test in `tests/segnali.test.mjs` fissano i punti critici trovati nei dati di Caltagirone: con i dati del nuovo Comune alcuni falliscono, e vanno riscritti con i suoi numeri.
9. **Rivedi i testi legati alla regione.** Le pagine spiegano che in Sicilia non c'è OpenCivitas e citano la Regione Siciliana e la sua Sezione della Corte dei conti. Per un Comune di una Regione a statuto ordinario si può aggiungere il confronto con il fabbisogno standard.
10. **Controlla e pubblica**: `npm test`, `npm run test:py`, `npm run build`, poi un progetto su Vercel collegato al fork. Se hai un dominio, mettilo in `sito.dominio` nella configurazione (senza `https://`): canonical, anteprime social, sitemap, robots e feed RSS lo useranno. Senza dominio (`null`) il sito usa l'indirizzo di produzione di Vercel. Il workflow del lunedì aggiorna i dati da solo. Per contare le visite attiva Web Analytics nella scheda Analytics del progetto Vercel: il sito carica lo script solo nelle build di Vercel, senza cookie e togliendo dall'indirizzo parametri e ancora (un link al calcolatore può contenere il reddito).

## Da fare

- Rivedere con chi conosce la città la lista dei Comuni di confronto in `scripts/comune.config.json`.

## Licenza

Codice sotto [GNU AGPL v3](LICENSE), come i progetti da cui deriva: chi pubblica una versione modificata deve renderne disponibile il codice. I dati restano soggetti alle licenze delle rispettive fonti (CC BY, IODL), indicate nella pagina `/fonti`.
