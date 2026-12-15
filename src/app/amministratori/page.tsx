import type { Metadata } from "next";
import { BarList } from "@/components/bar-list";
import { Fonte } from "@/components/fonte";
import { amministratori, CITTA, type Amministratore } from "@/lib/dati";
import { data, numero } from "@/lib/format";

export const metadata: Metadata = {
  title: "Chi governa il Comune",
  description: `Sindaco, giunta e consiglio comunale di ${CITTA.nome} in carica, con le liste di elezione (Anagrafe degli amministratori locali del Ministero dell'Interno).`,
};

const liste = (p: Amministratore) => (p.liste.length > 3 ? `coalizione di ${numero(p.liste.length)} liste` : p.liste.map(lista).join(", "));
/** Nome della lista: le fonti lo scrivono in maiuscolo; lo lasciamo leggibile senza cambiarne le parole. */
const lista = (l: string) => (l === l.toUpperCase() ? l.charAt(0) + l.slice(1).toLowerCase() : l);

export default function AmministratoriPage() {
  const p = amministratori.persone;
  const sindaco = p.find((x) => x.carica === "Sindaco");
  const giunta = p.filter((x) => x.organo === "giunta" && x !== sindaco);
  const consiglio = p.filter((x) => x.organo === "consiglio");
  const perLista = new Map<string, number>();
  for (const c of consiglio) {
    const l = c.liste.length === 1 ? lista(c.liste[0]) : c.liste.length === 0 ? "Lista non indicata" : "Candidato sindaco (coalizione)";
    perLista.set(l, (perLista.get(l) ?? 0) + 1);
  }
  const elezione = amministratori.elezioni.at(-1);

  return (
    <div className="wrap">
      <section className="hero">
        <p className="kicker">Il Comune</p>
        <h1>Chi governa il Comune</h1>
        <p className="lead">
          {sindaco && (
            <>
              Sindaco: <strong>{sindaco.nome}</strong>
              {elezione && <>, dalle elezioni del {data(elezione)}</>}.{" "}
            </>
          )}
          La giunta ha {numero(giunta.length)} componenti oltre al sindaco; il consiglio comunale, che approva bilanci e regolamenti, ne
          ha {numero(consiglio.length)}. Dati in carica al {data(amministratori.aggiornatoAl)}.
        </p>
      </section>

      <section className="section grid-2">
        <div className="panel">
          <h2>La giunta</h2>
          <p className="note">Il sindaco e gli assessori: decidono come spendere i soldi entro il bilancio approvato dal consiglio.</p>
          <Elenco persone={[...(sindaco ? [sindaco] : []), ...giunta]} />
        </div>
        <div className="panel">
          <h2>Il consiglio comunale per lista</h2>
          <BarList
            label="Componenti del consiglio per lista"
            items={[...perLista]
              .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
              .map(([l, n]) => ({ id: l, label: l, value: n, display: numero(n), alt: true }))}
          />
          <p className="note">La lista è quella con cui la persona è stata eletta: durante il mandato può aver cambiato gruppo consiliare.</p>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Il consiglio comunale</h2>
        </div>
        <Elenco persone={consiglio} />
        <p className="callout">
          Compensi, dichiarazioni patrimoniali e atti di nomina degli amministratori sono pubblicati dal Comune nella sezione Amministrazione
          trasparente (art. 14 del D.Lgs. 33/2013). Se mancano, puoi chiederli con l&apos;
          <a href={CITTA.accessoCivicoUrl}>accesso civico</a>.
        </p>
        <Fonte dataset={amministratori} />
      </section>
    </div>
  );
}

function Elenco({ persone }: { persone: Amministratore[] }) {
  return (
    <div className="table-wrap" tabIndex={0}>
      <table>
        <thead>
          <tr>
            <th scope="col">Nome</th>
            <th scope="col">Carica</th>
            <th scope="col">Lista</th>
            <th scope="col">In carica dal</th>
          </tr>
        </thead>
        <tbody>
          {persone.map((x) => (
            <tr key={`${x.nome}-${x.carica}`}>
              <td>{x.nome}</td>
              <td>{x.carica}</td>
              <td>{x.liste.length ? liste(x) : "—"}</td>
              <td>{data(x.inCaricaDal)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
