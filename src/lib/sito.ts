// Indirizzo pubblico del sito, per i link assoluti (anteprime social, sitemap, robots, feed RSS).
// Il dominio definitivo è fisso; in sviluppo locale si usa localhost e, volendo, si può
// forzare un altro indirizzo con NEXT_PUBLIC_SITE_URL.
export const DOMINIO = "dovevannoisoldideicalatini.it";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.NODE_ENV === "production" ? `https://${DOMINIO}` : "http://localhost:3000")
).replace(/\/$/, "");

/** Pagine statiche del sito, nell'ordine in cui compaiono nella sitemap. */
export const PAGINE = [
  "/",
  "/comune",
  "/cosa-non-va",
  "/pnrr",
  "/fondi-europei",
  "/appalti",
  "/redditi",
  "/personale",
  "/patrimonio", "/rifiuti",
  "/confronto",
  "/dati", "/novita",
  "/fonti",
] as const;
