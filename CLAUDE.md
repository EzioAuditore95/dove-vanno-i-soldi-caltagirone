# Dove vanno i soldi dei caltagironesi

Sito civico (Next.js) che mostra ai cittadini di Caltagirone dove vanno i soldi pubblici, con dati ufficiali e fonti verificabili. Deriva da "Dove vanno i soldi degli stabiesi" (remote `upstream-castellammare`). Non è un sito del Comune. Leggi anche `AGENTS.md` e `README.md`.

## Lingua
Codice, nomi, commenti, commit e testi del sito sono in italiano. Rispondi in italiano.

## Regole del progetto
- Ogni numero mostrato ha fonte, periodo e limiti (componente `src/components/fonte.tsx`, pagina `/fonti`).
- Un dato insolito non è un'accusa: i segnali di "Cosa non va" nascono da regole e soglie fisse in `src/lib/segnali.ts`, con la domanda da fare al Comune.
- Il Comune si sceglie solo in `scripts/comune.config.json`: mai scrivere a mano nome o codici del Comune in `src/` (lo controlla `tests/nomi-comune.test.mjs`).
- I file in `src/data/comune/` sono generati dagli script, tranne quelli curati a mano dagli atti (`dissesto.json`, `corte-conti.json`, `registro/novita.json`, `registro/novita-sito.json`, `registro/amministratori-verifica.json`, `registro/trasparenza-verifica.json`, `registro/debiti-fuori-bilancio.json`, `registro/rendiconto-verifica.json`, `registro/incarichi-legali.json`, `registro/atti-verifica.json`, `registro/decreti-regione.json`, `registro/pnrr-stati.json`, `registro/previsioni-bilancio.json`, `registro/piano-rifiuti.json`, `registro/costi-discarica.json`, `registro/contributi.json`, `registro/incarichi-trasparenza.csv`). Non modificarli a mano: rilancia l'estrattore.
- Ogni modifica che i visitatori possono notare (pagina, sezione, funzione, correzione) va scritta in `registro/novita-sito.json`, nella stessa pull request. Se cambiano anche i dati o i punti critici, lancia `node scripts/registra-novita.mjs --da <commit di main>`: il workflow del lunedì vede solo i cambiamenti dei propri scaricamenti.
- Aliquote e tariffe del calcolatore sono in `src/lib/regole-fiscali.ts`, ognuna con il link alla fonte.
- Next.js 16.5: le API possono differire da quanto sai. Prima di scrivere codice Next leggi la guida in `node_modules/next/dist/docs/` (vedi `AGENTS.md`).

## Comandi
- `npm ci` installa le dipendenze (Node >= 22.19)
- `npm run dev` avvia il sito su http://localhost:3000
- `npm test` test Node (`tests/*.test.mjs`)
- `npm run test:py` test degli estrattori Python (`tests/python`); serve `pip install -r requirements.txt` (c'è un `.venv` locale)
- `npm run typecheck`, `npm run lint`, `npm run build`
- `npm run controlla:sito` con il sito avviato (`npm start`): pagine e link interni, errori in console, accessibilità (axe) e larghezza sul telefono, in Chromium
- `npm run dati:aggiorna` riscarica ed estrae tutti i dati (pesante: centinaia di MB). Su Windows, se `python3` non c'è: `python -I scripts/<nome>.py`.

Prima di proporre una modifica fai girare ciò che fa la CI (`.github/workflows/verifica.yml`): test, test:py, typecheck, lint, build, controlla:sito.

## Struttura
- `src/app/` pagine (comune, trasferimenti, appalti, pnrr, fondi-europei, personale, redditi, patrimonio, scuole, rifiuti, confronto, mappa, cosa-non-va, domande, novita, fonti, dati)
- `src/components/` componenti; `src/lib/` logica (calcolatore, segnali, dati, conti, faq, novita)
- `docs/` guide per chi mantiene il sito: dati e file curati a mano, nuovo Comune, modulo «Scrivici»
- `scripts/` estrattori (Python e Node) e `comune.config.json`
- `.github/workflows/` aggiorna-dati (ogni lunedì), verifica (CI), promemoria (primo del mese)

## Git
- Fine riga sempre LF (`.gitattributes`), anche su Windows.
- Si lavora su branch e si unisce in `main` con pull request. Deploy automatico su Vercel.
