// Indirizzo pubblico del sito, per i link assoluti (anteprime social, sitemap, robots, feed RSS).
// Il dominio sta in scripts/comune.config.json (sito.dominio). Senza dominio, su Vercel si usa
// l'indirizzo di produzione del progetto. In sviluppo locale si usa localhost; NEXT_PUBLIC_SITE_URL
// forza sempre un altro indirizzo.
import config from "../../scripts/comune.config.json";

export const DOMINIO: string | null = config.sito.dominio;

/** Chi ha realizzato il sito e dove sta il codice: i credits a fondo pagina (null: non si mostrano). */
export const AUTORE: string | null = (config.sito as { autore?: string | null }).autore ?? null;
export const REPOSITORY: string | null = (config.sito as { repository?: string | null }).repository ?? null;

const produzione = DOMINIO ?? process.env.VERCEL_PROJECT_PRODUCTION_URL ?? null;

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.NODE_ENV === "production" && produzione ? `https://${produzione}` : "http://localhost:3000")
).replace(/\/$/, "");

/** Pagine statiche del sito, nell'ordine in cui compaiono nella sitemap. */
export const PAGINE = [
  "/",
  "/comune",
  "/cosa-non-va",
  "/pnrr",
  "/fondi-europei",
  "/appalti",
  "/incarichi",
  "/redditi",
  "/personale",
  "/patrimonio", "/rifiuti", "/amministratori", "/trasparenza",
  "/confronto",
  "/mappa",
  "/dati", "/novita",
  "/domande",
  "/fonti",
  "/cerca",
  "/feedback",
] as const;
