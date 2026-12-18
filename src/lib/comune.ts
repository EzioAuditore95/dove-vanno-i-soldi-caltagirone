// Il Comune scelto in scripts/comune.config.json, lo stesso usato dagli script
// di estrazione. Tutte le pagine prendono da qui nome, abitanti e codici: per un
// altro Comune basta cambiare la configurazione (vedi scripts/nuovo-comune.mjs).
import config from "../../scripts/comune.config.json";

export const CITTA = {
  nome: config.citta.nome,
  /** Gli abitanti al plurale, senza articolo («caltagironesi»). */
  abitanti: config.citta.abitanti,
  /** Un abitante («caltagironese»): «per ogni caltagironese». */
  abitante: config.citta.abitante,
  /** Con l'articolo determinativo («i caltagironesi», «gli acesi»). */
  iAbitanti: config.citta.iAbitanti,
  /** Con la preposizione articolata («dei caltagironesi», «degli acesi»). */
  deiAbitanti: config.citta.deiAbitanti,
  cap: config.citta.cap,
  istat: config.citta.istat,
  ipa: config.citta.ipa,
  codiceFiscale: config.citta.codiceFiscale,
  pec: config.citta.pec,
  accessoCivicoUrl: config.citta.accessoCivicoUrl,
  /** Sezione Consulenti e collaboratori di Amministrazione trasparente. */
  incarichiUrl: config.citta.incarichiUrl,
  regione: config.citta.regione.nome,
  provincia: config.citta.provincia.nome,
  confronto: config.confronto.length,
} as const;

/** Nome del sito: «Dove vanno i soldi dei caltagironesi». */
export const NOME_SITO = `Dove vanno i soldi ${CITTA.deiAbitanti}`;
