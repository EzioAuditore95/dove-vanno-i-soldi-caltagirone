import { contributi, voci } from "@/lib/dati";
import { pagatoAlleFamiglie, totaleContributi } from "@/lib/contributi";
import { data, euro, euroCompatto, numero } from "@/lib/format";
import { Spiega } from "@/components/spiega";

/** A chi dà contributi il Comune, dall'elenco pubblicato in Amministrazione trasparente (/comune#contributi). */
export function Contributi() {
  const tot = totaleContributi(contributi);
  const famiglie = pagatoAlleFamiglie(voci.anni, contributi.anno);
  return (
    <>
      <div className="section-head">
        <h2>A chi dà contributi il Comune</h2>
        <p>
          L&apos;elenco pubblicato in <Spiega id="amministrazione-trasparente">Amministrazione trasparente</Spiega> riporta {numero(tot.contributi)} contributi del {contributi.anno}, per{" "}
          <strong>{euro(tot.euro)}</strong>. Sono tutti dei servizi sociali.
        </p>
      </div>
      <div className="table-wrap" tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th scope="col">Per cosa</th>
              <th scope="col">A chi</th>
              <th scope="col" className="n">Contributi</th>
              <th scope="col" className="n">Importo</th>
            </tr>
          </thead>
          <tbody>
            {contributi.gruppi.map((g) => (
              <tr key={g.id}>
                <td>
                  {g.nome}
                  <br />
                  <span className="note">{g.spiegazione}</span>
                </td>
                <td>
                  {g.beneficiari.length === 0
                    ? "Nomi non riportati"
                    : g.beneficiari.map((b) => (
                        <div key={b.nome}>
                          {b.nome}: {euro(b.centesimi / 100)}
                        </div>
                      ))}
                </td>
                <td className="n">{numero(g.contributi)}</td>
                <td className="n">{euro(g.centesimi / 100)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="note">
        L&apos;elenco potrebbe non essere completo: il {data(contributi.verificatoIl)} non c&apos;era nessun contributo del {contributi.anno + 1}, né di uffici come sport, cultura e turismo.
        {famiglie !== null && (
          <>
            {" "}
            Secondo <Spiega id="siope">SIOPE</Spiega>, nel {contributi.anno} il Comune ha pagato {euroCompatto(famiglie)} di contributi alle sole famiglie. I due numeri non devono coincidere,
            perché la legge chiede di pubblicare solo i contributi sopra i 1.000 euro.
          </>
        )}{" "}
        Domanda per il Comune: dove sono pubblicati gli altri contributi del {contributi.anno} e quelli del {contributi.anno + 1}?
      </p>
      <div className="source">
        <p>
          <strong>Fonte:</strong> <a href={contributi.fonte.url}>{contributi.fonte.nome}</a> · contributi del {contributi.anno}, letti a mano il {data(contributi.verificatoIl)}
        </p>
        <ul>
          <li>{contributi.nota}</li>
        </ul>
      </div>
    </>
  );
}
