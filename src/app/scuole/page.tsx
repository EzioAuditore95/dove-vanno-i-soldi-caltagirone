import type { Metadata } from "next";
import Link from "next/link";
import { Fonte } from "@/components/fonte";
import { IndicePagina } from "@/components/indice-pagina";
import { Spiega } from "@/components/spiega";
import { CITTA, edificiScolastici, isComune, pnrr } from "@/lib/dati";
import { data, euro, leggibile, numero, percentuale } from "@/lib/format";
import { contaEdifici, delCiclo, nomiScuole, sommaConti, TESTO_CERTIFICATO, type ContoEdifici, type Edificio } from "@/lib/scuole";

export const metadata: Metadata = {
  title: "Edifici scolastici",
  description: `Le scuole statali di ${CITTA.nome}: quali edifici hanno il certificato di agibilità e quello antincendio, quando sono stati costruiti e chi deve occuparsene.`,
};

const quota = (n: number, su: number) => (su ? percentuale((100 * n) / su) : "—");

function TabellaEdifici({ edifici }: { edifici: Edificio[] }) {
  return (
    <div className="table-wrap" tabIndex={0}>
      <table>
        <thead>
          <tr>
            <th scope="col">Edificio</th>
            <th scope="col">Costruito</th>
            <th scope="col">Agibilità</th>
            <th scope="col">Prevenzione incendi</th>
          </tr>
        </thead>
        <tbody>
          {edifici.map((e) => (
            <tr key={e.codice}>
              <td>
                {leggibile(e.indirizzo.replaceAll("`", "'").toUpperCase())}
                <br />
                <span className="note">{nomiScuole(e).map(leggibile).join(" · ")}</span>
              </td>
              <td>{e.costruzione ?? "Non indicato"}</td>
              <td>{TESTO_CERTIFICATO[e.agibilita]}</td>
              <td>{TESTO_CERTIFICATO[e.prevenzioneIncendi]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RigaConfronto({ nome, c, me = false }: { nome: string; c: ContoEdifici; me?: boolean }) {
  return (
    <tr className={me ? "me" : undefined}>
      <td>{nome}</td>
      <td className="n">{numero(c.edifici)}</td>
      <td className="n">
        {numero(c.conAgibilita)} ({quota(c.conAgibilita, c.edifici)})
      </td>
      <td className="n">
        {numero(c.conPrevenzioneIncendi)} ({quota(c.conPrevenzioneIncendi, c.edifici)})
      </td>
    </tr>
  );
}

export default function ScuolePage() {
  const s = edificiScolastici;
  const comunali = delCiclo(s.edifici, "primo");
  const superiori = delCiclo(s.edifici, "secondo");
  const misti = s.edifici.filter((e) => e.ciclo === "misto");
  const c = contaEdifici(comunali);
  const sup = contaEdifici(superiori);
  const simili = s.confronto.filter((x) => x.istat !== CITTA.istat);
  const progetti = pnrr.progetti.filter((p) => isComune(p.soggettoAttuatore) && p.missione === "M4");

  return (
    <div className="wrap">
      <section className="hero">
        <p className="kicker">Le scuole</p>
        <h1>In che stato sono gli edifici scolastici</h1>
        <p className="lead">
          A {CITTA.nome} ci sono {numero(s.edifici.length)} edifici usati dalle scuole statali. Il Comune deve occuparsi di quelli di infanzia, primaria e media: sono {numero(c.edifici)}, e{" "}
          <strong>
            {numero(c.conAgibilita)} hanno il <Spiega id="certificati-scuole">certificato di agibilità</Spiega>
          </strong>
          . Quello di prevenzione incendi risulta per {numero(c.conPrevenzioneIncendi)}.
        </p>
      </section>

      <IndicePagina
        voci={[
          ["comunali", "Infanzia, primaria e media"],
          ["superiori", "Scuole superiori"],
          ["confronto", "Il confronto con i Comuni simili"],
          ...(progetti.length > 0 ? ([["soldi", "I soldi del PNRR per le scuole"]] as [string, string][]) : []),
        ]}
      />

      <section className="section" id="comunali">
        <div className="section-head">
          <h2>Infanzia, primaria e media: tocca al Comune</h2>
          <p>
            Per legge il Comune costruisce e mantiene questi edifici. Dati dell&apos;anno scolastico {s.annoScolastico}.
          </p>
        </div>
        <TabellaEdifici edifici={comunali} />
        <p className="note">
          Domanda per il Comune: per gli edifici senza certificato di prevenzione incendi, manca il documento o manca solo nell&apos;anagrafe? E quando è previsto l&apos;adeguamento?
        </p>
        <Fonte dataset={s} />
      </section>

      <section className="section" id="superiori">
        <div className="section-head">
          <h2>Scuole superiori: tocca alla {CITTA.provincia}</h2>
          <p>
            Gli edifici di licei e istituti non sono di competenza del Comune. Su {numero(sup.edifici)}, {numero(sup.conAgibilita)} hanno il certificato di agibilità e {numero(sup.conPrevenzioneIncendi)} quello di
            prevenzione incendi. Una scuola può avere più edifici.
          </p>
        </div>
        <TabellaEdifici edifici={superiori} />
        {misti.length > 0 && <p className="note">Altri {numero(misti.length)} edifici ospitano insieme scuole dei due tipi e non sono in queste tabelle.</p>}
        <Fonte dataset={s} avvertenze={false} />
      </section>

      <section className="section" id="confronto">
        <div className="section-head">
          <h2>Il confronto con i Comuni simili</h2>
          <p>Solo edifici di infanzia, primaria e media, cioè quelli di cui si occupano i Comuni.</p>
        </div>
        <div className="table-wrap" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th scope="col">Comune</th>
                <th scope="col" className="n">Edifici</th>
                <th scope="col" className="n">Con agibilità</th>
                <th scope="col" className="n">Con prevenzione incendi</th>
              </tr>
            </thead>
            <tbody>
              {s.confronto.map((x) => (
                <RigaConfronto key={x.istat} nome={x.nome} c={x} me={x.istat === CITTA.istat} />
              ))}
              <RigaConfronto nome="Comuni simili, insieme" c={sommaConti(simili)} />
              <RigaConfronto nome="Italia" c={s.italia} />
            </tbody>
          </table>
        </div>
        <p className="note">
          Dove i certificati sono pochissimi o nessuno, è possibile che il Comune non abbia aggiornato l&apos;anagrafe: il confronto dice quanti certificati risultano, non quali scuole sono più
          sicure. In alcuni Comuni l&apos;anagrafe riporta pochi edifici.
        </p>
        <Fonte dataset={s} avvertenze={false} />
      </section>

      {progetti.length > 0 && (
        <section className="section" id="soldi">
          <div className="section-head">
            <h2>I soldi del PNRR per le scuole</h2>
            <p>
              I progetti per asili e scuole gestiti dal Comune. Tutti gli altri, compresi quelli delle singole scuole, sono nella pagina <Link href="/pnrr#elenco">PNRR</Link>.
            </p>
          </div>
          <div className="table-wrap" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th scope="col">Per cosa</th>
                  <th scope="col">Stato</th>
                  <th scope="col">Fine prevista</th>
                  <th scope="col" className="n">Finanziamento</th>
                </tr>
              </thead>
              <tbody>
                {progetti.map((p) => (
                  <tr key={p.cup}>
                    <td>
                      {p.misura}
                      <br />
                      <span className="note">CUP {p.cup}</span>
                    </td>
                    <td>
                      {p.stato}
                      {p.statoAl && <> al {data(p.statoAl)}</>}
                    </td>
                    <td>{p.finePrevista ?? "Non indicata"}</td>
                    <td className="n">{euro((p.finanziamentoAttribuitoCentesimi ?? 0) / 100)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="note">
            Quanto spende il Comune per l&apos;istruzione è nella <Link href="/comune#settori">spesa per settore</Link>.
          </p>
          <Fonte dataset={pnrr} avvertenze={false} />
        </section>
      )}
    </div>
  );
}
