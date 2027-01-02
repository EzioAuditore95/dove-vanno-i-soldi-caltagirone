// Tabelle per i CSV della pagina /dati: una per dataset, ricavata dal JSON così
// com'è, senza ricalcoli. Funzioni pure (niente import di dati) per poterle
// provare nei test sui file in src/data.
import { euroCsv, type Cella, type Tabella } from "./csv.ts";

/* eslint-disable @typescript-eslint/no-explicit-any -- i JSON hanno forme diverse e vengono solo letti */
type J = any;

const perTitolo = (y: J, e: J, tipoEnte: string): Cella[][] =>
  (e.perTitolo ?? []).map((t: J) => [y.anno, y.tipo, y.completo, tipoEnte, e.nome, e.popolazione, t.codice, t.voce, euroCsv(t.centesimi)]);

const perMacro = (y: J, e: J, tipoEnte: string, nomi: Record<string, string>): Cella[][] =>
  (e.macro ?? []).map((m: J) => [y.anno, y.completo, tipoEnte, e.nome, e.popolazione ?? null, m.codice, nomi[m.codice] ?? "", euroCsv(m.centesimi)]);

const COSTRUTTORI: Record<string, (d: J) => Tabella> = {
  siope: (d) => ({
    colonne: ["anno", "tipo", "anno completo", "ente", "comune", "popolazione", "codice titolo", "titolo", "importo (€)"],
    righe: d.anni.flatMap((y: J) => [...perTitolo(y, y.citta, "città"), ...y.confronto.flatMap((c: J) => perTitolo(y, c, "confronto"))]),
  }),
  voci: (d) => ({
    colonne: ["anno", "anno completo", "ente", "nome", "popolazione", "codice macroaggregato", "macroaggregato", "pagamenti (€)"],
    righe: d.anni.flatMap((y: J) => [
      ...perMacro(y, y.citta, "città", d.macroaggregati),
      ...y.confronto.flatMap((c: J) => perMacro(y, c, "confronto", d.macroaggregati)),
      ...(y.gestioneCommissariale ?? []).flatMap((g: J) => perMacro(y, g, "gestione commissariale", d.macroaggregati)),
    ]),
  }),
  entrate: (d) => {
    const righe = (y: J, e: J, ambito: string): Cella[][] => [
      ...d.gruppi.map((g: J) => [y.anno, y.completo, ambito, e.nome, e.popolazione, g.nome, euroCsv(e.gruppi[g.id])]),
      [y.anno, y.completo, ambito, e.nome, e.popolazione, "di cui recupero dell'evasione", euroCsv(e.recuperoEvasioneCentesimi)],
    ];
    return {
      colonne: ["anno", "anno completo", "ente", "comune", "popolazione", "voce", "incassi (€)"],
      righe: d.anni.flatMap((y: J) => [...righe(y, y.citta, "città"), ...y.confronto.flatMap((c: J) => righe(y, c, "confronto"))]),
    };
  },
  trasferimenti: (d) => ({
    // Una riga per ogni importo assegnato, versamento e relazione sulle multe: le colonne che non c'entrano restano vuote.
    colonne: ["tipo", "ente", "nome", "anno", "data", "voce", "dettaglio", "importo (€)"],
    righe: [
      ...d.anni.flatMap((y: J) => [
        ...y.citta.voci.flatMap((v: J) => v.dettaglio.map((x: J) => ["assegnato", "città", y.citta.nome, y.anno, null, v.nome, x.nome, euroCsv(x.centesimi)])),
        ...y.confronto.map((c: J) => ["assegnato, totale", "confronto", c.nome, y.anno, null, null, null, euroCsv(c.totaleCentesimi)]),
      ]),
      ...d.pagamenti.map((p: J) => ["pagato", "città", d.anni[0].citta.nome, p.annoSpettanza, p.data, p.nome, null, euroCsv(p.centesimi)]),
      ...d.multe.flatMap((m: J) => [
        ["multe dichiarate", "città", d.anni[0].citta.nome, m.anno, m.presentata, "eccesso di velocità", null, euroCsv(m.velocitaCentesimi)],
        ["multe dichiarate", "città", d.anni[0].citta.nome, m.anno, m.presentata, "altre violazioni", null, euroCsv(m.altreViolazioniCentesimi)],
      ]),
    ],
  }),
  rendiconti: (d) => {
    // Una riga per ogni voce riscossa e per ogni programma di spesa: le colonne che non c'entrano restano vuote.
    const quote = (y: J, r: J, ambito: string, nome: string, istat: string | null): Cella[][] =>
      Object.keys(d.voci)
        .filter((v) => r[v])
        .map((v) => [y.anno, ambito, nome, istat, "riscossione", d.voci[v], null, euroCsv(r[v].accertatoCentesimi), euroCsv(r[v].riscossoCentesimi), euroCsv(r[v].arretratiCentesimi), null]);
    const spese = (y: J, e: J, ambito: string): Cella[][] =>
      e.missioni.flatMap((m: J) => m.programmi.map((p: J) => [y.anno, ambito, e.nome, e.istat, "spesa per settore", d.missioni[m.codice], p.nome, null, null, null, euroCsv(p.impegniCentesimi)]));
    const ente = (y: J, e: J, ambito: string) => [...quote(y, e.riscossione, ambito, e.nome, e.istat), ...spese(y, e, ambito)];
    return {
      colonne: ["anno", "ente", "nome", "codice ISTAT", "misura", "voce o missione", "programma", "accertato (€)", "riscosso nell'anno (€)", "arretrati riscossi (€)", "impegni (€)"],
      righe: d.anni.flatMap((y: J) => [
        ...ente(y, y.citta, "città"),
        ...y.confronto.flatMap((e: J) => ente(y, e, "confronto")),
        ...quote(y, y.regione.riscossione, "tutti i Comuni della regione", y.regione.nome, null),
        ...quote(y, y.italia.riscossione, "tutti i Comuni italiani", "Italia", null),
      ]),
    };
  },
  "sede-appalti": (d) => {
    const riga = (y: J, e: J, ambito: string): Cella[] =>
      [y.anno, ambito, e.nome, e.istat, e.contratti, e.inCittaContratti, ...[e.inCittaEuro, e.localizzatoEuro, e.esteroEuro, e.sconosciutaEuro, e.piuVincitoriEuro].map((x: number) => euroCsv(x * 100))];
    return {
      colonne: ["anno", "ente", "nome", "codice ISTAT", "contratti", "contratti a imprese con sede in città", "importo a imprese con sede in città (€)", "importo con sede nota in Italia (€)", "importo con sede all'estero (€)", "importo con sede sconosciuta (€)", "importo con più vincitori (€)"],
      righe: d.anni.flatMap((y: J) => [riga(y, y.citta, "città"), ...y.confronto.map((e: J) => riga(y, e, "confronto"))]),
    };
  },
  mappa: (d) => ({
    colonne: ["codice ISTAT", "comune", "provincia", "abitanti", ...d.indicatori.map((i: J) => `${i.nome} ${i.anno}`)],
    righe: d.comuni.map((c: J) => [
      c.istat,
      c.nome,
      c.provincia,
      c.abitanti,
      ...d.indicatori.map((i: J) => {
        const v = c.valori[i.id];
        return v === null ? null : i.unita === "stato" ? ["nessuna procedura", "riequilibrio", "dissesto"][v] : String(v).replace(".", ",");
      }),
    ]),
  }),
  eta: (d) => {
    const righe = (e: J, ambito: string, nome: string, istat: string | null): Cella[][] =>
      d.anni.map((a: number, i: number) => [a, ambito, nome, istat, ...[e.vecchiaia[i], e.dipendenza[i], e.anziani[i]].map((x: number | null) => (x === null ? null : String(x).replace(".", ",")))]);
    return {
      colonne: ["anno", "ente", "nome", "codice ISTAT", "indice di vecchiaia", "dipendenza strutturale", "dipendenza degli anziani"],
      righe: [
        ...righe(d.citta, "città", d.citta.nome, d.citta.istat),
        ...d.confronto.flatMap((e: J) => righe(e, "confronto", e.nome, e.istat)),
        ...righe(d.regione, "Comune mediano della regione", "", null),
        ...righe(d.italia, "Comune mediano italiano", "Italia", null),
      ],
    };
  },
  rifiuti: (d) => {
    const voci = Object.keys(d.vociCosto);
    const riga = (y: J, e: J, ambito: string): Cella[] => [
      y.anno, ambito, e.nome, e.istat, e.popolazione, e.totaleTonnellate, e.differenziataTonnellate, e.differenziataPercentuale, e.kgAbitante, e.costoAbitante,
      ...voci.map((k) => e.costi?.[k] ?? null),
    ];
    return {
      colonne: ["anno", "ente", "comune", "codice ISTAT", "popolazione", "rifiuti urbani (t)", "raccolta differenziata (t)", "raccolta differenziata (%)", "kg per abitante", "costo per abitante (€)", ...voci.map((k) => `${d.vociCosto[k]} (€ per abitante)`)],
      righe: d.anni.flatMap((y: J) => [riga(y, y.citta, "città"), ...y.confronto.map((c: J) => riga(y, c, "confronto"))]),
    };
  },
  "edifici-scolastici": (d) => ({
    colonne: ["codice edificio", "indirizzo", "scuole", "chi se ne occupa", "costruito", "certificato di agibilità", "certificato di prevenzione incendi"],
    righe: d.edifici.map((e: J) => [
      e.codice,
      e.indirizzo,
      e.scuole.map((s: J) => s.nome ?? s.codice).join(", "),
      ({ primo: "Comune", secondo: "Provincia o Città metropolitana", misto: "entrambi" } as J)[e.ciclo],
      e.costruzione,
      e.agibilita,
      e.prevenzioneIncendi,
    ]),
  }),
  differenziata: (d) => ({
    colonne: ["anno", "mese", "ente", "raccolta differenziata (kg)", "rifiuti urbani (kg)", "raccolta differenziata (%)"],
    righe: d.anni.flatMap((y: J) =>
      y.mesi.flatMap((m: J) =>
        [["città", m.citta], ["tutta la zona", m.zona]].map(([ente, q]: J) => [y.anno, m.mese, ente, q.differenziataKg, q.totaleKg, Math.round((10000 * q.differenziataKg) / q.totaleKg) / 100]),
      ),
    ),
  }),
  pagamenti: (d) => ({
    colonne: ["comune", "codice IPA", "misura", "anno", "periodo", "anno completo", "ritardo medio (giorni)", "tempo medio di pagamento (giorni)", "fatture", "dovuto (€)", "pagato (€)", "debito scaduto (€)"],
    righe: d.comuni.flatMap((c: J) => [
      ...c.tempi.map((t: J) => [c.nome, c.ipa, "tempi di pagamento", t.anno, t.periodo, t.completo, t.ritardoGiorni, t.pagamentoGiorni, t.fatture, euroCsv(t.dovutoCentesimi), euroCsv(t.pagatoCentesimi), null]),
      ...c.debito.map((t: J) => [c.nome, c.ipa, `debito scaduto (${t.tipo})`, t.anno, t.periodo, t.completo, null, null, null, null, null, euroCsv(t.centesimi)]),
    ]),
  }),
  irpef: (d) => {
    const righe = (e: J, ambito: string): Cella[][] =>
      d.misure.map((m: string) => [d.annoImposta, ambito, e.nome, e.istat ?? null, e.contribuenti, m, e.misure[m]?.frequenza ?? null, euroCsv(e.misure[m]?.centesimi)]);
    return {
      colonne: ["anno d'imposta", "ambito", "nome", "codice ISTAT", "contribuenti", "misura (nome MEF)", "frequenza", "importo (€)"],
      righe: [...righe(d.citta, "città"), ...d.confronto.flatMap((c: J) => righe(c, "confronto")), ...righe(d.regione, "regione"), ...righe(d.italia, "Italia")],
    };
  },
  pnrr: (d) => ({
    colonne: ["CUP", "titolo", "missione", "componente", "misura", "amministrazione titolare", "soggetto attuatore", "codice fiscale attuatore", "finanziamento PNRR (€)", "finanziamento totale (€)", "stato"],
    righe: d.progetti.map((p: J) => [p.cup, p.titolo, `${p.missione} ${p.missioneDescrizione}`, p.componente, p.misura, p.amministrazioneTitolare, p.soggettoAttuatore, p.codiceFiscaleAttuatore, euroCsv(p.finanziamentoPnrrCentesimi), euroCsv(p.finanziamentoTotaleCentesimi), p.stato]),
  }),
  opencoesione: (d) => ({
    colonne: ["codice", "CUP", "titolo", "ciclo", "tema", "natura", "fondo", "programma", "soggetto", "del Comune", "finanziamento (€)", "di cui coesione (€)", "pagamenti (€)", "stato"],
    righe: d.progetti.map((p: J) => [p.codice, p.cup, p.titolo, p.ciclo, p.tema, p.natura, p.fondo, p.programma, p.soggetto, p.delComune, euroCsv(p.finanziamentoCentesimi), euroCsv(p.coesioneCentesimi), euroCsv(p.pagamentiCentesimi), p.stato]),
  }),
  appalti: (d) => ({
    colonne: ["CIG", "data", "oggetto", "procedura (ANAC)", "contratto", "PNRR", "CUP", "importo (€)", "attribuzione", "fornitori"],
    righe: d.aggiudicazioni.map((a: J) => [
      a.cig,
      a.data,
      a.oggetto ?? "",
      a.procedura ?? "",
      a.contratto ?? "",
      a.pnrr ? "sì" : "",
      (a.cup ?? []).join(" | "),
      euroCsv(a.importoCentesimi),
      a.attribuzione,
      (a.fornitori ?? []).join(" | "),
    ]),
  }),
  amministratori: (d) => ({
    colonne: ["nome", "carica", "organo", "liste", "eletto il", "in carica dal"],
    righe: d.persone.map((p: J) => [p.nome, p.carica, p.organo, (p.liste ?? []).join(" | "), p.eletto, p.inCaricaDal]),
  }),
  incarichi: (d) => ({
    colonne: ["inizio", "fine", "incaricato", "incarico", "tipo", "rapporto", "compenso lordo previsto (€)", "atto"],
    righe: d.incarichi.map((x: J) => [x.inizio, x.fine, x.nominativo, x.descrizione, x.tipo, x.rapporto, euroCsv(x.compensoCentesimi), x.atto]),
  }),
  personale: (d) => ({
    colonne: ["anno", "donne", "uomini", "a tempo indeterminato", "flessibili"],
    righe: d.dipendenti.map((r: J) => [r.anno, r.donne, r.uomini, r.tempoIndeterminato, r.flessibili]),
  }),
  "corte-conti": (d) => ({
    colonne: ["numero", "deciso il", "depositato il", "tipo", "oggetto", "esito", "sintesi", "link"],
    righe: d.pronunce.map((p: J) => [p.numero, p.deciso, p.depositato, p.tipo, p.oggetto, p.esito, p.sintesi, p.url]),
  }),
  patrimonio: (d) => ({
    colonne: ["ente", "tipo di ente", "tipo di bene", "utilizzo", "dato a terzi", "titolo", "beni", "superficie (m²)"],
    righe: d.beni.map((b: J) => [b.ente, b.tipologiaEnte, b.tipologiaBene, b.utilizzo, b.datoATerzi, b.titolo, b.beni, b.superficieMq]),
  }),
};

/** Tabella CSV del dataset, o null se il dataset non ha una tabella da scaricare. */
export function tabellaDataset(dataset: J): Tabella | null {
  const f = COSTRUTTORI[dataset.id];
  return f ? f(dataset) : null;
}
