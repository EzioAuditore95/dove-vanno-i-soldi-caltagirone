// Lo specchietto "Cosa non va" è calcolato dai dati con regole fisse:
// questi test fissano le regole e i numeri attesi sui dati reali di Caltagirone.
// Per un altro Comune i numeri attesi vanno riscritti (vedi docs/nuovo-comune.md, passo 8).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { calcolaCoseCheVanno, calcolaSegnali } from "../src/lib/segnali.ts";
import { cassaTesoreria } from "../src/lib/controlli-conti.ts";

const load = (name) => JSON.parse(readFileSync(new URL(`../src/data/comune/${name}.json`, import.meta.url), "utf8"));
const CITTA = JSON.parse(readFileSync(new URL("../scripts/comune.config.json", import.meta.url), "utf8")).citta;
const dati = () => ({
  citta: { nome: CITTA.nome, ipa: CITTA.ipa },
  voci: load("voci"),
  siope: load("siope"),
  personale: load("personale"),
  patrimonio: load("patrimonio"),
  pnrr: load("pnrr"),
  irpef: load("irpef"),
  pagamenti: load("pagamenti"),
  opencoesione: load("opencoesione"),
  rifiuti: load("rifiuti"),
  incarichi: load("incarichi"),
  appalti: (() => {
    const a = load("appalti");
    const enti = a.procedure.enti;
    const citta = enti.find((e) => e.codiceFiscale === CITTA.codiceFiscale);
    return { procedure: { anno: a.procedure.anno, enti: [citta, ...enti.filter((e) => e !== citta)] }, aggiudicazioni: a.aggiudicazioni };
  })(),
  trasparenza: JSON.parse(readFileSync(new URL("../src/data/comune/registro/trasparenza-verifica.json", import.meta.url), "utf8")),
  debitiFuoriBilancio: JSON.parse(readFileSync(new URL("../src/data/comune/registro/debiti-fuori-bilancio.json", import.meta.url), "utf8")),
  rendiconto: JSON.parse(readFileSync(new URL("../src/data/comune/registro/rendiconto-verifica.json", import.meta.url), "utf8")),
  incarichiLegali: JSON.parse(readFileSync(new URL("../src/data/comune/registro/incarichi-legali.json", import.meta.url), "utf8")),
  attiVerifica: JSON.parse(readFileSync(new URL("../src/data/comune/registro/atti-verifica.json", import.meta.url), "utf8")),
  oggi: "2026-12-18",
});
const byId = (segnali, id) => segnali.find((s) => s.id === id);

test("ogni punto ha titolo, dato, confronto, spiegazione, domanda, fonte e pagina, senza buchi", () => {
  const segnali = calcolaSegnali(dati());
  assert.ok(segnali.length >= 8, `solo ${segnali.length} punti`);
  for (const s of segnali) {
    for (const k of ["id", "area", "titolo", "dato", "confronto", "spiegazione", "domanda", "fonte", "link"]) {
      assert.ok(typeof s[k] === "string" && s[k].length > 0, `${s.id}: ${k} vuoto`);
    }
    assert.doesNotMatch(`${s.dato} ${s.confronto} ${s.titolo}`, /NaN|undefined|Non disponibile/, s.id);
    assert.match(s.link, /^\//, `${s.id}: il link deve essere una pagina del sito`);
  }
  assert.equal(new Set(segnali.map((s) => s.id)).size, segnali.length, "id duplicati");
});

test("beni e servizi: il Comune paga molto più della mediana dei Comuni simili", () => {
  const s = byId(calcolaSegnali(dati()), "sopra-mediana-beni-servizi");
  assert.ok(s);
  assert.match(s.dato, /657\s€/);
  assert.match(s.confronto, /487\s€/);
  assert.match(s.confronto, /\+35%/);
});

test("debiti: rate dei mutui e interessi molto sopra i Comuni simili", () => {
  const segnali = calcolaSegnali(dati());
  assert.match(byId(segnali, "sopra-mediana-mutui")?.confronto ?? "", /\+242%/);
  assert.match(byId(segnali, "sopra-mediana-interessi")?.confronto ?? "", /\+147%/);
});

test("personale al +30% circa: sotto la soglia, nessun punto (la soglia è dichiarata e fissa)", () => {
  assert.equal(byId(calcolaSegnali(dati()), "sopra-mediana-personale"), undefined);
});

test("dissesto: i pagamenti della gestione commissariale compaiono come punto a sé", () => {
  const s = byId(calcolaSegnali(dati()), "gestione-commissariale");
  assert.ok(s);
  assert.match(s.dato, /1,9\smln\s€/);
  assert.match(s.confronto, /9 gennaio 2023/);
});

test("debito commerciale scaduto molte volte la mediana dei Comuni simili", () => {
  const s = byId(calcolaSegnali(dati()), "debito-commerciale-alto");
  assert.ok(s);
  assert.match(s.dato, /37,3\smln\s€/);
  assert.match(s.dato, /1\.047\s€ per abitante/);
});

test("personale stabile in forte calo dal 2010", () => {
  const s = byId(calcolaSegnali(dati()), "personale-in-calo");
  assert.ok(s);
  assert.match(s.dato, /215/);
  assert.match(s.confronto, /311/);
  assert.match(s.confronto, /−31%/);
});

test("edifici del Comune non utilizzati o inutilizzabili", () => {
  const s = byId(calcolaSegnali(dati()), "immobili-vuoti");
  assert.ok(s);
  assert.match(s.dato, /^1 fabbricato non utilizzato/);
});

test("tributi in calo: il fondo dello Stato, che arriva in anni diversi, non conta", () => {
  // Con il fondo perequativo il titolo 1 scende da 18,1 a 12,6 mln (−30%), ma il fondo
  // da solo passa da 5,8 a 0,8 mln e arriva nel 2026: i tributi propri calano del 4%.
  assert.equal(byId(calcolaSegnali({ ...dati(), entrate: load("entrate") }), "tributi-in-calo"), undefined);
  const senza = byId(calcolaSegnali(dati()), "tributi-in-calo");
  assert.match(senza.dato, /12,6\smln\s€/);
});

test("PNRR: i ritardi si misurano alla data di estrazione della fonte, non a oggi", () => {
  const s = byId(calcolaSegnali(dati()), "pnrr-in-ritardo");
  assert.ok(s);
  assert.match(s.dato, /\b41 progetti\b/);
  assert.match(s.dato + s.confronto, /0 del Comune/);
  assert.match(s.confronto, /13 giugno 2026/);
});

test("le regole hanno soglie: uno scostamento piccolo non diventa un punto critico", () => {
  const d = dati();
  const anno = d.voci.anni.filter((a) => a.completo).at(-1);
  // Porta i pagamenti per beni e servizi della città al livello della mediana dei Comuni di confronto.
  const m = anno.citta.macro.find((x) => x.codice === "1.03");
  const perAb = anno.confronto.map((e) => (e.macro.find((x) => x.codice === "1.03")?.centesimi ?? 0) / e.popolazione).sort((a, b) => a - b);
  const mediana = perAb.length % 2 ? perAb[(perAb.length - 1) / 2] : (perAb[perAb.length / 2 - 1] + perAb[perAb.length / 2]) / 2;
  m.centesimi = Math.round(mediana * 1.1 * anno.citta.popolazione);
  d.personale.dipendenti.at(-1).tempoIndeterminato = d.personale.dipendenti[0].tempoIndeterminato - 10;
  const segnali = calcolaSegnali(d);
  assert.equal(byId(segnali, "sopra-mediana-beni-servizi"), undefined);
  assert.equal(byId(segnali, "personale-in-calo"), undefined);
});

test("fondi di coesione: progetti solo in città ancora in corso oltre la fine prevista, alla data dei dati", () => {
  const s = byId(calcolaSegnali(dati()), "coesione-in-ritardo");
  assert.ok(s);
  assert.match(s.dato, /\b191 progetti\b/);
  assert.match(s.confronto, /35 del Comune/);
  assert.match(s.confronto, /31 agosto 2026/);
});

test("pagamenti ai fornitori: Caltagirone paga dopo la scadenza, quindi è un punto critico e non un punto positivo", () => {
  const d = dati();
  const s = byId(calcolaSegnali(d), "pagamenti-in-ritardo");
  assert.ok(s);
  assert.match(s.dato, /16 giorni dopo la scadenza nel 2025/);
  assert.equal(calcolaCoseCheVanno(d).find((x) => x.id === "paga-in-anticipo"), undefined);
});

test("se il Comune pagasse prima della scadenza, comparirebbe tra le cose che vanno", () => {
  const d = dati();
  const cm = d.pagamenti.comuni.find((c) => c.ipa === CITTA.ipa);
  for (const t of cm.tempi) t.ritardoGiorni = -10;
  assert.equal(byId(calcolaSegnali(d), "pagamenti-in-ritardo"), undefined);
  assert.ok(calcolaCoseCheVanno(d).find((x) => x.id === "paga-in-anticipo"));
});

test("se il Comune pagasse in ritardo, comparirebbe tra i punti critici", () => {
  const d = dati();
  const cm = d.pagamenti.comuni.find((c) => c.ipa === CITTA.ipa);
  for (const t of cm.tempi) t.ritardoGiorni = 25;
  const s = byId(calcolaSegnali(d), "pagamenti-in-ritardo");
  assert.ok(s);
  assert.match(s.dato, /25 giorni/);
  assert.equal(calcolaCoseCheVanno(d).find((x) => x.id === "paga-in-anticipo"), undefined);
});

test("rifiuti: Caltagirone è sopra l'obiettivo del 65% e sotto la mediana dei costi, quindi tra le cose che vanno", () => {
  const d = dati();
  const ultimo = d.rifiuti.anni.at(-1);
  assert.ok(ultimo.citta.differenziataPercentuale >= 65);
  assert.ok(byId(calcolaCoseCheVanno(d), "differenziata-sopra-obiettivo"));
  assert.equal(byId(calcolaSegnali(d), "differenziata-bassa"), undefined);
  assert.equal(byId(calcolaSegnali(d), "rifiuti-costo-alto"), undefined);
});

test("rifiuti: sotto l'obiettivo o con un costo molto sopra la mediana diventa un punto critico", () => {
  const d = dati();
  const c = d.rifiuti.anni.at(-1).citta;
  c.differenziataPercentuale = 48.2;
  c.costoAbitante = 400;
  const s = calcolaSegnali(d);
  const rd = byId(s, "differenziata-bassa");
  assert.ok(rd && rd.dato.startsWith("48,2%"), rd?.dato);
  assert.ok(byId(s, "rifiuti-costo-alto"));
  assert.equal(byId(calcolaCoseCheVanno(d), "differenziata-sopra-obiettivo"), undefined);
});

test("rifiuti: senza dati ISPRA nessuna regola sui rifiuti", () => {
  const d = dati();
  delete d.rifiuti;
  assert.ok(![...calcolaSegnali(d), ...calcolaCoseCheVanno(d)].some((x) => x.area === "Rifiuti"));
});

test("appalti: quota dell'importo affidata direttamente contro la mediana dei Comuni di confronto", () => {
  // Senza le adesioni a convenzioni (Consip) il Comune è 12 punti sopra la mediana: sotto la soglia, nessun punto.
  assert.equal(byId(calcolaSegnali(dati()), "affidamenti-diretti"), undefined);
  assert.equal(byId(calcolaCoseCheVanno(dati()), "affidamenti-diretti-pochi"), undefined);
  const d = dati();
  const c = d.appalti.procedure.enti[0];
  c.importoDirettiCentesimi = Math.round(c.importoCentesimi * 0.65);
  const s = byId(calcolaSegnali(d), "affidamenti-diretti");
  assert.ok(s);
  assert.equal(s.dato, "65% dell'importo dei CIG del 2025 con affidamento diretto");
  assert.match(s.confronto, /^mediana di 13 Comuni di confronto 28% \(37 punti in più\)$/);
  assert.match(s.spiegazione, /senza le adesioni a convenzioni/);
  // Senza abbastanza Comuni di confronto il punto non compare.
  d.appalti.procedure.enti = d.appalti.procedure.enti.slice(0, 5);
  assert.equal(byId(calcolaSegnali(d), "affidamenti-diretti"), undefined);
});

test("incarichi: pubblicati in Amministrazione trasparente ma non comunicati a PerlaPA", () => {
  const s = byId(calcolaSegnali(dati()), "incarichi-non-comunicati");
  assert.ok(s);
  assert.match(s.dato, /^23 incarichi iniziati tra il 2019 e il 2026/);
  assert.match(s.confronto, /nessuno comunicato a PerlaPA/);
  assert.match(s.confronto, /9 autorizzazioni ai propri dipendenti/);
  assert.equal(s.link, "/incarichi#perlapa");
});

test("incarichi: se il Comune li comunica a PerlaPA il punto sparisce", () => {
  const d = dati();
  d.incarichi = { ...d.incarichi, perlapa: { ...d.incarichi.perlapa, anni: d.incarichi.perlapa.anni.map((a) => ({ ...a, consulenti: 3 })) } };
  assert.equal(byId(calcolaSegnali(d), "incarichi-non-comunicati"), undefined);
  assert.equal(byId(calcolaSegnali({ ...dati(), incarichi: undefined }), "incarichi-non-comunicati"), undefined);
});

test("appalti: lo stesso CUP conta solo se gli oggetti sono simili", () => {
  // I 7 affidamenti del CUP B97J19000090002 hanno oggetti diversi (direzione tecnica, bike, itinerari, sito web...): nessun punto.
  assert.equal(byId(calcolaSegnali(dati()), "appalti-stesso-cup"), undefined);
  const d = dati();
  const cup = { cup: ["CUP1"], procedura: "AFFIDAMENTO DIRETTO", contratto: "SERVIZI" };
  d.appalti.aggiudicazioni = [
    { cig: "A", data: "2025-12-01", importoCentesimi: 6000000, fornitori: ["X"], oggetto: "MANUTENZIONE STRADE COMUNALI LOTTO 1", ...cup },
    { cig: "B", data: "2025-12-05", importoCentesimi: 5000000, fornitori: ["Y"], oggetto: "MANUTENZIONE STRADE COMUNALI LOTTO 2", ...cup },
    { cig: "C", data: "2025-12-09", importoCentesimi: 4000000, fornitori: ["Z"], oggetto: "MANUTENZIONE STRADE COMUNALI LOTTO 3", ...cup },
  ];
  const s = byId(calcolaSegnali(d), "appalti-stesso-cup");
  assert.ok(s);
  assert.match(s.dato, /^3 affidamenti diretti con lo stesso CUP CUP1 e oggetti simili/);
  assert.equal(s.link, "/appalti#controlli");
});

test("appalti: lo stesso operatore scelto più volte senza gara", () => {
  const s = byId(calcolaSegnali(dati()), "appalti-stesso-operatore");
  assert.ok(s);
  assert.match(s.dato, /^DOG VILLAGE S\.R\.L\.: 3 affidamenti diretti/);
  assert.match(s.confronto, /ci sono altri 2 operatori/);
});

test("appalti: affidamenti diretti sopra soglia, il più alto per primo", () => {
  const s = byId(calcolaSegnali(dati()), "appalti-diretti-sopra-soglia");
  assert.ok(s);
  // GIAL (4,16 mln €) non c'è più: in ANAC discende dalla gara della SRR per i rifiuti (CIG «padre»).
  assert.match(s.dato, /^2 affidamenti diretti per 0,9\smln\s€; il più alto 750\.000\s€ \(IMPIANTI S\.R\.R\. ATO 4/);
  assert.doesNotMatch(s.dato, /GIAL/);
});

test("appalti: gare grandi con una sola offerta (le due gare SAI)", () => {
  const s = byId(calcolaSegnali(dati()), "appalti-una-offerta");
  assert.ok(s);
  assert.match(s.dato, /^2 gare per 14,3\smln\s€ con una sola offerta, tutte senza ribasso$/);
  assert.match(s.domanda, /requisiti di partecipazione/);
  assert.equal(s.link, "/appalti#una-offerta");
});

test("appalti: senza aggiudicazioni nessuna regola sulle singole aggiudicazioni", () => {
  const d = dati();
  d.appalti = { procedure: d.appalti.procedure };
  const ids = calcolaSegnali(d).map((s) => s.id);
  for (const id of ["appalti-stesso-cup", "appalti-stesso-operatore", "appalti-diretti-sopra-soglia", "appalti-una-offerta"]) assert.ok(!ids.includes(id), id);
});

test("trasparenza: bilanci approvati in ritardo e sezioni non in regola", () => {
  const b = byId(calcolaSegnali(dati()), "bilanci-in-ritardo");
  assert.ok(b);
  assert.match(b.dato, /^7 bilanci su 7 approvati oltre 60 giorni dopo la scadenza; il più tardi è il rendiconto 2021, 3 anni/);
  const o = byId(calcolaSegnali(dati()), "obblighi-trasparenza");
  assert.match(o.dato, /^11 sezioni obbligatorie su pagamenti, debiti, bilanci e contributi vuote, ferme o incomplete; 3 sono del tutto vuote/);
  assert.equal(byId(calcolaSegnali({ ...dati(), trasparenza: undefined }), "bilanci-in-ritardo"), undefined);
});

test("PNRR: progetti del Comune con la scadenza passata dopo l'ultimo dato pubblico", () => {
  const s = byId(calcolaSegnali(dati()), "pnrr-scadenza-passata");
  assert.ok(s);
  assert.match(s.dato, /^16 progetti del Comune per 14,3\smln\s€ dovevano finire entro il 30 settembre 2026/);
  assert.equal(byId(calcolaSegnali({ ...dati(), oggi: undefined }), "pnrr-scadenza-passata"), undefined);
  assert.equal(byId(calcolaSegnali({ ...dati(), oggi: "2026-06-20" }), "pnrr-scadenza-passata"), undefined);
});

test("i punti critici non compaiono tra le cose che vanno", () => {
  const critici = new Set(calcolaSegnali(dati()).map((s) => s.id));
  for (const s of calcolaCoseCheVanno(dati())) assert.ok(!critici.has(s.id), s.id);
});

test("conti: spese senza voce, anticipazioni di cassa, incassi da regolarizzare, debito non comunicato", () => {
  const s = calcolaSegnali(dati());
  assert.match(byId(s, "spese-senza-voce").dato, /^3,4\smln\s€ nel 2025 in «altre spese in conto capitale», 95\s€ per abitante, quasi tutti «non altrimenti classificati»/);
  assert.match(byId(s, "spese-senza-voce").confronto, /1° su 14$/);
  assert.match(byId(s, "anticipazioni-tesoreria").dato, /restituite nel 2025 e nel 2026( \((fino a [a-z]+|anno in corso)\))?$/);
  // La quota cambia a ogni aggiornamento: il punto c'è solo finché l'ultimo anno supera la soglia.
  const cassa = cassaTesoreria(load("siope").anni).at(-1);
  const daReg = byId(s, "incassi-da-regolarizzare");
  assert.equal(Boolean(daReg), cassa.regolarizzareSopraSoglia);
  if (daReg) assert.match(daReg.dato, /il \d+(,\d)?% degli incassi$/);
  assert.match(byId(s, "debito-non-comunicato").dato, /^stock al 31\/12\/2024 calcolato dalla piattaforma/);
  // Se il Comune comunica lo stock, il punto sparisce.
  const d = dati();
  for (const c of d.pagamenti.comuni) for (const x of c.debito) x.tipo = "comunicato dal Comune";
  assert.equal(byId(calcolaSegnali(d), "debito-non-comunicato"), undefined);
});

test("debiti fuori bilancio: il punto scatta da 10 atti in un anno", () => {
  const s = byId(calcolaSegnali(dati()), "debiti-fuori-bilancio");
  assert.match(s.dato, /^12 debiti fuori bilancio riconosciuti dal Consiglio nel 2026: 10 da sentenze o spese legali, di cui 1 per pagare un commissario ad acta/);
  const d = dati();
  d.debitiFuoriBilancio = { ...d.debitiFuoriBilancio, atti: d.debitiFuoriBilancio.atti.slice(0, 9) };
  assert.equal(byId(calcolaSegnali(d), "debiti-fuori-bilancio"), undefined);
});

test("parametri di deficitarietà: il punto scatta a un parametro dalla soglia", () => {
  const s = byId(calcolaSegnali(dati()), "parametri-deficitari");
  assert.match(s.dato, /^3 parametri su 8 fuori soglia nel rendiconto 2025: P2, P3, P8/);
  assert.match(s.titolo, /a un passo/);
  const d = dati();
  d.rendiconto = { ...d.rendiconto, parametri: d.rendiconto.parametri.map((p) => (p.codice === "P8" ? { ...p, fuoriSoglia: false } : p)) };
  assert.equal(byId(calcolaSegnali(d), "parametri-deficitari"), undefined);
});

test("recupero dell'evasione: il punto scatta quando nell'anno non si accerta nulla", () => {
  const s = byId(calcolaSegnali(dati()), "recupero-evasione");
  assert.match(s.dato, /^0\s€ accertati nel 2025 per il recupero dell'evasione di IMU e TARI, su 300\.000\s€ previsti/);
  const d = dati();
  d.rendiconto = { ...d.rendiconto, recuperoEvasione: d.rendiconto.recuperoEvasione.map((r) => ({ ...r, accertamentiCentesimi: 100 })) };
  assert.equal(byId(calcolaSegnali(d), "recupero-evasione"), undefined);
});

test("incarichi agli avvocati: il punto scatta se molti negli atti e nessuno tra i consulenti", () => {
  const s = byId(calcolaSegnali(dati()), "incarichi-legali");
  assert.match(s.dato, /^61 incarichi ad avvocati negli atti del 2026 \(98 dal 1 luglio 2025\): nessuno è nell'elenco.*ha 2 CIG per servizi legali/);
  const d = dati();
  d.incarichi = { ...d.incarichi, incarichi: [...d.incarichi.incarichi, { nominativo: "Prova", descrizione: "Patrocinio legale in giudizio", anno: 2026 }] };
  assert.equal(byId(calcolaSegnali(d), "incarichi-legali"), undefined);
});

test("riscossione esterna: il punto scatta dopo 12 mesi dalla decisione senza affidamento", () => {
  const s = byId(calcolaSegnali(dati()), "riscossione-esterna");
  assert.match(s.dato, /^21 mesi dalla prima decisione della Giunta \(n\. 37 del 17 marzo 2025\)/);
  const d = dati();
  d.rendiconto = { ...d.rendiconto, riscossioneEsterna: { ...d.rendiconto.riscossioneEsterna, affidata: true } };
  assert.equal(byId(calcolaSegnali(d), "riscossione-esterna"), undefined);
});

test("TARI: il punto scatta senza pagoPA o senza piano finanziario", () => {
  const s = byId(calcolaSegnali(dati()), "tari-pagopa");
  assert.match(s.dato, /non si paga con pagoPA e il piano economico finanziario non era approvato/);
  const d = dati();
  d.rendiconto = { ...d.rendiconto, tari: { ...d.rendiconto.tari, pagoPA: true, pianoFinanziarioApprovato: true } };
  assert.equal(byId(calcolaSegnali(d), "tari-pagopa"), undefined);
});

test("quinto giro: coesione in scadenza, vecchi cicli, canile, indennità ed energia", () => {
  const segnali = calcolaSegnali(dati());
  const scad = byId(segnali, "coesione-in-scadenza");
  assert.ok(scad, "manca il punto sui progetti in scadenza");
  assert.match(scad.dato, /entro il 28 febbraio 2027/);
  const vecchi = byId(segnali, "coesione-vecchi-cicli");
  assert.match(vecchi.dato, /^16 progetti del Comune dei cicli 2000-2006 e 2007-2013/);
  const canile = byId(segnali, "servizio-in-proroga-canile");
  assert.match(canile.dato, /^proroghe dal 15 dicembre 2021, poi 3 affidamenti diretti per 355\.122/);
  assert.match(canile.confronto, /400\.000/);
  const ind = byId(segnali, "indennita-amministratori");
  assert.match(ind.dato, /nel 2025/);
  const energia = byId(segnali, "energia-elettrica");
  assert.match(energia.spiegazione, /canone per la gestione degli impianti di illuminazione/);
  const senzaRegistro = calcolaSegnali({ ...dati(), attiVerifica: undefined });
  assert.doesNotMatch(byId(senzaRegistro, "energia-elettrica").spiegazione, /canone/);
});

test("sesto giro: multe, entrate sparite, recupero con il confronto, voci di spesa", () => {
  const segnali = calcolaSegnali({ ...dati(), entrate: load("entrate") });
  const sanz = byId(segnali, "sanzioni-alte");
  assert.match(sanz.dato, /^3,7\smln\s€ incassati nel 2026/);
  assert.match(sanz.confronto, /11 volte/);
  const sp = byId(segnali, "entrate-sparite");
  assert.match(sp.dato, /^3 voci di entrata/);
  assert.doesNotMatch(sp.confronto, /multe/);
  assert.match(byId(segnali, "recupero-evasione").confronto, /mediana di 18\s€/);
  assert.ok(byId(segnali, "assistenza-residenziale"));
  assert.ok(byId(segnali, "pulizie"));
  assert.match(byId(segnali, "servizio-in-proroga-canile").confronto, /gara decisa con delibera di consiglio n\. 29/);
});
