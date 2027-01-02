# Dati: come si aggiornano e da dove vengono

Questa guida è per chi mantiene il sito. I dati si aggiornano da soli ogni lunedì con il workflow [Aggiorna dati](../.github/workflows/aggiorna-dati.yml); qui trovi come rifarlo a mano e quali file vanno invece compilati leggendo gli atti.

- [Comandi](#comandi)
- [Provenienza e fonti ferme](#provenienza-e-fonti-ferme)
- [Aliquote e tariffe del calcolatore](#aliquote-e-tariffe-del-calcolatore)
- [File curati a mano](#file-curati-a-mano)
- [Regole sugli appalti](#regole-sugli-appalti)

## Comandi

Servono anche Python 3 e `pip install -r requirements.txt`. Su Windows gli script `npm run dati:*` chiamano `python3`: se non c'è, lanciare gli script con `python -I scripts/<nome>.py`.

| Comando | Cosa fa | Fonte |
| --- | --- | --- |
| `npm run dati:scarica` | Scarica solo i file necessari del repository originale (circa 200 MB) in `.cache/upstream` | DoveVannoINostriSoldi |
| `npm run dati:estrai` | Estrae le righe della città e dei Comuni di confronto; scopre da solo i nuovi anni | SIOPE, MEF, Italia Domani, ANAC, RGS, MIM |
| `npm run dati:voci` | Pagamenti per voce economica degli ultimi tre anni (circa 80 MB per anno) | SIOPE open data |
| `npm run dati:pagamenti` | Tempi di pagamento e debito commerciale | MEF-RGS, Piattaforma crediti commerciali |
| `npm run dati:entrate` | Incassi per voce (IMU, TARI, addizionale IRPEF, trasferimenti) | SIOPE open data |
| `npm run dati:rifiuti` | Raccolta differenziata e costi del servizio rifiuti | ISPRA, Catasto rifiuti |
| `npm run dati:differenziata` | Raccolta differenziata mese per mese, ultimo anno e quello prima. Solo se in `comune.config.json` c'è `citta.rifiutiMensili`; legge il formato della SRR Kalat Ambiente. I link dei mesi si prendono dall'indice, perché un indirizzo sbagliato rimanda al mese di un altro anno | Società d'ambito dei rifiuti (SRR) |
| `npm run dati:scuole` | Edifici delle scuole statali: certificati di agibilità e prevenzione incendi, età, e il conto nei Comuni di confronto (circa 15 MB, prende da solo l'anno più recente). Il file non dice il proprietario: la competenza si ricava dal tipo di scuola | Ministero dell'Istruzione, edilizia scolastica |
| `npm run dati:rendiconti` | Quota incassata di IMU, TARI e multe e spesa per missione, dai rendiconti degli ultimi tre anni. Di ogni archivio annuale (350 MB) legge solo i due file che servono, e solo se sono cambiati | MEF-RGS, OpenBDAP |
| `npm run dati:trasferimenti` | Soldi assegnati e versati dallo Stato (dal 2023, con il totale dei Comuni di confronto) e proventi delle multe stradali dichiarati dal Comune, letti dai PDF delle relazioni | Ministero dell'Interno, finanza locale |
| `npm run dati:mappa` | Sede legale delle imprese che vincono gli appalti, età della popolazione e pagina `/mappa` (indicatori e confini di tutti i Comuni della regione), dai file della mappa nazionale dei Comuni (circa 3 MB) | DoveVannoINostriSoldi, da ANAC, Consip e ISTAT |
| `npm run dati:coesione` | Progetti dei fondi di coesione localizzati in città | OpenCoesione (file della Sicilia) |
| `npm run dati:amministratori` | Amministratori in carica dall'Anagrafe del Ministero dell'Interno (file nazionale di circa 30 MB): tiene solo nome, carica, liste e date, non dati anagrafici | Ministero dell'Interno (DAIT) |
| `npm run dati:appalti` | Aggiunge agli appalti della base (copia completa ANAC di gennaio 2026) le aggiudicazioni dei file mensili ANAC; scarica solo i mesi nuovi (100-500 MB ciascuno) e salva le righe del Comune in `src/data/grezzi/anac-appalti.json`. Cerca oggetto e procedura dei CIG della base nei file annuali dei CIG (`cig-AAAA`, solo finché ne manca qualcuno), i CUP nel dataset `cup` (solo quando ANAC lo ripubblica) e, una volta l'anno, conta gli affidamenti diretti del Comune e dei Comuni di confronto per lo specchietto "Cosa non va" | ANAC open data (CC BY-SA 4.0) |
| `npm run dati:incarichi` | Legge l'elenco degli incarichi salvato dal sito del Comune (`src/data/comune/registro/incarichi-trasparenza.csv`) e conta, anno per anno, gli incarichi comunicati dal Comune alla banca dati Consulenti pubblici (solo i totali, con il codice `citta.perlapa`) | Comune, Amministrazione trasparente; Funzione pubblica (PerlaPA) |
| `npm run dati:aggiorna` | Tutti i precedenti, in ordine | |

## Provenienza e fonti ferme

Ogni file registra fonte ufficiale, licenza e provenienza (commit del repository originale oppure impronta SHA-256 del file scaricato) e viene riscritto solo se i dati cambiano.

Quando OpenCoesione, ISPRA, la società d'ambito dei rifiuti, la Ragioneria, il Ministero dell'Interno, OpenBDAP, il Ministero dell'Istruzione o ANAC non rispondono, il workflow del lunedì tiene i dati precedenti e lo registra in `src/data/comune/registro/stato-fonti.json` (`scripts/stato-fonti.mjs`): la home, il riquadro "Fonte" e la pagina `/fonti` dicono da quando. Il file cambia solo quando una fonte smette o ricomincia di aggiornarsi.

## Aliquote e tariffe del calcolatore

Le aliquote del calcolatore sono in `src/lib/regole-fiscali.ts`, ognuna con il link alla fonte. Le tariffe TARI 2026 vengono dalla delibera di Consiglio n. 48 del 30/07/2026 (allegato B), pubblicata sul portale del Dipartimento delle Finanze tra gli "altri tributi comunali"; vanno aggiornate a mano ogni anno in `TARI_DOMESTICA` (con `null` il calcolatore non stima la TARI), insieme ad `ANNO_FISCALE`.

## File curati a mano

I file in `src/data/comune/` sono generati dagli script e non si modificano a mano: si rilancia l'estrattore. Fanno eccezione quelli descritti qui sotto e i registri delle novità (`registro/novita.json` e `registro/novita-sito.json`).

Alcuni file sono curati a mano dagli atti (`dissesto.json`, `corte-conti.json`) e hanno una data `curato.prossimoControllo`. Il primo di ogni mese il workflow **Promemoria** apre una issue quando: è agosto o dopo e `ANNO_FISCALE` è dell'anno prima; un file curato ha superato la data di controllo. Ogni promemoria si apre una volta sola (etichetta `promemoria:<chiave>`). Per provarlo in locale: `node scripts/promemoria.mjs --data 2027-08-01`.

### Giunta e documenti degli amministratori

La giunta della pagina `/amministratori` e i documenti di Amministrazione trasparente vengono da `src/data/comune/registro/amministratori-verifica.json`, compilato a mano: il sito del Comune non risponde ai server di GitHub e l'Anagrafe del Ministero resta indietro dopo i rimpasti. Va ricontrollato dopo ogni cambio in giunta e almeno una volta l'anno, quando escono le nuove dichiarazioni.

### Amministrazione trasparente e bilanci

La pagina `/trasparenza` e i punti «Bilanci approvati molto dopo la scadenza» e «Sezioni di Amministrazione trasparente vuote o ferme» vengono da `src/data/comune/registro/trasparenza-verifica.json`, compilato a mano dallo stesso sito: per ogni sezione controllata lo stato, l'ultimo atto e il link; per ogni bilancio la scadenza e la delibera di approvazione. Il campo `prossimoControllo` fa aprire un promemoria quando scade.

### Debiti fuori bilancio

Il punto «Molti debiti fuori bilancio» e la sezione `/comune#debiti-fuori-bilancio` vengono da `src/data/comune/registro/debiti-fuori-bilancio.json`, compilato a mano dalle delibere del Consiglio (ricerche «fuori bilancio» e «194» negli atti degli organi politici, dal 2023): numero, data, lettera dell'art. 194 TUEL, tipo e causa, senza nomi di persone; l'importo solo quando l'atto lo dice chiaramente.

### Rendiconto e incarichi legali

Le sezioni `/comune#rendiconto`, `/comune#riscossione`, `/comune#partecipate` e `/comune#concessioni`, la tabella `/trasparenza#discordanze`, il riquadro `/personale#ultimo-anno` e i punti «a un passo dall'essere strutturalmente deficitario», «Nessun accertamento contro l'evasione», «La riscossione esterna è decisa ma non ancora affidata» e «La TARI non si paga con pagoPA» vengono da `src/data/comune/registro/rendiconto-verifica.json`, copiato a mano dagli allegati del rendiconto (relazione dei revisori, parametri di deficitarietà, equilibri), dal parere dei revisori sul bilancio di previsione e dagli atti di Giunta. La sezione `/incarichi#legali` e il punto sugli incarichi agli avvocati vengono da `src/data/comune/registro/incarichi-legali.json`: numero, data e tipo di causa di ogni incarico a un avvocato trovato negli atti degli organi politici, senza nomi.

### Proroghe, indennità, dissesto e transazioni

Le sezioni `/appalti#proroga-<servizio>`, `/amministratori#indennita`, `/trasparenza#dissesto` e `/trasparenza#transazioni` e il punto sui servizi tirati avanti con proroghe vengono da `src/data/comune/registro/atti-verifica.json`, compilato a mano dal registro degli atti degli organi politici: proroghe di un servizio (con l'espressione per trovarne i CIG in ANAC), atti sulle indennità, conteggio degli atti che citano l'art. 250, comma 2 del TUEL e transazioni con il solo tipo di controparte. I punti sulle indennità e sull'energia elettrica confrontano due voci SIOPE del quinto livello con i Comuni di confronto: `scripts/estrai-siope-voci.py` le scrive in `vociConfronto` (elenco `VOCI_CONFRONTO`). I punti sui fondi di coesione in scadenza e sui vecchi cicli ancora aperti usano le regole di `src/lib/coesione.ts`. Le sezioni `/comune#sanzioni`, `/comune#entrate-sparite` e `/comune#voci-confrontate` e i punti su multe, entrate sparite e recupero dell'evasione usano `src/lib/controlli-entrate.ts`: `scripts/estrai-siope-entrate.py` scrive per ogni Comune le voci di `VOCI_CONFRONTO` (multe, canone unico, IMU e TARI dopo i controlli) in `vociConfronto`, e in `vociMesi` i totali mensili della voce generica delle sanzioni. Il punto sui tributi in calo guarda ai tributi propri, senza il fondo perequativo dello Stato.

### Bilancio, lavori e assunzioni previsti

La sezione `/comune#programma` viene da `src/data/comune/registro/previsioni-bilancio.json`, compilato a mano dagli schemi di bilancio e di DUP approvati dalla Giunta (registro degli atti degli organi politici). Quando il Consiglio vota, metti la data in `approvatoConsiglio`, ricontrolla gli importi sul testo approvato e aggiungi il bilancio in `trasparenza-verifica.json`. L'allegato del DUP sulle alienazioni contiene nomi di privati: non va riportato.

### Canone dell'illuminazione nella voce dell'energia

La sezione `/comune#contributi` viene da `src/data/comune/registro/contributi.json`, compilato a mano dalle schede di Amministrazione trasparente (Sovvenzioni, contributi, sussidi). L'elenco contiene nomi di persone aiutate dai servizi sociali: **non vanno mai riportati**, nemmeno nei commit. Si scrivono i nomi solo di associazioni, parrocchie e cooperative; per tutto il resto il totale del gruppo.

L'avvertenza in `/comune#energia` e nel punto «energia-elettrica» viene da `energia` in `src/data/comune/registro/atti-verifica.json`: il canone del concessionario, letto nelle determine. Resta da controllare mese per mese in `SIOPE_USCITE` quante rate sono nella voce 1.03.02.05.004. Senza quel campo l'avvertenza non compare.

### Decreti della Regione

In `/pnrr` lo stato dei progetti del Comune viene da `src/data/comune/registro/pnrr-stati.json`, compilato a mano dal file `PNRR_Progetti.csv` di Italia Domani quando è più recente dell'estrazione di `pnrr.json` (`src/lib/pnrr.ts`): appena `pnrr.json` ha una data uguale o successiva, il registro viene ignorato. I pagamenti del dissesto degli ultimi anni vengono da `voci.json` (`src/lib/dissesto.ts`), gli altri da `dissesto.json`.

La sezione `/trasferimenti#regione` viene da `src/data/comune/registro/decreti-regione.json`, compilato a mano dai decreti del Dipartimento regionale delle autonomie locali in cui compare il Comune: importo, a che cosa serve, se il pagamento è stato disposto, link al PDF. L'elenco dei decreti è su [regione.sicilia.it](https://www.regione.sicilia.it/istituzioni/servizi-informativi/decreti-e-direttive); alcuni PDF non hanno testo leggibile e vanno guardati. Il campo `prossimoControllo` fa aprire un promemoria quando scade.

### Piano dei costi dei rifiuti

La sezione `/rifiuti#piano-costi` viene da `src/data/comune/registro/piano-rifiuti.json`, compilato a mano dalla delibera con cui il Consiglio approva ogni anno le tariffe TARI e dalla relazione allegata (tabella «Limite alla crescita annuale delle entrate tariffarie», righe `Ta` e `Ta-1`). Gli atti sono sul portale del Dipartimento delle Finanze, tra gli "altri tributi comunali", insieme alle tariffe del calcolatore: vanno aggiornati insieme.

### Costo della discarica e premi regionali

Le sezioni `/rifiuti#costo-discarica` e `/rifiuti#premi-regione` vengono da `src/data/comune/registro/costi-discarica.json`, compilato a mano. Le tariffe e gli importi (in centesimi, IVA inclusa) vengono dalle determine dei dirigenti, in Amministrazione trasparente: [Provvedimenti dirigenti](https://servizi.comune.caltagirone.ct.it/openweb/pratiche/registri.php?sezione=provvDirigenti), cercando il nome del gestore dell'impianto. Le tonnellate non sono negli atti: le calcola `src/lib/costi-discarica.ts` dividendo la fattura senza IVA per la tariffa, e un test le confronta con l'indifferenziato di `differenziata.json`. I premi vengono dai decreti della Regione. Il campo `prossimoControllo` fa aprire un promemoria quando scade.

### Incarichi di consulenza

L'elenco degli incarichi (`src/data/comune/registro/incarichi-trasparenza.csv`) viene dallo stesso sito, per lo stesso motivo: dalla pagina [Consulenti e collaboratori](https://servizi.comune.caltagirone.ct.it/openweb/benefici/consulenti.php) si scarica «Elenco in formato aperto», si toglie la colonna del codice fiscale e si lancia `npm run dati:incarichi -- --salvato AAAA-MM-GG`. Il workflow del lunedì ricontrolla solo PerlaPA.

## Regole sugli appalti

Le regole sulle singole aggiudicazioni (`src/lib/controlli-appalti.ts`, sezione `/appalti#controlli`) non contano come affidamenti diretti le adesioni a convenzioni e accordi quadro (per esempio Consip): `scripts/estrai-appalti-anac.py` tiene il CIG «padre» (`cig_accordo_quadro`) e la modalità di realizzazione dei CIG, e lo stesso vale per la quota di affidamenti diretti confrontata con i Comuni simili. Lo stesso CUP conta come possibile frazionamento solo se gli oggetti degli affidamenti sono simili. Dalle aggiudicazioni dei file mensili lo script tiene anche criterio, offerte ammesse, imprese offerenti e ribasso, che servono al punto sulle gare con una sola offerta.
