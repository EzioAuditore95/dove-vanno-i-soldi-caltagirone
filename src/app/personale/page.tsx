import type { Metadata } from "next";
import { BarList } from "@/components/bar-list";
import { Fonte } from "@/components/fonte";
import { LineChart } from "@/components/line-chart";
import Link from "next/link";
import { personale, rendiconto } from "@/lib/dati";
import { data, euro, euroCompatto, euroMln, leggibile, numero, percentualeConSegno } from "@/lib/format";
import { CITTA } from "@/lib/comune";
import { Spiega } from "@/components/spiega";

export const metadata: Metadata = {
  title: "Chi lavora per il Comune",
  description: `Quanti dipendenti ha il Comune di ${CITTA.nome} dal 2010 a oggi e quanto costa il personale.`,
};

export default function PersonalePage() {
  const d = personale.dipendenti;
  const primo = d[0];
  const ultimo = d.at(-1)!;
  const variazione = ((ultimo.tempoIndeterminato - primo.tempoIndeterminato) / primo.tempoIndeterminato) * 100;
  const costo = personale.costo2020.filter((c) => c.centesimi > 0);
  const totaleCosto = costo.reduce((a, c) => a + c.centesimi, 0) / 100;
  const principali = costo.slice(0, 10);
  const spesaPersonale = rendiconto.spesaCorrente.find((v) => v.codice === "101");

  return (
    <div className="wrap">
      <section className="hero">
        <p className="kicker">Il Comune</p>
        <h1>Chi lavora per il Comune</h1>
        <p className="lead">
          Nel {ultimo.anno} il Comune aveva <strong>{numero(ultimo.tempoIndeterminato)} <Spiega id="personale-stabile">dipendenti stabili</Spiega></strong>; nel {primo.anno} erano{" "}
          {numero(primo.tempoIndeterminato)} ({percentualeConSegno(variazione)}). A questi si aggiunge il <Spiega id="personale-stabile">lavoro flessibile</Spiega>: circa{" "}
          {numero(Math.round(ultimo.flessibili))} unità nel {ultimo.anno}.
        </p>
      </section>

      <section className="section">
        <div className="panel">
          <p className="panel-title">Dipendenti a tempo indeterminato al 31 dicembre</p>
          <LineChart
            label={`Dipendenti stabili del Comune dal ${primo.anno} al ${ultimo.anno}`}
            punti={d.map((r) => ({ x: r.anno, y: r.tempoIndeterminato, display: `${numero(r.tempoIndeterminato)} dipendenti` }))}
            unita="numero"
            valori={false}
          />
        </div>
        <div className="table-wrap" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th>Anno</th>
                <th className="n">Stabili</th>
                <th className="n">Flessibili</th>
                <th className="n">Donne</th>
                <th className="n">Uomini</th>
              </tr>
            </thead>
            <tbody>
              {[...d].reverse().map((r) => (
                <tr key={r.anno}>
                  <td>{r.anno}</td>
                  <td className="n">{numero(r.tempoIndeterminato)}</td>
                  <td className="n">{numero(Math.round(r.flessibili))}</td>
                  <td className="n">{numero(Math.round(r.donne))}</td>
                  <td className="n">{numero(Math.round(r.uomini))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Quanto costa il personale (2020)</h2>
          <p>
            La Ragioneria pubblica nel <Spiega id="conto-annuale">Conto annuale</Spiega> il dettaglio del costo del lavoro, per ora, solo per il 2020: <strong>{euroCompatto(totaleCosto)}</strong> in tutto,
            fra stipendi, contributi, IRAP e altre voci.
          </p>
        </div>
        <div className="panel">
          <BarList
            label="Principali voci del costo del personale nel 2020"
            items={principali.map((c) => ({ id: `${c.codice}-${c.contratto}`, label: leggibile(c.voce), value: c.centesimi / 100, display: euro(c.centesimi / 100) }))}
          />
          <details className="more">
            <summary>Tutte le {costo.length} voci</summary>
            <div className="table-wrap" tabIndex={0}>
              <table>
                <tbody>
                  {costo.map((c) => (
                    <tr key={`${c.codice}-${c.contratto}`}>
                      <td>{leggibile(c.voce)}</td>
                      <td className="n">{euro(c.centesimi / 100)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </div>
        <Fonte dataset={personale} />
      </section>

      {spesaPersonale && (
        <section className="section" id="ultimo-anno">
          <div className="section-head">
            <h2>Il personale nel {rendiconto.anno}</h2>
            <p>
              Nel rendiconto {rendiconto.anno} la spesa per il personale è scesa da {euroMln(spesaPersonale.precedenteCentesimi / 100)} a{" "}
              <strong>{euroMln(spesaPersonale.annoCentesimi / 100)}</strong> (
              {percentualeConSegno(((spesaPersonale.annoCentesimi - spesaPersonale.precedenteCentesimi) / spesaPersonale.precedenteCentesimi) * 100)}). Con meno dipendenti,
              il Comune copre alcuni ruoli con personale di altri enti in convenzione, con incarichi ad interim o con dirigenti a contratto. Questi sono gli atti degli ultimi
              mesi.
            </p>
          </div>
          <div className="table-wrap" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th scope="col">Atto</th>
                  <th scope="col">Cosa fa</th>
                </tr>
              </thead>
              <tbody>
                {[...rendiconto.personaleCondiviso]
                  .sort((a, b) => b.data.localeCompare(a.data))
                  .map((a) => (
                    <tr key={`${a.data}-${a.numero}`}>
                      <td>
                        n. {a.numero} del {data(a.data)}
                      </td>
                      <td>{a.descrizione}</td>
                    </tr>
                  ))}
              </tbody>
              <caption>
                Spesa: <a href={rendiconto.fonti.revisori.url}>{rendiconto.fonti.revisori.nome}</a>. Atti: <a href={rendiconto.fonti.registro.url}>{rendiconto.fonti.registro.nome}</a>.
                Verificato il {data(rendiconto.verificatoIl)}. Tutta la spesa corrente è in <Link href="/comune#rendiconto">Il rendiconto {rendiconto.anno}</Link>.
              </caption>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
