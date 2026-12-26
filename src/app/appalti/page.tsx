import type { Metadata } from "next";
import { BarList } from "@/components/bar-list";
import { Fonte } from "@/components/fonte";
import Link from "next/link";
import { aggiudicazioniOperatore, appalti, attiVerifica, trasparenza, nomeOperatoreAppalti, numeroOperatoriAppalti, operatoriAppalti, schedaOperatore, slugAppalti, type Aggiudicazione } from "@/lib/dati";
import { sedeAppalti } from "@/lib/dati";
import { mediana } from "@/lib/conti";
import { data, euro, euroCompatto, euroMln, frase, leggibile, numero, percentuale } from "@/lib/format";
import { contrattoBreve, PROCEDURE, proceduraDi } from "@/lib/procedure";
import { progettiPerCup } from "@/lib/collegamenti";
import { CITTA } from "@/lib/comune";
import { Spiega } from "@/components/spiega";
import { IndicePagina } from "@/components/indice-pagina";
import { TabellaCercabile } from "@/components/tabella-cercabile";
import { dataOrdinabile } from "@/lib/tabella";
import { storiaServizio } from "@/lib/atti-verifica";
import { direttiSopraSoglia, direttiStessoCup, direttiStessoOperatore, gareConUnaOfferta, offerteDi, possibiliDoppi, REGOLE_CONTROLLI, type AggiudicazioneControllo, type GruppoDiretti } from "@/lib/controlli-appalti";

export const metadata: Metadata = {
  title: "Appalti del Comune",
  description: `A chi il Comune di ${CITTA.nome} ha affidato lavori, servizi e forniture: aggiudicazioni ANAC con importi e operatori.`,
};

export default function AppaltiPage() {
  const r = appalti.riepilogo;
  const totale = Number(r.awardValue);
  const top = operatoriAppalti
    .filter((f) => f.importoAttribuitoCentesimi > 0)
    .sort((a, b) => b.importoAttribuitoCentesimi - a.importoAttribuitoCentesimi)
    .slice(0, 12);
  const perCount = [...operatoriAppalti].sort((a, b) => b.aggiudicazioni - a.aggiudicazioni || b.importoAttribuitoCentesimi - a.importoAttribuitoCentesimi).slice(0, 8);
  const uniti = operatoriAppalti.filter((o) => o.righe > 1).length;
  const attribuito = operatoriAppalti.reduce((t, o) => t + o.importoAttribuitoCentesimi, 0);
  const primiCinque = top.slice(0, 5).reduce((t, o) => t + o.importoAttribuitoCentesimi, 0);
  const descritte = appalti.aggiudicazioni.filter((a) => a.procedura).length;
  const perProcedura = raggruppa(appalti.aggiudicazioni, (a) => (a.procedura ? proceduraDi(a) : null));
  const perContratto = raggruppa(appalti.aggiudicazioni, (a) => (a.contratto ? contrattoBreve(a.contratto) : null));
  const proc = appalti.procedure;
  const quote = (proc?.enti ?? [])
    .filter((e) => e.importoCentesimi > 0)
    .map((e) => ({ ...e, quota: (e.importoDirettiCentesimi / e.importoCentesimi) * 100, citta: e.codiceFiscale === CITTA.codiceFiscale }))
    .sort((a, b) => b.quota - a.quota);
  const perCup = direttiStessoCup(appalti.aggiudicazioni);
  const proroghe = attiVerifica.serviziInProroga.map((sv) => storiaServizio(sv, appalti.aggiudicazioni)).filter((st) => st.affidamenti.length > 0 || st.servizio.atti.length > 0);
  // Il primo operatore: quota dell'importo e con quali procedure l'ha ottenuto.
  const primo = top[0];
  const garePrimo = primo ? raggruppa(aggiudicazioniOperatore(primo.nome), (a) => (a.procedura ? proceduraDi(a) : null)) : [];
  const commissioni = trasparenza.obblighi.find((o) => o.id === "commissioni");
  // Le gare (non affidamenti diretti né adesioni) da almeno un milione, le tre più grandi.
  const GARE = new Set<string>([PROCEDURE.aperta, PROCEDURE.ristretta, PROCEDURE.negoziata]);
  const gareGrandi = appalti.aggiudicazioni
    .filter((a) => GARE.has(proceduraDi(a)) && (a.importoCentesimi ?? 0) >= REGOLE_CONTROLLI.garaGrande)
    .sort((a, b) => (b.importoCentesimi ?? 0) - (a.importoCentesimi ?? 0))
    .slice(0, 3);
  const perOperatore = direttiStessoOperatore(appalti.aggiudicazioni);
  const unaOfferta = gareConUnaOfferta(appalti.aggiudicazioni);
  const cupSimili = perCup.flatMap((g) => (g.simili ? [g.simili] : []));
  const cupDiversi = perCup.filter((g) => !g.simili);
  const sopraSoglia = direttiSopraSoglia(appalti.aggiudicazioni);
  const doppi = possibiliDoppi(appalti.aggiudicazioni);
  const eccedenza = doppi.reduce((t, g) => t + g.eccedenzaCentesimi, 0) / 100;
  const controlli = perCup.length + perOperatore.length + proroghe.length + sopraSoglia.length + doppi.length + unaOfferta.length > 0;
  const collegati = appalti.aggiudicazioni.flatMap((a) => (a.cup ?? []).flatMap((c) => {
    const p = progettiPerCup.get(c);
    return p ? [{ a, p }] : [];
  }));

  return (
    <div className="wrap">
      <section className="hero">
        <p className="kicker">Appalti</p>
        <h1>A chi affida lavori e servizi il Comune</h1>
        <p className="lead">
          {numero(r.awardCount)} <Spiega id="aggiudicazione">aggiudicazioni</Spiega> per <strong>{euroCompatto(totale)}</strong> a {numero(numeroOperatoriAppalti)} operatori diversi,
          secondo la banca dati nazionale dei contratti pubblici. L&apos;importo è quello con cui il Comune ha assegnato
          l&apos;appalto; quanto ha già pagato può essere diverso.
          {eccedenza > 0 && (
            <>
              {" "}Il totale comprende circa {euroCompatto(eccedenza)} di <a href="#doppi">possibili CIG registrati due volte</a>.
            </>
          )}
        </p>
      </section>

      <IndicePagina
        voci={[
          ["operatori", "Operatori principali"],
          descritte > 0 && ["scelta", "Come sono scelti"],
          proc && quote.length > 1 && ["procedure", "Affidamenti diretti"],
          ["sede", "Quanti restano in città"],
          controlli && ["controlli", "Affidamenti da controllare"],
          ["elenco", "Tutte le aggiudicazioni"],
          collegati.length > 0 && ["progetti", "Legati a PNRR e fondi europei"],
        ]}
      />

      <section className="section grid-2" id="operatori">
        <div className="panel">
          <h2>Gli operatori con gli importi più alti</h2>
          <BarList
            label="Operatori per importo aggiudicato"
            items={top.map((f) => ({
              id: f.nome,
              label: <LinkOperatore nome={f.nome} />,
              value: f.importoAttribuitoCentesimi / 100,
              display: euroMln(f.importoAttribuitoCentesimi / 100),
              sub: `${f.aggiudicazioni} ${f.aggiudicazioni === 1 ? "aggiudicazione" : "aggiudicazioni"}`,
            }))}
          />
          {attribuito > 0 && (
            <p>
              I primi cinque operatori hanno ricevuto il <strong>{percentuale((primiCinque / attribuito) * 100)}</strong> dell&apos;importo
              aggiudicato a un solo operatore. Un contratto grande, come quello dei rifiuti, basta a spostare questa quota.
            </p>
          )}
          {primo && attribuito > 0 && (
            <p>
              Il primo, <LinkOperatore nome={primo.nome} />, da solo ha il <strong>{percentuale((primo.importoAttribuitoCentesimi / attribuito) * 100)}</strong>{" "}
              ({euroMln(primo.importoAttribuitoCentesimi / 100)}) con {numero(primo.aggiudicazioni)} {primo.aggiudicazioni === 1 ? "aggiudicazione" : "aggiudicazioni"}
              {garePrimo.length > 0 && ` (${garePrimo.map((g) => `${g.nome.toLowerCase()}: ${numero(g.n)}`).join("; ")})`}.
            </p>
          )}
          {gareGrandi.length > 0 && (
            <p>
              Le gare più grandi:{" "}
              {gareGrandi.map((a, i) => (
                <span key={a.cig}>
                  {i > 0 && "; "}
                  {frase(leggibile(a.oggetto ?? a.cig))}, {euroMln((a.importoCentesimi ?? 0) / 100)} a {a.fornitori.map((f) => leggibile(f)).join(" + ")} ({proceduraDi(a).toLowerCase()}, {data(a.data)}
                  {esitoGara(a) && `; ${esitoGara(a)}`})
                </span>
              ))}
              . Per gare di questa taglia conta sapere quante offerte sono arrivate, con quali requisiti si poteva partecipare e chi le ha valutate
              {commissioni && commissioni.stato !== "in regola" ? (
                <>
                  : la sezione sulle commissioni giudicatrici di Amministrazione trasparente è {commissioni.stato} (<Link href="/trasparenza#sezioni">vedi Trasparenza</Link>).
                </>
              ) : (
                "."
              )}
            </p>
          )}
          <p className="note">
            {euroCompatto(Number(r.unattributedAwardValue))} riguardano appalti divisi fra più imprese o con imprese non identificate:
            li contiamo nel totale, ma non li attribuiamo ai singoli operatori.
          </p>
          {uniti > 0 && (
            <p className="note">
              Nella fonte {numero(uniti)} {uniti === 1 ? "operatore compare" : "operatori compaiono"} su più righe, con codici diversi o con
              il nome scritto in modo diverso (per esempio con o senza la forma societaria): qui le righe con lo stesso nome sono unite.
              Per le persone con lo stesso nome e cognome potrebbe trattarsi di omonimi: per esserne certi serve il codice fiscale nell&apos;atto.
            </p>
          )}
        </div>
        <div className="panel">
          <h2>Gli operatori con più aggiudicazioni</h2>
          <BarList
            label="Operatori per numero di aggiudicazioni"
            items={perCount.map((f) => ({ id: f.nome, label: <LinkOperatore nome={f.nome} />, value: f.aggiudicazioni, display: numero(f.aggiudicazioni), alt: true }))}
          />
          <p className="callout">La classifica mostra chi ha ricevuto più appalti. Tocca un nome per vedere la sua scheda, o apri il <Spiega id="aggiudicazione">CIG</Spiega> e leggi l&apos;atto.</p>
        </div>
      </section>

      {descritte > 0 && (
        <section className="section grid-2" id="scelta">
          <div className="panel">
            <h2>Come sono stati scelti gli operatori</h2>
            <BarList
              label="Aggiudicazioni per procedura"
              items={perProcedura.map((g) => ({
                id: g.nome,
                label: g.nome,
                value: g.importo,
                display: euroMln(g.importo),
                sub: `${numero(g.n)} ${g.n === 1 ? "aggiudicazione" : "aggiudicazioni"}, ${percentuale((g.importo / totale) * 100)} dell'importo`,
              }))}
            />
            <p className="note">
              L&apos;<Spiega id="affidamento-diretto">affidamento diretto</Spiega> è ammesso dalla legge sotto certe soglie: non è di per sé
              un&apos;irregolarità. La procedura è quella che il Comune ha comunicato ad ANAC per ogni{" "}
              <Spiega id="aggiudicazione">CIG</Spiega>
              {descritte < appalti.aggiudicazioni.length && <>; per {numero(appalti.aggiudicazioni.length - descritte)} aggiudicazioni ANAC non la indica</>}.
            </p>
          </div>
          <div className="panel">
            <h2>Lavori, servizi e forniture</h2>
            <BarList
              label="Aggiudicazioni per tipo di contratto"
              items={perContratto.map((g) => ({
                id: g.nome,
                label: g.nome,
                value: g.importo,
                display: euroMln(g.importo),
                sub: `${numero(g.n)} ${g.n === 1 ? "aggiudicazione" : "aggiudicazioni"}`,
                alt: true,
              }))}
            />
          </div>
        </section>
      )}

      {proc && quote.length > 1 && (
        <section className="section" id="procedure">
          <div className="section-head">
            <h2>Affidamenti diretti: il confronto con i Comuni simili</h2>
            <p>
              Quota dell&apos;importo affidata senza gara, su tutti i <Spiega id="aggiudicazione">CIG</Spiega> pubblicati nel {proc.anno} da ogni
              Comune (importo a base di gara, esclusi i CIG cancellati). Non contano come affidamenti diretti le adesioni a convenzioni e
              accordi quadro, per esempio quelli Consip per luce e gas: lì la gara l&apos;ha fatta la centrale di acquisto e il Comune fa solo
              l&apos;ordine, come chiede la legge. L&apos;
              <Spiega id="affidamento-diretto">affidamento diretto</Spiega> è legale sotto le soglie di legge: una quota alta dice dove guardare,
              non che ci siano irregolarità.
            </p>
          </div>
          <div className="panel">
            <BarList
              label={`Quota dell'importo con affidamento diretto, ${proc.anno}`}
              max={100}
              items={quote.map((e) => ({
                id: e.codiceFiscale,
                label: e.citta ? <strong>{e.nome}</strong> : e.nome,
                value: e.quota,
                display: percentuale(e.quota),
                sub: `${numero(e.diretti)} affidamenti diretti su ${numero(e.cig)} CIG, ${euroMln(e.importoCentesimi / 100)} in tutto${e.adesioni ? `; ${numero(e.adesioni)} adesioni a convenzioni per ${euroMln((e.importoAdesioniCentesimi ?? 0) / 100)}` : ""}`,
                alt: !e.citta,
              }))}
            />
          </div>
        </section>
      )}

      <section className="section" id="sede">
        <SedeImprese />
      </section>

      {controlli && (
        <section className="section" id="controlli">
          <div className="section-head">
            <h2>Affidamenti da controllare</h2>
            <p>
              Regole fisse sulle singole aggiudicazioni: affidamenti diretti che, presi insieme, superano la soglia oltre la quale serve una
              procedura (150.000 € per i lavori, 140.000 € per servizi e forniture), e gare con una sola offerta. Sono escluse le adesioni a
              convenzioni e accordi quadro (per esempio Consip), riconosciute dal CIG «padre» registrato in ANAC o dall&apos;oggetto, e i
              possibili doppioni. Ogni caso indica quali atti leggere, non un&apos;irregolarità:{" "}
              <Spiega id="frazionamento">cosa vuol dire frazionare</Spiega>.
            </p>
          </div>

          {cupSimili.length > 0 && (
            <>
              <h3>La stessa prestazione divisa in più affidamenti diretti</h3>
              <p className="note">
                Almeno {REGOLE_CONTROLLI.minimo} affidamenti diretti con lo stesso <Spiega id="cup">CUP</Spiega> e oggetti simili in{" "}
                {REGOLE_CONTROLLI.giorniCup} giorni, ognuno sotto la soglia e insieme sopra.
              </p>
              {cupSimili.map((g) => (
                <Gruppo key={g.chiave} g={g} titolo={<>CUP <Link href={`/appalti?q=${g.chiave}#elenco`}>{g.chiave}</Link></>} />
              ))}
            </>
          )}

          {cupDiversi.length > 0 && (
            <>
              <h3>Progetti con più affidamenti diretti per prestazioni diverse</h3>
              <p className="note">
                Qui gli affidamenti con lo stesso <Spiega id="cup">CUP</Spiega> hanno oggetti diversi (per esempio direzione dei lavori, un
                servizio e uno studio): parti diverse di un progetto si possono affidare separatamente, quindi non è un segnale di
                frazionamento. Li mostriamo solo perché insieme superano la soglia.
              </p>
              {cupDiversi.map((g) => (
                <details key={g.chiave}>
                  <summary>
                    CUP {g.chiave}: {numero(g.aggiudicazioni.length)} affidamenti diretti per {euro(g.totaleCentesimi / 100)}
                  </summary>
                  <Gruppo g={g} titolo={<>CUP <Link href={`/appalti?q=${g.chiave}#elenco`}>{g.chiave}</Link></>} />
                </details>
              ))}
            </>
          )}

          {perOperatore.length > 0 && (
            <>
              <h3>Lo stesso operatore scelto più volte senza gara</h3>
              <p className="note">
                Almeno {REGOLE_CONTROLLI.minimo} affidamenti diretti allo stesso operatore in un anno, ognuno sotto la soglia e insieme sopra. Il
                Codice chiede di ruotare gli operatori (art. 49 del D.Lgs. 36/2023).
              </p>
              {perOperatore.map((g) => (
                <Gruppo key={g.chiave} g={g} titolo={<LinkOperatore nome={nomeOperatoreAppalti(g.aggiudicazioni[0].fornitori[0])} />} />
              ))}
            </>
          )}

          {proroghe.map((st) => (
            <div key={st.servizio.id} id={`proroga-${st.servizio.id}`}>
              <h3>Un servizio tirato avanti con proroghe: {st.servizio.servizio.toLowerCase()}</h3>
              <p className="note">
                Negli atti degli organi politici il servizio risulta prorogato{" "}
                {st.servizio.atti.map((a, i) => (
                  <span key={a.numero + a.data}>
                    {i > 0 && (i === st.servizio.atti.length - 1 ? " e " : ", ")}
                    con {a.tipo.toLowerCase()} n. {a.numero} del {data(a.data)}
                  </span>
                ))}
                . In ANAC risultano {numero(st.diretti)} affidamenti diretti{st.conGara > 0 ? ` e ${numero(st.conGara)} con altre procedure` : ""}, per{" "}
                {euro(st.totaleCentesimi / 100)}.
                {st.costoAnnuoCentesimi !== null && (
                  <>
                    {" "}L&apos;ultimo copre {numero(st.servizio.ultimoAffidamentoMesi ?? 0)} mesi: riportato a un anno fa circa {euro(st.costoAnnuoCentesimi / 100)}
                    {st.sopraSoglia ? ", sopra la soglia dell'affidamento diretto." : "."}
                  </>
                )}
              </p>
              {st.servizio.gara && (
                <p className="note">
                  La gara è stata decisa con la {st.servizio.gara.tipo.toLowerCase()} n. {st.servizio.gara.numero} del {data(st.servizio.gara.data)}:{" "}
                  {st.servizio.gara.oggetto.charAt(0).toLowerCase() + st.servizio.gara.oggetto.slice(1)}. In ANAC non risulta ancora aggiudicata.
                </p>
              )}
              <Righe righe={st.affidamenti} />
              <p className="note">
                Domanda per il Comune: {st.servizio.gara ? "a che punto è la gara, e quando sarà aggiudicata?" : "perché il servizio non è stato messo a gara per più anni, e quando sarà bandita?"} Atti letti il {data(attiVerifica.verificatoIl)}{" "}
                nel <a href={attiVerifica.fonte.url}>registro del Comune</a>.
              </p>
            </div>
          ))}

          {sopraSoglia.length > 0 && (
            <>
              <h3>Affidamenti diretti registrati sopra soglia</h3>
              <p className="note">
                Sopra soglia l&apos;affidamento diretto non è ammesso. Le adesioni a convenzioni e accordi quadro sono già escluse: per questi
                CIG in ANAC non c&apos;è un CIG «padre» e l&apos;oggetto non la dichiara. Può trattarsi di un dato registrato male: lo dicono gli atti.
              </p>
              <Righe righe={sopraSoglia} />
            </>
          )}

          {unaOfferta.length > 0 && (
            <>
              <h3 id="una-offerta">Gare con una sola offerta</h3>
              <p className="note">
                Gare da almeno {euroMln(REGOLE_CONTROLLI.garaGrande / 100)} in cui, secondo la scheda ANAC, ha presentato un&apos;offerta una sola impresa (o un solo raggruppamento).
                Con un solo concorrente il prezzo non lo fa la concorrenza: conta sapere quali requisiti si chiedevano per partecipare (fatturato,
                esperienza, sede) e se hanno escluso altri operatori. Non è un&apos;irregolarità: può succedere anche in una gara aperta a tutti.
              </p>
              <Righe righe={unaOfferta} />
              <p className="note">
                {unaOfferta.map((a, i) => (
                  <span key={a.cig}>
                    {i > 0 && " "}
                    {frase(leggibile(a.oggetto ?? a.cig))}: {esitoGara(a)}.
                  </span>
                ))}{" "}
                Domanda per il Comune: quali requisiti di partecipazione chiedeva il bando, e perché è arrivata una sola offerta?
              </p>
            </>
          )}

          {doppi.length > 0 && (
            <>
              <h3 id="doppi">Possibili CIG registrati due volte</h3>
              <p className="note">
                Stesso operatore e stesso importo, con CIG diversi registrati a meno di {REGOLE_CONTROLLI.giorniDoppio} giorni: possono essere
                doppioni, CIG annullati e rifatti o lotti uguali. Se fossero doppioni, il totale degli appalti sarebbe più basso di{" "}
                {euro(eccedenza)}. Restano nel totale perché ANAC li conta.
              </p>
              <div className="table-wrap" tabIndex={0}>
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Operatore</th>
                      <th scope="col">CIG</th>
                      <th scope="col" className="n">Importo di ciascuno</th>
                    </tr>
                  </thead>
                  <tbody>
                    {doppi.map((g) => (
                      <tr key={g.aggiudicazioni.map((a) => a.cig).join("-")}>
                        <td>{leggibile(nomeOperatoreAppalti(g.fornitori))}</td>
                        <td>
                          {g.aggiudicazioni.map((a, i) => (
                            <span key={a.cig}>
                              {i > 0 && " · "}
                              <a href={`https://dati.anticorruzione.it/superset/dashboard/dettaglio_cig/?cig=${a.cig}&standalone=2`}>{a.cig}</a> ({data(a.data)})
                            </span>
                          ))}
                        </td>
                        <td className="n">{euro(g.importoCentesimi / 100, true)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      )}

      <section className="section" id="elenco">
        <div className="section-head">
          <h2>Tutte le aggiudicazioni</h2>
          <p>Dalla più recente: puoi cambiare ordine dai titoli delle colonne o, sul telefono, da «Filtri e ordine». Il <Spiega id="aggiudicazione">CIG</Spiega> è il codice identificativo della gara: aprendolo trovi la scheda completa sul portale ANAC. Puoi cercare anche per <Spiega id="cup">CUP</Spiega>.</p>
        </div>
        <TabellaCercabile
          nomeRighe={["aggiudicazione", "aggiudicazioni"]}
          nessuna="Nessuna aggiudicazione trovata."
          etichettaImporto="aggiudicati"
          segnaposto="Oggetto, operatore, CIG o CUP…"
          ordine={{ col: 0, dir: -1 }}
          colonne={[
            { nome: "Data", titolo: "Data" },
            { nome: "Oggetto", titolo: "Oggetto", larghezza: 300, principale: true },
            { nome: "CIG", titolo: <Spiega id="aggiudicazione">CIG</Spiega> },
            { nome: "Aggiudicatario", titolo: "Aggiudicatario", larghezza: 200 },
            { nome: "Importo", titolo: "Importo", numerica: true },
          ]}
          filtri={[
            { chiave: "anno", titolo: "Anno", tutti: "Tutti gli anni" },
            { chiave: "procedura", titolo: "Procedura", tutti: "Tutte le procedure" },
            { chiave: "contratto", titolo: "Contratto", tutti: "Lavori, servizi e forniture" },
            { chiave: "operatori", titolo: "Operatori", tutti: "Tutte le aggiudicazioni" },
          ]}
          righe={appalti.aggiudicazioni.map((a, i) => {
            const importo = (a.importoCentesimi ?? 0) / 100;
            return {
              id: `${a.cig}-${a.data}-${i}`,
              importo,
              filtri: {
                anno: a.data?.slice(0, 4) ?? "Non indicato",
                procedura: proceduraDi(a),
                contratto: contrattoBreve(a.contratto),
                operatori: a.attribuzione === "single-operator" ? "Un solo operatore" : a.attribuzione === "multi-operator" ? "Più operatori" : "Non identificato",
              },
              celle: [
                { t: data(a.data), v: dataOrdinabile(a.data) },
                {
                  t: a.oggetto ? frase(a.oggetto) : "Oggetto non indicato",
                  tag: a.pnrr ? "PNRR" : undefined,
                  nota: [a.procedura && proceduraDi(a), a.contratto && contrattoBreve(a.contratto), ...(a.cup ?? []).map((c) => `CUP ${c}`)].filter(Boolean).join(" · ") || undefined,
                },
                { t: a.cig, href: `https://dati.anticorruzione.it/superset/dashboard/dettaglio_cig/?cig=${a.cig}&standalone=2` },
                {
                  t: a.fornitori.map((n) => leggibile(nomeOperatoreAppalti(n))).join(" · "),
                  href: a.fornitori.length === 1 ? schedaOperatore(a.fornitori[0]) : undefined,
                },
                { t: euro(importo, true), v: importo },
              ],
            };
          })}
        />
        <Fonte dataset={appalti} />
      </section>

      {collegati.length > 0 && (
        <section className="section" id="progetti">
          <div className="section-head">
            <h2>Appalti legati a progetti PNRR e dei fondi europei</h2>
            <p>
              {numero(new Set(collegati.map((c) => c.a.cig)).size)} appalti hanno lo stesso <Spiega id="cup">CUP</Spiega> di un progetto finanziato
              dal PNRR o dai fondi europei: sono i lavori e i servizi con cui il progetto viene realizzato. Il collegamento viene dal dataset ANAC
              che associa CIG e CUP.
            </p>
          </div>
          <div className="table-wrap" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th scope="col">Progetto</th>
                  <th scope="col">Appalto</th>
                  <th scope="col">Aggiudicatario</th>
                  <th scope="col" className="n">Importo</th>
                </tr>
              </thead>
              <tbody>
                {collegati.map(({ a, p }) => (
                  <tr key={`${a.cig}-${a.data}-${p.cup}`}>
                    <td>
                      <Link href={`${p.pagina}?q=${p.cup}`}>{leggibile(p.titolo)}</Link>
                      <div className="note">{p.fonte} · CUP {p.cup}</div>
                    </td>
                    <td>
                      {a.oggetto ? frase(a.oggetto) : a.cig}
                      <div className="note">{data(a.data)} · CIG {a.cig}</div>
                    </td>
                    <td>{a.fornitori.map((n) => leggibile(nomeOperatoreAppalti(n))).join(" · ")}</td>
                    <td className="n">{euro((a.importoCentesimi ?? 0) / 100, true)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

/** Un gruppo di affidamenti diretti: chi o cosa li lega, totale e righe. */
/** Quota degli appalti vinta da imprese con la sede legale in città, e il confronto con i Comuni simili. */
function SedeImprese() {
  const u = sedeAppalti.anni.at(-1)!;
  const prima = sedeAppalti.anni.at(-2);
  const quota = (e: { inCittaEuro: number; localizzatoEuro: number }) => (e.inCittaEuro / e.localizzatoEuro) * 100;
  const enti = [u.citta, ...u.confronto].sort((a, b) => quota(b) - quota(a));
  return (
    <>
      <div className="section-head">
        <h2>Quanti appalti restano a imprese della città</h2>
        <p>
          Nel {u.anno} le imprese con <Spiega id="sede-legale">sede legale</Spiega> a {CITTA.nome} hanno vinto {numero(u.citta.inCittaContratti)} contratti del Comune per{" "}
          <strong>{euroCompatto(u.citta.inCittaEuro)}</strong>: {numero(Math.round(quota(u.citta)))} euro ogni 100 tra i contratti di cui si conosce la sede dell&apos;impresa. Nei Comuni simili la{" "}
          <Spiega id="mediana">mediana</Spiega> è {numero(Math.round(mediana(u.confronto.map(quota))))}.
          {prima && ` Nel ${prima.anno} erano ${numero(Math.round(quota(prima.citta)))}.`}
        </p>
      </div>
      <div className="grid-2">
        <div className="panel">
          <p className="panel-title">Dove hanno sede le imprese, {u.anno}</p>
          <BarList
            label={`Importo dei contratti del ${u.anno} per Comune in cui ha sede l'impresa`}
            items={[
              ...u.citta.luoghi.map((l) => ({
                id: l.istat,
                label: l.istat === CITTA.istat ? <strong>{l.nome}</strong> : l.nome,
                value: l.euro,
                display: euroCompatto(l.euro),
                sub: l.contratti === 1 ? "1 contratto" : `${numero(l.contratti)} contratti`,
                alt: l.istat !== CITTA.istat,
              })),
              ...(u.citta.resto.comuni > 0
                ? [{ id: "resto", label: `Altri ${numero(u.citta.resto.comuni)} Comuni`, value: u.citta.resto.euro, display: euroCompatto(u.citta.resto.euro), sub: `${numero(u.citta.resto.contratti)} contratti`, alt: true }]
                : []),
            ]}
          />
          {u.citta.sconosciutaEuro > 0 && <p className="note">Per altri {euroCompatto(u.citta.sconosciutaEuro)} la sede dell&apos;impresa non è nota: restano fuori dalla quota.</p>}
        </div>
        <div className="panel">
          <p className="panel-title">Quota che resta in città, {u.anno}</p>
          <BarList
            label={`Quota dell'importo a imprese con sede nello stesso Comune, ${u.anno}`}
            max={100}
            items={enti.map((e) => ({
              id: e.istat,
              label: e.istat === CITTA.istat ? <strong>{e.nome}</strong> : e.nome,
              value: quota(e),
              display: percentuale(quota(e)),
              sub: `${euroCompatto(e.inCittaEuro)} su ${euroCompatto(e.localizzatoEuro)}`,
              alt: e.istat !== CITTA.istat,
            }))}
          />
          {u.senzaDati.length > 0 && <p className="note">Senza dati sufficienti: {u.senzaDati.join(", ")}.</p>}
        </div>
      </div>
      <Fonte dataset={sedeAppalti} />
    </>
  );
}

function Gruppo({ g, titolo }: { g: GruppoDiretti; titolo: React.ReactNode }) {
  return (
    <div className="panel">
      <p className="panel-title">
        {titolo}: {numero(g.aggiudicazioni.length)} affidamenti diretti per {euro(g.totaleCentesimi / 100)}
      </p>
      <p className="note">
        {g.dal === g.al ? <>Il {data(g.dal)}</> : <>Dal {data(g.dal)} al {data(g.al)}</>} · soglia {euro(g.sogliaCentesimi / 100)}
      </p>
      <Righe righe={g.aggiudicazioni} />
    </div>
  );
}

function Righe({ righe }: { righe: AggiudicazioneControllo[] }) {
  return (
    <div className="table-wrap" tabIndex={0}>
      <table>
        <thead>
          <tr>
            <th scope="col">Data</th>
            <th scope="col">Oggetto</th>
            <th scope="col">Aggiudicatario</th>
            <th scope="col" className="n">Importo</th>
          </tr>
        </thead>
        <tbody>
          {righe.map((a) => (
            <tr key={a.cig}>
              <td>{data(a.data)}</td>
              <td>
                {a.oggetto ? frase(a.oggetto) : "Oggetto non indicato"}
                <div className="note">
                  CIG <a href={`https://dati.anticorruzione.it/superset/dashboard/dettaglio_cig/?cig=${a.cig}&standalone=2`}>{a.cig}</a>
                  {a.contratto && <> · {contrattoBreve(a.contratto)}</>}
                </div>
              </td>
              <td>{a.fornitori.map((n) => leggibile(nomeOperatoreAppalti(n))).join(" · ")}</td>
              <td className="n">{euro((a.importoCentesimi ?? 0) / 100, true)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function LinkOperatore({ nome }: { nome: string }) {
  const s = slugAppalti.get(nome);
  return s ? <Link href={`/appalti/operatori/${s}`}>{leggibile(nome)}</Link> : <>{leggibile(nome)}</>;
}

/** Aggiudicazioni raggruppate per una voce, dalla più alta per importo; quelle senza voce restano fuori. */
function raggruppa(aggiudicazioni: Aggiudicazione[], voce: (a: Aggiudicazione) => string | null) {
  const m = new Map<string, { nome: string; n: number; importo: number }>();
  for (const a of aggiudicazioni) {
    const v = voce(a);
    if (!v) continue;
    const g = m.get(v) ?? { nome: v, n: 0, importo: 0 };
    g.n += 1;
    g.importo += (a.importoCentesimi ?? 0) / 100;
    m.set(v, g);
  }
  return [...m.values()].sort((a, b) => b.importo - a.importo);
}

/** Offerte, ribasso e criterio dalla scheda ANAC dell'aggiudicazione, quando ci sono. */
function esitoGara(a: AggiudicazioneControllo): string | null {
  const parti: string[] = [];
  const n = offerteDi(a);
  if (n) parti.push(n === 1 ? "una sola offerta" : `${numero(n)} offerte`);
  if (a.ribasso !== undefined) parti.push(a.ribasso === 0 ? "nessun ribasso" : `ribasso del ${percentuale(a.ribasso)}`);
  if (a.criterio) {
    if (/SOLO IN BASE A CRITERI QUALITATIVI/i.test(a.criterio)) parti.push("a prezzo fisso, con la gara solo sulla qualità dell'offerta tecnica");
    else if (/MINOR PREZZO/i.test(a.criterio)) parti.push("al prezzo più basso");
    else if (/VANTAGGIOSA/i.test(a.criterio)) parti.push("sull'offerta economicamente più vantaggiosa");
  }
  return parti.length ? parti.join(", ") : null;
}
