// Accesso tipizzato ai dati estratti (src/data/comune) e alcuni valori
// derivati usati da più pagine. Tutti i calcoli restano qui, non nei componenti.

import appaltiJson from "@/data/comune/appalti.json";
import irpefJson from "@/data/comune/irpef.json";
import coesioneJson from "@/data/comune/opencoesione.json";
import dissestoJson from "@/data/comune/dissesto.json";
import corteContiJson from "@/data/comune/corte-conti.json";
import entrateJson from "@/data/comune/entrate.json";
import pagamentiJson from "@/data/comune/pagamenti.json";
import patrimonioJson from "@/data/comune/patrimonio.json";
import differenziataJson from "@/data/comune/differenziata.json";
import type { DifferenziataMensile } from "./differenziata";
import rifiutiJson from "@/data/comune/rifiuti.json";
import rendicontiJson from "@/data/comune/rendiconti.json";
import sedeAppaltiJson from "@/data/comune/sede-appalti.json";
import etaJson from "@/data/comune/eta.json";
import trasferimentiJson from "@/data/comune/trasferimenti.json";
import type { RegistroDecreti, Trasferimenti } from "./trasferimenti";
import pianoRifiutiJson from "@/data/comune/registro/piano-rifiuti.json";
import type { PianoRifiuti } from "./piano-rifiuti";
import costiDiscaricaJson from "@/data/comune/registro/costi-discarica.json";
import type { CostiDiscarica } from "./costi-discarica";
import previsioniBilancioJson from "@/data/comune/registro/previsioni-bilancio.json";
import type { PrevisioniBilancio } from "./previsioni-bilancio";
import decretiRegioneJson from "@/data/comune/registro/decreti-regione.json";
import type { Rendiconti } from "./rendiconti-bdap";
import mappaJson from "@/data/comune/mappa.json";
import confiniJson from "@/data/grezzi/confini-regione.json";
import type { Indicatori } from "./eta";
import type { ComuneMappa, Confini, Indicatore } from "./mappa";
import amministratoriJson from "@/data/comune/amministratori.json";
import incarichiJson from "@/data/comune/incarichi.json";
import personaleJson from "@/data/comune/personale.json";
import pnrrJson from "@/data/comune/pnrr.json";
import edificiScolasticiJson from "@/data/comune/edifici-scolastici.json";
import contributiJson from "@/data/comune/registro/contributi.json";
import type { EdificiScolastici } from "./scuole";
import type { RegistroContributi } from "./contributi";
import scuoleJson from "@/data/comune/scuole.json";
import siopeJson from "@/data/comune/siope.json";
import vociJson from "@/data/comune/voci.json";
import statiPnrrJson from "@/data/comune/registro/pnrr-stati.json";
import statoFontiJson from "@/data/comune/registro/stato-fonti.json";
import amministratoriVerificaJson from "@/data/comune/registro/amministratori-verifica.json";
import trasparenzaVerificaJson from "@/data/comune/registro/trasparenza-verifica.json";
import type { VerificaTrasparenza } from "./trasparenza";
import debitiFuoriBilancioJson from "@/data/comune/registro/debiti-fuori-bilancio.json";
import type { RegistroDebiti } from "./debiti-fuori-bilancio";
import rendicontoVerificaJson from "@/data/comune/registro/rendiconto-verifica.json";
import type { VerificaRendiconto } from "./rendiconto";
import incarichiLegaliJson from "@/data/comune/registro/incarichi-legali.json";
import type { RegistroLegali } from "./incarichi-legali";
import attiVerificaJson from "@/data/comune/registro/atti-verifica.json";
import type { VerificaAtti } from "./atti-verifica";
import type { Verifica } from "./amministratori";
import type { AnnoPerlapa, Incarico } from "./incarichi";

export type Fonte = { ente: string; url: string; licenza: string; periodo: string; fileUfficiale?: string; pubblicato?: string };
export type Dataset = { id: string; titolo: string; fonte: Fonte; avvertenze: string[]; estratto: { repository: string; commit?: string; scaricato?: string | null }; generato?: string };

import { CITTA } from "./comune";
export { CITTA, NOME_SITO } from "./comune";

/** Vero se l'ente (soggetto attuatore, proprietario, ecc.) è il Comune stesso. */
export const isEnteCitta = (ente: string) => ente.toUpperCase().startsWith(`COMUNE DI ${CITTA.nome.toUpperCase()}`);

// ------------------------------------------------------------------ Voci economiche (SIOPE)
import { calcolaScontrino, type EnteVoci } from "./conti";
import { nomeOperatore, slugOperatori, unisciOperatori } from "./operatori";
import { pagamentiAggiornati } from "./dissesto";
import { conStatiAggiornati, type RegistroStatiPnrr } from "./pnrr";
import { fontiFerme, type RegistroStato } from "./stato-fonti";
export { GRUPPI, importoGruppo, mediana, type VoceScontrino, type IdGruppo } from "./conti";
export type AnnoVoci = {
  anno: number;
  ultimoMese: number;
  completo: boolean;
  citta: EnteVoci & { voci: { codice: string; voce: string; centesimi: number }[]; vociConfronto: { codice: string; centesimi: number }[] };
  confronto: (EnteVoci & { vociConfronto: { codice: string; centesimi: number }[] })[];
  pubblicato: string | null;
  gestioneCommissariale: { nome: string; dal: string; al: string | null; totaleCentesimi: number; macro: { codice: string; centesimi: number }[] }[];
};
export const voci = vociJson as unknown as Dataset & { macroaggregati: Record<string, string>; vociConfronto: Record<string, string>; anni: AnnoVoci[] };
export const ultimoAnnoVoci = voci.anni.filter((a) => a.completo).at(-1)!;

/** Lo "scontrino": pagamenti del Comune per abitante, voce per voce, nell'ultimo anno completo. */
export function scontrino(anno = ultimoAnnoVoci.anno) {
  const a = voci.anni.find((x) => x.anno === anno);
  if (!a) throw new Error(`SIOPE per voce ${anno} non disponibile`);
  return calcolaScontrino(a);
}

// ------------------------------------------------------------------ Entrate per voce (SIOPE)
export type EnteEntrate = {
  nome: string;
  istat: string;
  popolazione: number;
  totaleCentesimi: number;
  propriCentesimi: number;
  recuperoEvasioneCentesimi: number;
  gruppi: Record<string, number>;
  vociConfronto: Record<string, number>;
};
export type AnnoEntrate = {
  anno: number;
  ultimoMese: number;
  completo: boolean;
  pubblicato: string | null;
  citta: EnteEntrate & { mesiCentesimi: number[]; vociMesi?: Record<string, number[]>; voci: { codice: string; voce: string; centesimi: number }[] };
  confronto: EnteEntrate[];
};
export const entrate = entrateJson as unknown as Dataset & { gruppi: { id: string; nome: string; spiegazione: string }[]; vociConfronto: Record<string, string>; anni: AnnoEntrate[] };
export const ultimoAnnoEntrate = entrate.anni.filter((a) => a.completo).at(-1)!;

// ------------------------------------------------------------------ SIOPE
import { calcolaTitoliPerAnno, type EnteSiope } from "./conti";
export { titolo, totaleProprio, type EnteSiope, type Titolo } from "./conti";
type AnnoSiope = { anno: number; ultimoMese: number; completo: boolean; tipo: "pagamenti" | "incassi"; citta: EnteSiope; confronto: EnteSiope[] };
export const siope = siopeJson as unknown as Dataset & { anni: AnnoSiope[] };

export function siopeAnno(tipo: "pagamenti" | "incassi", anno: number) {
  const y = siope.anni.find((a) => a.tipo === tipo && a.anno === anno);
  if (!y) throw new Error(`SIOPE ${tipo} ${anno} non disponibile`);
  return y;
}

/** Incassi e pagamenti della città per titolo, anno per anno, dai nostri estratti SIOPE (vedi calcolaTitoliPerAnno). */
export function titoliPerAnno() {
  return calcolaTitoliPerAnno(voci.anni, entrate.anni);
}
export { type TitoliAnno } from "./conti";

export const anniSiopeCompleti = [...new Set(siope.anni.filter((a) => a.completo).map((a) => a.anno))].sort();
export const ultimoAnnoSiope = Math.max(...anniSiopeCompleti);

// ------------------------------------------------------------------ IRPEF
type Misura = { frequenza: number; centesimi: number; righeSoppresse?: number };
type ContribuentiBlocco = { contribuenti: number; misure: Record<string, Misura> };
type Irpef = Dataset & {
  annoImposta: number;
  citta: ContribuentiBlocco & { nome: string; istat: string };
  regione: ContribuentiBlocco & { nome: string };
  italia: ContribuentiBlocco;
  confronto: (ContribuentiBlocco & { nome: string; istat: string })[];
};
export const irpef = irpefJson as unknown as Irpef;

export function redditoMedio(b: ContribuentiBlocco): number {
  const m = b.misure.comprehensiveIncome;
  return m.centesimi / 100 / m.frequenza;
}

export const FASCE_REDDITO = [
  ["nonPositiveComprehensiveIncome", "Zero o negativo"],
  ["comprehensiveIncome0To10000", "Fino a 10.000 €"],
  ["comprehensiveIncome10000To15000", "10.000 – 15.000 €"],
  ["comprehensiveIncome15000To26000", "15.000 – 26.000 €"],
  ["comprehensiveIncome26000To55000", "26.000 – 55.000 €"],
  ["comprehensiveIncome55000To75000", "55.000 – 75.000 €"],
  ["comprehensiveIncome75000To120000", "75.000 – 120.000 €"],
  ["comprehensiveIncomeOver120000", "Oltre 120.000 €"],
] as const;

export const FONTI_REDDITO = [
  ["employmentIncome", "Lavoro dipendente"],
  ["pensionIncome", "Pensione"],
  ["selfEmploymentIncome", "Lavoro autonomo"],
  ["ordinaryBusinessIncome", "Impresa (contabilità ordinaria)"],
  ["simplifiedBusinessIncome", "Impresa (contabilità semplificata)"],
  ["participationIncome", "Partecipazione in società"],
  ["buildingIncome", "Fabbricati"],
] as const;

// ------------------------------------------------------------------ PNRR
export type ProgettoPnrr = {
  cup: string;
  titolo: string;
  missione: string;
  missioneDescrizione: string;
  componente: string;
  misura: string;
  submisura: string;
  amministrazioneTitolare: string;
  soggettoAttuatore: string;
  finanziamentoPnrrCentesimi: number | null;
  finanziamentoTotaleCentesimi: number | null;
  finanziamentoAttribuitoCentesimi: number | null;
  stato: string;
  inizioPrevisto: string;
  finePrevista: string;
  fineEffettiva: string | null;
  localizzazioni: number;
  quotaPercentuale: number | null;
  /** Data dello stato, se viene dal registro letto a mano (AAAA-MM-GG). */
  statoAl?: string;
};
/** Con gli stati dei progetti del Comune letti a mano, finché sono più recenti dell'estrazione. */
export const statiPnrr: RegistroStatiPnrr = statiPnrrJson;
export const pnrr = conStatiAggiornati(pnrrJson as unknown as Dataset & { dataEstrazione: string | null; progetti: ProgettoPnrr[] }, statiPnrr);
export const isComune = isEnteCitta;

// ------------------------------------------------------------------ Personale
export const personale = personaleJson as unknown as Dataset & {
  dipendenti: { anno: number; donne: number; uomini: number; tempoIndeterminato: number; flessibili: number }[];
  costo2020: { voce: string; codice: string; contratto: string; centesimi: number }[];
};

// ------------------------------------------------------------------ Appalti
export const appalti = appaltiJson as unknown as Dataset & {
  riepilogo: { awardCount: number; awardValue: string; awardeeCount: number; attributedAwardValue: string; unattributedAwardValue: string; multipartOrAmbiguousAwards: number };
  fornitori: { nome: string; aggiudicazioni: number; importoAttribuitoCentesimi: number | null; posizionePerImporto: number | null }[];
  aggiudicazioni: Aggiudicazione[];
  /** CIG pubblicati nell'ultimo anno completo dal Comune e dai Comuni di confronto (file annuali ANAC). */
  procedure?: { anno: string; enti: EnteProcedure[] };
};

export type Aggiudicazione = {
  cig: string;
  data: string | null;
  importoCentesimi: number | null;
  attribuzione: string;
  fornitori: string[];
  oggetto?: string;
  /** Procedura di scelta del contraente come la scrive ANAC. */
  procedura?: string;
  /** LAVORI, SERVIZI o FORNITURE. */
  contratto?: string;
  pnrr?: boolean;
  cup?: string[];
  /** CIG «padre» della convenzione o dell'accordo quadro (per esempio Consip) da cui discende il contratto. */
  accordoQuadro?: string;
  /** Dalla scheda ANAC dell'aggiudicazione (solo file mensili): criterio, offerte ammesse, imprese offerenti, ribasso in %. */
  criterio?: string;
  offerte?: number;
  offerenti?: number;
  ribasso?: number;
};

export type EnteProcedure = {
  nome: string;
  codiceFiscale: string;
  popolazione: number | null;
  cig: number;
  diretti: number;
  importoCentesimi: number;
  importoDirettiCentesimi: number;
  /** Adesioni a convenzioni e accordi quadro (CIG con un CIG «padre»), fuori dagli affidamenti diretti. */
  adesioni?: number;
  importoAdesioniCentesimi?: number;
};

/** Operatori degli appalti con le righe dello stesso operatore unite (vedi operatori.ts). */
export const operatoriAppalti = unisciOperatori(appalti.fornitori);
/** Nome dell'operatore unito per un nome come compare nelle aggiudicazioni. */
export const nomeOperatoreAppalti = nomeOperatore(operatoriAppalti);
/** Operatori diversi che hanno ricevuto almeno un'aggiudicazione, dopo l'unione. */
export const numeroOperatoriAppalti = operatoriAppalti.filter((o) => o.aggiudicazioni > 0).length;
/** Indirizzo della scheda di ogni operatore (per nome unito). */
export const slugAppalti = slugOperatori(operatoriAppalti.filter((o) => o.aggiudicazioni > 0));
/** Indirizzo della scheda per un nome come compare nelle aggiudicazioni, se l'operatore ha una scheda. */
export function schedaOperatore(nome: string): string | undefined {
  const s = slugAppalti.get(nomeOperatoreAppalti(nome));
  return s ? `/appalti/operatori/${s}` : undefined;
}
/** Le aggiudicazioni di un operatore (nome unito). */
export function aggiudicazioniOperatore(nome: string): Aggiudicazione[] {
  return appalti.aggiudicazioni.filter((a) => a.fornitori.some((f) => nomeOperatoreAppalti(f) === nome));
}
/** Procedure con il Comune per primo (come le vuole segnali.ts). */
function ordinaProcedure(p: { anno: string; enti: EnteProcedure[] } | undefined) {
  if (!p) return undefined;
  const citta = p.enti.find((e) => e.codiceFiscale === CITTA.codiceFiscale);
  return citta ? { anno: p.anno, enti: [citta, ...p.enti.filter((e) => e !== citta)] } : undefined;
}
/** Link alle aggiudicazioni di un CUP, per le tabelle dei progetti. */
export function linkAppalti(cup: string | null | undefined): { t: string; href: string } | undefined {
  const n = cup ? new Set((appaltiPerCup.get(cup) ?? []).map((a) => a.cig)).size : 0;
  return n ? { t: n === 1 ? "1 appalto" : `${n} appalti`, href: `/appalti?q=${cup}` } : undefined;
}
/** Aggiudicazioni per CUP, per collegare i progetti PNRR e dei fondi europei agli appalti. */
export const appaltiPerCup = (() => {
  const m = new Map<string, Aggiudicazione[]>();
  for (const a of appalti.aggiudicazioni) for (const c of a.cup ?? []) m.set(c, [...(m.get(c) ?? []), a]);
  return m;
})();

// ------------------------------------------------------------------ Patrimonio e scuole
export const patrimonio = patrimonioJson as unknown as Dataset & {
  beni: { ente: string; tipologiaEnte: string; tipologiaBene: string; utilizzo: string; datoATerzi: string; titolo: string; beni: number | null; superficieMq: number | null }[];
  fabbricatiFermi: { ente: string; tipologiaBene: string; utilizzo: string; fabbricati: number | null; superficieMq: number | null }[];
};
export const scuole = scuoleJson as unknown as Dataset & { annoScolastico: string; sedi: number };
/** Edifici delle scuole statali con i certificati dichiarati, e il conto nei Comuni di confronto. */
export const edificiScolastici = edificiScolasticiJson as unknown as Dataset & EdificiScolastici;


// ------------------------------------------------------------------ Pagamenti ai fornitori (RGS)
export type PeriodoTempi = { periodo: string; anno: number; completo: boolean; ritardoGiorni: number | null; pagamentoGiorni: number | null; fatture: number | null };
export type PeriodoDebito = { periodo: string; anno: number; completo: boolean; centesimi: number | null; tipo: string };
export const pagamenti = pagamentiJson as unknown as Dataset & {
  metodologia: string;
  comuni: { ipa: string; nome: string; tempi: PeriodoTempi[]; debito: PeriodoDebito[] }[];
};

// ------------------------------------------------------------------ Fondi di coesione (OpenCoesione)
export type ProgettoCoesione = {
  codice: string;
  cup: string | null;
  titolo: string;
  ciclo: string;
  tema: string | null;
  natura: string | null;
  fondo: string | null;
  programma: string | null;
  soggetto: string | null;
  delComune: boolean;
  finanziamentoCentesimi: number | null;
  coesioneCentesimi: number | null;
  pagamentiCentesimi: number | null;
  stato: string | null;
  inizio: string | null;
  finePrevista: string | null;
  fineEffettiva: string | null;
  comuni: number;
  link: string | null;
};
export const opencoesione = coesioneJson as unknown as Dataset & { dataDati: string; esclusiDalPortale: number; progetti: ProgettoCoesione[] };

// ------------------------------------------------------------------ Rifiuti (ISPRA)
export type EnteRifiuti = {
  nome: string;
  istat: string;
  popolazione: number;
  totaleTonnellate: number;
  differenziataTonnellate: number;
  differenziataPercentuale: number | null;
  kgAbitante: number | null;
  costoAbitante: number | null;
  costi: Record<string, number | null> | null;
};
export const rifiuti = rifiutiJson as unknown as Dataset & {
  vociCosto: Record<string, string>;
  obiettivoDifferenziata: number;
  anni: { anno: number; citta: EnteRifiuti; confronto: EnteRifiuti[] }[];
};

/** Differenziata mese per mese: esiste solo dove la pubblica la società d'ambito; null se il file è di un altro Comune. */
export const differenziata = differenziataJson.istat === CITTA.istat ? (differenziataJson as unknown as Dataset & DifferenziataMensile) : null;

/** Costi previsti dal piano del servizio rifiuti, letti a mano dalla delibera sulla TARI. */
export const pianoRifiuti: PianoRifiuti = pianoRifiutiJson;
/** Quanto si paga per l'indifferenziato e premi regionali, letti a mano dalle determine e dai decreti. */
export const costiDiscarica = costiDiscaricaJson as unknown as CostiDiscarica;

// ------------------------------------------------------------------ Rendiconti (OpenBDAP)
export const rendiconti = rendicontiJson as unknown as Dataset & Rendiconti;
/** Abitanti per codice ISTAT, dall'ultimo anno intero degli incassi SIOPE. */
export const abitantiPerIstat: Record<string, number> = Object.fromEntries([ultimoAnnoEntrate.citta, ...ultimoAnnoEntrate.confronto].map((e) => [e.istat, e.popolazione]));

// ------------------------------------------------------------------ Sede delle imprese che vincono gli appalti (ANAC e Consip)
export type SedeEnte = { nome: string; istat: string; contratti: number; localizzatoEuro: number; inCittaEuro: number; inCittaContratti: number; esteroEuro: number; sconosciutaEuro: number; piuVincitoriEuro: number };
export type SedeAnno = {
  anno: number;
  citta: SedeEnte & { luoghi: { nome: string; istat: string; euro: number; contratti: number }[]; resto: { comuni: number; euro: number; contratti: number } };
  confronto: SedeEnte[];
  senzaDati: string[];
};
export const sedeAppalti = sedeAppaltiJson as unknown as Dataset & { anni: SedeAnno[] };

// ------------------------------------------------------------------ Età della popolazione (ISTAT)
export const eta = etaJson as unknown as Dataset & {
  anni: number[];
  citta: Indicatori & { nome: string; istat: string };
  confronto: (Indicatori & { nome: string; istat: string })[];
  regione: Indicatori & { comuni: number };
  italia: Indicatori & { comuni: number };
};

// ------------------------------------------------------------------ Mappa dei Comuni della regione
export const mappa = mappaJson as unknown as Dataset & { indicatori: Indicatore[]; comuni: ComuneMappa[] };
export const confiniRegione: Confini = { larghezza: confiniJson.larghezza, altezza: confiniJson.altezza, riquadri: confiniJson.riquadri, province: confiniJson.province, comuni: confiniJson.comuni };

// ------------------------------------------------------------------ Soldi dallo Stato e dalla Regione
export const trasferimenti = trasferimentiJson as unknown as Dataset & Trasferimenti;
/** Decreti della Regione che assegnano soldi al Comune, letti a mano. */
export const decretiRegione = decretiRegioneJson as unknown as RegistroDecreti;

// ------------------------------------------------------------------ Dissesto (curato a mano)
type DatiDissesto = Dataset & {
  curato: { aggiornato: string; prossimoControllo: string };
  tappe: { data: string; titolo: string; descrizione: string; fonte: { nome: string; url: string } }[];
  cifre: {
    disavanzoRendiconto2020Centesimi: number;
    debitiAccertatiCentesimi: number;
    debitiAccertatiAl: string;
    debitiAccertatiDichiaratiIl: string;
    recuperoEvasioneTrasferitoCentesimi: number;
    /** Disavanzo del rendiconto 2025 e suo ripiano (delibera del commissario ad acta n. 2 del 02/10/2026). */
    disavanzoRendiconto2025Centesimi?: number;
    fondoAnticipazioneLiquiditaCentesimi?: number;
    ripianoAnnuoCentesimi?: number;
    ripianoDal?: number;
    ripianoAl?: number;
  };
  pagamentiGestione: { codiceSiope: string; dal: string; anni: { anno: number; centesimi: number; completo: boolean; pubblicato?: string }[] };
};
const dissestoCurato = dissestoJson as unknown as DatiDissesto;
/** I pagamenti degli ultimi anni vengono da voci.json, riscaricato da SIOPE ogni settimana. */
export const dissesto: DatiDissesto = { ...dissestoCurato, pagamentiGestione: pagamentiAggiornati(dissestoCurato.pagamentiGestione, voci.anni) };

// ------------------------------------------------------------------ Corte dei conti (curato a mano)
export const corteConti = corteContiJson as unknown as Dataset & {
  curato: { aggiornato: string; prossimoControllo: string };
  pronunce: { numero: string; deciso: string; depositato: string; tipo: string; oggetto: string; sintesi: string; esito: string; temi: string[]; url: string; pdf: string }[];
};

// ------------------------------------------------------------------ Amministratori in carica
export type Amministratore = { nome: string; carica: string; organo: "giunta" | "consiglio"; liste: string[]; eletto: string | null; inCaricaDal: string | null };
export const amministratori = amministratoriJson as unknown as Dataset & { aggiornatoAl: string | null; elezioni: string[]; persone: Amministratore[] };
/** Giunta e documenti di Amministrazione trasparente, verificati a mano sul sito del Comune. */
export const amministratoriVerifica = amministratoriVerificaJson as unknown as Verifica;

// ------------------------------------------------------------------ Incarichi di consulenza e collaborazione
export const incarichi = incarichiJson as unknown as Dataset & {
  trasparenza: { url: string; salvatoIl: string };
  perlapa: { url: string; codice: string; controllatoIl: string; fonte: string; anni: AnnoPerlapa[] };
  incarichi: Incarico[];
};

// ------------------------------------------------------------------ Amministrazione trasparente (verificata a mano)
/** Schema del prossimo bilancio, lavori pubblici e assunzioni previsti, letti a mano negli atti. */
export const previsioniBilancio: PrevisioniBilancio = previsioniBilancioJson;

/** Obblighi di pubblicazione e date dei bilanci, verificati a mano sul sito del Comune. */
export const trasparenza = trasparenzaVerificaJson as unknown as VerificaTrasparenza;

// ------------------------------------------------------------------ Debiti fuori bilancio (curato a mano)
/** Debiti fuori bilancio riconosciuti dal Consiglio, letti a mano negli atti. */
export const debitiFuoriBilancio = debitiFuoriBilancioJson as unknown as RegistroDebiti;

// ------------------------------------------------------------------ Rendiconto e incarichi legali (curati a mano)
/** Numeri del rendiconto dell'ultimo anno chiuso, letti negli allegati. */
export const rendiconto = rendicontoVerificaJson as unknown as VerificaRendiconto;
/** Incarichi ad avvocati conferiti dal Comune, letti nel registro degli atti. */
export const incarichiLegali = incarichiLegaliJson as unknown as RegistroLegali;
/** Proroghe, indennità, atti in regime di dissesto e transazioni, letti nel registro degli atti. */
export const attiVerifica = attiVerificaJson as unknown as VerificaAtti;
/** Contributi dati dal Comune, letti in Amministrazione trasparente (niente nomi di persone). */
export const contributi = contributiJson as unknown as RegistroContributi;

export const TUTTI_I_DATASET: Dataset[] = [siope, entrate, voci, trasferimenti, rendiconti, pagamenti, irpef, pnrr, opencoesione, appalti, sedeAppalti, eta, mappa, personale, patrimonio, rifiuti, ...(differenziata ? [differenziata] : []), amministratori, incarichi, dissesto, corteConti, scuole, edificiScolastici];

// ------------------------------------------------------------------ Freschezza dei dati
/** Ultima volta in cui sono cambiati i dati: la data di generazione più recente tra i file. */
export const ultimoAggiornamento: string | null =
  TUTTI_I_DATASET.map((d) => d.generato)
    .filter((g): g is string => !!g)
    .sort()
    .at(-1) ?? null;

// ------------------------------------------------------------------ Cosa non va (e cosa va)
import { calcolaCoseCheVanno, calcolaSegnali, type DatiSegnali } from "./segnali";
const datiSegnali = { citta: { nome: CITTA.nome, ipa: CITTA.ipa }, voci, siope, personale, patrimonio, pnrr, irpef, pagamenti, opencoesione, rifiuti, incarichi, trasparenza, debitiFuoriBilancio, rendiconto, incarichiLegali, attiVerifica, entrate,
  // La data dell'ultimo aggiornamento dei dati, non l'orologio: lo specchietto resta uguale a ogni build con gli stessi dati.
  oggi: [ultimoAggiornamento?.slice(0, 10), trasparenza.verificatoIl].filter((x): x is string => !!x).sort().at(-1),
  appalti: { procedure: ordinaProcedure(appalti.procedure), aggiudicazioni: appalti.aggiudicazioni } } as unknown as DatiSegnali;
export const segnali = calcolaSegnali(datiSegnali);
export const coseCheVanno = calcolaCoseCheVanno(datiSegnali);

/** Fonti che l'aggiornamento settimanale non riesce a scaricare (restano i dati precedenti). */
export const statoFonti = statoFontiJson.fonti as RegistroStato;
export const fontiNonAggiornate = fontiFerme(statoFonti);
/** Se il dataset viene da una fonte che oggi non si aggiorna, da quando. */
export const fermoDal = (dataset: Dataset): string | null => fontiNonAggiornate.find((f) => f.dataset === dataset.id)?.dal ?? null;
