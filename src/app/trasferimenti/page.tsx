import type { Metadata } from "next";
import Link from "next/link";
import { BarList } from "@/components/bar-list";
import { Fonte } from "@/components/fonte";
import { IndicePagina } from "@/components/indice-pagina";
import { Spiega } from "@/components/spiega";
import { abitantiPerIstat, CITTA, decretiRegione, trasferimenti, ultimoAnnoEntrate } from "@/lib/dati";
import { data, euro, euroCompatto, frase, numero } from "@/lib/format";
import { mediana } from "@/lib/conti";
import { assegnatoPerAbitante, assegnatoPerScopo, pagatoPerAnno, totaleDecreti, versamentiFondo } from "@/lib/trasferimenti";

export const metadata: Metadata = {
  title: "Soldi dallo Stato e dalla Regione",
  description: `Quanto lo Stato e la Regione assegnano al Comune di ${CITTA.nome}, per cosa, quando i soldi arrivano davvero e il confronto con i Comuni simili.`,
};

export default function TrasferimentiPage() {
  const anni = trasferimenti.anni;
  const ultimo = anni.at(-1)!;
  const scopi = assegnatoPerScopo(anni);
  const pagato = pagatoPerAnno(trasferimenti.pagamenti);
  const ultimoPagato = pagato.at(-1)!;
  const fondo = versamentiFondo(trasferimenti.pagamenti);
  const confronto = assegnatoPerAbitante(ultimo, abitantiPerIstat);
  const med = mediana(confronto.filter((c) => !c.me).map((c) => c.perAbitante));
  const mio = confronto.find((c) => c.me);
  const inCorso = ultimo.inCorso ? " (anno in corso)" : "";

  return (
    <div className="wrap">
      <section className="hero">
        <p className="kicker">Soldi da fuori</p>
        <h1>Quanto arriva dallo Stato e dalla Regione</h1>
        <p className="lead">
          Una parte dei soldi del Comune non viene dalle tasse locali: la assegnano lo Stato e la Regione. Qui vedi quanto, per cosa e quando arriva davvero. Per il {ultimo.anno} lo
          Stato ha assegnato al Comune <strong>{euroCompatto(ultimo.citta.totaleCentesimi / 100)}</strong>
          {mio && <>, cioè {euro(mio.perAbitante)} per abitante</>}.
        </p>
      </section>

      <div className="grid-3">
        <div className="panel figure">
          <span className="label">Assegnati dallo Stato per il {ultimo.anno}</span>
          <span className="value">{euroCompatto(ultimo.citta.totaleCentesimi / 100)}</span>
          <span className="exact">{euro(ultimo.citta.totaleCentesimi / 100, true)}</span>
        </div>
        <div className="panel figure">
          <span className="label">Versati dallo Stato nel {ultimoPagato.anno}</span>
          <span className="value">{euroCompatto(ultimoPagato.totale)}</span>
          <span className="exact">di cui {euroCompatto(ultimoPagato.arretrati)} per anni precedenti</span>
        </div>
        <div className="panel figure">
          <span className="label">Decreti della Regione del {decretiRegione.anno}</span>
          <span className="value">{euroCompatto(totaleDecreti(decretiRegione))}</span>
          <span className="exact">{numero(decretiRegione.decreti.length)} assegnazioni trovate, elenco non completo</span>
        </div>
      </div>
      <p className="note" style={{ marginTop: 8 }}>
        Sono tre misure diverse e non si sommano: assegnare non è versare. Quanto il Comune ha incassato in tutto è nelle <Link href="/comune#entrate">entrate voce per voce</Link>.
      </p>

      <IndicePagina
        voci={[
          ["stato", "Quanto assegna lo Stato, e per cosa"],
          ["versamenti", "Quando arrivano i soldi"],
          ["confronto", "Il confronto con i Comuni simili"],
          ["regione", "I decreti della Regione"],
        ]}
      />

      <section className="section" id="stato">
        <div className="section-head">
          <h2>Quanto assegna lo Stato, e per cosa</h2>
          <p>
            Le somme che il Ministero dell&apos;Interno assegna al Comune per ogni anno. La parte più grande è il <Spiega id="fondo-solidarieta">Fondo di solidarietà comunale</Spiega>.
          </p>
        </div>
        <div className="table-wrap" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th scope="col">Per cosa</th>
                {anni.map((a) => (
                  <th key={a.anno} scope="col" className="n">
                    {a.anno}
                    {a.inCorso && " (in corso)"}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {scopi.map((s) => (
                <tr key={s.id}>
                  <td>
                    {s.nome}
                    <br />
                    <span className="note">{s.spiegazione}</span>
                  </td>
                  {s.perAnno.map((v, i) => (
                    <td key={anni[i].anno} className="n">
                      {v === 0 ? "—" : euro(v)}
                    </td>
                  ))}
                </tr>
              ))}
              <tr className="me">
                <td>Totale assegnato</td>
                {anni.map((a) => (
                  <td key={a.anno} className="n">
                    {euro(a.citta.totaleCentesimi / 100)}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
        <p className="note">
          Il raggruppamento per scopo è nostro, dai nomi delle singole somme. Il Ministero sposta alcune di queste da una voce all&apos;altra: quelle per asili nido e servizi sociali erano nel
          Fondo di solidarietà e dal 2025 stanno in un fondo a parte.
        </p>
        <details className="more" style={{ marginTop: 16 }}>
          <summary>Tutte le somme assegnate per il {ultimo.anno}, con i nomi del Ministero</summary>
          <div className="table-wrap" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th scope="col">Voce</th>
                  <th scope="col">Dettaglio</th>
                  <th scope="col" className="n">Assegnato</th>
                </tr>
              </thead>
              <tbody>
                {ultimo.citta.voci.flatMap((v) =>
                  v.dettaglio.map((d) => (
                    <tr key={v.codice + d.nome}>
                      <td>{frase(v.nome)}</td>
                      <td>{frase(d.nome)}</td>
                      <td className="n">{euro(d.centesimi / 100, true)}</td>
                    </tr>
                  )),
                )}
              </tbody>
            </table>
          </div>
        </details>
        <Fonte dataset={trasferimenti} />
      </section>

      <section className="section" id="versamenti">
        <div className="section-head">
          <h2>Quando arrivano i soldi</h2>
          <p>
            Lo Stato versa le somme anche molto dopo averle assegnate. Qui ogni versamento è contato nell&apos;anno in cui è partito, e diviso fra soldi di quell&apos;anno e di anni precedenti.
          </p>
        </div>
        <div className="table-wrap" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th scope="col">Anno del versamento</th>
                <th scope="col" className="n">Per lo stesso anno</th>
                <th scope="col" className="n">Per anni precedenti</th>
                <th scope="col" className="n">Totale versato</th>
              </tr>
            </thead>
            <tbody>
              {pagato.map((p) => (
                <tr key={p.anno}>
                  <td>{p.anno}</td>
                  <td className="n">{euro(p.dellAnno)}</td>
                  <td className="n">{euro(p.arretrati)}</td>
                  <td className="n">{euro(p.totale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="note">
          Fra gli arretrati ci sono anche contributi per opere pubbliche, che lo Stato versa man mano che i lavori vanno avanti; alcuni sono passati al <Link href="/pnrr">PNRR</Link>.
        </p>

        <h3>I versamenti del Fondo di solidarietà</h3>
        <div className="table-wrap" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th scope="col">Versato il</th>
                <th scope="col">Fondo dell&apos;anno</th>
                <th scope="col" className="n">Importo</th>
              </tr>
            </thead>
            <tbody>
              {fondo.map((p) => (
                <tr key={`${p.data}-${p.centesimi}`}>
                  <td>{data(p.data)}</td>
                  <td>{p.annoSpettanza}</td>
                  <td className="n">{euro(p.centesimi / 100, true)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="note">
          Quando un fondo arriva l&apos;anno dopo, le entrate di cassa di un anno sembrano crollare e quelle del successivo raddoppiare. La legge sospende i versamenti ai Comuni che non mandano in
          tempo i bilanci allo Stato (art. 161 del testo unico degli enti locali): da questi dati non si vede se è successo. Domanda per il Comune: perché alcuni versamenti sono arrivati
          l&apos;anno dopo, e come ha coperto le spese nel frattempo?
        </p>
        <details className="more" style={{ marginTop: 16 }}>
          <summary>
            Tutti i {numero(ultimoPagato.versamenti.length)} versamenti del {ultimoPagato.anno}
          </summary>
          <div className="table-wrap" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th scope="col">Data</th>
                  <th scope="col">Per cosa</th>
                  <th scope="col">Anno di riferimento</th>
                  <th scope="col" className="n">Importo</th>
                </tr>
              </thead>
              <tbody>
                {[...ultimoPagato.versamenti].reverse().map((p, i) => (
                  <tr key={i}>
                    <td style={{ whiteSpace: "nowrap" }}>{data(p.data)}</td>
                    <td>{frase(p.nome)}</td>
                    <td>{p.annoSpettanza}</td>
                    <td className="n">{euro(p.centesimi / 100, true)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
        <Fonte dataset={trasferimenti} avvertenze={false} />
      </section>

      <section className="section" id="confronto">
        <div className="section-head">
          <h2>Il confronto con i Comuni simili</h2>
          <p>
            Soldi assegnati dallo Stato per il {ultimo.anno}
            {inCorso}, per abitante. La <Spiega id="mediana">mediana</Spiega> dei Comuni di confronto è {euro(med)}
            {mio && <>, da noi {euro(mio.perAbitante)}</>}.
          </p>
        </div>
        <div className="panel">
          <BarList
            label={`Soldi assegnati dallo Stato per abitante, ${ultimo.anno}`}
            items={confronto.map((c) => ({ id: c.istat, label: c.me ? <strong>{c.nome}</strong> : c.nome, value: c.perAbitante, display: euro(c.perAbitante), alt: c.me }))}
          />
        </div>
        <p className="note">
          Avere di più non vuol dire essere favoriti: le somme dipendono anche dalle tasse locali che lo Stato ha ridotto o abolito e dai servizi da finanziare in ogni Comune. Abitanti: popolazione usata da{" "}
          <Spiega id="siope">SIOPE</Spiega> nel {ultimoAnnoEntrate.anno}.
        </p>
        <Fonte dataset={trasferimenti} avvertenze={false} />
      </section>

      <section className="section" id="regione">
        <div className="section-head">
          <h2>I decreti della Regione per il Comune</h2>
          <p>
            Le somme assegnate al Comune dai decreti del {decretiRegione.anno} del Dipartimento regionale delle autonomie locali: <strong>{euro(totaleDecreti(decretiRegione))}</strong> in{" "}
            {numero(decretiRegione.decreti.length)} assegnazioni.
          </p>
        </div>
        <div className="table-wrap" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th scope="col">Per cosa</th>
                <th scope="col" className="n">Importo</th>
                <th scope="col">A che punto è</th>
                <th scope="col">Decreti</th>
              </tr>
            </thead>
            <tbody>
              {decretiRegione.decreti.map((d) => (
                <tr key={d.id}>
                  <td>
                    {d.titolo}
                    <br />
                    <span className="note">{d.spiegazione}</span>
                  </td>
                  <td className="n">{euro(d.centesimi / 100, true)}</td>
                  <td>{d.stato}</td>
                  <td>
                    {d.atti.map((a) => (
                      <div key={a.url}>
                        <a href={a.url}>{a.nome}</a> del {data(a.data)}
                      </div>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="note">{decretiRegione.nota}</p>
        <div className="source">
          <p>
            <strong>Fonte:</strong> <a href={decretiRegione.fonte.url}>{decretiRegione.fonte.nome}</a> · decreti del {decretiRegione.anno}, letti a mano il {data(decretiRegione.verificatoIl)}
          </p>
        </div>
      </section>
    </div>
  );
}
