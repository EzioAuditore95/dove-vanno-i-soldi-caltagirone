import type { Metadata } from "next";
import Link from "next/link";
import { CITTA, fermoDal, TUTTI_I_DATASET, ultimoAggiornamento } from "@/lib/dati";
import { data } from "@/lib/format";
import { ANNO_FISCALE, FONTI_FISCALI } from "@/lib/regole-fiscali";
import { IndicePagina } from "@/components/indice-pagina";
import { Spiega } from "@/components/spiega";

export const metadata: Metadata = {
  title: "Fonti e metodo",
  description: "Da dove vengono i dati del sito, con quale licenza, fino a quando sono aggiornati e quali limiti hanno.",
};

export default function FontiPage() {
  const commit = TUTTI_I_DATASET.find((d) => d.estratto.commit)?.estratto.commit ?? "";
  return (
    <div className="wrap">
      <section className="hero">
        <p className="kicker">Fonti e metodo</p>
        <h1>Da dove vengono questi numeri</h1>
        <p className="lead">
          Ogni dato viene da una fonte pubblica ufficiale. Qui trovi chi lo pubblica, il periodo, la licenza e i limiti da tenere a
          mente prima di trarre conclusioni. I file completi, in CSV e JSON, sono in <Link href="/dati">Scarica i dati</Link>.
        </p>
      </section>

      <IndicePagina
        voci={[
          ["regole", "Le regole del sito"],
          ["stato", "Stato degli aggiornamenti"],
          ["fonti", "Le fonti dei dati"],
          ["calcolatore", "Regole del calcolatore"],
          ["raccolta", "Come sono stati raccolti"],
        ]}
      />

      <section className="section" id="regole">
        <h2>Le regole del sito</h2>
        <ul className="lead" style={{ fontSize: 15, paddingLeft: 20, margin: 0 }}>
          <li>Nessun numero senza fonte e data.</li>
          <li>Nessun dato inventato o dimostrativo: se un dato manca, lo diciamo.</li>
          <li>Teniamo separati pagamenti, importi assegnati, stime e imposte dichiarate, e non li sommiamo tra loro.</li>
          <li>Un valore insolito ti dice dove guardare. Per accertare uno spreco servono gli atti.</li>
          <li>I confronti usano solo misure compatibili, per abitante.</li>
          <li>
            Contiamo le visite con Vercel Web Analytics: solo numeri complessivi (pagine viste, provenienza, tipo di dispositivo), senza
            cookie e senza riconoscere chi visita. Il calcolatore non invia a nessuno il reddito che scrivi.
          </li>
        </ul>
      </section>

      <section className="section" id="stato">
        <div className="section-head">
          <h2>Stato degli aggiornamenti</h2>
          <p>
            Ogni lunedì un controllo automatico riscarica le fonti.{" "}
            {ultimoAggiornamento && <>L&apos;ultima volta che i dati sono cambiati è il {data(ultimoAggiornamento)}. </>}
            Se una fonte non risponde restano i dati della settimana prima, e qui lo diciamo.
          </p>
        </div>
        <div className="table-wrap" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th>Dati</th>
                <th>Periodo coperto</th>
                <th>Ultimo cambiamento</th>
                <th>Stato</th>
              </tr>
            </thead>
            <tbody>
              {TUTTI_I_DATASET.map((d) => {
                const fermo = fermoDal(d);
                const curato = "curato" in d;
                return (
                  <tr key={d.id}>
                    <td>
                      <a href={`#${d.id}`}>{d.titolo}</a>
                    </td>
                    <td>{d.fonte.periodo}</td>
                    <td style={{ whiteSpace: "nowrap" }}>{d.generato ? data(d.generato) : "—"}</td>
                    <td>
                      {fermo ? (
                        <strong>Non risponde dal {data(fermo)}: restano i dati precedenti</strong>
                      ) : curato ? (
                        "Curato a mano dagli atti"
                      ) : (
                        "Controllato ogni lunedì"
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="section" id="fonti">
        <h2>Le fonti dei dati</h2>
        <div className="grid-2">
          {TUTTI_I_DATASET.map((d) => (
            <article key={d.id} className="panel" id={d.id}>
              <h3>{d.titolo}</h3>
              <p>
                <a href={d.fonte.url}>{d.fonte.ente}</a>
              </p>
              <p className="note">
                Periodo: {d.fonte.periodo} · <Spiega id="licenze">Licenza</Spiega>: {d.fonte.licenza}
                {d.fonte.pubblicato && <> · Pubblicato il {d.fonte.pubblicato}</>}
              </p>
              {d.avvertenze.length > 0 && (
                <ul className="note" style={{ margin: 0, paddingLeft: 18 }}>
                  {d.avvertenze.map((a) => (
                    <li key={a}>{a}</li>
                  ))}
                </ul>
              )}
            </article>
          ))}
        </div>
      </section>

      <section className="section" id="calcolatore">
        <h2>Le regole del calcolatore ({ANNO_FISCALE})</h2>
        <p className="note" style={{ maxWidth: "70ch" }}>
          Il calcolatore applica al <Spiega id="reddito-imponibile">reddito imponibile</Spiega> gli <Spiega id="irpef">scaglioni IRPEF, le detrazioni</Spiega> per tipo di reddito, l&apos;ulteriore
          detrazione per i lavoratori dipendenti e le aliquote delle addizionali. Le addizionali sono dovute solo se, dopo le
          detrazioni, resta IRPEF da pagare. Per la casa applica le tariffe TARI 2026 (quota per metro quadro e per numero di persone, più <Spiega id="tari">TEFA e componenti ARERA</Spiega>) e le aliquote IMU 2026 alla <Spiega id="imu">rendita catastale</Spiega>. Non considera familiari a carico, spese detraibili, oneri deducibili né le riduzioni TARI: è una
          stima per capire l&apos;ordine di grandezza, non un calcolo fiscale.
        </p>
        <div className="table-wrap" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th>Regola</th>
                <th>Riferimento</th>
              </tr>
            </thead>
            <tbody>
              {FONTI_FISCALI.map((f) => (
                <tr key={f.voce}>
                  <td>{f.voce}</td>
                  <td>
                    <a href={f.url}>{f.riferimento}</a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="section" id="raccolta">
        <h2>Come sono stati raccolti</h2>
        <p style={{ maxWidth: "70ch" }}>
          Molti dati arrivano dalle copie verificate del progetto open source{" "}
          <a href="https://github.com/Italian-Builders-Org/DoveVannoINostriSoldi">DoveVannoINostriSoldi</a> (versione{" "}
          <code>{commit.slice(0, 12)}</code>), che scarica le fonti ufficiali e ne conserva provenienza e impronte di controllo. Da lì
          prendiamo solo le righe di {CITTA.nome} e dei Comuni di confronto. Altre fonti le scarichiamo direttamente: i
          pagamenti e gli incassi per <Spiega id="voce-economica">voce economica</Spiega> dagli open data <Spiega id="siope">SIOPE</Spiega>, i tempi di pagamento e i debiti verso i fornitori dalla
          Ragioneria Generale dello Stato, i progetti dei fondi di coesione da OpenCoesione, i rendiconti dei Comuni da OpenBDAP, i soldi assegnati e versati dallo Stato e le multe dichiarate dal Ministero dell&apos;Interno, i rifiuti da ISPRA e, mese per mese, dalla società che organizza il servizio nella zona, l&apos;età della popolazione (ISTAT) e la sede delle imprese (Consip) dalla mappa dei Comuni del progetto nazionale, gli appalti più
          recenti dai file mensili ANAC, e aliquote e tariffe del calcolatore dal portale del Dipartimento delle Finanze. Ogni lunedì un controllo automatico riscarica tutto, rifà i
          test e aggiorna il sito solo se i dati sono cambiati e coerenti.
        </p>
        <p style={{ maxWidth: "70ch" }}>
          <strong>Perché manca il fabbisogno standard.</strong> Nei Comuni delle Regioni a statuto ordinario il sito originale
          confronta la spesa con il <Spiega id="fabbisogno-standard">fabbisogno standard</Spiega> calcolato da SOSE e pubblicato su OpenCivitas. Per i Comuni siciliani
          quel dato non esiste: qui la spesa si legge per voce economica e si confronta con la <Spiega id="mediana">mediana</Spiega> di{" "}
          {CITTA.confronto} Comuni della regione di dimensione simile. La spesa per{" "}
          <Link href="/comune#settori">settore</Link> viene invece dai rendiconti che i Comuni mandano alla Ragioneria dello Stato (OpenBDAP).
        </p>
        <p className="note">
          Il codice è aperto (licenza AGPL v3) ed è derivato da{" "}
          <a href="https://github.com/salvy99/dove-vanno-i-soldi-degli-stabiesi">Dove vanno i soldi degli stabiesi</a>, la versione
          per Castellammare di Stabia del progetto{" "}
          <a href="https://github.com/Italian-Builders-Org/DoveVannoINostriSoldi">DoveVannoINostriSoldi</a>. Questo sito non è
          del Comune di {CITTA.nome} e non ne rappresenta la posizione.
        </p>
      </section>
    </div>
  );
}
