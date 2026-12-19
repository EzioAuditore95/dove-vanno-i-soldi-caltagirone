// Controlli sulle aggiudicazioni ANAC con regole fisse: affidamenti diretti
// che insieme superano la soglia (stesso CUP o stesso operatore), affidamenti
// diretti registrati sopra soglia e possibili CIG registrati due volte.
// Ogni controllo indica dove guardare negli atti, non un'irregolarità.
//
// Funzioni pure: i test le eseguono con Node sui dati reali.

/** Il minimo di un'aggiudicazione che serve ai controlli. */
export type AggiudicazioneControllo = {
  cig: string;
  data: string | null;
  importoCentesimi: number | null;
  fornitori: string[];
  oggetto?: string;
  procedura?: string;
  contratto?: string;
  cup?: string[];
  /** CIG «padre» della convenzione o dell'accordo quadro da cui discende il contratto (per esempio Consip). */
  accordoQuadro?: string;
  /** Dalla scheda ANAC dell'aggiudicazione, quando c'è: offerte ammesse, imprese offerenti, ribasso in %, criterio. */
  offerte?: number;
  offerenti?: number;
  ribasso?: number;
  criterio?: string;
};

/**
 * Soglie dell'affidamento diretto (D.Lgs. 36/2023, art. 50, comma 1): si può
 * affidare senza gara un importo *inferiore* a 150.000 euro per i lavori e a
 * 140.000 euro per servizi e forniture. In centesimi.
 */
export const SOGLIE_DIRETTI = { lavori: 15_000_000, altri: 14_000_000 } as const;

export const REGOLE_CONTROLLI = {
  /** Affidamenti diretti con lo stesso CUP: quanti giorni al massimo tra il primo e l'ultimo. */
  giorniCup: 30,
  /** Affidamenti diretti allo stesso operatore: in quanti giorni. */
  giorniOperatore: 365,
  /** Quanti affidamenti diretti servono perché il gruppo conti. */
  minimo: 3,
  /** Stesso operatore e stesso importo entro questi giorni: possibile CIG doppio. */
  giorniDoppio: 40,
  /** Oggetti «simili»: quota minima di parole in comune (indice di Jaccard). */
  somiglianza: 0.5,
  /** Gare da guardare per la concorrenza: almeno questo importo, in centesimi. */
  garaGrande: 100_000_000,
} as const;

const DIRETTO = /^AFFIDAMENTO DIRETTO/i;
/** Adesioni a convenzioni e accordi di centrali di acquisto dichiarate nell'oggetto. */
const CONVENZIONE = /CONVENZION|CONSIP|ADESION/i;

/**
 * Adesione a una convenzione o a un accordo quadro (per esempio Consip): la gara
 * l'ha fatta la centrale di acquisto e il Comune fa solo l'ordine, anche se ad
 * ANAC risulta un affidamento diretto. Lo dice il CIG «padre» registrato in
 * ANAC; senza, l'oggetto che lo dichiara.
 */
export const adesione = (a: Pick<AggiudicazioneControllo, "accordoQuadro" | "oggetto">) => !!a.accordoQuadro || CONVENZIONE.test(a.oggetto ?? "");
/** Affidamento diretto «puro»: registrato come diretto e non discendente da una convenzione o da un accordo quadro. */
export const direttoPuro = (a: AggiudicazioneControllo) => DIRETTO.test(a.procedura ?? "") && !adesione(a);
const SENZA_NOME = /^denominazione non disponibile/i;

export const sogliaDi = (contratto: string | undefined) => (/^LAVORI/i.test(contratto ?? "") ? SOGLIE_DIRETTI.lavori : SOGLIE_DIRETTI.altri);
const importo = (a: AggiudicazioneControllo) => a.importoCentesimi ?? 0;
const giorno = (s: string) => Date.parse(`${s}T00:00:00Z`) / 86_400_000;
const chiaveFornitori = (a: AggiudicazioneControllo) => [...a.fornitori].map((f) => f.trim().toUpperCase()).sort().join(" + ");
const conNome = (a: AggiudicazioneControllo) => a.fornitori.length > 0 && !a.fornitori.some((f) => SENZA_NOME.test(f));
const perData = (a: AggiudicazioneControllo, b: AggiudicazioneControllo) => (a.data ?? "").localeCompare(b.data ?? "") || a.cig.localeCompare(b.cig);

export type PossibileDoppio = {
  fornitori: string;
  importoCentesimi: number;
  /** I CIG dello stesso gruppo, dal più vecchio. */
  aggiudicazioni: AggiudicazioneControllo[];
  /** Quanto il gruppo aggiunge al totale se i CIG oltre il primo fossero doppioni. */
  eccedenzaCentesimi: number;
};

/**
 * Possibili CIG doppi: stesso operatore (con il nome), stesso importo, CIG
 * diversi registrati entro {@link REGOLE_CONTROLLI.giorniDoppio} giorni. Possono
 * essere doppioni, CIG annullati e rifatti o lotti uguali: lo dicono solo gli atti.
 */
export function possibiliDoppi(aggiudicazioni: AggiudicazioneControllo[]): PossibileDoppio[] {
  const gruppi = new Map<string, AggiudicazioneControllo[]>();
  for (const a of aggiudicazioni) {
    if (!a.data || importo(a) <= 0 || !conNome(a)) continue;
    const k = `${chiaveFornitori(a)}|${importo(a)}`;
    gruppi.set(k, [...(gruppi.get(k) ?? []), a]);
  }
  const out: PossibileDoppio[] = [];
  for (const lista of gruppi.values()) {
    const ordinate = [...new Map(lista.map((a) => [a.cig, a])).values()].sort(perData);
    let corrente: AggiudicazioneControllo[] = [];
    const chiudi = () => {
      if (corrente.length >= 2) {
        out.push({ fornitori: chiaveFornitori(corrente[0]), importoCentesimi: importo(corrente[0]), aggiudicazioni: corrente, eccedenzaCentesimi: importo(corrente[0]) * (corrente.length - 1) });
      }
    };
    for (const a of ordinate) {
      const ultimo = corrente.at(-1);
      if (ultimo && giorno(a.data!) - giorno(ultimo.data!) > REGOLE_CONTROLLI.giorniDoppio) {
        chiudi();
        corrente = [];
      }
      corrente.push(a);
    }
    chiudi();
  }
  return out.sort((a, b) => b.eccedenzaCentesimi - a.eccedenzaCentesimi);
}

/** Le aggiudicazioni senza i CIG che {@link possibiliDoppi} considera ripetuti (resta il primo di ogni gruppo). */
export function senzaDoppi<T extends AggiudicazioneControllo>(aggiudicazioni: T[]): T[] {
  const ripetuti = new Set(possibiliDoppi(aggiudicazioni).flatMap((g) => g.aggiudicazioni.slice(1).map((a) => a.cig)));
  return aggiudicazioni.filter((a) => !ripetuti.has(a.cig));
}

export type GruppoDiretti = {
  /** Il CUP o il nome dell'operatore. */
  chiave: string;
  aggiudicazioni: AggiudicazioneControllo[];
  totaleCentesimi: number;
  sogliaCentesimi: number;
  dal: string;
  al: string;
  giorni: number;
};

/** Affidamenti diretti sotto soglia, senza adesioni a convenzioni e senza i possibili doppi. */
function direttiSottoSoglia(aggiudicazioni: AggiudicazioneControllo[]) {
  return senzaDoppi(aggiudicazioni).filter(
    (a) => a.data && direttoPuro(a) && importo(a) > 0 && importo(a) < sogliaDi(a.contratto),
  );
}

/**
 * Raggruppa per chiave gli affidamenti diretti sotto soglia registrati entro
 * `giorni` dal primo del gruppo; restano i gruppi di almeno
 * {@link REGOLE_CONTROLLI.minimo} affidamenti che insieme arrivano alla soglia
 * (quella dei lavori solo se sono tutti lavori).
 */
function gruppiSopraSoglia(lista: AggiudicazioneControllo[], chiavi: (a: AggiudicazioneControllo) => string[], giorni: number): GruppoDiretti[] {
  const perChiave = new Map<string, AggiudicazioneControllo[]>();
  for (const a of lista) for (const k of chiavi(a)) perChiave.set(k, [...(perChiave.get(k) ?? []), a]);
  const out: GruppoDiretti[] = [];
  for (const [chiave, tutte] of perChiave) {
    const ordinate = [...tutte].sort(perData);
    let i = 0;
    while (i < ordinate.length) {
      const inizio = giorno(ordinate[i].data!);
      let j = i;
      while (j + 1 < ordinate.length && giorno(ordinate[j + 1].data!) - inizio <= giorni) j++;
      const gruppo = ordinate.slice(i, j + 1);
      const totale = gruppo.reduce((t, a) => t + importo(a), 0);
      const soglia = gruppo.every((a) => sogliaDi(a.contratto) === SOGLIE_DIRETTI.lavori) ? SOGLIE_DIRETTI.lavori : SOGLIE_DIRETTI.altri;
      if (gruppo.length >= REGOLE_CONTROLLI.minimo && totale >= soglia) {
        const dal = gruppo[0].data!;
        const al = gruppo.at(-1)!.data!;
        out.push({ chiave, aggiudicazioni: gruppo, totaleCentesimi: totale, sogliaCentesimi: soglia, dal, al, giorni: giorno(al) - giorno(dal) });
        i = j + 1;
      } else i++;
    }
  }
  return out.sort((a, b) => b.totaleCentesimi - a.totaleCentesimi);
}

// Parole che non dicono quale prestazione è: restano le altre per confrontare gli oggetti.
const PAROLE_VUOTE = new Set(
  "AFFIDAMENTO AFFIDAMENTI SERVIZIO SERVIZI FORNITURA FORNITURE LAVORI INCARICO PRESTAZIONE PRESTAZIONI PROGETTO INTERVENTO INTERVENTI REALIZZAZIONE RELATIVO RELATIVI RELATIVA DELLA DELLE DEGLI DELLO NELLA NELLE PER CON TRA FRA COMUNE".split(" "),
);
const parole = (s: string | undefined) =>
  new Set(
    (s ?? "")
      .toUpperCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .split(/[^A-Z0-9]+/)
      .filter((p) => p.length >= 4 && !PAROLE_VUOTE.has(p) && !/^[A-Z]\d{2}[A-Z]\d+/.test(p)),
  );

/** Due oggetti descrivono la stessa prestazione: abbastanza parole in comune ({@link REGOLE_CONTROLLI.somiglianza}). */
export function oggettiSimili(a: string | undefined, b: string | undefined): boolean {
  const pa = parole(a);
  const pb = parole(b);
  if (pa.size === 0 || pb.size === 0) return false;
  const comuni = [...pa].filter((p) => pb.has(p)).length;
  return comuni / (pa.size + pb.size - comuni) >= REGOLE_CONTROLLI.somiglianza;
}

/** Il più grande insieme di affidamenti con oggetti simili fra loro (anche a catena). */
function stessaPrestazione(lista: AggiudicazioneControllo[]): AggiudicazioneControllo[] {
  const visti = new Set<number>();
  let migliore: AggiudicazioneControllo[] = [];
  for (let i = 0; i < lista.length; i++) {
    if (visti.has(i)) continue;
    const gruppo = [i];
    visti.add(i);
    for (let k = 0; k < gruppo.length; k++) {
      for (let j = 0; j < lista.length; j++) {
        if (!visti.has(j) && oggettiSimili(lista[gruppo[k]].oggetto, lista[j].oggetto)) {
          visti.add(j);
          gruppo.push(j);
        }
      }
    }
    const g = gruppo.map((x) => lista[x]);
    if (g.length > migliore.length || (g.length === migliore.length && g.reduce((t, a) => t + importo(a), 0) > migliore.reduce((t, a) => t + importo(a), 0))) migliore = g;
  }
  return migliore.sort(perData);
}

export type GruppoCup = GruppoDiretti & {
  /**
   * Gli affidamenti del gruppo con oggetti simili, se sono almeno
   * {@link REGOLE_CONTROLLI.minimo} e insieme superano la soglia: la stessa
   * prestazione divisa in parti. null se gli oggetti sono diversi.
   */
  simili: GruppoDiretti | null;
};

/**
 * Lo stesso progetto (stesso CUP) affidato in più parti senza gara: almeno
 * {@link REGOLE_CONTROLLI.minimo} affidamenti diretti, ognuno sotto soglia, in
 * {@link REGOLE_CONTROLLI.giorniCup} giorni, che insieme la superano. Il Codice
 * vieta di dividere un appalto per stare sotto le soglie (D.Lgs. 36/2023, art. 14, comma 6),
 * ma un progetto può avere parti davvero diverse: va letto negli atti.
 */
export function direttiStessoCup(aggiudicazioni: AggiudicazioneControllo[]): GruppoCup[] {
  return gruppiSopraSoglia(direttiSottoSoglia(aggiudicazioni), (a) => a.cup ?? [], REGOLE_CONTROLLI.giorniCup).map((g) => {
    const simili = stessaPrestazione(g.aggiudicazioni);
    const totale = simili.reduce((t, a) => t + importo(a), 0);
    if (simili.length < REGOLE_CONTROLLI.minimo || totale < g.sogliaCentesimi) return { ...g, simili: null };
    const dal = simili[0].data!;
    const al = simili.at(-1)!.data!;
    return { ...g, simili: { ...g, aggiudicazioni: simili, totaleCentesimi: totale, dal, al, giorni: giorno(al) - giorno(dal) } };
  });
}

/** Quante offerte ha avuto la gara: le offerte ammesse, o le imprese offerenti se ANAC non le dà (o scrive 0). */
export const offerteDi = (a: AggiudicazioneControllo) => (a.offerte ? a.offerte : a.offerenti);

/**
 * Gare vere e proprie (non affidamenti diretti né adesioni) da almeno
 * {@link REGOLE_CONTROLLI.garaGrande} con una sola offerta, secondo la
 * scheda ANAC dell'aggiudicazione. Con un solo concorrente il prezzo non lo fa
 * la concorrenza: contano i requisiti chiesti per partecipare.
 */
export function gareConUnaOfferta(aggiudicazioni: AggiudicazioneControllo[]): AggiudicazioneControllo[] {
  return aggiudicazioni
    .filter((a) => !DIRETTO.test(a.procedura ?? "") && !adesione(a) && importo(a) >= REGOLE_CONTROLLI.garaGrande && offerteDi(a) === 1)
    .sort((a, b) => importo(b) - importo(a));
}

/**
 * Lo stesso operatore scelto più volte senza gara: almeno
 * {@link REGOLE_CONTROLLI.minimo} affidamenti diretti sotto soglia in un anno,
 * che insieme la superano. Il Codice chiede di ruotare gli operatori (art. 49).
 */
export function direttiStessoOperatore(aggiudicazioni: AggiudicazioneControllo[]): GruppoDiretti[] {
  const singoli = direttiSottoSoglia(aggiudicazioni).filter((a) => a.fornitori.length === 1 && conNome(a));
  return gruppiSopraSoglia(singoli, (a) => [a.fornitori[0].trim().toUpperCase()], REGOLE_CONTROLLI.giorniOperatore);
}

/**
 * Affidamenti diretti registrati con un importo pari o sopra la soglia, escluse
 * le adesioni a convenzioni e accordi quadro (CIG «padre» in ANAC o oggetto che
 * lo dichiara) e i possibili doppi.
 */
export function direttiSopraSoglia(aggiudicazioni: AggiudicazioneControllo[]): AggiudicazioneControllo[] {
  return senzaDoppi(aggiudicazioni)
    .filter((a) => direttoPuro(a) && importo(a) >= sogliaDi(a.contratto))
    .sort((a, b) => importo(b) - importo(a));
}

export type ProgettoCup = { cup: string | null; stato: string; soggettoAttuatore: string };

/**
 * Progetti in corso senza nessuna aggiudicazione ANAC con il loro CUP, nel
 * periodo coperto dai dati degli appalti. Un progetto può essere stato
 * appaltato prima di quel periodo, o non avere appalti (personale proprio,
 * convenzioni, contributi): è un controllo da fare, non una prova.
 */
export function progettiSenzaAppalto<P extends ProgettoCup>(progetti: P[], aggiudicazioni: AggiudicazioneControllo[], soloDi?: (soggetto: string) => boolean): P[] {
  const cups = new Set(aggiudicazioni.flatMap((a) => a.cup ?? []));
  return progetti.filter((p) => p.stato === "In Corso" && !!p.cup && !cups.has(p.cup) && (!soloDi || soloDi(p.soggettoAttuatore)));
}
