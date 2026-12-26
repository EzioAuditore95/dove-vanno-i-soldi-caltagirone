# Il modulo «Scrivici»

La pagina `/feedback` raccoglie i commenti dei visitatori. Ogni messaggio diventa una issue **pubblica** nella repository indicata in `sito.repository` (`scripts/comune.config.json`), con l'etichetta `feedback`: il modulo non chiede nome né email e spegne le menzioni (`@nome`). Lo invia `src/app/api/feedback/route.ts`, con campo trappola, tempo minimo di compilazione e un limite di invii per indirizzo contro lo spam.

Per attivarlo su Vercel:

1. su GitHub crea un token *fine-grained* (Settings → Developer settings → Personal access tokens → Fine-grained tokens) limitato alla sola repository del sito, con il permesso **Issues: Read and write** e nient'altro;
2. su Vercel, in Settings → Environment Variables del progetto, aggiungi `FEEDBACK_GITHUB_TOKEN` con quel token (ambiente Production) e rifai il deploy.

Senza token il modulo resta visibile ma, all'invio, propone di aprire a mano la issue già compilata su GitHub.
