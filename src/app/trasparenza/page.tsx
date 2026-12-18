import type { Metadata } from "next";
import Link from "next/link";
import { IndicePagina } from "@/components/indice-pagina";
import { Spiega } from "@/components/spiega";
import { CITTA, pagamenti, rendiconto, trasparenza as v } from "@/lib/dati";
import { data, euro, numero } from "@/lib/format";
import { durata, ETICHETTE_STATO, obblighiDaGuardare, ritardoGiorni, TOLLERANZA_BILANCI_GIORNI } from "@/lib/trasparenza";

export const metadata: Metadata = {
  title: "Cosa manca in Amministrazione trasparente",
  description: `Le sezioni obbligatorie di Amministrazione trasparente del Comune di ${CITTA.nome} vuote o ferme, e i bilanci approvati in ritardo, verificati sugli atti.`,
};

const giorniTesto = (g: number) => (g <= 0 ? "nei tempi" : `${durata(g)} dopo`);

export default function TrasparenzaPage() {
  const daGuardare = obblighiDaGuardare(v);
  const t = v.tempestivita;
  const rgs = pagamenti.comuni.find((c) => c.ipa === CITTA.ipa)?.tempi.find((x) => x.periodo === String(t.anno));

  return (
    <div className="wrap">
      <section className="hero">
        <p className="kicker">Il Comune</p>
        <h1>Cosa manca in Amministrazione trasparente</h1>
        <p className="lead">
          La legge dice cosa ogni Comune deve pubblicare nella sezione <Spiega id="amministrazione-trasparente">Amministrazione trasparente</Spiega>{" "}
          e ogni quanto. Qui ci sono le sezioni che riguardano i soldi in cui abbiamo trovato dati mancanti o fermi:{" "}
          <strong>{numero(daGuardare.length)}</strong>. Verifica fatta a mano sul sito del Comune il {data(v.verificatoIl)}.
        </p>
      </section>

      <IndicePagina
        voci={[
          ["sezioni", "Le sezioni da completare"],
          ["bilanci", "Quando sono stati approvati i bilanci"],
          ["tempestivita", "I tempi di pagamento secondo il Comune"],
          ["discordanze", "Numeri che non tornano"],
        ]}
      />

      <section className="section" id="sezioni">
        <div className="section-head">
          <h2>Le sezioni da completare</h2>
          <p>
            Per ogni sezione: cosa chiede la legge, cosa abbiamo trovato e la data dell&apos;atto più recente. Se una sezione è vuota chiunque può
            chiedere i dati con l&apos;<Spiega id="accesso-civico">accesso civico</Spiega>: il Comune deve pubblicarli entro 30 giorni.
          </p>
        </div>
        <div className="table-wrap" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th scope="col">Sezione</th>
                <th scope="col">Cosa chiede la legge</th>
                <th scope="col">Cosa si trova</th>
                <th scope="col">Ultimo atto</th>
              </tr>
            </thead>
            <tbody>
              {v.obblighi.map((o) => (
                <tr key={o.id} id={`sezione-${o.id}`}>
                  <td>
                    <a href={o.url}>{o.sezione}</a>
                    <div className="note">
                      <span className="tag">{ETICHETTE_STATO[o.stato]}</span> {o.norma}
                    </div>
                  </td>
                  <td>{o.chiede}</td>
                  <td>{o.trovato}</td>
                  <td>{o.ultimoAtto ? data(o.ultimoAtto) : "Nessuno"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="note">
          {v.nota} Prossimo controllo previsto entro il {data(v.prossimoControllo)}. Per chiedere i dati mancanti:{" "}
          <a href={CITTA.accessoCivicoUrl}>pagina Accesso civico del Comune</a>, oppure il testo pronto in{" "}
          <Link href="/cosa-non-va/obblighi-trasparenza">Cosa non va</Link>.
        </p>
      </section>

      <section className="section" id="bilanci">
        <div className="section-head">
          <h2>Quando sono stati approvati i bilanci</h2>
          <p>
            Il <Spiega id="rendiconto">rendiconto</Spiega> va approvato entro il 30 aprile dell&apos;anno dopo, il bilancio di previsione entro il
            31 dicembre dell&apos;anno prima. Lo Stato spesso rinvia la seconda scadenza di un paio di mesi: contiamo come ritardo solo quello
            oltre {TOLLERANZA_BILANCI_GIORNI} giorni.
          </p>
        </div>
        <div className="table-wrap" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th scope="col">Documento</th>
                <th scope="col">Scadenza</th>
                <th scope="col">Approvato</th>
                <th scope="col">Ritardo</th>
              </tr>
            </thead>
            <tbody>
              {v.bilanci.map((b) => {
                const g = ritardoGiorni(b);
                return (
                  <tr key={b.documento}>
                    <td>
                      {b.documento}
                      <div className="note">{b.atto}</div>
                    </td>
                    <td>{data(b.scadenza)}</td>
                    <td>{data(b.approvato)}</td>
                    <td>{g > TOLLERANZA_BILANCI_GIORNI ? <strong>{giorniTesto(g)}</strong> : giorniTesto(g)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="note">
          Fonte: delibere di Consiglio e del commissario ad acta in <a href={v.fonteBilanci}>Provvedimenti degli organi di indirizzo politico</a> e
          nella sezione Bilanci di Amministrazione trasparente, lette il {data(v.verificatoIl)}. Sui questionari dei rendiconti 2022 e 2023 mai
          inviati si è pronunciata la <Link href="/comune#corte-conti">Corte dei conti</Link>.
        </p>
      </section>

      <section className="section" id="tempestivita">
        <div className="section-head">
          <h2>I tempi di pagamento secondo il Comune</h2>
          <p>
            Ogni anno il Comune deve pubblicare l&apos;indicatore di tempestività dei pagamenti: i giorni medi tra la scadenza e il pagamento
            delle fatture pagate nell&apos;anno, anche se ricevute prima.
          </p>
        </div>
        <div className="grid-2">
          <div className="panel">
            <div className="figure">
              <span className="label">Indicatore del Comune, {t.anno}</span>
              <span className="value">+{numero(Math.round(t.indicatoreGiorni))} giorni</span>
              <span className="exact">
                {numero(t.fatture)} fatture pagate per {euro(t.importoCentesimi / 100)} (IVA esclusa), in media {String(t.indicatoreGiorni).replace(".", ",")}{" "}
                giorni dopo la scadenza
              </span>
            </div>
            <p className="note">
              Pubblicato il {data(t.pubblicato)} (scadenza {data(t.scadenza)}), come {t.formato}. <a href={t.url}>Documento del Comune</a>.
            </p>
          </div>
          {rgs && rgs.ritardoGiorni !== null && (
            <div className="panel">
              <div className="figure">
                <span className="label">Ritardo calcolato dalla Ragioneria, fatture del {t.anno}</span>
                <span className="value">
                  {rgs.ritardoGiorni > 0 ? "+" : ""}
                  {numero(Math.round(rgs.ritardoGiorni))} giorni
                </span>
                <span className="exact">sulle fatture ricevute nell&apos;anno</span>
              </div>
              <p className="note">
                I due numeri non si contraddicono: la Ragioneria guarda le fatture arrivate nell&apos;anno, il Comune quelle pagate nell&apos;anno,
                comprese le più vecchie. Una distanza così grande vuol dire che nel {t.anno} il Comune ha pagato anche molte fatture arretrate.{" "}
                <Link href="/comune#pagamenti">Tempi di pagamento a confronto</Link>.
              </p>
            </div>
          )}
        </div>
      </section>

      <section className="section" id="discordanze">
        <div className="section-head">
          <h2>Numeri che non tornano tra documenti ufficiali</h2>
          <p>
            Nei documenti del rendiconto {rendiconto.anno} lo stesso dato compare con valori diversi. Non è per forza un errore nei conti, ma chi legge non sa quale numero
            usare: è una domanda da fare al Comune e ai revisori.
          </p>
        </div>
        <div className="table-wrap" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th scope="col">Dato</th>
                <th scope="col">Un documento dice</th>
                <th scope="col">Un altro dice</th>
                <th scope="col">Cosa ne sappiamo</th>
              </tr>
            </thead>
            <tbody>
              {rendiconto.discordanze.map((x) => (
                <tr key={x.tema}>
                  <td>{x.tema}</td>
                  <td>
                    {x.a.valore}
                    <br />
                    <small className="muted">
                      <a href={rendiconto.fonti[x.a.fonte]?.url}>{rendiconto.fonti[x.a.fonte]?.nome}</a>
                    </small>
                  </td>
                  <td>
                    {x.b.valore}
                    <br />
                    <small className="muted">
                      <a href={rendiconto.fonti[x.b.fonte]?.url}>{rendiconto.fonti[x.b.fonte]?.nome}</a>
                    </small>
                  </td>
                  <td>{x.nota}</td>
                </tr>
              ))}
            </tbody>
            <caption>
              Letti negli allegati della {rendiconto.atto.charAt(0).toLowerCase() + rendiconto.atto.slice(1)}. Verificato il {data(rendiconto.verificatoIl)}. Gli altri numeri del
              rendiconto sono in <Link href="/comune#rendiconto">Il rendiconto {rendiconto.anno}</Link>.
            </caption>
          </table>
        </div>
      </section>
    </div>
  );
}
