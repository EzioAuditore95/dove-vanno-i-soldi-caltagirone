import type { Metadata } from "next";
import Link from "next/link";
import { BarList } from "@/components/bar-list";
import { CumulatoMesi } from "@/components/cumulato-mesi";
import { Fonte } from "@/components/fonte";
import { Contributi } from "@/components/contributi";
import { IndicePagina } from "@/components/indice-pagina";
import { Spiega } from "@/components/spiega";
import { CITTA, titoliPerAnno, corteConti, trasparenza, dissesto, entrate, GRUPPI, importoGruppo, mediana, pagamenti, scontrino, siope, siopeAnno, totaleProprio, ultimoAnnoEntrate, ultimoAnnoSiope, ultimoAnnoVoci, voci, type EnteSiope } from "@/lib/dati";
import { data, euro, euroCompatto, euroMln, finoAlMese, frase, nomeMese, numero, percentuale, percentualeConSegno } from "@/lib/format";
import { debitiFuoriBilancio } from "@/lib/dati";
import { debitiPerAnno, SOGLIA_DEBITI_ANNO } from "@/lib/debiti-fuori-bilancio";
import { adesione } from "@/lib/controlli-appalti";
import { cassaTesoreria, OGGETTO_ENERGIA, REGOLE_CONTI, speseSenzaVoce, VOCE_ENERGIA, voceConfrontata } from "@/lib/controlli-conti";
import { VoceConfrontata } from "@/components/voce-confrontata";
import { entrataConfrontata, entrateSparite, REGOLE_ENTRATE, sanzioniConcentrate } from "@/lib/controlli-entrate";
import { attiVerifica } from "@/lib/dati";
import { appalti } from "@/lib/dati";
import { rendiconto } from "@/lib/dati";
import { trasferimenti } from "@/lib/dati";
import { abitantiPerIstat, rendiconti } from "@/lib/dati";
import { CHI_PAGA, CHI_VIENE_PAGATO, incassiPerControparte, pagamentiPerControparte, totaleFlussi, type Controparte } from "@/lib/flussi";
import { FlussoSoldi } from "@/components/flusso-soldi";
import { previsioniBilancio } from "@/lib/dati";
import { statoSchema, totaleAssunzioni, totaleIntervento } from "@/lib/previsioni-bilancio";
import { contrattiStrade, pagamentiStrade } from "@/lib/strade";
import { quota, quoteIncassate, spesaPerSettore, totaleRiscossione } from "@/lib/rendiconti-bdap";
import { parametriDeficitari, recuperoEvasione, riscossioneFerma, variazioneSpesa } from "@/lib/rendiconto";

export const metadata: Metadata = {
  title: "Il Comune: entrate e uscite",
  description: `Quanto incassa e quanto paga il Comune di ${CITTA.nome}, voce per voce, confrontato con i Comuni simili della regione, e quanto paga ancora per i debiti del dissesto.`,
};

const SPIEGAZIONI: Record<string, string> = {
  "incassi:1": "IMU, TARI, addizionale IRPEF e fondo di solidarietà comunale",
  "incassi:2": "Contributi da Stato, Regione e altri enti per la gestione ordinaria",
  "incassi:3": "Multe, affitti, tariffe dei servizi, interessi",
  "incassi:4": "Contributi per investimenti, vendite di beni (PNRR compreso)",
  "incassi:6": "Nuovi mutui e prestiti",
  "incassi:9": "Soldi solo di passaggio: ritenute, depositi, IVA",
  "pagamenti:1": "Stipendi, servizi (rifiuti, pulizia, illuminazione), acquisti, contributi",
  "pagamenti:2": "Opere pubbliche, manutenzioni straordinarie, acquisto di beni durevoli",
  "pagamenti:4": "Rate dei mutui e dei prestiti (quota capitale)",
  "pagamenti:7": "Soldi solo di passaggio: ritenute versate, depositi restituiti",
};

function Titoli({ ente, tipo }: { ente: EnteSiope; tipo: "incassi" | "pagamenti" }) {
  const voci = ente.perTitolo.filter((t) => (t.centesimi ?? 0) > 0);
  return (
    <BarList
      label={tipo === "incassi" ? "Incassi per titolo" : "Pagamenti per titolo"}
      max={Math.max(...voci.map((t) => (t.centesimi ?? 0) / 100))}
      items={voci.map((t) => ({
        id: t.codice,
        label: t.voce,
        value: (t.centesimi ?? 0) / 100,
        display: euroMln((t.centesimi ?? 0) / 100),
        sub: SPIEGAZIONI[`${tipo}:${t.codice}`],
        alt: tipo === "pagamenti",
      }))}
    />
  );
}

export default function ComunePage() {
  const anno = ultimoAnnoSiope;
  const inc = siopeAnno("incassi", anno).citta;
  const pag = siopeAnno("pagamenti", anno).citta;
  const pop = pag.popolazione;
  const anniTabella = titoliPerAnno();

  return (
    <div className="wrap">
      <section className="hero">
        <p className="kicker">Il Comune</p>
        <h1>Quanto entra e quanto esce dalle casse del Comune</h1>
        <p className="lead">
          La tesoreria registra ogni euro che il Comune incassa e paga. Qui trovi i <Spiega id="cassa">movimenti di cassa</Spiega> dell&apos;anno, voce per voce.
          Nel {anno} il Comune ha pagato <strong>{euro(totaleProprio(pag, "pagamenti") / pop)}</strong> per ogni abitante.
        </p>
      </section>

      <div className="grid-3">
        <div className="panel figure">
          <span className="label">Incassi propri {anno}</span>
          <span className="value">{euroCompatto(totaleProprio(inc, "incassi"))}</span>
          <span className="exact">{euro(totaleProprio(inc, "incassi") / pop)} per abitante</span>
        </div>
        <div className="panel figure">
          <span className="label">Pagamenti propri {anno}</span>
          <span className="value">{euroCompatto(totaleProprio(pag, "pagamenti"))}</span>
          <span className="exact">{euro(totaleProprio(pag, "pagamenti") / pop)} per abitante</span>
        </div>
        <div className="panel figure">
          <span className="label">Abitanti considerati</span>
          <span className="value">{numero(pop)}</span>
          <span className="exact">popolazione usata dalla fonte SIOPE</span>
        </div>
      </div>
      <p className="note" style={{ marginTop: 8 }}>
        &quot;<Spiega id="incassi-propri">Propri</Spiega>&quot; significa al netto delle <Spiega id="partite-di-giro">partite di giro</Spiega>, dei conti per terzi e dei movimenti ancora <Spiega id="da-regolarizzare">da regolarizzare</Spiega>, che
        sono soldi solo di passaggio.
      </p>

      <IndicePagina
        voci={[
          ["sintesi", "Entrate e uscite"],
          ["anni", "Anno per anno"],
          ["entrate", "Entrate voce per voce"],
          ["sanzioni", "Multe e sanzioni"],
          ["entrate-sparite", "Entrate quasi sparite"],
          ["voci", "Spese voce per voce"],
          ["soldi-in-movimento", "Chi paga il Comune e chi viene pagato"],
          ["settori", "Spesa per settore"],
          ["cassa", "Cassa e voci da chiarire"],
          ["programma", `Cosa prevede per il ${previsioniBilancio.anno}`],
          ["strade", "Strade"],
          ["energia", "Energia elettrica"],
          ["voci-confrontate", "Assistenza in strutture e pulizie"],
          ["contributi", "A chi dà contributi"],
          ["dissesto", "Il dissesto"],
          ["debiti-fuori-bilancio", "Debiti fuori bilancio"],
          ["rendiconto", `Il rendiconto ${rendiconto.anno}`],
          ["quota-incassata", "Quanto si incassa di IMU, TARI e multe"],
          ["riscossione", "Riscossione e TARI"],
          ["partecipate", "Le società partecipate"],
          ["concessioni", "Concessioni di lunga durata"],
          ["corte-conti", "Corte dei conti"],
          ["pagamenti", "Pagamenti ai fornitori"],
        ]}
      />

      <section className="section grid-2" id="sintesi" aria-label={`Incassi e pagamenti ${anno}`}>
        <div className="panel">
          <h2>Da dove arrivano i soldi</h2>
          <p className="note">Incassi {anno} · totale {euroCompatto(inc.totaleCentesimi / 100)} · <Spiega id="titoli">cosa sono i titoli</Spiega></p>
          <Titoli ente={inc} tipo="incassi" />
        </div>
        <div className="panel">
          <h2>Come escono</h2>
          <p className="note">Pagamenti {anno} · totale {euroCompatto(pag.totaleCentesimi / 100)} · <Spiega id="conto-capitale">spesa corrente e in conto capitale</Spiega></p>
          <Titoli ente={pag} tipo="pagamenti" />
        </div>
      </section>

      <section className="section" id="anni">
        <h2>Anno per anno</h2>
        <div className="table-wrap" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th>Voce</th>
                {anniTabella.map((y) => (
                  <th key={y.anno} className="n">
                    {y.anno}
                    {!y.completo && " (in corso)"}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(
                [
                  ["incassi", "1", "Tributi"],
                  ["incassi", "2", "Trasferimenti correnti"],
                  ["incassi", "3", "Entrate extratributarie"],
                  ["incassi", "4", "Entrate per investimenti"],
                  ["pagamenti", "1", "Spese correnti"],
                  ["pagamenti", "2", "Investimenti"],
                  ["pagamenti", "4", "Rimborso prestiti"],
                ] as const
              ).map(([tipo, cod, label]) => (
                <tr key={`${tipo}${cod}`}>
                  <td>
                    {tipo === "incassi" ? "↓ " : "↑ "}
                    {label}
                  </td>
                  {anniTabella.map((y) => (
                    <td key={y.anno} className="n">
                      {euroMln((y[tipo][cod] ?? 0) / 100)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            <caption>
              ↓ incassi · ↑ pagamenti. Il {anniTabella.at(-1)!.anno} è parziale
              {anniTabella.at(-1)!.pubblicato && ` (dati pubblicati il ${data(anniTabella.at(-1)!.pubblicato!)})`}: confrontalo con cautela con
              gli anni interi.
            </caption>
          </table>
        </div>
        <Fonte dataset={siope} />
      </section>

      <SoldiInMovimento />

      <Entrate />

      <Sanzioni />

      <EntrateSparite />

      <Voci />

      <Settori />

      <Cassa />

      <Programma />
      <Strade />
      <Energia />

      <VociConfrontate />

      <section className="section" id="contributi">
        <Contributi />
      </section>

      <Dissesto />

      <DebitiFuoriBilancio />

      <Rendiconto />

      <QuotaIncassata />

      <Riscossione />

      <Partecipate />

      <Concessioni />

      <CorteConti />

      <Pagamenti />
    </div>
  );
}

/** Chi paga il Comune e chi viene pagato, nell'ultimo anno intero in cui ci sono sia gli incassi sia i pagamenti. */
function SoldiInMovimento() {
  const anni = entrate.anni.flatMap((e) => {
    const v = voci.anni.find((x) => x.anno === e.anno);
    return v ? [{ anno: e.anno, completo: e.completo && v.completo, entrano: incassiPerControparte(e), escono: pagamentiPerControparte(v) }] : [];
  });
  const ult = anni.filter((a) => a.completo).at(-1);
  if (!ult) return null;
  const elenco = (gruppi: readonly Controparte[], flussi: { id: string; centesimi: number }[]) => {
    const totale = totaleFlussi(flussi);
    return gruppi
      .map((g) => ({ ...g, centesimi: flussi.find((f) => f.id === g.id)?.centesimi ?? 0 }))
      .filter((g) => g.centesimi > 0)
      .map((g) => ({ ...g, quota: (g.centesimi / totale) * 100 }))
      .sort((a, b) => Number(a.id === "altro") - Number(b.id === "altro") || b.centesimi - a.centesimi);
  };
  const entrano = elenco(CHI_PAGA, ult.entrano);
  const escono = elenco(CHI_VIENE_PAGATO, ult.escono);
  // Nel disegno le voci sotto l'1,5% diventano righe illeggibili: stanno insieme in «Altro».
  const nastri = (righe: typeof entrano, alt: boolean) => {
    const grandi = righe.filter((r) => r.quota >= 1.5 && r.id !== "altro");
    const resto = righe.filter((r) => !grandi.includes(r)).reduce((t, r) => t + r.centesimi, 0);
    return [...grandi.map((r) => ({ id: r.id, nome: BREVI[r.id] ?? r.nome, valore: r.centesimi / 100, alt })), ...(resto > 0 ? [{ id: "altro", nome: "Altro", valore: resto / 100, alt }] : [])];
  };
  const barre = (righe: typeof entrano, alt: boolean) =>
    righe.map((r) => ({ id: r.id, label: r.nome, value: r.centesimi / 100, display: `${euroCompatto(r.centesimi / 100)} · ${percentuale(r.quota)}`, sub: r.spiegazione, alt }));
  const pubblici = entrano.filter((r) => r.id === "stato" || r.id === "regione").reduce((t, r) => t + r.quota, 0);
  const fornitori = escono.find((r) => r.id === "fornitori");
  const righeAnni = (gruppi: readonly Controparte[], lato: "entrano" | "escono", freccia: string) =>
    gruppi
      .map((g) => ({ ...g, valori: anni.map((a) => a[lato].find((f) => f.id === g.id)?.centesimi ?? 0) }))
      .filter((g) => g.valori.some((v) => v > 0))
      .map((g) => (
        <tr key={`${lato}-${g.id}`}>
          <td>
            {freccia} {g.nome}
          </td>
          {g.valori.map((v, i) => (
            <td key={anni[i].anno} className="n">
              {euroMln(v / 100)}
            </td>
          ))}
        </tr>
      ));

  return (
    <section className="section" id="soldi-in-movimento">
      <div className="section-head">
        <h2>Chi paga il Comune e chi viene pagato</h2>
        <p>
          Gli stessi soldi delle altre sezioni, letti per chi li dà e chi li riceve. Nel {ult.anno} Stato e Regione hanno messo <strong>{numero(Math.round(pubblici))} euro ogni 100</strong>{" "}
          incassati dal Comune{fornitori && <>, e {numero(Math.round(fornitori.quota))} euro ogni 100 pagati sono andati ai fornitori</>}. Sono esclusi i{" "}
          <Spiega id="partite-di-giro">soldi di passaggio</Spiega>.
        </p>
      </div>
      <div className="panel flusso-pannello">
        <FlussoSoldi centro={`Il Comune, ${ult.anno}`} entrano={nastri(entrano, false)} escono={nastri(escono, true)} />
      </div>
      <div className="grid-2" style={{ marginTop: 16 }}>
        <div className="panel">
          <p className="panel-title">Chi paga il Comune, {ult.anno}</p>
          <p className="note">In tutto {euroMln(totaleFlussi(ult.entrano) / 100)}.</p>
          <BarList label={`Incassi del Comune per chi paga, ${ult.anno}`} items={barre(entrano, true)} />
        </div>
        <div className="panel">
          <p className="panel-title">Chi viene pagato, {ult.anno}</p>
          <p className="note">In tutto {euroMln(totaleFlussi(ult.escono) / 100)}.</p>
          <BarList label={`Pagamenti del Comune per chi li riceve, ${ult.anno}`} items={barre(escono, false)} />
        </div>
      </div>
      <details className="more" style={{ marginTop: 16 }}>
        <summary>Gli stessi numeri anno per anno</summary>
        <div className="table-wrap" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th scope="col">Chi</th>
                {anni.map((a) => (
                  <th key={a.anno} scope="col" className="n">
                    {a.anno}
                    {!a.completo && " (in corso)"}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {righeAnni(CHI_PAGA, "entrano", "↓")}
              {righeAnni(CHI_VIENE_PAGATO, "escono", "↑")}
            </tbody>
            <caption>↓ paga il Comune · ↑ viene pagato dal Comune.</caption>
          </table>
        </div>
      </details>
      <p className="note">
        Incassi e pagamenti di un anno non coincidono: una parte dei soldi arriva o parte l&apos;anno dopo. In «Altro» tra i pagamenti ci sono anche le{" "}
        <a href="#cassa">spese registrate senza una voce precisa</a>.
      </p>
      <Fonte dataset={voci} avvertenze={false} />
    </section>
  );
}

/** Nomi corti per il disegno. */
const BREVI: Record<string, string> = {
  stato: "Stato",
  regione: "Regione",
  tributi: "Tasse locali",
  tariffe: "Servizi e multe",
  patrimonio: "Vendite e permessi",
  privati: "Privati",
  ue: "Unione europea",
  prestiti: "Prestiti",
  fornitori: "Fornitori",
  opere: "Opere e acquisti",
  banche: "Banche",
};

/** Da dove arrivano i soldi: incassi SIOPE per voce, confronto con i Comuni simili e andamento dell'anno in corso. */
function Entrate() {
  const anni = entrate.anni;
  const ult = ultimoAnnoEntrate;
  const inCorso = anni.find((a) => !a.completo);
  const perAb = (e: { gruppi: Record<string, number>; popolazione: number }, id: string) => (e.gruppi[id] ?? 0) / 100 / e.popolazione;
  const recupero = (e: { recuperoEvasioneCentesimi: number; popolazione: number }) => e.recuperoEvasioneCentesimi / 100 / e.popolazione;
  const medRecupero = mediana(ult.confronto.map(recupero));
  const principali = ult.citta.voci.filter((v) => !/^[079]/.test(v.codice)).slice(0, 12);
  const precedente = inCorso && anni.find((a) => a.anno === inCorso.anno - 1);
  const intestazione = (a: (typeof anni)[number]) => `${a.anno}${a.completo ? "" : a.pubblicato ? " (in corso)" : ` (gen-${nomeMese(a.ultimoMese).slice(0, 3)})`}`;

  return (
    <section className="section" id="entrate">
      <div className="section-head">
        <h2>Da dove arrivano i soldi, voce per voce</h2>
        <p>
          Gli incassi propri del Comune per abitante: i tributi pagati dai {CITTA.abitanti}, i fondi dello Stato e della Regione,
          i servizi. Nel {ult.anno} sono stati <strong>{euro(ult.citta.propriCentesimi / 100 / ult.citta.popolazione)}</strong> per
          abitante. Accanto, la <Spiega id="mediana">mediana</Spiega> dei {ult.confronto.length} <Spiega id="comuni-simili">Comuni di confronto</Spiega>. Quanto costa il servizio che la
          TARI paga è nella pagina <Link href="/rifiuti">Rifiuti</Link>.
        </p>
      </div>
      <div className="table-wrap" tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th>Voce (per abitante)</th>
              {anni.map((a) => (
                <th key={a.anno} className="n">
                  {intestazione(a)}
                </th>
              ))}
              <th className="n">Comuni simili {ult.anno}</th>
            </tr>
          </thead>
          <tbody>
            {entrate.gruppi.map((g) => (
              <tr key={g.id}>
                <td>
                  {g.nome}
                  <br />
                  <small className="note">{g.spiegazione}</small>
                </td>
                {anni.map((a) => (
                  <td key={a.anno} className="n">
                    {euro(perAb(a.citta, g.id))}
                  </td>
                ))}
                <td className="n">{euro(mediana(ult.confronto.map((e) => perAb(e, g.id))))}</td>
              </tr>
            ))}
            <tr>
              <td>
                di cui <Spiega id="recupero-evasione">recupero dell&apos;evasione</Spiega>
                <br />
                <small className="note">Tributi locali riscossi dopo un controllo del Comune (già compresi nelle voci sopra)</small>
              </td>
              {anni.map((a) => (
                <td key={a.anno} className="n">
                  {euro(recupero(a.citta))}
                </td>
              ))}
              <td className="n">{euro(medRecupero)}</td>
            </tr>
          </tbody>
          <caption>
            Comuni simili: mediana per abitante di {ult.confronto.map((e) => e.nome).join(", ")}. L&apos;anno in corso è parziale.
          </caption>
        </table>
      </div>
      {recupero(ult.citta) === 0 && medRecupero > 0 && (
        <p className="callout" style={{ marginTop: 16 }}>
          Nel {ult.anno} il Comune non ha registrato in SIOPE nessun incasso da attività di verifica e controllo, mentre a metà dei
          Comuni simili ne arrivano almeno {euro(medRecupero)} per abitante. Può darsi che il Comune registri il recupero
          dell&apos;evasione insieme alla riscossione ordinaria: è una domanda da fare all&apos;ufficio tributi.
        </p>
      )}

      <div className="grid-2" style={{ marginTop: 16 }}>
        <div className="panel">
          <p className="panel-title">Le dodici voci più grandi, {ult.anno}</p>
          <p className="note">Nomi e codici del piano dei conti SIOPE: <Spiega id="titoli">come leggerli</Spiega> · <Spiega id="nac">n.a.c.</Spiega></p>
          <BarList
            label={`Voci di incasso più grandi del Comune nel ${ult.anno}`}
            items={principali.map((v) => ({
              id: v.codice,
              label: v.voce,
              value: v.centesimi / 100,
              display: euroMln(v.centesimi / 100),
              sub: `${euro(v.centesimi / 100 / ult.citta.popolazione)} per abitante · codice ${v.codice}`,
            }))}
          />
        </div>
        {inCorso && precedente && (
          <div className="panel">
            <p className="panel-title">
              Incassi propri mese per mese, {inCorso.anno} e {precedente.anno}
            </p>
            <CumulatoMesi
              corrente={{ anno: inCorso.anno, mesiCentesimi: inCorso.citta.mesiCentesimi, pubblicato: inCorso.pubblicato }}
              precedente={{ anno: precedente.anno, mesiCentesimi: precedente.citta.mesiCentesimi }}
              label={`Incassi propri cumulati del Comune mese per mese, ${inCorso.anno} contro ${precedente.anno}`}
            />
            <p className="note">
              Somma degli incassi da gennaio a ogni mese. Le scadenze dei tributi e i trasferimenti arrivati in un&apos;unica volta
              fanno salire la linea a scalini.
            </p>
          </div>
        )}
      </div>
      <Fonte dataset={entrate} />
    </section>
  );
}

/** Per cosa paga il Comune: voci economiche SIOPE, confronto con i Comuni simili e gestione commissariale. */
function Voci() {
  const sc = scontrino();
  const anni = voci.anni;
  const perAb = (e: { macro: { codice: string; centesimi: number }[]; popolazione: number }, id: (typeof GRUPPI)[number]["id"]) => importoGruppo(e, id) / e.popolazione;
  const principali = ultimoAnnoVoci.citta.voci.slice(0, 12);
  return (
    <section className="section" id="voci">
      <div className="section-head">
        <h2>Per cosa paga il Comune</h2>
        <p>
          I pagamenti propri del Comune raggruppati per <Spiega id="voce-economica">voce economica</Spiega>, per abitante. Nel {sc.anno} il totale è{" "}
          <strong>{euro(sc.totale)}</strong> per abitante. Accanto, la <Spiega id="mediana">mediana</Spiega> dei {ultimoAnnoVoci.confronto.length} Comuni
          di confronto: per la Sicilia non esiste il <Spiega id="fabbisogno-standard">fabbisogno standard</Spiega> di OpenCivitas.
        </p>
      </div>
      <div className="table-wrap" tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th>Voce (per abitante)</th>
              {anni.map((a) => (
                <th key={a.anno} className="n">
                  {a.anno}
                  {!a.completo && (a.ultimoMese === 12 ? " (in corso)" : ` (gen-${nomeMese(a.ultimoMese).slice(0, 3)})`)}
                </th>
              ))}
              <th className="n">Comuni simili {sc.anno}</th>
            </tr>
          </thead>
          <tbody>
            {GRUPPI.map((g) => (
              <tr key={g.id}>
                <td>
                  {g.voce}
                  <br />
                  <small className="note">{g.spiegazione}</small>
                </td>
                {anni.map((a) => (
                  <td key={a.anno} className="n">
                    {euro(perAb(a.citta, g.id))}
                  </td>
                ))}
                <td className="n">{euro(mediana(ultimoAnnoVoci.confronto.map((e) => perAb(e, g.id))))}</td>
              </tr>
            ))}
          </tbody>
          <caption>
            Comuni simili: mediana per abitante di {ultimoAnnoVoci.confronto.map((e) => e.nome).join(", ")}. L&apos;anno in corso è
            parziale.
          </caption>
        </table>
      </div>

      <div className="grid-2" style={{ marginTop: 16 }}>
        <div className="panel">
          <p className="panel-title">Le dodici voci più grandi, {ultimoAnnoVoci.anno}</p>
          <p className="note">Nomi e codici del piano dei conti SIOPE: <Spiega id="titoli">come leggerli</Spiega> · <Spiega id="nac">n.a.c.</Spiega></p>
          <BarList
            label={`Voci di pagamento più grandi del Comune nel ${ultimoAnnoVoci.anno}`}
            items={principali.map((v) => ({
              id: v.codice,
              label: v.voce,
              value: v.centesimi / 100,
              display: euroMln(v.centesimi / 100),
              sub: `${euro(v.centesimi / 100 / ultimoAnnoVoci.citta.popolazione)} per abitante · codice ${v.codice}`,
              alt: true,
            }))}
          />
        </div>
        <div className="panel">
          <p className="panel-title">I debiti del dissesto</p>
          <p>
            Il Comune di {CITTA.nome} è in <Spiega id="dissesto">dissesto finanziario</Spiega> dal 16 giugno 2022. I debiti accumulati fino ad allora li paga un{" "}
            <Spiega id="organismo-liquidazione">organismo straordinario di liquidazione</Spiega>, con un conto <Spiega id="siope">SIOPE</Spiega> separato dal bilancio ordinario: quei pagamenti non sono nei
            totali qui sopra.
          </p>
          <p>
            <a href="#dissesto">Le tappe, i debiti accertati e quanto è stato pagato →</a>
          </p>
        </div>
      </div>
      <Fonte dataset={voci} />
    </section>
  );
}

/** Il dissesto: tappe dagli atti, debiti accertati e pagamenti della gestione commissariale da SIOPE. */
/** Anticipazioni del tesoriere, incassi da regolarizzare e spese registrate senza una voce precisa. */
function Cassa() {
  const anni = cassaTesoreria(siope.anni as unknown as Parameters<typeof cassaTesoreria>[0]);
  const sv = voci.anni
    .map((a) => speseSenzaVoce(a as unknown as Parameters<typeof speseSenzaVoce>[0]))
    .filter((x): x is NonNullable<typeof x> => x !== null);
  return (
    <section className="section" id="cassa">
      <div className="section-head">
        <h2>Cassa e voci da chiarire</h2>
        <p>
          Tre numeri della tesoreria che dicono quanto la cassa è sotto pressione e quanto i conti sono leggibili: le{" "}
          <Spiega id="anticipazione-tesoreria">anticipazioni di tesoreria</Spiega>, gli incassi ancora <Spiega id="da-regolarizzare">da regolarizzare</Spiega> e
          le spese per investimenti registrate come «altre spese», senza dire cosa si è comprato.
        </p>
      </div>
      <div className="table-wrap" tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th>Anno</th>
              <th className="n">Anticipazioni ricevute</th>
              <th className="n">Anticipazioni restituite</th>
              <th className="n">Incassi da regolarizzare</th>
              <th className="n">Comuni simili</th>
            </tr>
          </thead>
          <tbody>
            {anni.map((a) => (
              <tr key={a.anno}>
                <td>
                  {a.anno}
                  {finoAlMese(a)}
                </td>
                <td className="n">{euro(a.anticipazioniRicevute)}</td>
                <td className="n">{euro(a.anticipazioniRestituite)}</td>
                <td className="n">
                  {euro(a.daRegolarizzare)} ({percentuale(a.quotaRegolarizzare, 1)})
                </td>
                <td className="n">{Number.isNaN(a.medianaRegolarizzare) ? "–" : percentuale(a.medianaRegolarizzare, 1)}</td>
              </tr>
            ))}
          </tbody>
          <caption>
            Comuni simili: mediana della quota di incassi da regolarizzare. Il segnale in «Cosa non va» scatta oltre il {REGOLE_CONTI.quotaRegolarizzare}% e{" "}
            {REGOLE_CONTI.multiploRegolarizzare} volte la mediana. Nell&apos;anno in corso i movimenti da regolarizzare sono di solito più alti.
          </caption>
        </table>
      </div>
      <div className="table-wrap" tabIndex={0} style={{ marginTop: 16 }}>
        <table>
          <thead>
            <tr>
              <th>Anno</th>
              <th className="n">Altre spese in conto capitale</th>
              <th className="n">Per abitante</th>
              <th className="n">Comuni simili</th>
              <th className="n">Posizione</th>
            </tr>
          </thead>
          <tbody>
            {sv.map((a) => (
              <tr key={a.anno}>
                <td>
                  {a.anno}
                  {a.completo ? "" : " (parziale)"}
                </td>
                <td className="n">{euro(a.euro)}</td>
                <td className="n">{euro(a.perAbitante)}</td>
                <td className="n">{euro(a.mediana)}</td>
                <td className="n">
                  {a.posizione}° su {a.enti}
                </td>
              </tr>
            ))}
          </tbody>
          <caption>
            Macroaggregato SIOPE 2.05, per abitante, contro la mediana dei Comuni di confronto (posizione 1 = spende di più). La voce residua «altre spese in
            conto capitale <Spiega id="nac">n.a.c.</Spiega>» non dice di che spese si tratta: va chiesto al Comune.
          </caption>
        </table>
      </div>
      <Fonte dataset={siope} />
      <Fonte dataset={voci} />
    </section>
  );
}

function Dissesto() {
  const { cifre, tappe, pagamentiGestione: pg } = dissesto;
  const pagato = pg.anni.reduce((x, a) => x + a.centesimi, 0) / 100;
  const debiti = cifre.debitiAccertatiCentesimi / 100;
  const ultimo = pg.anni.at(-1)!;
  const pop2025 = siopeAnno("pagamenti", ultimoAnnoSiope).citta.popolazione;
  return (
    <section className="section" id="dissesto">
      <div className="section-head">
        <h2>Il dissesto: debiti e pagamenti</h2>
        <p>
          Dal dissesto i debiti accumulati fino al {data(cifre.debitiAccertatiAl)} non li paga il bilancio del Comune, ma un organismo
          straordinario di liquidazione, con un conto separato. Qui trovi quanto ha pagato finora e le tappe della procedura.
        </p>
      </div>
      <div className="grid-3">
        <div className="panel figure">
          <span className="label"><Spiega id="debiti-accertati">Debiti accertati</Spiega></span>
          <span className="value">circa {euroMln(debiti)}</span>
          <span className="exact">
            al {data(cifre.debitiAccertatiAl)}, secondo il sindaco in Consiglio comunale ({data(cifre.debitiAccertatiDichiaratiIl)})
          </span>
        </div>
        <div className="panel figure">
          <span className="label">Pagato dalla <Spiega id="organismo-liquidazione">gestione commissariale</Spiega></span>
          <span className="value">{euroMln(pagato)}</span>
          <span className="exact">
            dal {data(pg.dal)} ai dati SIOPE {ultimo.pubblicato ? `pubblicati il ${data(ultimo.pubblicato)}` : `del ${ultimo.anno}`}
          </span>
        </div>
        <div className="panel figure">
          <span className="label">Pagato sui debiti accertati</span>
          <span className="value">circa {numero(Math.round((pagato / debiti) * 100))}%</span>
          <span className="exact">stima: i pagamenti comprendono anche le spese della procedura</span>
        </div>
      </div>

      {cifre.disavanzoRendiconto2025Centesimi && cifre.ripianoAnnuoCentesimi && (
        <p className="callout" style={{ marginTop: 16 }}>
            <strong>Il nuovo disavanzo.</strong> Il rendiconto 2025 chiude con un <Spiega id="disavanzo">disavanzo</Spiega> di{" "}
            <strong>{euro(cifre.disavanzoRendiconto2025Centesimi / 100)}</strong>, da ripianare dal {cifre.ripianoDal} al {cifre.ripianoAl} con{" "}
            <strong>{euro(cifre.ripianoAnnuoCentesimi / 100)}</strong> l&apos;anno, circa {euro(cifre.ripianoAnnuoCentesimi / 100 / pop2025)} per abitante: soldi
            che ogni anno vanno a coprire il passato invece che ai servizi. Secondo l&apos;atto non è nuova spesa: nasce dall&apos;obbligo di accantonare il Fondo
            anticipazione di liquidità{cifre.fondoAnticipazioneLiquiditaCentesimi ? ` (${euroMln(cifre.fondoAnticipazioneLiquiditaCentesimi / 100)})` : ""}, cioè i
            prestiti dello Stato usati per pagare i debiti. Domanda per il Comune: con quali entrate e quali tagli si trovano queste somme per dieci anni?
        </p>
      )}

      <div className="grid-2" style={{ marginTop: 16 }}>
        <div className="panel">
          <p className="panel-title">Pagamenti della gestione commissariale</p>
          <div className="table-wrap" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th>Anno</th>
                  <th className="n">Pagato</th>
                </tr>
              </thead>
              <tbody>
                {pg.anni.map((a) => (
                  <tr key={a.anno}>
                    <td>
                      {a.anno}
                      {!a.completo && " (in corso)"}
                    </td>
                    <td className="n">{euro(a.centesimi / 100)}</td>
                  </tr>
                ))}
                <tr>
                  <td>
                    <strong>Totale</strong>
                  </td>
                  <td className="n">
                    <strong>{euro(pagato)}</strong>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="note">
            Conto SIOPE {pg.codiceSiope}. Ogni anno i pagamenti calano: è una domanda da fare all&apos;organismo di liquidazione
            quanto resta da pagare e con quali tempi.
          </p>
        </div>
        <div className="panel">
          <p className="panel-title">Le tappe</p>
          <ol className="tappe">
            {tappe.map((t) => (
              <li key={t.data}>
                <strong>{data(t.data)}</strong> · {t.titolo}
                <br />
                <small className="note">
                  {t.descrizione} <a href={t.fonte.url}>{t.fonte.nome}</a>
                </small>
              </li>
            ))}
          </ol>
          <p className="note">
            Le parole degli atti spiegate: <Spiega id="rendiconto">rendiconto</Spiega>, <Spiega id="disavanzo">disavanzo</Spiega>, <Spiega id="bilancio-riequilibrato">bilancio stabilmente riequilibrato</Spiega>, <Spiega id="commissario-ad-acta">commissario ad acta</Spiega>, <Spiega id="cga">CGA</Spiega>.
          </p>
        </div>
      </div>
      <p className="callout" style={{ marginTop: 16 }}>
        Il <Spiega id="piano-estinzione">piano di estinzione</Spiega> dei debiti, con l&apos;elenco dei creditori ammessi, non risulta pubblicato sul sito del Comune. Si può
        chiedere con una <Link href="/cosa-non-va">richiesta di accesso civico</Link>. Sui controlli dei conti, vedi anche{" "}
        <a href="#corte-conti">cosa ha detto la Corte dei conti</a>.
      </p>
      <Fonte dataset={dissesto} />
    </section>
  );
}

const ESITI: Record<string, string> = { rilievi: "Con rilievi", inammissibile: "Richiesta inammissibile", positivo: "Nessun rilievo" };
const PAGINE_TEMI: Record<string, { href: string; nome: string }> = {
  pnrr: { href: "/pnrr", nome: "i progetti PNRR" },
  rifiuti: { href: "/rifiuti", nome: "i rifiuti" },
  dissesto: { href: "#dissesto", nome: "il dissesto" },
};

/** Le pronunce della Sezione di controllo della Corte dei conti sul Comune, dalla più recente. */
/** Debiti fuori bilancio riconosciuti dal Consiglio, dal registro curato a mano. */
function DebitiFuoriBilancio() {
  const r = debitiFuoriBilancio;
  const anni = debitiPerAnno(r);
  const atti = [...r.atti].sort((a, b) => b.data.localeCompare(a.data) || b.numero - a.numero);
  return (
    <section className="section" id="debiti-fuori-bilancio">
      <div className="section-head">
        <h2>Debiti fuori bilancio</h2>
        <p>
          I <Spiega id="debito-fuori-bilancio">debiti fuori bilancio</Spiega> che il Consiglio comunale ha riconosciuto, letti uno per uno nelle delibere. Quasi
          tutti nascono da cause perse: sentenze, spese legali e compensi dei commissari nominati dal giudice per eseguire una sentenza. Nel 2023 e nel 2024 alcuni creditori
          hanno fatto pignorare i soldi del Comune direttamente sul conto in banca. Il punto in «Cosa non va»
          scatta da {SOGLIA_DEBITI_ANNO} atti in un anno.
        </p>
      </div>
      <div className="grid-3">
        {anni.map((a) => (
          <div className="panel figure" key={a.anno}>
            <span className="label">Atti nel {a.anno}</span>
            <span className="value">{numero(a.atti)}</span>
            <span className="exact">
              {numero(a.sentenze)} da sentenze o spese legali · {numero(a.senzaImpegno)} per servizi senza impegno
              {a.commissari ? ` · ${numero(a.commissari)} commissario ad acta` : ""}
              {a.pignoramenti ? ` · ${numero(a.pignoramenti)} somme pignorate sul conto del Comune` : ""}
            </span>
          </div>
        ))}
      </div>
      <div className="table-wrap" tabIndex={0} style={{ marginTop: 16 }}>
        <table>
          <thead>
            <tr>
              <th>Delibera</th>
              <th>Tipo</th>
              <th>Causa</th>
              <th className="n">Importo</th>
            </tr>
          </thead>
          <tbody>
            {atti.map((a) => (
              <tr key={`${a.data}-${a.numero}`}>
                <td>
                  n. {a.numero} del {data(a.data)}
                </td>
                <td>{a.tipo}</td>
                <td>{a.causa}</td>
                <td className="n">{a.importoCentesimi === null ? "non indicato" : euro(a.importoCentesimi / 100, true)}</td>
              </tr>
            ))}
          </tbody>
          <caption>
            {r.nota} Verificato il {data(r.verificatoIl)}: <a href={r.fonte.url}>{r.fonte.nome}</a>.
          </caption>
        </table>
      </div>
    </section>
  );
}

/** Il rendiconto dell'ultimo anno chiuso: parametri di deficitarietà, recupero dell'evasione, cassa e spesa corrente, letti negli allegati. */
function Rendiconto() {
  const r = rendiconto;
  const pd = parametriDeficitari(r);
  const ev = recuperoEvasione(r);
  const sp = variazioneSpesa(r);
  const rev = r.fonti.revisori;
  return (
    <section className="section" id="rendiconto">
      <div className="section-head">
        <h2>Il rendiconto {r.anno}, letto negli allegati</h2>
        <p>
          Il <Spiega id="rendiconto">rendiconto</Spiega> {r.anno} è stato approvato con la {r.atto.charAt(0).toLowerCase() + r.atto.slice(1)}. Qui ci sono i numeri che
          contano di più, copiati dalla relazione dei revisori e dagli allegati. Verificato il {data(r.verificatoIl)}.
        </p>
      </div>
      <div className="grid-3">
        <div className="panel figure">
          <span className="label">Parametri di deficitarietà fuori soglia</span>
          <span className="value">
            {numero(pd.fuori.length)} su {numero(pd.totale)}
          </span>
          <span className="exact">
            {pd.deficitario ? "Il Comune è strutturalmente deficitario" : `con ${numero(pd.soglia)} sarebbe strutturalmente deficitario`}
          </span>
        </div>
        <div className="panel figure">
          <span className="label">Accertato contro l&apos;evasione nel {r.anno}</span>
          <span className="value">{euro(ev.accertamentiCentesimi / 100)}</span>
          <span className="exact">
            {ev.previsioneCentesimi > 0 ? `su ${euro(ev.previsioneCentesimi / 100)} previsti · ` : ""}
            {euroMln(ev.fondoCreditiCentesimi / 100)} accantonati per vecchi crediti
          </span>
        </div>
        <div className="panel figure">
          <span className="label">Anticipazione di cassa non restituita al 31/12</span>
          <span className="value">{euro(r.anticipazione.nonRestituitaCentesimi / 100)}</span>
          <span className="exact">
            usata per {numero(r.anticipazione.giorni)} giorni · fondo per le cause in corso {euroMln(r.fondoContenziosoCentesimi / 100)}
          </span>
        </div>
      </div>

      <div className="grid-2" style={{ marginTop: 16 }}>
        <div className="table-wrap" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th>Parametro</th>
                <th>Cosa misura</th>
                <th>Fuori soglia</th>
              </tr>
            </thead>
            <tbody>
              {r.parametri.map((p) => (
                <tr key={p.codice}>
                  <td>{p.codice}</td>
                  <td>{p.descrizione}</td>
                  <td>{p.fuoriSoglia ? <strong>Sì</strong> : "No"}</td>
                </tr>
              ))}
            </tbody>
            <caption>
              <Spiega id="ente-deficitario">Parametri di deficitarietà strutturale</Spiega> (art. 242 TUEL): <a href={r.fonti.parametri.url}>{r.fonti.parametri.nome}</a>.
            </caption>
          </table>
        </div>
        <div className="table-wrap" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th>Spesa corrente</th>
                <th className="n">{r.anno - 1}</th>
                <th className="n">{r.anno}</th>
              </tr>
            </thead>
            <tbody>
              {r.spesaCorrente.map((v) => (
                <tr key={v.codice}>
                  <td>{v.voce}</td>
                  <td className="n">{euroMln(v.precedenteCentesimi / 100)}</td>
                  <td className="n">{euroMln(v.annoCentesimi / 100)}</td>
                </tr>
              ))}
              <tr>
                <td>
                  <strong>Totale</strong>
                </td>
                <td className="n">{euroMln(sp.precedente / 100)}</td>
                <td className="n">
                  <strong>{euroMln(sp.anno / 100)}</strong> ({percentualeConSegno(sp.percentuale)})
                </td>
              </tr>
            </tbody>
            <caption>
              Impegni di spesa corrente per macroaggregato. Nel {r.anno} le previsioni definitive sono rimaste uguali alle iniziali ({euroMln(r.previsioniInvariate.correntiCentesimi / 100)} di spesa corrente,{" "}
              {euroMln(r.previsioniInvariate.investimentiCentesimi / 100)} di investimenti, impegnati al {percentuale(r.previsioniInvariate.investimentiImpegnatiPercentuale, 1)}). Fonte:{" "}
              <a href={rev.url}>{rev.nome}</a>.
            </caption>
          </table>
        </div>
      </div>
      <p className="note" style={{ marginTop: 8 }}>
        {r.nota} Alcuni numeri non tornano tra un documento e l&apos;altro: li trovi in <Link href="/trasparenza#discordanze">Cosa manca in Amministrazione trasparente</Link>.
      </p>
    </section>
  );
}

/** Le società di cui il Comune ha una quota, dalla relazione dei revisori. */
function Partecipate() {
  const r = rendiconto;
  const liq = r.partecipate.filter((p) => p.inLiquidazione);
  return (
    <section className="section" id="partecipate">
      <div className="section-head">
        <h2>Le società partecipate</h2>
        <p>
          Le società di cui il Comune ha una quota, secondo la relazione dei revisori sul rendiconto {r.anno}. {numero(liq.length)} sono in liquidazione: per queste la legge non chiede di
          accantonare soldi per le perdite, ma un debito non pagato alla chiusura può ricadere sui soci.
        </p>
      </div>
      <div className="table-wrap" tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th>Società</th>
              <th className="n">Quota del Comune</th>
              <th>Ultimo bilancio approvato</th>
              <th>Stato</th>
            </tr>
          </thead>
          <tbody>
            {r.partecipate.map((p) => (
              <tr key={p.nome}>
                <td>{p.nome}</td>
                <td className="n">{percentuale(p.quotaPercentuale, 1)}</td>
                <td>{p.ultimoBilancio ?? "non indicato"}</td>
                <td>{p.inLiquidazione ? "in liquidazione" : "attiva"}</td>
              </tr>
            ))}
          </tbody>
          <caption>
            Fonte: <a href={r.fonti.revisori.url}>{r.fonti.revisori.nome}</a>, paragrafo sul fondo perdite delle società partecipate. Verificato il {data(r.verificatoIl)}.
          </caption>
        </table>
      </div>
    </section>
  );
}

const quotaTesto = (n: number | null) => (n === null ? "—" : percentuale(n, 1));

/** Spesa impegnata per settore (missioni del rendiconto), anno per anno e contro i Comuni simili. */
function Settori() {
  const s = spesaPerSettore(rendiconti, abitantiPerIstat);
  const ultimo = rendiconti.anni.at(-1)!;
  return (
    <section className="section" id="settori">
      <div className="section-head">
        <h2>Spesa per settore</h2>
        <p>
          Quanto il Comune ha destinato a scuola, sociale, ambiente e agli altri settori, che nel bilancio si chiamano{" "}
          <Spiega id="missioni">missioni</Spiega>. Nel {s.anno} ha impegnato <strong>{euroMln(s.totaleCentesimi / 100)}</strong>, compresi gli investimenti.
          Un&apos;opera finanziata in un anno può far salire molto un settore solo per quell&apos;anno.
        </p>
      </div>
      <div className="panel">
        <p className="panel-title">I settori con più spesa, {s.anno}</p>
        <p className="note">Settori da 100.000 € in su, con i due programmi più grandi.</p>
        <BarList
          label={`Spesa impegnata per settore nel ${s.anno}`}
          items={s.settori
            .filter((x) => x.centesimi >= 10_000_000)
            .map((x) => ({
              id: x.codice,
              label: x.nome,
              value: x.centesimi / 100,
              display: euroCompatto(x.centesimi / 100),
              sub: x.programmi
                .slice(0, 2)
                .map((p) => `${p.nome}: ${euroCompatto(p.impegniCentesimi / 100)}`)
                .join(" · "),
              alt: true,
            }))}
        />
      </div>
      <div className="table-wrap" tabIndex={0} style={{ marginTop: 16 }}>
        <table>
          <caption>
            Spesa impegnata, in totale e per abitante. Comuni simili: <Spiega id="mediana">mediana</Spiega> per abitante di {s.confronto.join(", ")}.
            {ultimo.senzaRendiconto.length > 0 && ` Senza rendiconto ${s.anno} in OpenBDAP: ${ultimo.senzaRendiconto.join(", ")}.`}
          </caption>
          <thead>
            <tr>
              <th scope="col">Settore</th>
              {rendiconti.anni.map((a) => (
                <th key={a.anno} scope="col" className="n">
                  {a.anno}
                </th>
              ))}
              <th scope="col" className="n">Per abitante {s.anno}</th>
              <th scope="col" className="n">Comuni simili {s.anno}</th>
            </tr>
          </thead>
          <tbody>
            {s.settori.map((x) => (
              <tr key={x.codice}>
                <td>{x.nome}</td>
                {x.anni.map((a) => (
                  <td key={a.anno} className="n">
                    {euroCompatto(a.centesimi / 100)}
                  </td>
                ))}
                <td className="n">{euro(x.perAbitante)}</td>
                <td className="n">{x.mediana === null ? "—" : euro(x.mediana)}</td>
              </tr>
            ))}
            <tr>
              <td>
                <strong>Totale</strong>
              </td>
              {s.totaliAnno.map((a) => (
                <td key={a.anno} className="n">
                  <strong>{euroMln(a.centesimi / 100)}</strong>
                </td>
              ))}
              <td className="n">{euro(s.totaleCentesimi / 100 / abitantiPerIstat[ultimo.citta.istat])}</td>
              <td className="n">—</td>
            </tr>
          </tbody>
        </table>
      </div>
      <Fonte dataset={rendiconti} />
    </section>
  );
}

/** Quanto il Comune incassa entro l'anno di ciò che accerta di IMU, TARI e multe. */
function QuotaIncassata() {
  const righe = quoteIncassate(rendiconti);
  const ultimo = rendiconti.anni.at(-1)!;
  const tot = righe.find((r) => r.id === "totale")!;
  const mancante = tot.ultimo ? tot.ultimo.accertatoCentesimi - tot.ultimo.riscossoCentesimi : 0;
  const enti = [ultimo.citta, ...ultimo.confronto]
    .map((e) => ({ nome: e.nome, istat: e.istat, quota: quota(totaleRiscossione(e.riscossione)), complete: Object.values(e.riscossione).every(Boolean) }))
    .filter((e) => e.quota !== null && e.complete)
    .sort((a, b) => b.quota! - a.quota!);
  return (
    <section className="section" id="quota-incassata">
      <div className="section-head">
        <h2>Quanto si incassa di IMU, TARI e multe</h2>
        <p>
          Su 100 euro <Spiega id="accertato">accertati</Spiega> di IMU, TARI e multe nel {ultimo.anno}, il Comune ne ha incassati{" "}
          <strong>{numero(Math.round(tot.anni.at(-1)!.quota ?? 0))}</strong> entro la fine dell&apos;anno. In tutti i Comuni della regione sono {numero(Math.round(tot.regione ?? 0))}, in
          Italia {numero(Math.round(tot.italia ?? 0))}. Al 31 dicembre mancavano {euroMln(mancante / 100)}: una parte può arrivare negli anni dopo.
        </p>
      </div>
      <div className="table-wrap" tabIndex={0}>
        <table>
          <caption>
            Quota incassata nell&apos;anno. I confronti sono sul {ultimo.anno}. Comuni simili: <Spiega id="mediana">mediana</Spiega> delle quote. {ultimo.regione.nome} e Italia: tutto
            l&apos;incassato diviso tutto l&apos;accertato di {numero(ultimo.regione.comuni)} e {numero(ultimo.italia.comuni)} Comuni.
          </caption>
          <thead>
            <tr>
              <th scope="col">Voce</th>
              <th scope="col" className="n">Accertato {ultimo.anno}</th>
              <th scope="col" className="n">Incassato nel {ultimo.anno}</th>
              {rendiconti.anni.map((a) => (
                <th key={a.anno} scope="col" className="n">
                  Quota {a.anno}
                </th>
              ))}
              <th scope="col" className="n">Comuni simili</th>
              <th scope="col" className="n">{ultimo.regione.nome}</th>
              <th scope="col" className="n">Italia</th>
            </tr>
          </thead>
          <tbody>
            {righe.map((r) => (
              <tr key={r.id}>
                <td>{r.id === "totale" ? <strong>{r.nome}</strong> : r.nome}</td>
                <td className="n">{r.ultimo ? euroMln(r.ultimo.accertatoCentesimi / 100) : "—"}</td>
                <td className="n">{r.ultimo ? euroMln(r.ultimo.riscossoCentesimi / 100) : "—"}</td>
                {r.anni.map((a) => (
                  <td key={a.anno} className="n">
                    {quotaTesto(a.quota)}
                  </td>
                ))}
                <td className="n">{quotaTesto(r.mediana)}</td>
                <td className="n">{quotaTesto(r.regione)}</td>
                <td className="n">{quotaTesto(r.italia)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="panel" style={{ marginTop: 16 }}>
        <p className="panel-title">IMU, TARI e multe insieme, {ultimo.anno}</p>
        <BarList
          label={`Quota incassata nell'anno di IMU, TARI e multe nel ${ultimo.anno}, ${CITTA.nome} e Comuni di confronto`}
          max={100}
          items={enti.map((e) => ({
            id: e.istat,
            label: e.istat === ultimo.citta.istat ? <strong>{e.nome}</strong> : e.nome,
            value: e.quota!,
            display: quotaTesto(e.quota),
            alt: e.istat !== ultimo.citta.istat,
          }))}
        />
        {ultimo.senzaRendiconto.length > 0 && (
          <p className="note">
            Senza rendiconto {ultimo.anno} in OpenBDAP: {ultimo.senzaRendiconto.join(", ")}.
          </p>
        )}
      </div>
      <p className="note">Domanda per il Comune: quanto di ciò che manca è ancora esigibile, e con quali azioni si sta recuperando?</p>
      <Fonte dataset={rendiconti} avvertenze={false} />
    </section>
  );
}

/** Riscossione esterna decisa e non ancora affidata, e come si paga la TARI, dagli atti e dal parere dei revisori. */
function Riscossione() {
  const r = rendiconto;
  const rf = riscossioneFerma(r);
  const atti = [...r.riscossioneEsterna.atti].sort((a, b) => a.data.localeCompare(b.data));
  return (
    <section className="section" id="riscossione">
      <div className="section-head">
        <h2>Riscossione e TARI</h2>
        <p>
          Il Comune fatica a incassare tasse e multe: per questo ha deciso di affidare all&apos;esterno la riscossione coattiva.
          {rf ? ` Dalla prima decisione sono passati ${numero(rf.mesi)} mesi e l'affidamento non è ancora fatto.` : " L'affidamento è stato fatto."} I revisori, nel parere sul bilancio{" "}
          {r.tari.anno}, chiedono di «{r.riscossioneEsterna.revisori.charAt(0).toLowerCase() + r.riscossioneEsterna.revisori.slice(1)}».
        </p>
      </div>
      <div className="grid-2">
        <div className="table-wrap" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th scope="col">Atto</th>
                <th scope="col">Cosa decide</th>
              </tr>
            </thead>
            <tbody>
              {atti.map((a) => (
                <tr key={`${a.data}-${a.numero}`}>
                  <td>
                    {a.organo} n. {a.numero} del {data(a.data)}
                  </td>
                  <td>{a.descrizione}</td>
                </tr>
              ))}
            </tbody>
            <caption>
              Fonte: <a href={r.fonti.registro.url}>{r.fonti.registro.nome}</a>. Verificato il {data(r.verificatoIl)}.
            </caption>
          </table>
        </div>
        <div className="panel">
          <div className="figure">
            <span className="label">TARI prevista nel {r.tari.anno}</span>
            <span className="value">{euroMln(r.tari.gettitoPrevistoCentesimi / 100)}</span>
            <span className="exact">
              pagoPA: {r.tari.pagoPA ? "sì" : "no"} · piano economico finanziario approvato a inizio anno: {r.tari.pianoFinanziarioApprovato ? "sì" : "no"}
            </span>
          </div>
          <p className="note">
            {r.tari.nota} Fonte: <a href={r.fonti.bilancio.url}>{r.fonti.bilancio.nome}</a>. Il costo del servizio rifiuti è nella pagina <Link href="/rifiuti">Rifiuti</Link>.
          </p>
        </div>
      </div>
    </section>
  );
}

/** Concessioni e partenariati di lunga durata, con i fatti trovati negli atti. */
function Sanzioni() {
  const righe = entrataConfrontata(entrate.anni, "sanzioni");
  const strada = entrataConfrontata(entrate.anni, "sanzioni-strada");
  const s = attiVerifica.sanzioni;
  const concentrate = sanzioniConcentrate(entrate.anni);
  return (
    <section className="section" id="sanzioni">
      <div className="section-head">
        <h2>Multe e sanzioni</h2>
        <p>
          Quanto incassa il Comune da multe, ammende e sanzioni, per abitante, contro la <Spiega id="mediana">mediana</Spiega> dei Comuni di confronto. Nell&apos;ultima colonna la
          parte registrata nella voce delle multe del codice della strada: le altre finiscono in voci generiche, e dai dati non si vede da dove vengono.
        </p>
      </div>
      <div className="table-wrap" tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th scope="col">Anno</th>
              <th scope="col" className="n">Incassato</th>
              <th scope="col" className="n">Per abitante</th>
              <th scope="col" className="n">Mediana dei Comuni di confronto</th>
              <th scope="col" className="n">Come multe del codice della strada</th>
            </tr>
          </thead>
          <tbody>
            {righe.map((r) => (
              <tr key={r.anno}>
                <td>
                  {r.anno}
                  {finoAlMese(r)}
                </td>
                <td className="n">{euro(r.euro)}</td>
                <td className="n">{euro(r.perAbitante, true)}</td>
                <td className="n">{euro(r.mediana, true)}</td>
                <td className="n">{euro(strada.find((x) => x.anno === r.anno)?.euro ?? 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {concentrate && (
        <p>
          Nel {concentrate.anno}, {euro(concentrate.euro)} sono in una voce generica: «altre multe, ammende, sanzioni e oblazioni a carico delle famiglie». Quasi tutto è arrivato in{" "}
          {concentrate.mesi.length === 1 ? "un mese" : `${numero(concentrate.mesi.length)} mesi`}:{" "}
          {concentrate.mesi.map((m) => `${nomeMese(m.mese)} (${euro(m.euro)})`).join(", ")}. I dati non dicono da quali sanzioni vengono: possono essere multe stradali, altre
          sanzioni, somme di anni precedenti o incassi registrati nella voce sbagliata.
        </p>
      )}
      <h3>Le multe stradali dichiarate al Ministero</h3>
      <p className="note">
        Ogni anno, entro il 31 maggio, il Comune dichiara al Ministero dell&apos;Interno i proventi delle multe stradali dell&apos;anno prima. Vengono dalla sua contabilità e possono
        comprendere multe <Spiega id="accertato">accertate</Spiega> ma non ancora pagate: per questo non coincidono con gli incassi della tabella sopra.
      </p>
      <div className="table-wrap" tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th scope="col">Anno delle multe</th>
              <th scope="col" className="n">Eccesso di velocità</th>
              <th scope="col" className="n">Altre violazioni</th>
              <th scope="col" className="n">Totale dichiarato</th>
              <th scope="col">Relazione</th>
            </tr>
          </thead>
          <tbody>
            {trasferimenti.multe.map((m) => (
              <tr key={m.anno}>
                <td>{m.anno}</td>
                <td className="n">{euro(m.velocitaCentesimi / 100)}</td>
                <td className="n">{euro(m.altreViolazioniCentesimi / 100)}</td>
                <td className="n">{euro(m.totaleCentesimi / 100)}</td>
                <td>
                  <a href={m.url}>PDF</a> del {data(m.presentata)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Fonte dataset={trasferimenti} avvertenze={false} />
      <h3>Quanto il Comune prevede di incassare</h3>
      <p className="note">
        Sono le previsioni decise dalla Giunta per le multe stradali, non soldi già incassati. Una parte è messa da parte per le multe che potrebbero non essere pagate (fondo crediti di
        dubbia esigibilità).
      </p>
      <div className="table-wrap" tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th scope="col">Anno</th>
              <th scope="col" className="n">Eccesso di velocità</th>
              <th scope="col" className="n">Altre violazioni</th>
              <th scope="col" className="n">Totale previsto</th>
              <th scope="col" className="n">Messo da parte</th>
              <th scope="col" className="n">Da spendere</th>
              <th scope="col">Atto</th>
            </tr>
          </thead>
          <tbody>
            {s.previsioni.anni.map((p) => (
              <tr key={p.anno}>
                <td>{p.anno}</td>
                <td className="n">{euro(p.velocitaCentesimi / 100)}</td>
                <td className="n">{euro(p.altreViolazioniCentesimi / 100)}</td>
                <td className="n">{euro(p.entrataCentesimi / 100)}</td>
                <td className="n">{euro(p.accantonatoCentesimi / 100)}</td>
                <td className="n">{euro(p.disponibileCentesimi / 100)}</td>
                <td>
                  <a href={p.url}>{p.atto}</a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        Nel {s.previsioni.velocita.anno}, dei {euro(s.previsioni.velocita.disponibileCentesimi / 100)} da spendere che vengono dalle multe per velocità, la Giunta destina:
      </p>
      <ul>
        {s.previsioni.velocita.destinazioni.map((d) => (
          <li key={d.nome}>
            {d.nome}: {euro(d.centesimi / 100)}
          </li>
        ))}
      </ul>
      <h3>Gli atti sulle multe per velocità</h3>
      <p className="note">
        {s.spiegazione} Il parere è riportato da <a href={s.fonteParere.url}>{s.fonteParere.nome}</a>.
      </p>
      <ul>
        {s.atti.map((a) => (
          <li key={a.numero + a.data}>
            {a.tipo} n. {a.numero} del {data(a.data)}: {a.oggetto}
          </li>
        ))}
      </ul>
      <p className="note">
        Domanda per il Comune: da quali sanzioni vengono questi soldi, a quali anni si riferiscono, c&apos;è qualcosa da versare ad altri enti e come vengono spesi? Atti letti il{" "}
        {data(s.verificatoIl)} nel <a href={attiVerifica.fonte.url}>registro del Comune</a>.
      </p>
      <Fonte dataset={entrate} avvertenze={false} />
    </section>
  );
}

function EntrateSparite() {
  const sp = entrateSparite(entrate.anni);
  if (!sp || sp.voci.length === 0) return null;
  return (
    <section className="section" id="entrate-sparite">
      <div className="section-head">
        <h2>Entrate quasi sparite</h2>
        <p>
          Voci di tributi ed entrate extratributarie che nel {sp.annoPrima} valevano almeno {euro(REGOLE_ENTRATE.minimoSparite)} e nel {sp.annoDopo} sono scese sotto il{" "}
          {REGOLE_ENTRATE.quotaSparite}%. Può essere un incasso spostato all&apos;anno dopo, una voce registrata in modo diverso o un&apos;entrata che il Comune ha smesso di
          riscuotere: va chiesto al Comune.
        </p>
      </div>
      <div className="table-wrap" tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th scope="col">Voce</th>
              <th scope="col" className="n">{sp.annoPrima}</th>
              <th scope="col" className="n">{sp.annoDopo}</th>
              {sp.successivo && (
                <th scope="col" className="n">
                  {sp.successivo.anno}
                  {finoAlMese(sp.successivo)}
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {sp.voci.map((v) => (
              <tr key={v.codice}>
                <td>
                  {v.voce} <small className="muted">{v.codice}</small>
                </td>
                <td className="n">{euro(v.prima)}</td>
                <td className="n">{euro(v.dopo)}</td>
                {sp.successivo && <td className="n">{euro(v.ancoraDopo ?? 0)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="note">
        Nell&apos;anno in corso parte degli incassi può essere ancora <Spiega id="da-regolarizzare">da regolarizzare</Spiega>, cioè non ancora attribuita a una voce.
      </p>
      <Fonte dataset={entrate} avvertenze={false} />
    </section>
  );
}

/** Lavori e assunzioni nello schema del prossimo bilancio: previsioni, non spese fatte. */
function Programma() {
  const p = previsioniBilancio;
  const [primo, ...dopo] = p.opere.anni;
  return (
    <section className="section" id="programma">
      <div className="section-head">
        <h2>Cosa prevede il Comune per il {p.anno}</h2>
        <p>
          Lavori pubblici e assunzioni scritti nei documenti per il bilancio {p.periodo}. {statoSchema(p)} Sono previsioni, non soldi spesi.
        </p>
      </div>
      <div className="grid-2">
        <div className="panel">
          <div className="figure">
            <span className="label">Lavori pubblici previsti nel {p.anno}</span>
            <span className="value">{euroMln(primo.centesimi / 100)}</span>
            <span className="exact">
              {euro(primo.centesimi / 100, true)} · {numero(p.opere.interventi.length)} interventi da avviare
            </span>
          </div>
        </div>
        <div className="panel">
          <div className="figure">
            <span className="label">Per il fabbisogno di personale nel {p.anno}</span>
            <span className="value">{euro(totaleAssunzioni(p) / 100)}</span>
            <span className="exact">stipendi, contributi e IRAP</span>
          </div>
        </div>
      </div>
      <h3>I lavori da avviare nel {p.anno}</h3>
      <div className="table-wrap" tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th scope="col">Intervento</th>
              <th scope="col" className="n">Previsto nel {p.anno}</th>
              <th scope="col" className="n">In tre anni</th>
            </tr>
          </thead>
          <tbody>
            {p.opere.interventi.map((i) => (
              <tr key={i.nome}>
                <td>
                  {i.nome}
                  <div className="note">{i.settore}</div>
                </td>
                <td className="n">{euro(i.centesimi[0] / 100)}</td>
                <td className="n">{euro(totaleIntervento(i) / 100)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="note">
        «Da avviare» vuol dire che nel {p.anno} il Comune prevede di far partire l&apos;affidamento, cioè la scelta dell&apos;impresa: il cantiere può aprire dopo. Essere
        nell&apos;elenco non garantisce che i soldi ci siano già. Per il {p.anno} il programma indica {euro(p.opere.vincolateCentesimi / 100)} da entrate con destinazione vincolata per legge
        e {euro(p.opere.altreCentesimi / 100)} da altre fonti; nessun mutuo e niente dagli stanziamenti di bilancio. Ci sono solo i lavori da 150.000 euro in su.
      </p>
      <p className="note">
        Per gli anni dopo il programma prevede {dopo.map((a) => `${euroMln(a.centesimi / 100)} nel ${a.anno}`).join(" e ")}.
      </p>
      <p className="note">
        La somma per il personale riguarda questi settori: {p.personale.settori.join(", ")}. Nel documento non abbiamo trovato quante persone sono previste. Quanti sono oggi i
        dipendenti è nella pagina <Link href="/personale">Personale</Link>.
      </p>
      <p className="note">
        Fonte: <a href={p.fonti.dup.url}>{p.fonti.dup.nome}</a>. Letta il {data(p.verificatoIl)}.
      </p>
      <p className="note">Domanda per il Comune: quali di questi lavori hanno già il finanziamento assegnato, e quando partono le gare?</p>
    </section>
  );
}

function Strade() {
  const anni = pagamentiStrade(voci.anni);
  const contratti = contrattiStrade(appalti.aggiudicazioni);
  if (anni.length === 0) return null;
  return (
    <section className="section" id="strade">
      <div className="section-head">
        <h2>Strade</h2>
        <p>
          Quanto ha pagato il Comune per costruire e rifare le strade. È la voce «Infrastrutture stradali», che raccoglie gli investimenti: la manutenzione di ogni giorno può essere
          registrata in altre voci, dove non si distingue da quella degli edifici.
        </p>
      </div>
      <div className="table-wrap" tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th scope="col">Anno</th>
              <th scope="col" className="n">Pagato</th>
              <th scope="col" className="n">Per abitante</th>
            </tr>
          </thead>
          <tbody>
            {anni.map((a) => (
              <tr key={a.anno}>
                <td>
                  {a.anno}
                  {a.completo ? "" : " (provvisorio)"}
                </td>
                <td className="n">{euro(a.euro)}</td>
                <td className="n">{euro(a.perAbitante, true)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="note">
        Sono i soldi usciti nell&apos;anno, anche per lavori decisi prima. Il dato non dice quali strade sono state rifatte né chi ha finanziato i lavori. Le strade statali e
        provinciali non sono del Comune: le spese dei loro gestori qui non ci sono.
      </p>
      <Fonte dataset={voci} avvertenze={false} />
      {contratti.length > 0 && (
        <>
          <h3>I contratti per le strade registrati in ANAC</h3>
          <div className="table-wrap" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th scope="col">Data</th>
                  <th scope="col">Lavori</th>
                  <th scope="col" className="n">Importo</th>
                  <th scope="col">CIG</th>
                </tr>
              </thead>
              <tbody>
                {contratti.map((c) => (
                  <tr key={c.cig}>
                    <td>{data(c.data)}</td>
                    <td>{c.oggetto ? frase(c.oggetto) : "Oggetto non indicato"}</td>
                    <td className="n">{euro((c.importoCentesimi ?? 0) / 100)}</td>
                    <td>{c.cig}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="note">
            Contratti di lavori che nell&apos;oggetto parlano di strade, viabilità o segnaletica: alcuni comprendono anche altro, come il taglio dell&apos;erba. L&apos;importo è quello
            aggiudicato, non quanto è stato pagato; in un accordo quadro è il massimo che si può spendere. L&apos;elenco può non essere completo e non spiega da solo i pagamenti qui
            sopra. Le imprese sono in <Link href="/appalti#elenco">tutte le aggiudicazioni</Link>.
          </p>
          <Fonte dataset={appalti} avvertenze={false} />
        </>
      )}
      <p className="note">Domanda per il Comune: quali strade sono state rifatte con questi soldi, chi le ha finanziate e quali sono le prossime?</p>
    </section>
  );
}

function VociConfrontate() {
  return (
    <section className="section" id="voci-confrontate">
      <div className="section-head">
        <h2>Assistenza in strutture e pulizie</h2>
        <p>
          Due voci di spesa che pesano molto più che nei Comuni di confronto. L&apos;assistenza in strutture comprende gli ospiti di case di riposo, comunità e centri diurni: il
          Comune capofila di un distretto socio-sanitario la paga anche per gli altri Comuni del distretto.
        </p>
      </div>
      <VoceConfrontata codice="1.03.02.15.008" />
      <VoceConfrontata codice="1.03.02.13.002" />
      <p className="note">La mediana esclude i Comuni di confronto che non hanno pagamenti in queste voci: li registrano altrove.</p>
      <Fonte dataset={voci} avvertenze={false} />
    </section>
  );
}

/** Avvertenza: la voce SIOPE dell'energia comprende anche il canone per gestire l'illuminazione. */
function CanoneIlluminazione() {
  const e = attiVerifica.energia;
  if (!e) return null;
  const c = e.canoneIlluminazione;
  const r = voceConfrontata(voci.anni, VOCE_ENERGIA).find((x) => x.anno === c.anno);
  const senza = r && (r.euro - c.centesimi / 100) / (r.euro / r.perAbitante);
  return (
    <div className="callout">
      <p>
        <strong>Questa voce non è tutta energia.</strong> Il Comune paga a un concessionario anche un canone per gestire gli impianti di illuminazione pubblica, senza i consumi:{" "}
        {euro(c.mensileCentesimi / 100, true)} al mese, {euro(c.centesimi / 100)} nel {c.anno}. Almeno una rata risulta registrata qui: tra i dati SIOPE del {data(c.riscontro.datiPrima)} e del {data(c.riscontro.datiDopo)} la
        voce è cresciuta esattamente di {euro(c.mensileCentesimi / 100, true)}, l&apos;importo della fattura di {c.riscontro.mese}.
      </p>
      {r && senza !== undefined && (
        <p>
          Se ci fosse dentro tutto il canone del {c.anno}, la sola energia costerebbe circa {euro(senza)} per abitante invece di {euro(r.perAbitante)}, contro una mediana di{" "}
          {euro(r.mediana)}. È una nostra stima: non abbiamo ancora controllato gli altri mesi, e non sappiamo se anche altri Comuni registrino canoni simili in questa voce.
        </p>
      )}
      <p className="note">
        Fonte:{" "}
        {c.atti.map((a, i) => (
          <span key={a.url}>
            {i > 0 && "; "}
            <a href={a.url}>
              {a.tipo} n. {a.numero} del {data(a.data)}
            </a>
          </span>
        ))}
        . Letti il {data(e.verificatoIl)}.
      </p>
    </div>
  );
}

function Energia() {
  const cig = appalti.aggiudicazioni.filter((a) => OGGETTO_ENERGIA.test(a.oggetto ?? "")).sort((a, b) => (a.data ?? "").localeCompare(b.data ?? ""));
  const perAnno = new Map<string, { n: number; centesimi: number; adesioni: number }>();
  for (const a of cig) {
    const k = (a.data ?? "").slice(0, 4) || "senza data";
    const g = perAnno.get(k) ?? { n: 0, centesimi: 0, adesioni: 0 };
    g.n += 1;
    if (adesione(a)) g.adesioni += 1;
    g.centesimi += a.importoCentesimi ?? 0;
    perAnno.set(k, g);
  }
  return (
    <section className="section" id="energia">
      <div className="section-head">
        <h2>Energia elettrica</h2>
        <p>
          Quanto paga il Comune per l&apos;elettricità di edifici comunali e illuminazione pubblica, per abitante, contro la <Spiega id="mediana">mediana</Spiega> dei Comuni di
          confronto. Alcuni Comuni pagano l&apos;energia dentro un contratto di servizio e in questa voce risultano a zero: sono esclusi dalla mediana.
        </p>
      </div>
      <VoceConfrontata codice={VOCE_ENERGIA} />
      <CanoneIlluminazione />
      {cig.length > 0 && (
        <>
          <h3>Le forniture registrate in ANAC</h3>
          <ul>
            {[...perAnno].map(([anno, g]) => (
              <li key={anno}>
                {anno}: {numero(g.n)} CIG di fornitura per {euro(g.centesimi / 100)}
                {g.adesioni > 0 && (g.adesioni === g.n ? ", tutti in adesione a convenzioni Consip" : `, ${numero(g.adesioni)} in adesione a convenzioni Consip`)}
              </li>
            ))}
          </ul>
          <p className="note">
            Importi dei CIG, cioè il valore massimo dei contratti, non quanto è stato pagato. In ANAC risultano come affidamenti diretti, ma
            un&apos;adesione a una convenzione Consip è la strada prevista dalla legge: la gara e il prezzo li ha fatti Consip, il Comune fa
            l&apos;ordine. Alcuni possono essere registrati due volte: vedi i{" "}
            <Link href="/appalti#doppi">possibili CIG doppi</Link>. Il Comune sta valutando una finanza di progetto per l&apos;illuminazione pubblica: vedi le{" "}
            <Link href="#concessioni">concessioni di lunga durata</Link>.
          </p>
        </>
      )}
      <p className="note">Domanda per il Comune: quanto di questa voce è energia e quanto è canone di gestione, quanto pesa l&apos;illuminazione pubblica sulla bolletta, e quali interventi sono previsti per ridurla?</p>
      <Fonte dataset={voci} avvertenze={false} />
    </section>
  );
}

function Concessioni() {
  const r = rendiconto;
  return (
    <section className="section" id="concessioni">
      <div className="section-head">
        <h2>Concessioni di lunga durata</h2>
        <p>
          Alcuni servizi sono affidati per molti anni a privati, che investono e si ripagano con canoni o tariffe. Sono contratti che pesano sul bilancio per anni: questi sono
          quelli in cui gli atti mostrano proroghe, cause o richieste di chiarimento. Non abbiamo trovato pubblicati i contratti né i piani economici.
        </p>
      </div>
      <div className="grid-3">
        {r.concessioni.map((c) => (
          <div className="panel" key={c.nome}>
            <strong>{c.nome}</strong>
            <small className="muted">
              {c.tipo}
              {c.dal ? ` dal ${c.dal}` : ""} · {c.cosa}
            </small>
            <ul>
              {c.fatti.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="note" style={{ marginTop: 8 }}>
        Fonte: <a href={r.fonti.registro.url}>{r.fonti.registro.nome}</a>. Verificato il {data(r.verificatoIl)}. La sezione «Finanza di progetto» di Amministrazione trasparente è
        in <Link href="/trasparenza#sezioni">Cosa manca in Amministrazione trasparente</Link>.
      </p>
    </section>
  );
}

function CorteConti() {
  const pronunce = [...corteConti.pronunce].sort((a, b) => b.depositato.localeCompare(a.depositato));
  return (
    <section className="section" id="corte-conti">
      <div className="section-head">
        <h2>Cosa ha detto la Corte dei conti</h2>
        <p>
          La Sezione di controllo per la Regione siciliana controlla i conti dei Comuni e ne segnala i problemi. Queste sono le sue
          pronunce dal 2022 che riguardano {CITTA.nome}, riassunte in parole semplici: fa fede il testo della pronuncia.
        </p>
      </div>
      <div style={{ display: "grid", gap: 16 }}>
        {pronunce.map((p) => (
          <div key={p.numero} className="panel">
            <strong>{p.oggetto}</strong>
            <small className="muted">
              Deliberazione n. {p.numero}, depositata il {data(p.depositato)} · {p.tipo} · {ESITI[p.esito] ?? p.esito}
            </small>
            <p>{p.sintesi}</p>
            <small className="note">
              <a href={p.url}>Scheda nella banca dati</a> · <a href={p.pdf}>Testo in PDF</a>
              {p.temi
                .filter((t) => PAGINE_TEMI[t])
                .map((t) => (
                  <span key={t}>
                    {" "}
                    · <Link href={PAGINE_TEMI[t].href}>Vedi {PAGINE_TEMI[t].nome}</Link>
                  </span>
                ))}
            </small>
          </div>
        ))}
      </div>
      <p className="callout" style={{ marginTop: 16 }}>
        A dicembre 2025 la Corte ha rilevato che le relazioni dei revisori sui rendiconti 2022 e 2023 non le erano ancora arrivate:
        sono il documento con cui la Corte controlla i conti di ogni anno. Si può chiedere al Comune se le ha inviate, con una{" "}
        <Link href="/cosa-non-va">richiesta di accesso civico</Link>.
      </p>
      <Fonte dataset={corteConti} />
    </section>
  );
}

const giorni = (n: number | null) => (n === null ? "Non disponibile" : `${n > 0 ? "+" : n < 0 ? "−" : ""}${numero(Math.abs(Math.round(n)))} giorni`);

/** Puntualità nei pagamenti ai fornitori e debito commerciale scaduto. */
function Pagamenti() {
  const cm = pagamenti.comuni.find((c) => c.ipa === CITTA.ipa)!;
  const ultimo = cm.tempi.filter((t) => t.completo).at(-1)!;
  const vicini = pagamenti.comuni
    .map((c) => ({ nome: c.nome, me: c.ipa === CITTA.ipa, t: c.tempi.find((t) => t.periodo === ultimo.periodo) }))
    .filter((x) => x.t && x.t.pagamentoGiorni !== null)
    .sort((a, b) => (a.t!.pagamentoGiorni as number) - (b.t!.pagamentoGiorni as number));
  return (
    <section className="section" id="pagamenti">
      <div className="section-head">
        <h2>Paga in tempo i fornitori?</h2>
        <p>
          Nel {ultimo.periodo} il Comune ha pagato le fatture in media <strong>{numero(Math.round(ultimo.pagamentoGiorni ?? 0))} giorni</strong> dopo
          averle ricevute, cioè {ultimo.ritardoGiorni !== null && ultimo.ritardoGiorni < 0 ? `${numero(Math.round(-ultimo.ritardoGiorni))} giorni prima` : `${giorni(ultimo.ritardoGiorni)} rispetto alla`} scadenza.
        </p>
      </div>
      <div className="grid-2">
        <div className="panel">
          <p className="panel-title">Giorni medi per pagare una fattura, {ultimo.periodo}</p>
          <BarList
            label="Tempo medio di pagamento, Comuni a confronto"
            items={vicini.map((x) => ({
              id: x.nome,
              label: x.me ? <strong>{x.nome}</strong> : x.nome,
              value: x.t!.pagamentoGiorni as number,
              display: `${numero(Math.round(x.t!.pagamentoGiorni as number))} giorni`,
              sub: `${giorni(x.t!.ritardoGiorni)} rispetto alla scadenza`,
              alt: x.me,
            }))}
          />
          <p className="note">Dal più veloce al più lento. Un numero negativo vuol dire che il Comune paga in media prima della scadenza.</p>
          <p className="callout">
            Secondo il Comune stesso, nel {trasparenza.tempestivita.anno} le fatture pagate sono state saldate in media{" "}
            <strong>{numero(Math.round(trasparenza.tempestivita.indicatoreGiorni))} giorni dopo la scadenza</strong> (indicatore di tempestività,
            che conta anche le fatture arretrate pagate nell&apos;anno). <Link href="/trasparenza#tempestivita">Come leggere i due numeri</Link>
          </p>
        </div>
        <div className="panel">
          <p className="panel-title">{CITTA.nome} nel tempo</p>
          <div className="table-wrap" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th>Fatture del</th>
                  <th className="n">Tempo di pagamento</th>
                  <th className="n">Rispetto alla scadenza</th>
                  <th className="n">Fatture</th>
                </tr>
              </thead>
              <tbody>
                {cm.tempi.map((t) => (
                  <tr key={t.periodo}>
                    <td>{t.periodo}</td>
                    <td className="n">{numero(Math.round(t.pagamentoGiorni ?? 0))} giorni</td>
                    <td className="n">{giorni(t.ritardoGiorni)}</td>
                    <td className="n">{numero(t.fatture)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="table-wrap" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th>Debito scaduto al</th>
                  <th className="n">Importo</th>
                  <th>Chi lo ha calcolato</th>
                </tr>
              </thead>
              <tbody>
                {cm.debito.map((x) => (
                  <tr key={x.periodo}>
                    <td>{x.periodo}</td>
                    <td className="n">{x.centesimi === null ? "Non disponibile" : euro(x.centesimi / 100)}</td>
                    <td>{x.tipo}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      <Fonte dataset={pagamenti} />
    </section>
  );
}
