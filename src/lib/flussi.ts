// Chi paga il Comune e chi viene pagato: gli incassi e i pagamenti SIOPE già
// estratti (entrate.json e voci.json) letti per controparte invece che per titolo.
// La classificazione segue i codici del piano dei conti (D.Lgs. 118/2011) ed è
// ripresa dalla mappa dei Comuni di DoveVannoINostriSoldi (comuni_map_flows.py),
// tranne le entrate in conto capitale non specificate, che qui stanno in «altro».
//
// I soldi di passaggio (partite di giro, anticipazioni, da regolarizzare) restano
// fuori, come nel resto del sito. Funzioni pure: i test le eseguono con Node.

type Voce = { codice: string; centesimi: number };
export type AnnoIncassi = { anno: number; completo: boolean; citta: { propriCentesimi: number; voci: Voce[] } };
export type AnnoPagamenti = { anno: number; completo: boolean; citta: { macro: Voce[]; voci: Voce[] } };

export type Controparte = { id: string; nome: string; spiegazione: string };

export const CHI_PAGA = [
  { id: "stato", nome: "Lo Stato", spiegazione: "Fondi dei ministeri per servizi e opere, compreso il Fondo di solidarietà comunale" },
  { id: "tributi", nome: "Chi paga le tasse locali", spiegazione: "IMU, TARI, addizionale IRPEF e altri tributi di cittadini e imprese" },
  { id: "regione", nome: "La Regione", spiegazione: "Contributi per servizi e opere" },
  { id: "tariffe", nome: "Chi paga servizi, affitti e multe", spiegazione: "Rette, canoni, sanzioni e altre entrate" },
  { id: "patrimonio", nome: "Chi compra beni o costruisce", spiegazione: "Vendite di beni comunali e permessi di costruire" },
  { id: "enti", nome: "Altri enti locali", spiegazione: "Province, altri Comuni e altre amministrazioni del territorio" },
  { id: "privati", nome: "Imprese e associazioni, con contributi", spiegazione: "Contributi di privati al Comune" },
  { id: "ue", nome: "L'Unione europea, direttamente", spiegazione: "I fondi europei che passano da Stato e Regione sono contati lì" },
  { id: "prestiti", nome: "Banche, con nuovi prestiti", spiegazione: "Mutui e altri prestiti incassati" },
  { id: "altro", nome: "Altro", spiegazione: "Soprattutto entrate per investimenti che il Comune registra senza dire da chi arrivano" },
] as const satisfies readonly Controparte[];

export const CHI_VIENE_PAGATO = [
  { id: "fornitori", nome: "Fornitori di beni e servizi", spiegazione: "Rifiuti, energia, servizi sociali, manutenzioni, professionisti" },
  { id: "personale", nome: "Dipendenti", spiegazione: "Stipendi e contributi" },
  { id: "opere", nome: "Imprese per opere e acquisti durevoli", spiegazione: "Lavori pubblici, terreni, attrezzature" },
  { id: "banche", nome: "Banche e altri finanziatori", spiegazione: "Rate e interessi dei prestiti" },
  { id: "enti", nome: "Altri enti locali", spiegazione: "Soldi girati ad altri Comuni e amministrazioni del territorio" },
  { id: "famiglie", nome: "Famiglie", spiegazione: "Sussidi, assegni e rimborsi" },
  { id: "imprese", nome: "Imprese, con contributi", spiegazione: "Contributi, non pagamenti per lavori o forniture" },
  { id: "associazioni", nome: "Associazioni", spiegazione: "Contributi a enti senza scopo di lucro" },
  { id: "stato", nome: "Lo Stato", spiegazione: "Contributi, restituzioni e IVA versata" },
  { id: "regione", nome: "La Regione", spiegazione: "IRAP e contributi" },
  { id: "altro", nome: "Altro", spiegazione: "Assicurazioni, sentenze, rimborsi e voci che il Comune registra senza dire a chi vanno" },
] as const satisfies readonly Controparte[];

export type IdPaga = (typeof CHI_PAGA)[number]["id"];
export type IdPagato = (typeof CHI_VIENE_PAGATO)[number]["id"];

/** Amministrazione pubblica: il livello `i` del codice dice se è centrale, locale o di previdenza; il successivo distingue le Regioni. */
function amministrazione(c: string[], i: number): "stato" | "regione" | "enti" | "altro" {
  if (c[i] === "01" || c[i] === "03") return "stato";
  if (c[i] === "02") return c[i + 1] === "001" ? "regione" : "enti";
  return "altro"; // organismi interni
}

/** Da chi arriva un incasso; null per i soldi di passaggio. */
export function chiPaga(codice: string): IdPaga | null {
  const c = codice.split(".");
  switch (c[0]) {
    case "0": case "7": case "9":
      return null;
    case "1":
      return c[1] === "03" ? (c[2] === "01" ? "stato" : "regione") : "tributi";
    case "2":
      return c[2] === "01" ? amministrazione(c, 3) : c[2] === "05" ? "ue" : "privati";
    case "3":
      // La tariffa sui rifiuti sta con la TARI, come in entrate.json.
      return codice.startsWith("3.01.02.01.021") ? "tributi" : "tariffe";
    case "4":
      if (c[1] === "01") return "tributi";
      if (c[1] === "02") return c[2] === "01" || c[2] === "06" ? amministrazione(c, 3) : c[2] === "05" ? "ue" : "privati";
      if (c[1] === "03") {
        if (["01", "04", "07", "10"].includes(c[2])) return amministrazione(c, 3);
        return ["06", "09", "14"].includes(c[2]) ? "ue" : "privati";
      }
      // 4.04 vendite, 4.05.01 permessi di costruire; il resto del 4.05 (rimborsi, voci n.a.c.) non dice chi paga.
      return c[1] === "04" || c[2] === "01" ? "patrimonio" : "altro";
    case "5":
      return "patrimonio";
    case "6":
      return "prestiti";
    default:
      return "altro";
  }
}

const TRASFERIMENTI = ["1.04", "2.03"];
/** Macroaggregati in cui la controparte si legge solo dal codice completo. */
const DA_DIVIDERE = [...TRASFERIMENTI, "1.10"];

/** A chi va un pagamento; null per i soldi di passaggio. Accetta il codice completo o il macroaggregato (per esempio "1.03"). */
export function chiVienePagato(codice: string): IdPagato | null {
  const c = codice.split(".");
  if (["0", "5", "7"].includes(c[0])) return null;
  const macro = c.slice(0, 2).join(".");
  if (TRASFERIMENTI.includes(macro) && c.length > 3) {
    const tipo = c[2];
    if (tipo === "01") return amministrazione(c, 3);
    return tipo === "02" ? "famiglie" : tipo === "03" ? "imprese" : tipo === "04" ? "associazioni" : "altro";
  }
  if (codice.startsWith("1.10.03.")) return "stato"; // versamenti IVA
  if (macro === "1.02") return "regione"; // quasi solo IRAP
  if (macro === "1.01") return "personale";
  if (macro === "1.03") return "fornitori";
  if (macro === "2.02") return "opere";
  if (macro === "1.07" || c[0] === "4") return "banche";
  return "altro";
}

export type Flusso<T extends string> = { id: T; centesimi: number };
const somma = (righe: { centesimi: number }[]) => righe.reduce((t, r) => t + r.centesimi, 0);

function raccogli<T extends string>(ids: readonly T[], righe: [T | null, number][]): Flusso<T>[] {
  return ids.map((id) => ({ id, centesimi: righe.reduce((t, [g, c]) => t + (g === id ? c : 0), 0) }));
}

/** Incassi propri per controparte. Le voci minori, che entrate.json non elenca, finiscono in «altro»: il totale torna sempre. */
export function incassiPerControparte(a: AnnoIncassi): Flusso<IdPaga>[] {
  const righe = a.citta.voci.map((v): [IdPaga | null, number] => [chiPaga(v.codice), v.centesimi]);
  const elencati = righe.reduce((t, [g, c]) => t + (g ? c : 0), 0);
  return raccogli(CHI_PAGA.map((g) => g.id), [...righe, ["altro", a.citta.propriCentesimi - elencati]]);
}

/**
 * Pagamenti propri per controparte. Dove il macroaggregato basta (stipendi, acquisti,
 * opere, prestiti) si usa quello, che è completo; trasferimenti e altre spese correnti
 * si dividono con le voci elencate, e ciò che resta va in «altro».
 */
export function pagamentiPerControparte(a: AnnoPagamenti): Flusso<IdPagato>[] {
  const righe = a.citta.macro.flatMap((m): [IdPagato | null, number][] => {
    if (!DA_DIVIDERE.includes(m.codice)) return [[chiVienePagato(m.codice), m.centesimi]];
    const voci = a.citta.voci.filter((v) => v.codice.startsWith(`${m.codice}.`));
    return [...voci.map((v): [IdPagato | null, number] => [chiVienePagato(v.codice), v.centesimi]), ["altro", m.centesimi - somma(voci)]];
  });
  return raccogli(CHI_VIENE_PAGATO.map((g) => g.id), righe);
}

export const totaleFlussi = (f: { centesimi: number }[]) => somma(f);
