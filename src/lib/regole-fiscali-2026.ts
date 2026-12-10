// Regole fiscali 2026 usate dal calcolatore. Ogni valore ha la sua fonte
// ufficiale: aggiornarle ogni anno quando escono le nuove delibere.

export type Scaglione = { fino: number | null; aliquota: number };

export const ANNO_FISCALE = 2026;

export const IRPEF_SCAGLIONI: Scaglione[] = [
  { fino: 28000, aliquota: 0.23 },
  { fino: 50000, aliquota: 0.33 },
  { fino: null, aliquota: 0.43 },
];

// Regione Siciliana 2026: aliquota unica 1,23% (dati MEF, pubblicati il 29/01/2026).
export const ADDIZIONALE_REGIONALE_SCAGLIONI: Scaglione[] = [{ fino: null, aliquota: 0.0123 }];
export const ADDIZIONALE_REGIONALE_DESCRIZIONE = "Aliquota unica 1,23%";

// Caltagirone: aliquota unica 0,8%, senza soglia di esenzione (delibera n. 29 del
// 13/07/2022, confermata per il 2024 e il 2025; per il 2026 il portale del MEF non
// riporta ancora una nuova delibera, quindi resta in vigore quella precedente).
export const ADDIZIONALE_COMUNALE = { aliquota: 0.008, esenzioneFino: 0 };
export const ADDIZIONALE_COMUNALE_DESCRIZIONE = "Aliquota unica 0,8%, senza soglia di esenzione";

// TARI 2026 utenze domestiche: quota fissa in €/m² e quota variabile in € all'anno
// per numero di occupanti. Le tariffe di Caltagirone non sono pubblicate sul portale
// del Dipartimento delle Finanze: finché non si inseriscono dalla delibera comunale
// il calcolatore non stima la TARI (null = non disponibile).
export const TARI_DOMESTICA: Record<number, { fissaMq: number; variabile: number }> | null = null;
/** Tributo provinciale (TEFA) della Città metropolitana di Catania, sull'importo TARI: misura ordinaria del 5%, da verificare con le tariffe TARI. */
export const TEFA = 0.05;
/** Componenti perequative ARERA UR1 + UR2 + UR3, in € all'anno per utenza. */
export const COMPONENTI_ARERA = 0.1 + 1.5 + 6;

// IMU: prospetto aliquote MEF n. 231 (delibera di Consiglio n. 4 del 20/02/2025).
// Per il 2026 il Comune non ha pubblicato un nuovo prospetto: per legge
// (art. 1, comma 767, L. 160/2019) si applicano le aliquote dell'anno precedente.
export const IMU = {
  moltiplicatoreAbitazioni: 160, // categorie A (tranne A/10), C/2, C/6, C/7
  rivalutazioneRendita: 0.05,
  altriFabbricati: 0.0106, // seconde case e altri fabbricati abitativi
  principaleLusso: 0.006, // abitazione principale A/1, A/8, A/9
  detrazionePrincipale: 200, // art. 1, comma 749, L. 160/2019
  riduzioneComodato: 0.5, // base imponibile ridotta del 50% (art. 1, comma 747, L. 160/2019)
};

const FINANZE = "https://www1.finanze.gov.it/finanze2/dipartimentopolitichefiscali/fiscalitalocale";

export const FONTI_FISCALI = [
  {
    voce: "IRPEF nazionale: scaglioni 23% / 33% / 43%",
    riferimento: "Art. 11 TUIR, come modificato dalla Legge di Bilancio 2026 (L. 30 dicembre 2025, n. 199)",
    url: "https://www.agenziaentrate.gov.it/portale/imposta-sul-reddito-delle-persone-fisiche-irpef-/aliquote-e-calcolo-dell-irpef",
  },
  {
    voce: "Detrazioni per lavoro dipendente, pensione e lavoro autonomo",
    riferimento: "Art. 13 TUIR",
    url: "https://www.agenziaentrate.gov.it/portale/imposta-sul-reddito-delle-persone-fisiche-irpef-/aliquote-e-calcolo-dell-irpef",
  },
  {
    voce: "Ulteriore detrazione per i lavoratori dipendenti tra 20.000 e 40.000 €",
    riferimento: "Art. 1, commi 4-9, Legge 30 dicembre 2024, n. 207",
    url: "https://www.gazzettaufficiale.it/eli/id/2024/12/31/24G00229/sg",
  },
  {
    voce: "Addizionale regionale Sicilia 2026: aliquota unica 1,23%",
    riferimento: "MEF · Dipartimento delle Finanze, aliquote applicabili (D.Lgs. 446/1997 art. 50; L.R. 12/2007 e successive)",
    url: `${FINANZE}/addregirpef/addregirpef.php?reg=16`,
  },
  {
    voce: "Addizionale comunale Caltagirone: 0,8% aliquota unica",
    riferimento: "MEF · Dipartimento delle Finanze, delibera n. 29 del 13/07/2022 (confermata per il 2025)",
    url: `${FINANZE}/nuova_addcomirpef/risultato.htm?lista=1&r=1&pagina=sicilia.htm&pr=CT&cc=B428`,
  },
  {
    voce: "TARI 2026 utenze domestiche: non ancora inserita",
    riferimento: "Le tariffe non sono pubblicate sul portale del Dipartimento delle Finanze: vanno prese dalla delibera comunale",
    url: `${FINANZE}/nuova_at/risultato.htm?lista=1&r=1&pagina=sicilia.htm&pr=CT&cc=B428`,
  },
  {
    voce: "IMU: 1,06% seconde case e altri fabbricati, 0,6% abitazione principale di lusso con detrazione di 200 €",
    riferimento: "Prospetto aliquote MEF n. 231, delibera di Consiglio n. 4 del 20/02/2025 (valido anche per il 2026, art. 1 c. 767 L. 160/2019)",
    url: `${FINANZE}/nuova_imu/download_lib.php?key=0900f2308078d970&nome=231_DIMUNIC-15ct25b428d.pdf`,
  },
] as const;
