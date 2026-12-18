import type { Metadata } from "next";
import { BarList } from "@/components/bar-list";
import { Fonte } from "@/components/fonte";
import { IndicePagina } from "@/components/indice-pagina";
import { chiaveNome, differenzeGiunta, documentiDi, giuntaInCarica, riepilogoDichiarazioni } from "@/lib/amministratori";
import { amministratori, amministratoriVerifica as verifica, attiVerifica, CITTA, voci, type Amministratore } from "@/lib/dati";
import { VoceConfrontata } from "@/components/voce-confrontata";
import { data, numero } from "@/lib/format";

export const metadata: Metadata = {
  title: "Chi governa il Comune",
  description: `Sindaco, giunta e consiglio comunale di ${CITTA.nome} in carica, con le liste di elezione e i documenti pubblicati in Amministrazione trasparente.`,
};

const liste = (p: Amministratore) => (p.liste.length > 3 ? `coalizione di ${numero(p.liste.length)} liste` : p.liste.map(lista).join(", "));
/** Nome della lista: le fonti lo scrivono in maiuscolo; lo lasciamo leggibile senza cambiarne le parole. */
const lista = (l: string) => (l === l.toUpperCase() ? l.charAt(0) + l.slice(1).toLowerCase() : l);
const elenca = (nomi: string[]) => (nomi.length < 2 ? nomi.join("") : `${nomi.slice(0, -1).join(", ")} e ${nomi.at(-1)}`);

export default function AmministratoriPage() {
  const p = amministratori.persone;
  const giunta = giuntaInCarica(p, verifica);
  const sindaco = giunta.find((x) => x.carica === "Sindaco");
  const assessori = giunta.filter((x) => x !== sindaco);
  const consiglio = p.filter((x) => x.organo === "consiglio");
  const perLista = new Map<string, number>();
  for (const c of consiglio) {
    const l = c.liste.length === 1 ? lista(c.liste[0]) : c.liste.length === 0 ? "Lista non indicata" : "Candidato sindaco (coalizione)";
    perLista.set(l, (perLista.get(l) ?? 0) + 1);
  }
  const elezione = amministratori.elezioni.at(-1);
  const diff = differenzeGiunta(p, verifica);
  const usciti = verifica.cessati.filter((c) => diff.soloMinistero.some((n) => chiaveNome(n) === chiaveNome(c.nome)));
  const tutti = [...giunta, ...consiglio].map((x) => x.nome);
  const annoScorso = Number(verifica.verificatoIl.slice(0, 4)) - 1;
  const dich = riepilogoDichiarazioni(tutti, verifica, annoScorso);
  const senzaScheda = tutti.filter((n) => !documentiDi(n, verifica));
  const conAtto = tutti.filter((n) => documentiDi(n, verifica)?.attoNomina).length;
  const senzaCv = tutti.filter((n) => documentiDi(n, verifica)?.curriculum === false);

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
          La giunta ha {numero(assessori.length)} componenti oltre al sindaco; il consiglio comunale, che approva bilanci e regolamenti, ne
          ha {numero(consiglio.length)}. Giunta verificata sul sito del Comune il {data(verifica.verificatoIl)}.
        </p>
      </section>

      <IndicePagina
        voci={[
          ["giunta", "Giunta e liste"],
          ["consiglio", "Il consiglio comunale"],
          ["indennita", "Indennità"],
          ["documenti", "Documenti"],
        ]}
      />

      <section className="section grid-2" id="giunta">
        <div className="panel">
          <h2>La giunta</h2>
          <p className="note">Il sindaco e gli assessori: decidono come spendere i soldi entro il bilancio approvato dal consiglio.</p>
          <Elenco persone={giunta} deleghe />
          <p className="note">
            Fonte: <a href={verifica.fonti.giunta.url}>pagina della giunta sul sito del Comune</a>, aggiornata il {data(verifica.fonti.giunta.aggiornataIl)}.
          </p>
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

      {(diff.soloMinistero.length > 0 || diff.soloComune.length > 0) && (
        <section className="section">
          <p className="callout warn">
            L&apos;Anagrafe del Ministero dell&apos;Interno non è aggiornata sulla giunta.
            {usciti.length > 0 && (
              <>
                {" "}
                Riporta ancora{" "}
                {elenca(usciti.map((c) => `${c.nome} (in giunta fino al ${data(c.al)})`))}.
              </>
            )}
            {diff.soloComune.length > 0 && <> Non riporta {elenca(diff.soloComune)}.</>} Qui usiamo la giunta pubblicata dal Comune.
          </p>
        </section>
      )}

      <section className="section" id="consiglio">
        <div className="section-head">
          <h2>Il consiglio comunale</h2>
        </div>
        <Elenco persone={consiglio} />
      </section>

      <section className="section" id="indennita">
        <div className="section-head">
          <h2>Quanto costano le indennità degli amministratori</h2>
          <p>
            Sono i compensi di sindaco, vicesindaco, assessori e presidente del Consiglio, pagati dal Comune.{" "}
            {attiVerifica.indennita.norma}: {attiVerifica.indennita.spiegazione.charAt(0).toLowerCase() + attiVerifica.indennita.spiegazione.slice(1)}
          </p>
        </div>
        <VoceConfrontata codice={attiVerifica.indennita.voce} />
        <p className="note">
          La mediana esclude i Comuni di confronto che non hanno pagamenti in questa voce: li registrano altrove.
        </p>
        <h3>Gli atti</h3>
        <ul>
          {attiVerifica.indennita.atti.map((a) => (
            <li key={a.numero + a.data}>
              {a.tipo} n. {a.numero} del {data(a.data)}: {a.oggetto}
            </li>
          ))}
        </ul>
        <p className="note">
          Domanda per il Comune: quanto ha dato la Regione per le indennità e quanto paga il Comune con i suoi fondi? Atti letti il{" "}
          {data(attiVerifica.verificatoIl)} nel <a href={attiVerifica.fonte.url}>registro del Comune</a>.
        </p>
        <Fonte dataset={voci} avvertenze={false} />
      </section>

      <section className="section" id="documenti">
        <div className="section-head">
          <h2>Documenti in Amministrazione trasparente</h2>
        </div>
        <p>
          Per ogni sindaco, assessore e consigliere il Comune deve pubblicare atto di nomina, curriculum, compensi legati alla carica e
          dichiarazioni dei redditi e patrimoniali, da aggiornare ogni anno (art. 14 del D.Lgs. 33/2013). Abbiamo controllato le schede il{" "}
          {data(verifica.verificatoIl)}: il link a ciascuna è nelle tabelle sopra.
        </p>
        <ul>
          <li>
            Dichiarazioni del {annoScorso} o successive: {numero(dich.recenti)} persone su {numero(dich.totale)}. Per le altre l&apos;ultima
            è più vecchia o non porta l&apos;anno; {numero(dich.nessuna)} non ne hanno nessuna.
          </li>
          {senzaCv.length > 0 && <li>Senza curriculum: {elenca(senzaCv)}.</li>}
          {senzaScheda.length > 0 && <li>Senza scheda: {elenca(senzaScheda)}.</li>}
          <li>Nessuna scheda riporta i compensi legati alla carica; l&apos;atto di nomina c&apos;è per {numero(conAtto)} persone su {numero(tutti.length)}.</li>
          <li>
            La <a href={verifica.fonti.trasparenza.url}>pagina dei titolari di incarichi politici</a> risulta aggiornata il{" "}
            {data(verifica.fonti.trasparenza.aggiornataIl)} ed elenca ancora gli assessori usciti.
          </li>
        </ul>
        <p className="callout">
          Quello che manca puoi chiederlo con l&apos;<a href={CITTA.accessoCivicoUrl}>accesso civico</a>: per i documenti obbligatori basta
          una richiesta semplice, senza motivarla.
        </p>
        <Fonte dataset={amministratori} />
      </section>
    </div>
  );
}

function Documenti({ nome }: { nome: string }) {
  const d = documentiDi(nome, verifica);
  if (!d) return <>Nessuna scheda</>;
  return <a href={d.url}>{d.voci.length ? d.voci.join(", ") : "scheda senza documenti"}</a>;
}

function Elenco({ persone, deleghe = false }: { persone: (Amministratore & { deleghe?: string | null })[]; deleghe?: boolean }) {
  return (
    <div className="table-wrap" tabIndex={0}>
      <table>
        <thead>
          <tr>
            <th scope="col">Nome</th>
            <th scope="col">Carica</th>
            {deleghe ? <th scope="col">Deleghe</th> : <th scope="col">Lista</th>}
            <th scope="col">In carica dal</th>
            <th scope="col">Documenti pubblicati</th>
          </tr>
        </thead>
        <tbody>
          {persone.map((x) => (
            <tr key={`${x.nome}-${x.carica}`}>
              <td>{x.nome}</td>
              <td>{x.carica}</td>
              {deleghe ? <td>{x.deleghe ?? "—"}</td> : <td>{x.liste.length ? liste(x) : "—"}</td>}
              <td>{x.inCaricaDal ? data(x.inCaricaDal) : "—"}</td>
              <td>
                <Documenti nome={x.nome} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
