import type { Metadata } from "next";
import { TUTTI_I_DATASET } from "@/lib/dati";
import { numero } from "@/lib/format";
import { tabellaDataset } from "@/lib/tabelle";
import { NOME_SITO } from "@/lib/comune";
import { Spiega } from "@/components/spiega";

export const metadata: Metadata = {
  title: "Scarica i dati",
  description: "Tutti i dati del sito in JSON e CSV, con fonte, periodo e licenza: per giornalisti, consiglieri e chiunque voglia rifare i conti.",
};

export default function DatiPage() {
  return (
    <div className="wrap">
      <section className="hero">
        <p className="kicker">Dati aperti</p>
        <h1>Scarica i dati</h1>
        <p className="lead">
          Ogni numero del sito viene da questi file. Il <strong>CSV</strong> si apre con Excel, LibreOffice o Fogli Google
          (separatore punto e virgola, decimali con la virgola); il <strong>JSON</strong> contiene tutto, comprese le avvertenze e
          l&apos;impronta dei file ufficiali da cui è estratto.
        </p>
      </section>

      <section className="section">
        <div className="table-wrap" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th>Dati</th>
                <th>Fonte e periodo</th>
                <th><Spiega id="licenze">Licenza</Spiega></th>
                <th>Scarica</th>
              </tr>
            </thead>
            <tbody>
              {TUTTI_I_DATASET.map((d) => {
                const t = tabellaDataset(d);
                return (
                  <tr key={d.id}>
                    <td>
                      <strong>{d.titolo}</strong>
                    </td>
                    <td>
                      <a href={d.fonte.url}>{d.fonte.ente}</a>
                      <br />
                      <span className="muted">{d.fonte.periodo}</span>
                    </td>
                    <td>{d.fonte.licenza}</td>
                    <td className="num">
                      {t && (
                        <>
                          <a href={`/dati/${d.id}.csv`} download>
                            CSV
                          </a>{" "}
                          <span className="muted">({numero(t.righe.length)} righe)</span>
                          <br />
                        </>
                      )}
                      <a href={`/dati/${d.id}.json`} download>
                        JSON
                      </a>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="section">
        <div className="panel">
          <h2>Come citarli</h2>
          <p>
            I dati restano degli enti che li pubblicano: cita sempre la fonte indicata nella tabella, con la sua licenza. Per
            questo sito basta «{NOME_SITO}, elaborazione su dati» seguito dalla fonte. Il codice che li
            estrae è libero (GNU AGPL v3) e si può controllare riga per riga.
          </p>
        </div>
      </section>
    </div>
  );
}
