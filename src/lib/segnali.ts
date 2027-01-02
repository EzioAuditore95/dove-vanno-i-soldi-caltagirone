// Lo specchietto "Cosa non va": punti critici ricavati dai dati con regole
// fisse e soglie dichiarate. Ogni punto dice cosa misura, con cosa lo
// confronta e cosa chiedere: un segnale indica dove guardare, non una colpa.
//
// Funzione pura: riceve i dati già caricati, così i test la eseguono con Node.

import { calcolaScontrino, mediana, titolo, totaleProprio, type EnteSiope, type EnteVoci, type IdGruppo } from "./conti.ts";
import { data, euro, euroMln, finoAlMese, numero, percentuale, percentualeConSegno } from "./format.ts";
import { nonComunicati, type DatiIncarichi } from "./incarichi.ts";
import { direttiSopraSoglia, direttiStessoCup, direttiStessoOperatore, gareConUnaOfferta, REGOLE_CONTROLLI, type AggiudicazioneControllo, type GruppoDiretti } from "./controlli-appalti.ts";
import { debitiPerAnno, SOGLIA_DEBITI_ANNO, type RegistroDebiti } from "./debiti-fuori-bilancio.ts";
import { MESI_RISCOSSIONE, parametriDeficitari, recuperoEvasione, riscossioneFerma, type VerificaRendiconto } from "./rendiconto.ts";
import { cigLegali, legaliPerAnno, legaliPubblicati, SOGLIA_LEGALI_ANNO, type RegistroLegali } from "./incarichi-legali.ts";
import { cassaTesoreria, debitoNonComunicato, REGOLE_CONTI, speseSenzaVoce } from "./controlli-conti.ts";
import { inScadenza, REGOLE_COESIONE, vecchiCicli } from "./coesione.ts";
import { storiaServizio, type VerificaAtti } from "./atti-verifica.ts";
import { voceConfrontata, VOCE_ENERGIA } from "./controlli-conti.ts";
import { entrataConfrontata, entrateSparite, perequativi, REGOLE_ENTRATE, type AnnoEntrataControllo } from "./controlli-entrate.ts";
import { bilanciInRitardo, durata, obblighiDaGuardare, TOLLERANZA_BILANCI_GIORNI, type VerificaTrasparenza } from "./trasparenza.ts";

export const SOGLIE = {
  /** Voce di spesa per abitante sopra la mediana dei Comuni di confronto (per cento). */
  sopraMediana: 30,
  /** Investimenti per abitante sotto la mediana dei Comuni di confronto (per cento). */
  investimentiSottoMediana: -30,
  /** Debito commerciale scaduto per abitante, in multipli della mediana dei Comuni di confronto. */
  debitoMultiploMediana: 2,
  /** Calo del personale stabile dal primo anno disponibile. */
  caloPersonale: -25,
  /** Calo dei tributi incassati tra gli ultimi due anni completi. */
  caloTributi: -5,
  /** Reddito medio sotto la media italiana. */
  redditoSottoItalia: -10,
  /** Giorni medi di ritardo nei pagamenti ai fornitori (tempo medio ponderato di ritardo). */
  ritardoPagamenti: 0,
  /** Calo del debito commerciale scaduto, per segnalarlo tra le cose che vanno bene. */
  caloDebito: -25,
  /** Quota dell'importo dei CIG affidata direttamente, in punti percentuali sopra (o sotto) la mediana dei Comuni di confronto. */
  direttiPunti: 15,
} as const;

export type Area = "Spesa" | "Debiti" | "Entrate" | "PNRR" | "Fondi europei" | "Appalti" | "Personale" | "Patrimonio" | "Contesto" | "Pagamenti" | "Rifiuti" | "Incarichi" | "Trasparenza";

export type Segnale = {
  id: string;
  area: Area;
  titolo: string;
  dato: string;
  confronto: string;
  spiegazione: string;
  domanda: string;
  fonte: string;
  link: string;
};

type AnnoVoci = {
  anno: number;
  completo: boolean;
  citta: EnteVoci;
  confronto: EnteVoci[];
  gestioneCommissariale: { totaleCentesimi: number; dal: string }[];
};

type EnteRifiuti = { nome: string; differenziataPercentuale: number | null; kgAbitante: number | null; costoAbitante: number | null };

/** Rifiuti nell'ultimo anno ISPRA: differenziata contro l'obiettivo di legge e costo per abitante contro i Comuni simili. */
function rifiuti(d: DatiSegnali) {
  const r = d.rifiuti;
  const a = r?.anni.at(-1);
  if (!r || !a) return null;
  const costi = a.confronto.map((e) => e.costoAbitante).filter((v): v is number => v !== null);
  // Con meno di 5 Comuni che dichiarano i costi la mediana non è affidabile.
  const medCosto = costi.length >= 5 ? mediana(costi) : null;
  return { anno: a.anno, obiettivo: r.obiettivoDifferenziata, rd: a.citta.differenziataPercentuale, costo: a.citta.costoAbitante, medCosto, nCosti: costi.length };
}
const fonteRifiuti = (anno: number) => `ISPRA · Catasto nazionale rifiuti ${anno}`;

type EnteProcedure = { nome: string; codiceFiscale: string; cig: number; importoCentesimi: number; importoDirettiCentesimi: number };

/** Quota dell'importo dei CIG dell'anno affidata direttamente: il Comune contro la mediana dei Comuni di confronto. */
function affidamentiDiretti(d: DatiSegnali) {
  const p = d.appalti?.procedure;
  if (!p || p.enti.length < 2) return null;
  const quota = (e: EnteProcedure) => (e.importoDirettiCentesimi / e.importoCentesimi) * 100;
  const [citta, ...altri] = p.enti;
  // Con meno di 20 CIG nell'anno la quota dipende da pochi contratti: quei Comuni restano fuori.
  const confronto = altri.filter((e) => e.cig >= 20 && e.importoCentesimi > 0);
  if (citta.cig < 20 || citta.importoCentesimi <= 0 || confronto.length < 5) return null;
  const q = quota(citta);
  const med = mediana(confronto.map(quota));
  return { anno: p.anno, q, med, n: confronto.length, cig: citta.cig, scarto: q - med };
}

const fonteProcedure = (anno: string) => `ANAC · banca dati dei contratti pubblici, CIG ${anno}`;

export type DatiSegnali = {
  /** Il Comune: nome per i testi e codice IPA per trovarlo nelle fonti. */
  citta: { nome: string; ipa: string };
  voci: { anni: AnnoVoci[] };
  siope: { anni: { anno: number; completo: boolean; ultimoMese?: number; tipo: "pagamenti" | "incassi"; citta: EnteSiope; confronto: EnteSiope[] }[] };
  personale: { dipendenti: { anno: number; tempoIndeterminato: number }[] };
  patrimonio: { fabbricatiFermi: { ente: string; utilizzo: string; fabbricati: number | null }[] };
  pnrr: { dataEstrazione: string | null; progetti: { stato: string; statoAl?: string; finePrevista: string; soggettoAttuatore: string; finanziamentoAttribuitoCentesimi: number | null }[] };
  pagamenti?: {
    comuni: {
      ipa: string;
      nome: string;
      tempi: { periodo: string; anno: number; completo: boolean; ritardoGiorni: number | null; pagamentoGiorni: number | null }[];
      debito: { periodo: string; anno: number; completo: boolean; centesimi: number | null; tipo?: string }[];
    }[];
  };
  rifiuti?: { obiettivoDifferenziata: number; anni: { anno: number; citta: EnteRifiuti; confronto: EnteRifiuti[] }[] };
  /** CIG dell'ultimo anno completo: il Comune per primo, poi i Comuni di confronto. */
  appalti?: { procedure?: { anno: string; enti: EnteProcedure[] }; aggiudicazioni?: AggiudicazioneControllo[] };
  /** Amministrazione trasparente e date dei bilanci, verificate a mano. */
  trasparenza?: VerificaTrasparenza;
  /** Debiti fuori bilancio riconosciuti, dal registro curato a mano. */
  debitiFuoriBilancio?: RegistroDebiti;
  /** Rendiconto dell'ultimo anno chiuso, letto negli allegati. */
  rendiconto?: VerificaRendiconto;
  /** Incarichi ad avvocati, dal registro degli atti. */
  incarichiLegali?: RegistroLegali;
  /** Proroghe, indennità, atti del dissesto e transazioni, dal registro degli atti. */
  attiVerifica?: VerificaAtti;
  /** Incassi SIOPE per voce (entrate.json): fondo dello Stato, voci confrontate, voci della città. */
  entrate?: { anni: AnnoEntrataControllo[] };
  /** Data del calcolo (AAAA-MM-GG): serve per le scadenze già passate rispetto alla data della fonte. */
  oggi?: string;
  /** Incarichi pubblicati in Amministrazione trasparente e totali di PerlaPA. */
  incarichi?: DatiIncarichi;
  opencoesione?: {
    dataDati: string | null;
    progetti: { titolo?: string; ciclo?: string; stato: string | null; finePrevista: string | null; comuni: number; delComune: boolean; finanziamentoCentesimi: number | null; pagamentiCentesimi: number | null }[];
  };
  irpef: {
    annoImposta: number;
    citta: { misure: Record<string, { frequenza: number; centesimi: number }> };
    italia: { misure: Record<string, { frequenza: number; centesimi: number }> };
  };
};

const DOMANDE_SOPRA: Partial<Record<IdGruppo, string>> = {
  personale: "Il costo del personale è più alto dei Comuni simili per numero di dipendenti, per inquadramenti o per arretrati pagati nell'anno?",
  "beni-servizi": "Quali contratti pesano di più (rifiuti, energia, servizi sociali) e perché costano più che nei Comuni simili?",
  trasferimenti: "A chi vanno i contributi e i trasferimenti del Comune, e con quali criteri?",
  interessi: "Quanto debito ha il Comune, a quali tassi, e si può rinegoziare?",
  mutui: "Quanto resta da restituire dei mutui e dei piani di rientro, e fino a quando peseranno sul bilancio?",
  altro: "Quali spese ci sono dentro le voci residue: sentenze, risarcimenti, rimborsi, imposte?",
};

const NOMI_BREVI: Record<IdGruppo, string> = {
  personale: "personale",
  "beni-servizi": "beni e servizi",
  trasferimenti: "contributi e trasferimenti",
  interessi: "interessi sui debiti",
  mutui: "rate dei mutui",
  investimenti: "investimenti",
  altro: "altre spese",
};

const variazione = (nuovo: number, vecchio: number) => ((nuovo - vecchio) / vecchio) * 100;
const daGgMmAaaa = (s: string) => {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s ?? "");
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
};
const redditoMedio = (b: { misure: Record<string, { frequenza: number; centesimi: number }> }) =>
  b.misure.comprehensiveIncome.centesimi / 100 / b.misure.comprehensiveIncome.frequenza;

export function calcolaSegnali(d: DatiSegnali): Segnale[] {
  const out: Segnale[] = [];

  // ---------------------------------------------------------------- Voci di spesa (SIOPE)
  const annoVoci = d.voci.anni.filter((a) => a.completo).at(-1);
  if (annoVoci) {
    const sc = calcolaScontrino(annoVoci);
    for (const v of sc.voci) {
      if (v.id === "investimenti" || v.scartoPercentuale < SOGLIE.sopraMediana) continue;
      out.push({
        id: `sopra-mediana-${v.id}`,
        area: "Spesa",
        titolo: `${v.voce}: il Comune paga molto più dei Comuni simili`,
        dato: `${euro(v.perAbitante)} per abitante nel ${sc.anno}`,
        confronto: `mediana di ${annoVoci.confronto.length} Comuni di confronto ${euro(v.medianaConfronto)} (${percentualeConSegno(v.scartoPercentuale)})`,
        spiegazione: `${v.spiegazione}. I Comuni organizzano i servizi in modo diverso (in proprio, in appalto, con società partecipate), quindi una voce più alta va spiegata, non è per forza uno spreco.`,
        domanda: DOMANDE_SOPRA[v.id] ?? `Perché la spesa per ${NOMI_BREVI[v.id]} è così più alta che nei Comuni simili?`,
        fonte: `SIOPE ${sc.anno}`,
        link: "/comune#voci",
      });
    }
    const inv = sc.voci.find((v) => v.id === "investimenti");
    if (inv && inv.scartoPercentuale <= SOGLIE.investimentiSottoMediana) {
      out.push({
        id: "investimenti-bassi",
        area: "Spesa",
        titolo: "Si investe poco rispetto ai Comuni simili",
        dato: `${euro(inv.perAbitante)} per abitante in opere e investimenti nel ${sc.anno}`,
        confronto: `mediana dei Comuni di confronto ${euro(inv.medianaConfronto)} (${percentualeConSegno(inv.scartoPercentuale)})`,
        spiegazione: "Pochi investimenti oggi vogliono dire strade, scuole ed edifici che invecchiano. Parte delle opere può però essere pagata da altri enti o essere registrata in anni diversi.",
        domanda: "Quali opere sono programmate, con quali fondi, e cosa ne blocca la spesa?",
        fonte: `SIOPE ${sc.anno}`,
        link: "/comune#voci",
      });
    }

    // Gestione commissariale: i debiti del dissesto si pagano su un conto separato.
    const osl = annoVoci.gestioneCommissariale.reduce((a, g) => a + g.totaleCentesimi, 0) / 100;
    if (osl > 0) {
      const dal = annoVoci.gestioneCommissariale.map((g) => g.dal).sort()[0];
      out.push({
        id: "gestione-commissariale",
        area: "Debiti",
        titolo: "Si pagano ancora i debiti del dissesto",
        dato: `${euroMln(osl)} pagati nel ${annoVoci.anno} dalla gestione commissariale`,
        confronto: `conto separato dal bilancio del Comune, aperto in SIOPE il ${data(dal)}`,
        spiegazione:
          "Quando un Comune dichiara il dissesto, un organismo straordinario di liquidazione paga i vecchi debiti con fondi propri, separati dal bilancio ordinario. Finché non chiude, parte delle risorse della città va al passato.",
        domanda: "Quanti debiti del dissesto restano da pagare, con quali fondi, e quando si chiuderà la liquidazione?",
        fonte: `SIOPE ${annoVoci.anno}`,
        link: "/comune#voci",
      });
    }

    // Spese per investimenti registrate senza una voce precisa (2.05): non si sa cosa si è comprato.
    const sv = speseSenzaVoce(annoVoci);
    if (sv?.sopraSoglia) {
      out.push({
        id: "spese-senza-voce",
        area: "Spesa",
        titolo: "Milioni di spese per investimenti registrate senza una voce precisa",
        dato: `${euroMln(sv.euro)} nel ${sv.anno} in «altre spese in conto capitale», ${euro(sv.perAbitante)} per abitante${sv.euroNac === null ? "" : sv.euroNac >= sv.euro * 0.95 ? ", quasi tutti «non altrimenti classificati»" : ` (di cui ${euroMln(sv.euroNac)} «non altrimenti classificati»)`}`,
        confronto: `mediana dei Comuni di confronto ${euro(sv.mediana)} per abitante · ${sv.posizione}° su ${sv.enti}`,
        spiegazione:
          "Nel piano dei conti ogni pagamento ha una voce che dice cosa si compra: opere, mezzi, terreni, contributi. Questa voce residua raccoglie ciò che non rientra altrove, quindi dai dati non si capisce di che spese si tratta.",
        domanda: "Che spese sono state pagate come «altre spese in conto capitale», e perché non sono registrate come opere o acquisti di beni?",
        fonte: `SIOPE ${sv.anno}`,
        link: "/comune#cassa",
      });
    }
  }

  // ---------------------------------------------------------------- SIOPE
  const anniCompleti = [...new Set(d.siope.anni.filter((a) => a.completo).map((a) => a.anno))].sort((a, b) => a - b);
  const ultimo = anniCompleti.at(-1);
  const precedente = anniCompleti.at(-2);
  const ente = (tipo: "pagamenti" | "incassi", anno: number | undefined) => d.siope.anni.find((a) => a.tipo === tipo && a.anno === anno)?.citta;

  const tribNow = ente("incassi", ultimo);
  const tribPrev = ente("incassi", precedente);
  if (tribNow && tribPrev) {
    // Il fondo perequativo dello Stato è nel titolo 1 ma arriva anche in anni diversi: si guarda ai tributi propri.
    const fNow = perequativi(d.entrate?.anni.find((a) => a.anno === ultimo));
    const fPrev = perequativi(d.entrate?.anni.find((a) => a.anno === precedente));
    const nuovo = titolo(tribNow, "1") - fNow;
    const vecchio = titolo(tribPrev, "1") - fPrev;
    const v = variazione(nuovo, vecchio);
    if (v <= SOGLIE.caloTributi) {
      out.push({
        id: "tributi-in-calo",
        area: "Entrate",
        titolo: "I tributi incassati sono calati",
        dato: `${euroMln(nuovo)} di tributi propri incassati nel ${ultimo}${d.entrate ? ", senza il fondo dello Stato" : ""}`,
        confronto: `${euroMln(vecchio)} nel ${precedente} (${percentualeConSegno(v)})`,
        spiegazione:
          "Sono incassi di cassa (IMU, TARI, addizionale, fondo di solidarietà): un calo può dipendere da tributi più bassi, da ritardi nella riscossione o da incassi spostati da un anno all'altro.",
        domanda: "Perché i tributi incassati sono calati, e quanto resta ancora da riscuotere?",
        fonte: `SIOPE ${precedente}-${ultimo}`,
        link: "/comune",
      });
    }
  }

  const pag = ente("pagamenti", ultimo);
  const inc = ente("incassi", ultimo);
  if (pag && inc) {
    const p = totaleProprio(pag, "pagamenti");
    const i = totaleProprio(inc, "incassi");
    if (p > i) {
      out.push({
        id: "cassa-negativa",
        area: "Entrate",
        titolo: `Nel ${ultimo} il Comune ha pagato più di quanto ha incassato`,
        dato: `${euroMln(p)} pagati, ${euroMln(i)} incassati`,
        confronto: `differenza ${euroMln(p - i)}, al netto delle partite di giro`,
        spiegazione:
          "Il Comune può coprire la differenza con la cassa degli anni precedenti o con fondi già ricevuti, per esempio per il PNRR. Per capire se c'è un buco serve il rendiconto.",
        domanda: `Con quali risorse è stata coperta la differenza del ${ultimo}, e quanta cassa resta?`,
        fonte: `SIOPE ${ultimo}`,
        link: "/comune",
      });
    }
  }

  // Anticipazioni di tesoreria: il tesoriere presta soldi quando in cassa non ce ne sono.
  const cassa = cassaTesoreria(d.siope.anni);
  const conAnticipazioni = cassa.filter((c) => c.anticipazioniRicevute > 0 || c.anticipazioniRestituite > 0).slice(-3);
  if (conAnticipazioni.length > 0) {
    const ricevute = conAnticipazioni.reduce((a, c) => a + c.anticipazioniRicevute, 0);
    const restituite = conAnticipazioni.reduce((a, c) => a + c.anticipazioniRestituite, 0);
    const ult = conAnticipazioni.at(-1)!;
    const anniTesto = conAnticipazioni.map((c) => `${c.anno}${finoAlMese(c)}`).join(" e nel ");
    out.push({
      id: "anticipazioni-tesoreria",
      area: "Debiti",
      titolo: "Il Comune è ricorso all'anticipazione di cassa del tesoriere",
      dato: `${euroMln(ricevute)} di anticipazioni ricevute e ${euroMln(restituite)} restituite nel ${anniTesto}`,
      confronto: `nel ${ult.anno} ne hanno ricevute ${numero(ult.confrontoConAnticipazioni)} dei ${numero(ult.enti)} Comuni di confronto`,
      spiegazione:
        "L'anticipazione di tesoreria è un prestito a breve della banca che gestisce la cassa del Comune: serve quando non ci sono soldi per pagare stipendi e fornitori, e costa interessi. Un uso ripetuto indica che la cassa è in difficoltà.",
      domanda: "Per quanti giorni il Comune è rimasto in anticipazione, quanto è costata di interessi e perché la cassa non bastava?",
      fonte: `SIOPE ${conAnticipazioni[0].anno}-${ult.anno}`,
      link: "/comune#cassa",
    });
  }

  // Incassi da regolarizzare: soldi arrivati in cassa ma non ancora attribuiti a una voce.
  const reg = cassa.at(-1);
  if (reg?.regolarizzareSopraSoglia) {
    out.push({
      id: "incassi-da-regolarizzare",
      area: "Entrate",
      titolo: "Molti incassi non sono ancora attribuiti a una voce di bilancio",
      dato: `${euroMln(reg.daRegolarizzare)} da regolarizzare nel ${reg.anno}${finoAlMese(reg)}, il ${percentuale(reg.quotaRegolarizzare, 1)} degli incassi`,
      confronto: `mediana dei Comuni di confronto ${percentuale(reg.medianaRegolarizzare, 1)} (soglia: ${REGOLE_CONTI.quotaRegolarizzare}% e ${REGOLE_CONTI.multiploRegolarizzare} volte la mediana)`,
      spiegazione:
        "Quando arriva un incasso, il Comune deve dire a quale entrata corrisponde (tributi, trasferimenti, multe...). Finché non lo fa non si sa da dove vengono quei soldi, e anche i conti di questo sito sono meno completi.",
      domanda: "Perché tanti incassi restano senza voce, e entro quando saranno regolarizzati?",
      fonte: `SIOPE ${reg.anno}`,
      link: "/comune#cassa",
    });
  }

  // ---------------------------------------------------------------- PNRR
  const rif = daGgMmAaaa(d.pnrr.dataEstrazione ?? "");
  if (rif) {
    const ritardo = d.pnrr.progetti.filter((p) => {
      const fine = daGgMmAaaa(p.finePrevista);
      return p.stato === "In Corso" && fine !== null && fine < (p.statoAl ?? rif);
    });
    if (ritardo.length > 0) {
      const delComune = ritardo.filter((p) => p.soggettoAttuatore.toUpperCase().startsWith(`COMUNE DI ${d.citta.nome.toUpperCase()}`));
      const statoAl = delComune.map((p) => p.statoAl).filter((x) => !!x).sort().at(-1);
      const valore = ritardo.reduce((a, p) => a + (p.finanziamentoAttribuitoCentesimi ?? 0), 0) / 100;
      out.push({
        id: "pnrr-in-ritardo",
        area: "PNRR",
        titolo: "Progetti PNRR non conclusi entro la data prevista",
        dato: `${numero(ritardo.length)} progetti in corso oltre la scadenza prevista, per ${euroMln(valore)}`,
        confronto: `alla data della fonte (${data(rif)}) · ${delComune.length} del Comune${statoAl ? ` (dato del ${data(statoAl)})` : ""}`,
        spiegazione:
          "Il PNRR ha scadenze stringenti: un progetto che non si chiude in tempo rischia di perdere il finanziamento. Lo stato è quello comunicato da chi gestisce il progetto, che può aggiornarlo in ritardo.",
        domanda: "A che punto sono i progetti in ritardo, a partire da quelli del Comune, e i fondi sono al sicuro?",
        fonte: "Italia Domani · ReGiS",
        link: "/pnrr",
      });
    }
  }

  // Progetti che alla data della fonte erano ancora nei tempi, ma la cui fine
  // prevista è passata quando il sito è stato aggiornato: il dato pubblico non
  // dice ancora se sono stati chiusi.
  if (rif && d.oggi && d.oggi > rif) {
    const delComune = d.pnrr.progetti.filter((p) => {
      const fine = daGgMmAaaa(p.finePrevista);
      return p.stato === "In Corso" && fine !== null && fine >= (p.statoAl ?? rif) && fine < d.oggi! && p.soggettoAttuatore.toUpperCase().startsWith(`COMUNE DI ${d.citta.nome.toUpperCase()}`);
    });
    if (delComune.length > 0) {
      const valore = delComune.reduce((a, p) => a + (p.finanziamentoAttribuitoCentesimi ?? 0), 0) / 100;
      const fini = [...new Set(delComune.map((p) => daGgMmAaaa(p.finePrevista)!))].sort();
      out.push({
        id: "pnrr-scadenza-passata",
        area: "PNRR",
        titolo: "Progetti PNRR del Comune con la scadenza passata, senza un dato aggiornato",
        dato: `${numero(delComune.length)} progetti del Comune per ${euroMln(valore)} dovevano finire entro il ${data(fini.at(-1))}`,
        confronto: `il dato del ${data(delComune.map((p) => p.statoAl ?? rif).sort().at(-1))} li dava ancora in corso`,
        spiegazione:
          "Il PNRR si chiude nel 2026: un progetto non concluso rischia di perdere il finanziamento. Sul sito non c'è ancora un dato successivo alla scadenza, quindi non si sa se questi progetti sono stati chiusi in tempo.",
        domanda: "I progetti PNRR del Comune con scadenza nel 2026 sono stati conclusi e rendicontati, e ci sono fondi a rischio?",
        fonte: "Italia Domani · ReGiS",
        link: "/pnrr",
      });
    }
  }

  // ---------------------------------------------------------------- Fondi di coesione
  const oc = d.opencoesione;
  if (oc?.dataDati) {
    // Solo progetti localizzati unicamente in città: gli altri non hanno una quota attribuibile.
    const ritardo = oc.progetti.filter((p) => p.comuni === 1 && p.stato === "In corso" && p.finePrevista !== null && p.finePrevista < oc.dataDati!);
    if (ritardo.length > 0) {
      const somma = (l: typeof ritardo, k: "finanziamentoCentesimi" | "pagamentiCentesimi") => l.reduce((a, p) => a + (p[k] ?? 0), 0) / 100;
      const delComune = ritardo.filter((p) => p.delComune);
      out.push({
        id: "coesione-in-ritardo",
        area: "Fondi europei",
        titolo: "Progetti finanziati con fondi europei e nazionali ancora aperti oltre la scadenza",
        dato: `${numero(ritardo.length)} progetti ancora in corso oltre la fine prevista, per ${euroMln(somma(ritardo, "finanziamentoCentesimi"))} (pagati ${euroMln(somma(ritardo, "pagamentiCentesimi"))})`,
        confronto: `dati al ${data(oc.dataDati)} · ${numero(delComune.length)} del Comune (${euroMln(somma(delComune, "finanziamentoCentesimi"))})`,
        spiegazione:
          "Alcuni dovevano finire molti anni fa. O i lavori sono fermi, o chi gestisce il progetto non ha aggiornato i dati: in entrambi i casi chi amministra deve chiarirlo.",
        domanda: "Quali di questi progetti sono fermi, quali sono conclusi ma non aggiornati, e che fine hanno fatto i soldi non spesi?",
        fonte: "OpenCoesione",
        link: "/fondi-europei",
      });
    }
    const scad = inScadenza(oc.progetti, oc.dataDati);
    if (scad.progetti.length > 0) {
      out.push({
        id: "coesione-in-scadenza",
        area: "Fondi europei",
        titolo: "Progetti del Comune vicini alla scadenza e quasi senza pagamenti",
        dato: `${numero(scad.progetti.length)} progetti con la fine prevista entro il ${data(scad.limite)}, per ${euroMln(scad.finanziamento)}: pagati ${euro(scad.pagato)}`,
        confronto: `dati al ${data(oc.dataDati)} · regola: fine entro ${REGOLE_COESIONE.mesiScadenza} mesi e meno del ${REGOLE_COESIONE.quotaPagata}% pagato`,
        spiegazione:
          "Se un progetto non si chiude entro la scadenza del programma, il finanziamento può essere revocato. Può anche darsi che i pagamenti ci siano e non siano ancora registrati.",
        domanda: "Questi progetti si chiudono in tempo? Se no, è stata chiesta una proroga o i fondi vanno persi?",
        fonte: "OpenCoesione",
        link: "/fondi-europei#in-scadenza",
      });
    }
    const vecchi = vecchiCicli(oc.progetti);
    if (vecchi.progetti.length > 0) {
      out.push({
        id: "coesione-vecchi-cicli",
        area: "Fondi europei",
        titolo: "Progetti di programmazioni chiuse da anni risultano ancora aperti",
        dato: `${numero(vecchi.progetti.length)} progetti del Comune dei cicli ${REGOLE_COESIONE.cicliChiusi.join(" e ")} ancora in corso o non avviati, per ${euroMln(vecchi.finanziamento)}`,
        confronto: `non pagati ${euroMln(vecchi.finanziamento - vecchi.pagato)} · dati al ${data(oc.dataDati)}`,
        spiegazione: "Questi cicli si sono chiusi da anni: i progetti dovrebbero essere conclusi o revocati. Spesso è solo un dato non aggiornato, ma chi gestisce il progetto deve aggiornarlo.",
        domanda: "Questi progetti sono conclusi, revocati o fermi? Che fine hanno fatto i soldi non pagati?",
        fonte: "OpenCoesione",
        link: "/fondi-europei#vecchi-cicli",
      });
    }
  }

  // ---------------------------------------------------------------- Servizi tirati avanti con proroghe
  for (const s of d.attiVerifica?.serviziInProroga ?? []) {
    const st = storiaServizio(s, d.appalti?.aggiudicazioni ?? []);
    if (!st.sopraSoglia || st.conGara > 0 || s.atti.length === 0) continue;
    const primo = [...s.atti].sort((a, b) => a.data.localeCompare(b.data))[0];
    const gara = s.gara;
    out.push({
      id: `servizio-in-proroga-${s.id}`,
      area: "Appalti",
      titolo: gara ? `${s.servizio}: la gara è decisa, intanto proroghe e affidamenti diretti` : `${s.servizio}: proroghe e affidamenti diretti, senza gara`,
      dato: `proroghe dal ${data(primo.data)}, poi ${numero(st.diretti)} affidamenti diretti per ${euro(st.totaleCentesimi / 100)}`,
      confronto: `costo annuo stimato dall'ultimo affidamento ${euro((st.costoAnnuoCentesimi ?? 0) / 100)}, sopra la soglia dell'affidamento diretto (140.000 €)${gara ? ` · gara decisa con ${gara.tipo.toLowerCase()} n. ${gara.numero} del ${data(gara.data)}, non ancora aggiudicata in ANAC` : ""}`,
      spiegazione:
        "Un servizio che serve tutto l'anno e costa più della soglia va messo a gara per più anni. Proroghe e affidamenti di pochi mesi alla volta sono ammessi solo in casi di urgenza.",
      domanda: gara ? "A che punto è la gara, e quando sarà aggiudicata?" : "Perché il servizio non è stato messo a gara, e quando sarà bandita?",
      fonte: "Registro degli atti del Comune · ANAC",
      link: `/appalti#proroga-${s.id}`,
    });
  }

  // ---------------------------------------------------------------- Voci confrontate una per una
  const canone = d.attiVerifica?.energia?.canoneIlluminazione;
  const avvertenzaCanone =
    canone &&
    `Attenzione: nel ${canone.anno} in questa voce è finita almeno una rata del canone per la gestione degli impianti di illuminazione, che non è energia. Se succede ogni mese, la spesa per la sola energia è molto più bassa. Non sappiamo se gli altri Comuni registrino canoni simili nella stessa voce.`;
  const VOCI_SINGOLE: Record<string, { id: string; titolo: string; spiegazione: string; domanda: string; link: string }> = {
    "1.03.02.01.001": {
      id: "indennita-amministratori",
      titolo: "Le indennità degli amministratori costano più che nei Comuni simili",
      spiegazione:
        "Sono le indennità di sindaco, giunta e presidente del Consiglio. In Sicilia una legge regionale le ha adeguate con un contributo della Regione, quindi l'aumento può essere in parte pagato da fuori.",
      domanda: "Quanto ha dato la Regione per le indennità e quanto paga il Comune con i suoi fondi?",
      link: "/amministratori#indennita",
    },
    "1.03.02.05.004": {
      id: "energia-elettrica",
      titolo: "L'energia elettrica costa più che nei Comuni simili",
      spiegazione:
        "Comprende edifici comunali e illuminazione pubblica. Alcuni Comuni la pagano dentro un contratto di servizio e qui risultano a zero: per questo sono esclusi dalla mediana.",
      domanda: "Quanto pesa l'illuminazione pubblica sulla bolletta, e quali interventi sono previsti per ridurla?",
      link: "/comune#energia",
    },
    "1.03.02.15.008": {
      id: "assistenza-residenziale",
      titolo: "L'assistenza sociale in strutture costa molto più che nei Comuni simili",
      spiegazione:
        "Sono i contratti per ospitare anziani, disabili e minori in strutture residenziali o diurne. Il Comune capofila di un distretto socio-sanitario paga anche per gli altri Comuni del distretto, con fondi della Regione: per questo la voce può essere più alta.",
      domanda: "Quanta di questa spesa è per il distretto e quanta per il solo Comune, e quante persone sono ospitate?",
      link: "/comune#voci-confrontate",
    },
    "1.03.02.13.002": {
      id: "pulizie",
      titolo: "Le pulizie costano molto più che nei Comuni simili",
      spiegazione: "Sono i servizi di pulizia e lavanderia degli edifici comunali. Possono pesare di più se il Comune ha molti edifici o se paga anche quelli delle scuole.",
      domanda: "Chi fa le pulizie, con quale contratto e per quali edifici?",
      link: "/comune#voci-confrontate",
    },
  };
  for (const [codice, t] of Object.entries(VOCI_SINGOLE)) {
    const v = voceConfrontata(d.voci.anni, codice).filter((x) => x.completo).at(-1);
    if (!v || v.scarto < SOGLIE.sopraMediana) continue;
    const conCanone = codice === VOCE_ENERGIA && avvertenzaCanone !== undefined;
    out.push({
      id: t.id,
      area: "Spesa",
      titolo: conCanone ? "La voce «energia elettrica» è più alta che nei Comuni simili" : t.titolo,
      dato: `${euro(v.perAbitante)} per abitante nel ${v.anno} (${euroMln(v.euro)})`,
      confronto: `mediana di ${numero(v.enti - 1)} Comuni di confronto ${euro(v.mediana)} (${percentualeConSegno(v.scarto)}) · ${v.posizione}° su ${v.enti}`,
      spiegazione: conCanone ? `${t.spiegazione} ${avvertenzaCanone}` : t.spiegazione,
      domanda: conCanone ? "Quanto di questa voce è energia e quanto è il canone per gestire l'illuminazione pubblica?" : t.domanda,
      fonte: `SIOPE ${v.anno}`,
      link: t.link,
    });
  }

  // ---------------------------------------------------------------- Entrate voce per voce
  if (d.entrate) {
    const sanz = entrataConfrontata(d.entrate.anni, "sanzioni").at(-1);
    if (sanz && sanz.multiplo >= REGOLE_ENTRATE.multiploSanzioni) {
      const strada = entrataConfrontata(d.entrate.anni, "sanzioni-strada").find((x) => x.anno === sanz.anno);
      const periodo = `nel ${sanz.anno}${finoAlMese(sanz)}`;
      out.push({
        id: "sanzioni-alte",
        area: "Entrate",
        titolo: "Multe e sanzioni molto più alte che nei Comuni simili",
        dato: `${euroMln(sanz.euro)} incassati ${periodo}, ${euro(sanz.perAbitante)} per abitante`,
        confronto: `mediana di ${numero(sanz.conIncassi)} Comuni di confronto ${euro(sanz.mediana)} (${numero(Math.round(sanz.multiplo))} volte)${strada ? ` · registrate come multe del codice della strada: ${euro(strada.euro)}` : ""}`,
        spiegazione:
          "I dati non dicono da quali sanzioni vengono questi soldi: possono essere multe stradali, altre sanzioni, somme di anni precedenti o incassi registrati nella voce sbagliata. Se sono multe stradali, la legge pone vincoli su come spenderle.",
        domanda: "Da quali sanzioni vengono questi soldi, a quali anni si riferiscono e come vengono spesi?",
        fonte: `SIOPE ${sanz.anno}`,
        link: "/comune#sanzioni",
      });
    }
    const sp = entrateSparite(d.entrate.anni);
    if (sp && sp.voci.length > 0) {
      out.push({
        id: "entrate-sparite",
        area: "Entrate",
        titolo: "Entrate che quasi spariscono da un anno all'altro",
        dato: `${numero(sp.voci.length)} voci di entrata da almeno ${euro(REGOLE_ENTRATE.minimoSparite)} nel ${sp.annoPrima} scese sotto il ${REGOLE_ENTRATE.quotaSparite}% nel ${sp.annoDopo}: ${euroMln(sp.persi)} in meno`,
        confronto: sp.voci
          .slice(0, 3)
          .map((v) => `${v.voce.toLowerCase()} ${euro(v.prima)} → ${euro(v.dopo)}`)
          .join(" · "),
        spiegazione:
          "Può essere un incasso spostato all'anno dopo, una voce registrata in modo diverso o un'entrata che il Comune ha smesso di riscuotere: dai soli dati di cassa non si capisce quale.",
        domanda: "Perché queste entrate sono quasi sparite, e quanto è stato accertato e non ancora incassato?",
        fonte: `SIOPE ${sp.annoPrima}-${sp.annoDopo}`,
        link: "/comune#entrate-sparite",
      });
    }
  }

  // ---------------------------------------------------------------- Pagamenti ai fornitori
  const cmPag = d.pagamenti?.comuni.find((c) => c.ipa === d.citta.ipa);
  const ultimoTempi = cmPag?.tempi.filter((t) => t.completo && t.ritardoGiorni !== null).at(-1);
  if (ultimoTempi && (ultimoTempi.ritardoGiorni ?? 0) > SOGLIE.ritardoPagamenti) {
    out.push({
      id: "pagamenti-in-ritardo",
      area: "Entrate",
      titolo: "Il Comune paga i fornitori in ritardo",
      dato: `in media ${numero(Math.round(ultimoTempi.ritardoGiorni!))} giorni dopo la scadenza nel ${ultimoTempi.periodo}`,
      confronto: `tempo medio di pagamento ${numero(Math.round(ultimoTempi.pagamentoGiorni ?? 0))} giorni`,
      spiegazione: "Pagare in ritardo costa interessi di mora e indica spesso problemi di cassa.",
      domanda: "Perché le fatture vengono pagate dopo la scadenza, e quanto costano gli interessi di ritardo?",
      fonte: "MEF-RGS · Piattaforma crediti commerciali",
      link: "/comune#pagamenti",
    });
  }

  const ultimoDebito = cmPag?.debito.filter((x) => x.completo && x.centesimi !== null).at(-1);
  const popolazione = d.siope.anni.find((a) => a.tipo === "pagamenti" && a.anno === ultimo)?.citta.popolazione;
  const popVicini = new Map(d.siope.anni.find((a) => a.tipo === "pagamenti" && a.anno === ultimo)?.confronto.map((e) => [e.nome, e.popolazione]) ?? []);
  if (ultimoDebito && popolazione) {
    const vicini = (d.pagamenti?.comuni ?? [])
      .filter((c) => c.ipa !== d.citta.ipa)
      .map((c) => {
        const x = c.debito.find((y) => y.periodo === ultimoDebito.periodo);
        const pop = popVicini.get(c.nome);
        return x?.centesimi != null && pop ? x.centesimi / 100 / pop : null;
      })
      .filter((v): v is number => v !== null);
    const perAb = ultimoDebito.centesimi! / 100 / popolazione;
    const med = mediana(vicini);
    if (vicini.length >= 5 && perAb >= med * SOGLIE.debitoMultiploMediana) {
      out.push({
        id: "debito-commerciale-alto",
        area: "Debiti",
        titolo: "Il Comune ha molte fatture scadute e non pagate",
        dato: `${euroMln(ultimoDebito.centesimi! / 100)} di debito scaduto al ${ultimoDebito.periodo}, ${euro(perAb)} per abitante`,
        confronto: `mediana di ${vicini.length} Comuni di confronto ${euro(med)} per abitante (${numero(Math.round(perAb / med))} volte tanto)`,
        spiegazione: "È il totale delle fatture scadute e non pagate comunicato alla piattaforma nazionale. Un debito alto costa interessi di mora e mette in difficoltà le imprese che lavorano per il Comune.",
        domanda: "Quanto di questo debito è del dissesto e quanto della gestione ordinaria, e con quali tempi verrà pagato?",
        fonte: "MEF-RGS · Piattaforma crediti commerciali",
        link: "/comune#pagamenti",
      });
    }
  }

  // Debiti fuori bilancio: spese arrivate senza passare dal bilancio (sentenze, servizi senza impegno).
  const dfb = d.debitiFuoriBilancio ? debitiPerAnno(d.debitiFuoriBilancio).filter((x) => x.atti >= SOGLIA_DEBITI_ANNO).at(-1) : undefined;
  if (dfb && d.debitiFuoriBilancio) {
    out.push({
      id: "debiti-fuori-bilancio",
      area: "Debiti",
      titolo: "Molti debiti fuori bilancio, quasi tutti per cause perse",
      dato: `${numero(dfb.atti)} debiti fuori bilancio riconosciuti dal Consiglio nel ${dfb.anno}: ${numero(dfb.sentenze)} da sentenze o spese legali${dfb.commissari ? `, di cui ${numero(dfb.commissari)} per pagare un commissario ad acta nominato dal giudice` : ""}`,
      confronto: `soglia: ${SOGLIA_DEBITI_ANNO} atti in un anno · registro verificato il ${data(d.debitiFuoriBilancio.verificatoIl)}`,
      spiegazione:
        "Un debito fuori bilancio è una spesa che il Comune deve pagare senza averla prevista: una condanna in tribunale, un servizio ricevuto senza impegno di spesa. Il Consiglio deve riconoscerlo con una delibera. Quando il giudice nomina un commissario ad acta, vuol dire che il Comune non aveva eseguito la sentenza da solo.",
      domanda: "Quante cause ha in corso il Comune, quanto è accantonato per perderle, e perché alcune sentenze sono state eseguite solo da un commissario?",
      fonte: "Delibere del Consiglio comunale, Amministrazione trasparente",
      link: "/comune#debiti-fuori-bilancio",
    });
  }

  // Rendiconto: parametri di deficitarietà strutturale vicini alla soglia.
  const pd = d.rendiconto ? parametriDeficitari(d.rendiconto) : undefined;
  if (pd && d.rendiconto && pd.fuori.length > 0 && pd.mancano <= 1) {
    out.push({
      id: "parametri-deficitari",
      area: "Debiti",
      titolo: pd.deficitario ? "Il Comune è strutturalmente deficitario" : "Il Comune è a un passo dall'essere «strutturalmente deficitario»",
      dato: `${numero(pd.fuori.length)} parametri su ${numero(pd.totale)} fuori soglia nel rendiconto ${d.rendiconto.anno}: ${pd.fuori.map((p) => p.codice).join(", ")}`,
      confronto: `con ${numero(pd.soglia)} parametri fuori soglia un Comune è strutturalmente deficitario (art. 242 TUEL)`,
      spiegazione:
        "La legge fissa 8 parametri per riconoscere un Comune con i conti in crisi strutturale; con almeno la metà fuori soglia scattano controlli più stretti. I parametri fuori soglia qui riguardano la riscossione e la cassa: il Comune incassa poco di quello che dovrebbe.",
      domanda: "Cosa fa il Comune per riportare incassi e cassa sopra le soglie già nel prossimo rendiconto?",
      fonte: "Rendiconto, allegato dei parametri di deficitarietà",
      link: "/comune#rendiconto",
    });
  }

  // Rendiconto: recupero dell'evasione fermo (niente accertato) mentre restano crediti vecchi da incassare.
  const re = d.rendiconto ? recuperoEvasione(d.rendiconto) : undefined;
  if (re && d.rendiconto && re.accertamentiCentesimi === 0 && (re.previsioneCentesimi > 0 || re.fondoCreditiCentesimi > 0)) {
    out.push({
      id: "recupero-evasione",
      area: "Entrate",
      titolo: "Nessun accertamento contro l'evasione dei tributi",
      dato: `0 € accertati nel ${d.rendiconto.anno} per il recupero dell'evasione di ${d.rendiconto.recuperoEvasione.map((r) => r.tributo).join(" e ")}${re.previsioneCentesimi > 0 ? `, su ${euro(re.previsioneCentesimi / 100)} previsti` : ""}`,
      confronto: `${euroMln(re.fondoCreditiCentesimi / 100)} accantonati per vecchi crediti da evasione che il Comune rischia di non incassare${(() => {
        const imu = d.entrate ? entrataConfrontata(d.entrate.anni, "recupero-imu").find((x) => x.anno === d.rendiconto!.anno) : undefined;
        return imu && imu.mediana > 0
          ? ` · IMU incassata dopo i controlli: ${euro(imu.perAbitante, true)} per abitante, contro una mediana di ${euro(imu.mediana)} nei ${numero(imu.conIncassi)} Comuni di confronto che la incassano`
          : "";
      })()}`,
      spiegazione:
        "Recuperare l'evasione vuol dire mandare gli avvisi a chi non ha pagato IMU o TARI. Se il Comune non lo fa, paga di più chi è in regola e il bilancio resta senza soldi. Lo scrivono gli stessi revisori: i risultati attesi non sono stati raggiunti.",
      domanda: "Perché nell'anno non è partito nessun avviso di accertamento per IMU e TARI, e quando partirà la riscossione?",
      fonte: "Relazione dei revisori sul rendiconto",
      link: "/comune#rendiconto",
    });
  }

  // Riscossione: affidamento all'esterno deciso e non ancora fatto.
  const risc = d.rendiconto ? riscossioneFerma(d.rendiconto) : null;
  if (risc && risc.mesi >= MESI_RISCOSSIONE) {
    out.push({
      id: "riscossione-esterna",
      area: "Entrate",
      titolo: "La riscossione esterna è decisa ma non ancora affidata",
      dato: `${numero(risc.mesi)} mesi dalla prima decisione della Giunta (n. ${risc.prima.numero} del ${data(risc.prima.data)}); l'ultimo atto (n. ${risc.ultima.numero} del ${data(risc.ultima.data)}) prepara ancora la gara`,
      confronto: `soglia: ${MESI_RISCOSSIONE} mesi senza affidamento · atti verificati il ${data(d.rendiconto!.verificatoIl)}`,
      spiegazione:
        "La riscossione coattiva è il recupero di tasse e multe non pagate. Il Comune ha deciso di affidarla a una società esterna perché da solo non ci riesce, ma la gara non è ancora fatta. Ogni mese di ritardo avvicina la prescrizione dei crediti più vecchi, che poi non si possono più incassare.",
      domanda: "Quanti crediti rischiano la prescrizione, e quando sarà affidata la riscossione?",
      fonte: "Delibere della Giunta e parere dei revisori sul bilancio di previsione",
      link: "/comune#riscossione",
    });
  }

  // TARI: pagamento senza pagoPA o piano finanziario non approvato a inizio anno.
  const tari = d.rendiconto?.tari;
  if (tari && (!tari.pagoPA || !tari.pianoFinanziarioApprovato)) {
    const manca = [!tari.pagoPA && "non si paga con pagoPA", !tari.pianoFinanziarioApprovato && "il piano economico finanziario non era approvato"].filter(Boolean).join(" e ");
    out.push({
      id: "tari-pagopa",
      area: "Entrate",
      titolo: !tari.pagoPA ? "La TARI non si paga con pagoPA" : "Il piano finanziario della TARI non era approvato",
      dato: `Per il ${tari.anno}, secondo i revisori, la TARI ${manca} quando è stato fatto il bilancio`,
      confronto: `gettito previsto ${euroMln(tari.gettitoPrevistoCentesimi / 100)} · pagoPA obbligatorio per i pagamenti alla pubblica amministrazione`,
      spiegazione:
        "pagoPA è il sistema nazionale con cui si pagano tasse e servizi pubblici: dice subito al Comune chi ha pagato e rende più facile riscuotere. Il piano economico finanziario stabilisce quanto costa il servizio rifiuti e quindi quanto si paga di TARI: va approvato prima delle tariffe.",
      domanda: "Da quando la TARI si può pagare con pagoPA, e quando è stato approvato il piano finanziario dell'anno?",
      fonte: "Parere dei revisori sul bilancio di previsione",
      link: "/comune#riscossione",
    });
  }

  // Incarichi ad avvocati: molti negli atti, nessuno nell'elenco dei consulenti e pochi CIG per servizi legali.
  const legali = d.incarichiLegali ? legaliPerAnno(d.incarichiLegali).filter((x) => x.atti >= SOGLIA_LEGALI_ANNO).at(-1) : undefined;
  if (legali && d.incarichiLegali && d.incarichi && legaliPubblicati(d.incarichi.incarichi).length === 0) {
    const totale = d.incarichiLegali.atti.length;
    const cig = cigLegali(d.appalti?.aggiudicazioni ?? [], d.incarichiLegali.dal).length;
    out.push({
      id: "incarichi-legali",
      area: "Incarichi",
      titolo: "Molti incarichi agli avvocati, ma non si trova quanto costano",
      dato: `${numero(legali.atti)} incarichi ad avvocati negli atti del ${legali.anno} (${numero(totale)} dal ${data(d.incarichiLegali.dal)}): nessuno è nell'elenco di consulenti e collaboratori, e la banca dati ANAC ha ${numero(cig)} CIG per servizi legali nello stesso periodo`,
      confronto: `soglia: ${SOGLIA_LEGALI_ANNO} incarichi in un anno · registro verificato il ${data(d.incarichiLegali.verificatoIl)}`,
      spiegazione:
        "Il Comune affida ad avvocati esterni la difesa nelle cause, dalle multe ai ricorsi al TAR. Un incarico legale è un contratto: ha un CIG e il suo compenso va pubblicato in Amministrazione trasparente, tra i consulenti o tra i contratti. Qui non si trova né l'uno né l'altro, quindi non si sa quanto costa il contenzioso.",
      domanda: "Dove sono pubblicati compensi e CIG degli incarichi agli avvocati, e quanto ha speso il Comune in spese legali nell'anno?",
      fonte: "Provvedimenti degli organi di indirizzo politico, Amministrazione trasparente · ANAC",
      link: "/incarichi#legali",
    });
  }

  // Stock di debito al 31 dicembre non comunicato dal Comune (lo calcola la piattaforma).
  const nonCom = debitoNonComunicato(d.pagamenti?.comuni ?? [], d.citta.ipa).slice(-3);
  if (nonCom.length > 0) {
    const ult = nonCom.at(-1)!;
    out.push({
      id: "debito-non-comunicato",
      area: "Trasparenza",
      titolo: "Il Comune non ha comunicato il suo debito verso i fornitori",
      dato: `stock al ${nonCom.map((x) => x.periodo).join(", al ")} calcolato dalla piattaforma, non comunicato dal Comune`,
      confronto: `al ${ult.periodo} l'hanno comunicato ${numero(ult.comunicatoDa)} dei ${numero(ult.enti)} Comuni di confronto`,
      spiegazione:
        "Ogni anno, entro il 31 gennaio, il Comune deve comunicare alla piattaforma dei crediti commerciali quanto deve ai fornitori al 31 dicembre (legge 145/2018, art. 1, comma 867). Se non lo fa, la piattaforma lo stima dalle fatture, che possono includere anche debiti già pagati o contestati.",
      domanda: "Perché lo stock di debito non è stato comunicato, e quale è il debito vero verso i fornitori?",
      fonte: "MEF-RGS · Piattaforma crediti commerciali",
      link: "/comune#pagamenti",
    });
  }

  // ---------------------------------------------------------------- Personale
  const dip = d.personale.dipendenti;
  if (dip.length >= 2) {
    const primo = dip[0];
    const ultimoDip = dip.at(-1)!;
    const v = variazione(ultimoDip.tempoIndeterminato, primo.tempoIndeterminato);
    if (v <= SOGLIE.caloPersonale) {
      out.push({
        id: "personale-in-calo",
        area: "Personale",
        titolo: v <= -40 ? "Il personale del Comune si è quasi dimezzato" : "Il personale del Comune è in forte calo",
        dato: `${numero(ultimoDip.tempoIndeterminato)} dipendenti stabili nel ${ultimoDip.anno}`,
        confronto: `erano ${numero(primo.tempoIndeterminato)} nel ${primo.anno} (${percentualeConSegno(v)})`,
        spiegazione: "Meno personale può voler dire uffici più lenti, meno controlli e più servizi affidati all'esterno.",
        domanda: "Quali uffici sono sotto organico e quali servizi sono stati affidati all'esterno?",
        fonte: `RGS Conto annuale ${primo.anno}-${ultimoDip.anno}`,
        link: "/personale",
      });
    }
  }

  // ---------------------------------------------------------------- Patrimonio
  const fermi = d.patrimonio.fabbricatiFermi.filter((f) => f.ente.toUpperCase().startsWith(`COMUNE DI ${d.citta.nome.toUpperCase()}`));
  const nonUsati = fermi.filter((f) => f.utilizzo === "Non utilizzato").reduce((a, f) => a + (f.fabbricati ?? 0), 0);
  const inutilizzabili = fermi.filter((f) => f.utilizzo === "Inutilizzabile").reduce((a, f) => a + (f.fabbricati ?? 0), 0);
  if (nonUsati + inutilizzabili > 0) {
    out.push({
      id: "immobili-vuoti",
      area: "Patrimonio",
      titolo: "Edifici del Comune fermi",
      dato: nonUsati + inutilizzabili === 1 ? "1 fabbricato non utilizzato o inutilizzabile" : `${numero(nonUsati + inutilizzabili)} fabbricati non utilizzati o inutilizzabili`,
      confronto: `${numero(nonUsati)} non utilizzati e ${numero(inutilizzabili)} inutilizzabili, censimento 2023`,
      spiegazione: "Un immobile pubblico fermo non produce servizi né entrate, e spesso costa in manutenzione e sicurezza.",
      domanda: "Quali sono questi immobili e cosa si intende farne: riuso, affitto o vendita?",
      fonte: "MEF · censimento immobili pubblici 2023",
      link: "/patrimonio",
    });
  }

  // ---------------------------------------------------------------- Contesto
  const medio = redditoMedio(d.irpef.citta);
  const italia = redditoMedio(d.irpef.italia);
  const v = variazione(medio, italia);
  if (v <= SOGLIE.redditoSottoItalia) {
    out.push({
      id: "redditi-bassi",
      area: "Contesto",
      titolo: "I redditi in città sono più bassi della media italiana",
      dato: `${euro(medio)} di reddito medio dichiarato nel ${d.irpef.annoImposta}`,
      confronto: `in Italia ${euro(italia)} (${percentualeConSegno(v)})`,
      spiegazione: "Dai redditi dipendono quanto può incassare il Comune e quanti servizi sociali servono in città.",
      domanda: "Come tiene conto il bilancio comunale dei redditi bassi, tra esenzioni, tariffe e servizi sociali?",
      fonte: `MEF · redditi ${d.irpef.annoImposta}`,
      link: "/redditi",
    });
  }

  // ---------------------------------------------------------------- Rifiuti
  const rf = rifiuti(d);
  if (rf && rf.rd !== null && rf.rd < rf.obiettivo) {
    out.push({
      id: "differenziata-bassa",
      area: "Rifiuti",
      titolo: "La raccolta differenziata è sotto l'obiettivo di legge",
      dato: `${percentuale(rf.rd, 1)} di raccolta differenziata nel ${rf.anno}`,
      confronto: `obiettivo di legge ${rf.obiettivo}%`,
      spiegazione: "Sotto l'obiettivo finiscono più rifiuti in discarica, che è la parte più cara dello smaltimento.",
      domanda: "Quali misure sono previste per arrivare al 65% di raccolta differenziata, e con quali tempi?",
      fonte: fonteRifiuti(rf.anno),
      link: "/rifiuti",
    });
  }
  if (rf && rf.costo !== null && rf.medCosto !== null && variazione(rf.costo, rf.medCosto) >= SOGLIE.sopraMediana) {
    out.push({
      id: "rifiuti-costo-alto",
      area: "Rifiuti",
      titolo: "Il servizio rifiuti costa più che nei Comuni simili",
      dato: `${euro(rf.costo)} per abitante nel ${rf.anno}`,
      confronto: `mediana di ${rf.nCosti} Comuni di confronto ${euro(rf.medCosto)} (${percentualeConSegno(variazione(rf.costo, rf.medCosto))})`,
      spiegazione: "È il costo totale di raccolta, trattamento, spazzamento e gestione dichiarato a ISPRA: lo pagano famiglie e imprese con la TARI.",
      domanda: "Quali voci del piano finanziario dei rifiuti costano di più, e come sono stati affidati i servizi?",
      fonte: fonteRifiuti(rf.anno),
      link: "/rifiuti",
    });
  }

  // ---------------------------------------------------------------- Appalti
  const ad = affidamentiDiretti(d);
  if (ad && ad.scarto >= SOGLIE.direttiPunti) {
    out.push({
      id: "affidamenti-diretti",
      area: "Appalti",
      titolo: "Più appalti affidati senza gara che nei Comuni simili",
      dato: `${percentuale(ad.q)} dell'importo dei CIG del ${ad.anno} con affidamento diretto`,
      confronto: `mediana di ${ad.n} Comuni di confronto ${percentuale(ad.med)} (${Math.round(ad.scarto)} punti in più)`,
      spiegazione:
        "L'affidamento diretto è legale sotto 150.000 euro per i lavori e 140.000 per servizi e forniture, ma non mette in concorrenza più operatori. La quota è calcolata sull'importo a base di gara di tutti i CIG pubblicati nell'anno, senza le adesioni a convenzioni e accordi quadro (per esempio Consip per luce e gas), dove la gara l'ha fatta la centrale di acquisto.",
      domanda: "Con quali criteri il Comune sceglie gli operatori negli affidamenti diretti, e come applica la rotazione prevista dal Codice dei contratti?",
      fonte: fonteProcedure(ad.anno),
      link: "/appalti#procedure",
    });
  }

  // Regole sulle singole aggiudicazioni (src/lib/controlli-appalti.ts): ognuna
  // indica dove leggere gli atti, non un'irregolarità.
  const agg = d.appalti?.aggiudicazioni ?? [];
  const periodo = (g: GruppoDiretti) => (g.dal === g.al ? `il ${data(g.dal)}` : `tra il ${data(g.dal)} e il ${data(g.al)}`);
  const altri = (n: number, cosa: [string, string]) => (n > 1 ? ` · ${n === 2 ? `c'è un altro ${cosa[0]}` : `ci sono altri ${n - 1} ${cosa[1]}`}` : "");

  // Solo i gruppi con oggetti simili: parti diverse di un progetto (direzione lavori,
  // un servizio, uno studio) si possono affidare separatamente.
  const cup = direttiStessoCup(agg).flatMap((g) => (g.simili ? [g.simili] : []));
  if (cup.length > 0) {
    const g = cup[0];
    out.push({
      id: "appalti-stesso-cup",
      area: "Appalti",
      titolo: "La stessa prestazione divisa in più affidamenti diretti, ognuno sotto la soglia",
      dato: `${numero(g.aggiudicazioni.length)} affidamenti diretti con lo stesso CUP ${g.chiave} e oggetti simili ${periodo(g)}, per ${euro(g.totaleCentesimi / 100)} in tutto`,
      confronto: `ognuno sotto la soglia di ${euro(g.sogliaCentesimi / 100)} oltre la quale serve una procedura; insieme la superano${altri(cup.length, ["progetto", "progetti"])}`,
      spiegazione:
        `Il Codice dei contratti vieta di dividere un appalto per restare sotto le soglie dell'affidamento diretto (D.Lgs. 36/2023, art. 14, comma 6). La regola guarda gli affidamenti diretti con lo stesso CUP registrati in ${REGOLE_CONTROLLI.giorniCup} giorni e con oggetti simili: se gli oggetti sono diversi (per esempio direzione lavori e un servizio) non conta.`,
      domanda: `Perché la stessa prestazione del progetto con CUP ${g.chiave} è stata affidata in ${g.aggiudicazioni.length} parti senza gara?`,
      fonte: "ANAC · banca dati dei contratti pubblici",
      link: "/appalti#controlli",
    });
  }

  const ripetuti = direttiStessoOperatore(agg);
  if (ripetuti.length > 0) {
    const g = ripetuti[0];
    out.push({
      id: "appalti-stesso-operatore",
      area: "Appalti",
      titolo: "Lo stesso operatore scelto più volte senza gara",
      dato: `${g.chiave}: ${numero(g.aggiudicazioni.length)} affidamenti diretti ${periodo(g)}, per ${euro(g.totaleCentesimi / 100)}`,
      confronto: `ognuno sotto la soglia di ${euro(g.sogliaCentesimi / 100)}; insieme la superano${altri(ripetuti.length, ["operatore", "operatori"])}`,
      spiegazione:
        "Il Codice dei contratti chiede di ruotare gli operatori negli affidamenti diretti (D.Lgs. 36/2023, art. 49). La regola guarda chi ha ricevuto almeno tre affidamenti diretti in un anno, esclusi le adesioni a convenzioni e i possibili CIG doppi: un servizio continuativo affidato a pezzi, per esempio con proroghe, andrebbe messo a gara.",
      domanda: `Perché ${g.chiave} ha ricevuto ${g.aggiudicazioni.length} affidamenti diretti in un anno, e quando il servizio sarà messo a gara?`,
      fonte: "ANAC · banca dati dei contratti pubblici",
      link: "/appalti#controlli",
    });
  }

  const sopra = direttiSopraSoglia(agg);
  if (sopra.length > 0) {
    const top = sopra[0];
    const tot = sopra.reduce((t, a) => t + (a.importoCentesimi ?? 0), 0);
    out.push({
      id: "appalti-diretti-sopra-soglia",
      area: "Appalti",
      titolo: "Affidamenti diretti registrati sopra la soglia di legge",
      dato: `${numero(sopra.length)} ${sopra.length === 1 ? "affidamento diretto" : "affidamenti diretti"} per ${euroMln(tot / 100)}; il più alto ${euro((top.importoCentesimi ?? 0) / 100)} (${top.fornitori.join(", ")})`,
      confronto: "soglie dell'affidamento diretto: 150.000 € per i lavori, 140.000 € per servizi e forniture",
      spiegazione:
        "Sopra soglia l'affidamento diretto non è ammesso. La regola esclude le adesioni a convenzioni e accordi quadro (per esempio Consip), che in ANAC hanno un CIG «padre» o sono dichiarate nell'oggetto: per questi CIG non c'è né l'uno né l'altro. Può essere un dato registrato male, ma va chiarito.",
      domanda: `Con quale procedura è stato scelto ${top.fornitori.join(", ")} per ${euro((top.importoCentesimi ?? 0) / 100)} (CIG ${top.cig}), e perché all'ANAC risulta un affidamento diretto?`,
      fonte: "ANAC · banca dati dei contratti pubblici",
      link: "/appalti#controlli",
    });
  }

  const sola = gareConUnaOfferta(agg);
  if (sola.length > 0) {
    const top = sola[0];
    const tot = sola.reduce((t, a) => t + (a.importoCentesimi ?? 0), 0);
    const senzaRibasso = sola.filter((a) => a.ribasso === 0).length;
    out.push({
      id: "appalti-una-offerta",
      area: "Appalti",
      titolo: sola.length === 1 ? "Una gara grande con una sola offerta" : "Gare grandi con una sola offerta",
      dato: `${numero(sola.length)} ${sola.length === 1 ? "gara" : "gare"} per ${euroMln(tot / 100)} con una sola offerta${senzaRibasso ? `, ${senzaRibasso === sola.length ? (sola.length === 1 ? "senza" : "tutte senza") : `${numero(senzaRibasso)} senza`} ribasso` : ""}`,
      confronto: `la più grande: ${euroMln((top.importoCentesimi ?? 0) / 100)} (CIG ${top.cig})`,
      spiegazione:
        "Con un solo concorrente il prezzo non lo fa la concorrenza. Se la gara si aggiudica sulla qualità dell'offerta tecnica e il prezzo è fisso, il ribasso è zero: allora conta ancora di più chi poteva partecipare. I requisiti chiesti dal bando (fatturato, esperienza, sede) possono restringere la platea. Non è un'irregolarità, ma la contendibilità della gara va verificata.",
      domanda: `Quali requisiti di partecipazione chiedeva il bando del CIG ${top.cig}, quanti operatori hanno chiesto i documenti, e perché è arrivata una sola offerta?`,
      fonte: "ANAC · banca dati dei contratti pubblici, aggiudicazioni",
      link: "/appalti#una-offerta",
    });
  }

  // ---------------------------------------------------------------- Trasparenza
  const tr = d.trasparenza;
  if (tr) {
    const ritardi = bilanciInRitardo(tr);
    if (ritardi.length > 0) {
      const peggiore = ritardi[0];
      out.push({
        id: "bilanci-in-ritardo",
        area: "Trasparenza",
        titolo: "Bilanci approvati molto dopo la scadenza",
        dato: `${numero(ritardi.length)} bilanci su ${tr.bilanci.length} approvati oltre ${TOLLERANZA_BILANCI_GIORNI} giorni dopo la scadenza; il più tardi è il ${peggiore.documento.replace(/^\w/, (c) => c.toLowerCase())}, ${durata(peggiore.giorni)} dopo`,
        confronto: `ultimo: ${tr.bilanci.at(-1)!.documento.replace(/^\w/, (c) => c.toLowerCase())}, approvato il ${data(tr.bilanci.at(-1)!.approvato)} (scadenza ${data(tr.bilanci.at(-1)!.scadenza)})`,
        spiegazione:
          "Il rendiconto va approvato entro il 30 aprile dell'anno dopo e il bilancio di previsione entro il 31 dicembre dell'anno prima (lo Stato spesso rinvia questa scadenza di un paio di mesi, per questo si contano i ritardi oltre 60 giorni). Senza bilanci approvati in tempo il Consiglio comunale e i cittadini non sanno come stanno i conti, e il Comune lavora in esercizio provvisorio.",
        domanda: "Perché i bilanci arrivano con tanto ritardo, e quando il Comune tornerà a rispettare le scadenze?",
        fonte: `Delibere del Comune · verifica del ${data(tr.verificatoIl)}`,
        link: "/trasparenza#bilanci",
      });
    }
    const mancano = obblighiDaGuardare(tr);
    if (mancano.length > 0) {
      const vuote = mancano.filter((o) => o.stato === "vuota").length;
      out.push({
        id: "obblighi-trasparenza",
        area: "Trasparenza",
        titolo: "Sezioni di Amministrazione trasparente vuote o ferme",
        dato: `${numero(mancano.length)} sezioni obbligatorie su pagamenti, debiti, bilanci e contributi vuote, ferme o incomplete${vuote ? `; ${vuote} sono del tutto vuote` : ""}`,
        confronto: `tra queste: ${mancano.slice(0, 3).map((o) => o.sezione.split(" · ").at(-1)!.toLowerCase()).join(", ")} · verifica del ${data(tr.verificatoIl)}`,
        spiegazione:
          "Il D.Lgs. 33/2013 dice cosa ogni Comune deve pubblicare in Amministrazione trasparente e con quale cadenza: pagamenti, debiti, bilanci, società partecipate, contributi. Una sezione vuota vuol dire che i cittadini non possono controllare quei soldi senza chiederli con l'accesso civico.",
        domanda: "Quando il Comune pubblicherà i dati mancanti, a partire dai pagamenti e dai debiti verso i fornitori?",
        fonte: `Amministrazione trasparente del Comune · verifica del ${data(tr.verificatoIl)}`,
        link: "/trasparenza",
      });
    }
  }

  // ---------------------------------------------------------------- Incarichi
  // Regola: almeno un incarico pubblicato dal Comune in un anno in cui PerlaPA
  // non ne riporta nessuno comunicato dal Comune.
  const nc = d.incarichi ? nonComunicati(d.incarichi) : null;
  if (nc) {
    out.push({
      id: "incarichi-non-comunicati",
      area: "Incarichi",
      titolo: "Incarichi di consulenza pubblicati dal Comune ma non comunicati alla banca dati nazionale",
      dato: `${numero(nc.incarichi)} ${nc.incarichi === 1 ? "incarico" : "incarichi"} iniziati ${nc.dal === nc.al ? `nel ${nc.dal}` : `tra il ${nc.dal} e il ${nc.al}`}, per ${euro(nc.centesimi / 100)} lordi, nell'elenco di Amministrazione trasparente`,
      confronto: `nessuno comunicato a PerlaPA, la banca dati Consulenti pubblici della Funzione pubblica (dati letti il ${data(nc.controllatoIl)})${nc.dipendentiAutorizzati ? `; negli stessi anni il Comune vi ha comunicato ${numero(nc.dipendentiAutorizzati)} autorizzazioni ai propri dipendenti` : ""}`,
      spiegazione:
        "Ogni incarico va pubblicato sul sito del Comune e comunicato al Dipartimento della funzione pubblica (art. 15, comma 2, del D.Lgs. 33/2013 e art. 53, comma 14, del D.Lgs. 165/2001): per legge sono le due condizioni perché l'atto sia efficace e il compenso si possa pagare. Gli incarichi sono pubblicati; la comunicazione alla banca dati non risulta.",
      domanda: "Perché gli incarichi di consulenza e collaborazione non risultano comunicati alla banca dati Consulenti pubblici (PerlaPA), e quando il Comune li comunicherà?",
      fonte: "Amministrazione trasparente del Comune · Funzione pubblica, banca dati Consulenti pubblici",
      link: "/incarichi#perlapa",
    });
  }
  return out;
}

/**
 * Il rovescio dello specchietto: punti in cui i dati dicono che il Comune va
 * bene. Stesse regole fisse, per non mostrare solo ciò che non va.
 */
export function calcolaCoseCheVanno(d: DatiSegnali): Segnale[] {
  const out: Segnale[] = [];
  const rf = rifiuti(d);
  if (rf && rf.rd !== null && rf.rd >= rf.obiettivo) {
    out.push({
      id: "differenziata-sopra-obiettivo",
      area: "Rifiuti",
      titolo: "La raccolta differenziata supera l'obiettivo di legge",
      dato: `${percentuale(rf.rd, 1)} di raccolta differenziata nel ${rf.anno}`,
      confronto: `obiettivo di legge ${rf.obiettivo}%`,
      spiegazione: "Più differenziata vuol dire meno rifiuti in discarica, che è la parte più cara dello smaltimento.",
      domanda: "Quanto ricava il Comune dalla vendita dei materiali differenziati, e quei soldi riducono la TARI?",
      fonte: fonteRifiuti(rf.anno),
      link: "/rifiuti",
    });
  }
  if (rf && rf.costo !== null && rf.medCosto !== null && rf.costo < rf.medCosto) {
    out.push({
      id: "rifiuti-costo-basso",
      area: "Rifiuti",
      titolo: "Il servizio rifiuti costa meno che nei Comuni simili",
      dato: `${euro(rf.costo)} per abitante nel ${rf.anno}`,
      confronto: `mediana di ${rf.nCosti} Comuni di confronto ${euro(rf.medCosto)} (${percentualeConSegno(variazione(rf.costo, rf.medCosto))})`,
      spiegazione: "È il costo totale del servizio dichiarato a ISPRA, la base su cui si calcola la TARI.",
      domanda: "Il costo basso corrisponde a un servizio completo, con spazzamento, centri di raccolta e porta a porta?",
      fonte: fonteRifiuti(rf.anno),
      link: "/rifiuti",
    });
  }
  const cm = d.pagamenti?.comuni.find((c) => c.ipa === d.citta.ipa);
  if (!cm) return out;

  const ultimo = cm.tempi.filter((t) => t.completo && t.ritardoGiorni !== null).at(-1);
  if (ultimo && (ultimo.ritardoGiorni ?? 0) < 0) {
    const vicini = d.pagamenti!.comuni.filter((c) => c.ipa !== d.citta.ipa).map((c) => c.tempi.find((t) => t.periodo === ultimo.periodo)?.ritardoGiorni);
    const piuLenti = vicini.filter((v) => v !== null && v !== undefined && v > ultimo.ritardoGiorni!).length;
    out.push({
      id: "paga-in-anticipo",
      area: "Pagamenti",
      titolo: "Il Comune paga i fornitori prima della scadenza",
      dato: `in media ${numero(Math.round(-ultimo.ritardoGiorni!))} giorni prima della scadenza nel ${ultimo.periodo}`,
      confronto: `tempo medio di pagamento ${numero(Math.round(ultimo.pagamentoGiorni ?? 0))} giorni · più puntuale di ${piuLenti} Comuni di confronto su ${vicini.length}`,
      spiegazione: "Pagare in tempo evita interessi di mora e rende il Comune un cliente affidabile per le imprese.",
      domanda: "Come si mantiene questa puntualità anche con meno personale?",
      fonte: "MEF-RGS · Piattaforma crediti commerciali",
      link: "/comune#pagamenti",
    });
  }

  const debiti = cm.debito.filter((x) => x.completo && x.centesimi !== null);
  if (debiti.length >= 2) {
    const primo = debiti[0];
    const ultimoD = debiti.at(-1)!;
    const v = variazione(ultimoD.centesimi!, primo.centesimi!);
    if (v <= SOGLIE.caloDebito) {
      out.push({
        id: "debito-commerciale-in-calo",
        area: "Pagamenti",
        titolo: "I debiti scaduti verso i fornitori sono calati molto",
        dato: `${euroMln(ultimoD.centesimi! / 100)} al ${ultimoD.periodo}`,
        confronto: `erano ${euroMln(primo.centesimi! / 100)} al ${primo.periodo} (${percentualeConSegno(v)})`,
        spiegazione: "È il totale delle fatture scadute e non ancora pagate, come comunicato alla piattaforma nazionale.",
        domanda: "Quanto resta dei debiti più vecchi, e ci sono contenziosi aperti con i fornitori?",
        fonte: "MEF-RGS · Piattaforma crediti commerciali",
        link: "/comune#pagamenti",
      });
    }
  }

  const ad = affidamentiDiretti(d);
  if (ad && ad.scarto <= -SOGLIE.direttiPunti) {
    out.push({
      id: "affidamenti-diretti-pochi",
      area: "Appalti",
      titolo: "Meno appalti affidati senza gara che nei Comuni simili",
      dato: `${percentuale(ad.q)} dell'importo dei CIG del ${ad.anno} con affidamento diretto`,
      confronto: `mediana di ${ad.n} Comuni di confronto ${percentuale(ad.med)} (${Math.round(-ad.scarto)} punti in meno)`,
      spiegazione: "Una quota più bassa vuol dire che una parte maggiore dell'importo passa per procedure in cui più operatori presentano un'offerta.",
      domanda: "Le gare hanno avuto più offerte, e con quali ribassi?",
      fonte: fonteProcedure(ad.anno),
      link: "/appalti#procedure",
    });
  }

  return out;
}
