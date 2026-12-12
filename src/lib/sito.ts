// Indirizzo pubblico del sito, per i link assoluti (anteprime social, sitemap, robots).
// Su Vercel arriva da solo; altrimenti si imposta NEXT_PUBLIC_SITE_URL.
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")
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
