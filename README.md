# Dove vanno i soldi dei caltagironesi

[![Verifica](https://github.com/EzioAuditore95/dove-vanno-i-soldi-caltagirone/actions/workflows/verifica.yml/badge.svg?branch=main)](https://github.com/EzioAuditore95/dove-vanno-i-soldi-caltagirone/actions/workflows/verifica.yml)
[![Licenza: AGPL v3](https://img.shields.io/badge/licenza-AGPL%20v3-a30b08)](LICENSE)

Un sito civico che mostra ai cittadini di Caltagirone dove vanno i soldi pubblici: quelli che versano, quelli che il Comune incassa e spende, e quelli che arrivano in città da fuori. Tutto da dati ufficiali, ognuno con la sua fonte.

**➜ [dovevannoisoldideicaltagironesi.it](https://dovevannoisoldideicaltagironesi.it)**

[![La pagina iniziale del sito, con il titolo «Dove vanno i soldi che versi?»](docs/immagini/home.png)](https://dovevannoisoldideicaltagironesi.it)

> [!NOTE]
> È un progetto indipendente: **non è il sito del Comune di Caltagirone** e non è collegato all'amministrazione.

## Cosa ci trovi

**Le tue tasse**
- [Calcolatore](https://dovevannoisoldideicaltagironesi.it/): una stima di quanto versi a Stato, Regione e Comune, e lo «scontrino» di come il Comune spende, per abitante.

**Il Comune**
- [Cosa non va](https://dovevannoisoldideicaltagironesi.it/cosa-non-va): i punti critici, e quelli positivi, che emergono dai dati, con la domanda da fare a chi amministra.
- [Conti del Comune](https://dovevannoisoldideicaltagironesi.it/comune): incassi, pagamenti, dissesto, debiti e tempi di pagamento.
- [Appalti](https://dovevannoisoldideicaltagironesi.it/appalti): chi li vince, con quale procedura e per quanto.
- [Amministratori](https://dovevannoisoldideicaltagironesi.it/amministratori), [personale](https://dovevannoisoldideicaltagironesi.it/personale) e [incarichi](https://dovevannoisoldideicaltagironesi.it/incarichi).
- [Amministrazione trasparente](https://dovevannoisoldideicaltagironesi.it/trasparenza): le sezioni obbligatorie vuote o ferme.

**I soldi da fuori**
- [PNRR](https://dovevannoisoldideicaltagironesi.it/pnrr) e [fondi europei](https://dovevannoisoldideicaltagironesi.it/fondi-europei): i progetti in città.

**La città**
- [Redditi](https://dovevannoisoldideicaltagironesi.it/redditi), [immobili pubblici](https://dovevannoisoldideicaltagironesi.it/patrimonio) e [rifiuti](https://dovevannoisoldideicaltagironesi.it/rifiuti).
- [Confronto](https://dovevannoisoldideicaltagironesi.it/confronto) con 13 Comuni siciliani simili e [mappa](https://dovevannoisoldideicaltagironesi.it/mappa) di tutti i Comuni della Sicilia.

**Per orientarti**
- [Domande frequenti](https://dovevannoisoldideicaltagironesi.it/domande), [cosa è cambiato](https://dovevannoisoldideicaltagironesi.it/novita) e [ricerca](https://dovevannoisoldideicaltagironesi.it/cerca) in tutto il sito.

## Da dove vengono i dati

Da fonti pubbliche ufficiali: SIOPE, Ministero dell'Economia, Ragioneria dello Stato, ANAC, Italia Domani, OpenCoesione, ISPRA, ISTAT, Ministero dell'Interno e gli atti pubblicati dal Comune. L'elenco completo, con periodo, licenza e limiti di ciascuna, è nella pagina [Fonti](https://dovevannoisoldideicaltagironesi.it/fonti).

Le regole che seguiamo:

- **Ogni numero ha fonte, periodo e limiti.**
- **Un dato insolito non è un'accusa.** I punti di «Cosa non va» nascono da regole e soglie fisse, scritte in [`src/lib/segnali.ts`](src/lib/segnali.ts): dicono dove guardare, non che ci sia un illecito.
- **I dati si ricontrollano ogni lunedì**, in automatico. Se una fonte non risponde restano i dati precedenti, e il sito lo dice.
- **Alcune informazioni sono raccolte a mano** dagli atti, quando non esistono come dati aperti: [quali e come](docs/dati.md#file-curati-a-mano).

Vuoi rifare i conti? [Scarica i dati](https://dovevannoisoldideicaltagironesi.it/dati) in JSON e CSV.

## Segnalare un errore o contribuire

- **Hai trovato un errore o hai un'idea?** Usa il modulo [Scrivici](https://dovevannoisoldideicaltagironesi.it/feedback), senza bisogno di un account, oppure [apri una issue](https://github.com/EzioAuditore95/dove-vanno-i-soldi-caltagirone/issues). In entrambi i casi il messaggio è pubblico: non scrivere dati personali. Se segnali un numero sbagliato, aggiungi il link alla fonte.
- **Vuoi modificare il codice?** Fai un fork, lavora su un branch e apri una pull request verso `main`. Codice, commenti e testi sono in italiano.
- **Conosci bene la zona?** Aiutaci a rivedere i [Comuni di confronto](scripts/comune.config.json).

## Avviare il sito in locale

Serve [Node.js](https://nodejs.org) 22.19 o successivo. I dati sono già nella repository: non c'è altro da scaricare o configurare.

```bash
git clone https://github.com/EzioAuditore95/dove-vanno-i-soldi-caltagirone.git
cd dove-vanno-i-soldi-caltagirone
npm ci
npm run dev
```

Il sito è su <http://localhost:3000>.

Prima di aprire una pull request, lancia gli stessi controlli della CI:

```bash
npm test                          # calcolatore, dati, segnali
pip install -r requirements.txt   # una volta sola, serve Python 3
npm run test:py                   # estrattori Python
npm run typecheck
npm run lint
npm run build
npx playwright install chromium   # una volta sola
npm start                         # poi, in un altro terminale:
npm run controlla:sito            # link, console, accessibilità, telefono
```

### Com'è fatto

Next.js, React e TypeScript per il sito; Python e Node.js per gli script che estraggono i dati.

| Cartella | Contenuto |
| --- | --- |
| `src/app/` | Le pagine |
| `src/components/`, `src/lib/` | Componenti e logica (calcolatore, segnali, conti) |
| `src/data/comune/` | I dati mostrati dal sito, quasi tutti generati dagli script |
| `scripts/` | Gli estrattori e la configurazione del Comune |
| `tests/` | I test |
| `docs/` | Le guide per chi mantiene il sito |

### Guide

- [Aggiornare i dati](docs/dati.md): comandi, fonti, file curati a mano
- [Il modulo «Scrivici»](docs/feedback.md): come funziona e come si attiva

## Rifarlo per il tuo Comune

Il codice si può adattare a qualsiasi Comune italiano: nome e codici stanno in un solo file. Gli script estraggono i dati nazionali; aliquote, atti e alcuni testi vanno rivisti a mano. Segui [Il tuo Comune in 10 passi](docs/nuovo-comune.md).

## Da dove nasce

Deriva da [Dove vanno i soldi degli stabiesi](https://github.com/salvy99/dove-vanno-i-soldi-degli-stabiesi) (Castellammare di Stabia), versione cittadina di [DoveVannoINostriSoldi](https://github.com/Italian-Builders-Org/DoveVannoINostriSoldi), di cui riprende le regole e usa una parte dei dati già estratti dalle fonti ufficiali.

La differenza principale: in Sicilia, Regione a statuto speciale, i dati di OpenCivitas su spesa storica e fabbisogno standard non ci sono. Al loro posto il sito usa i pagamenti SIOPE, confrontati con la mediana dei 13 Comuni simili. I pagamenti della gestione commissariale del dissesto sono mostrati a parte.

## Licenza

Il codice è sotto [GNU AGPL v3](LICENSE), come i progetti da cui deriva: chi pubblica una versione modificata deve renderne disponibile il codice. I dati restano soggetti alle licenze delle rispettive fonti, indicate nella pagina [Fonti](https://dovevannoisoldideicaltagironesi.it/fonti).
