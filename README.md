# Dove vanno i soldi dei calatini

Sito civico che spiega ai cittadini di Caltagirone, con dati pubblici ufficiali, **dove vanno i soldi che versano** e quali altri soldi pubblici girano intorno alla città.

È derivato da [Dove vanno i soldi degli stabiesi](https://github.com/salvy99/dove-vanno-i-soldi-degli-stabiesi) (Castellammare di Stabia), la versione cittadina di [DoveVannoINostriSoldi](https://github.com/Italian-Builders-Org/DoveVannoINostriSoldi): ne riprende le regole (ogni numero con fonte, periodo e limiti; un dato insolito non è un'accusa) e ne usa gli snapshot verificati delle fonti ufficiali. Non è un sito del Comune.

## Cosa cambia rispetto a Castellammare

- **Niente OpenCivitas.** Spesa storica e fabbisogno standard esistono solo per i Comuni delle Regioni a statuto ordinario: la Sicilia non c'è. Al loro posto lo "scontrino" usa i **pagamenti SIOPE per voce economica** (personale, beni e servizi, trasferimenti, interessi, mutui, investimenti), confrontati con la **mediana di 13 Comuni siciliani** di dimensione simile (`scripts/estrai-siope-voci.py`).
- **Il dissesto.** Caltagirone ha una gestione commissariale con un conto SIOPE separato: i suoi pagamenti sono mostrati a parte e diventano un punto di "Cosa non va".
- **Il Comune si sceglie in un solo file**, `scripts/comune.config.json` (codici ISTAT, catastale, fiscale, IPA, RGS, OpenCoesione e Comuni di confronto). Tutti gli script e il sito lo leggono.

## Cosa c'è

| Pagina | Contenuto | Fonte |
| --- | --- | --- |
| `/` | 1) Calcolatore: quanto versi a Stato, Regione e Comune · 2) Lo "scontrino" dei pagamenti del Comune per abitante · riquadro "Cosa non va" · 3) Porte su tutto il resto | MEF Finanze, SIOPE |
| `/cosa-non-va` | Punti critici (e positivi) ricavati dai dati con regole e soglie fisse (`src/lib/segnali.ts`), con la domanda da fare al Comune | Tutte le fonti |
| `/comune` | Incassi e pagamenti per titolo; pagamenti per voce economica rispetto ai Comuni simili; gestione commissariale; tempi di pagamento e debito scaduto | SIOPE, MEF-RGS (PCC) |
| `/fondi-europei` | Progetti dei fondi di coesione localizzati in città | OpenCoesione |
| `/pnrr` | Progetti PNRR localizzati in città | Italia Domani (ReGiS) |
| `/appalti` | Aggiudicazioni del Comune e operatori | ANAC |
| `/personale` | Dipendenti del Comune 2010-2024 e costo del lavoro 2020 | RGS Conto annuale |
| `/redditi` | Redditi e IRPEF dichiarati dai calatini | MEF Dipartimento Finanze |
| `/patrimonio` | Immobili pubblici in città | MEF censimento immobili 2023 |
| `/confronto` | Caltagirone e 13 Comuni siciliani simili, per abitante | SIOPE, MEF |
| `/fonti` | Fonti, licenze, limiti e regole del calcolatore | — |

## Avvio in locale

Serve Node.js 22.19 o successivo.

```bash
npm ci
npm run dev      # http://localhost:3000
npm test         # calcolatore, coerenza dei dati, segnali
npm run build
```

## Aggiornare i dati

Servono anche Python 3 e `pip install -r requirements.txt`. Su Windows gli script `npm run dati:*` chiamano `python3`: se non c'è, lanciare gli script con `python -I scripts/<nome>.py`.

| Comando | Cosa fa | Fonte |
| --- | --- | --- |
| `npm run dati:scarica` | Scarica solo i file necessari del repository originale (circa 200 MB) in `.cache/upstream` | DoveVannoINostriSoldi |
| `npm run dati:estrai` | Estrae le righe della città e dei Comuni di confronto; scopre da solo i nuovi anni | SIOPE, MEF, Italia Domani, ANAC, RGS, MIM |
| `npm run dati:voci` | Pagamenti per voce economica degli ultimi tre anni (circa 80 MB per anno) | SIOPE open data |
| `npm run dati:pagamenti` | Tempi di pagamento e debito commerciale | MEF-RGS, Piattaforma crediti commerciali |
| `npm run dati:coesione` | Progetti dei fondi di coesione localizzati in città | OpenCoesione (file della Sicilia) |
| `npm run dati:aggiorna` | Tutti i precedenti, in ordine | |

Ogni file registra fonte ufficiale, licenza e provenienza (commit del repository originale oppure impronta SHA-256 del file scaricato) e viene riscritto solo se i dati cambiano.

Le aliquote del calcolatore sono in `src/lib/regole-fiscali-2026.ts`, ognuna con il link alla fonte. **Le tariffe TARI di Caltagirone non sono pubblicate sul portale del Dipartimento delle Finanze**: finché non si inseriscono dalla delibera comunale (`TARI_DOMESTICA`), il calcolatore non stima la TARI.

## Da fare

- Tariffe TARI 2026 dalla delibera comunale, e verifica della TEFA della Città metropolitana di Catania.
- Spesa per missione e programma dai rendiconti OpenBDAP, quando il catalogo open data tornerà disponibile (a dicembre 2026 è in manutenzione straordinaria).
- Rivedere con chi conosce la città la lista dei Comuni di confronto in `scripts/comune.config.json`.

## Licenza

Codice sotto [GNU AGPL v3](LICENSE), come i progetti da cui deriva: chi pubblica una versione modificata deve renderne disponibile il codice. I dati restano soggetti alle licenze delle rispettive fonti (CC BY, IODL), indicate nella pagina `/fonti`.
