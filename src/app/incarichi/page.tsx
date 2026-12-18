import type { Metadata } from "next";
import Link from "next/link";
import { BarList } from "@/components/bar-list";
import { Fonte } from "@/components/fonte";
import { IndicePagina } from "@/components/indice-pagina";
import { TabellaCercabile } from "@/components/tabella-cercabile";
import { appalti, CITTA, incarichi, incarichiLegali } from "@/lib/dati";
import { cigLegali, ETICHETTE_CAUSA, legaliPerAnno, legaliPubblicati, type TipoCausa } from "@/lib/incarichi-legali";
import { data, euro, euroCompatto, frase, numero } from "@/lib/format";
import { nonComunicati, perAnno, perTipo } from "@/lib/incarichi";
import { dataOrdinabile } from "@/lib/tabella";

export const metadata: Metadata = {
  title: "Incarichi di consulenza e collaborazione",
  description: `Consulenti ed esperti incaricati dal Comune di ${CITTA.nome}: compensi, durata e atti, dall'elenco di Amministrazione trasparente, e cosa risulta nella banca dati nazionale.`,
};

export default function IncarichiPage() {
  const elenco = incarichi.incarichi;
  const totale = elenco.reduce((s, x) => s + (x.compensoCentesimi ?? 0), 0);
  const anni = perAnno(incarichi);
  const nc = nonComunicati(incarichi);
  const tipi = perTipo(elenco);
  const comunicati = incarichi.perlapa.anni.reduce((s, a) => s + a.consulenti, 0);
  const autorizzati = incarichi.perlapa.anni.reduce((s, a) => s + a.dipendentiAutorizzati, 0);
  const conferiti = incarichi.perlapa.anni.reduce((s, a) => s + a.conferitiADipendentiPa, 0);
  const primoPerlapa = incarichi.perlapa.anni[0]?.anno;
  const inCorso = elenco.filter((x) => !x.fine || x.fine >= incarichi.perlapa.controllatoIl).length;

  return (
    <div className="wrap">
      <section className="hero">
        <p className="kicker">Il Comune</p>
        <h1>Incarichi di consulenza e collaborazione</h1>
        <p className="lead">
          Il Comune pubblica <strong>{numero(elenco.length)} incarichi</strong> a consulenti, esperti e componenti esterni di commissioni,
          per <strong>{euroCompatto(totale / 100)}</strong> di compensi lordi previsti. Nella banca dati nazionale dove andrebbero comunicati
          ne risultano {comunicati === 0 ? "nessuno" : numero(comunicati)}.
        </p>
      </section>

      <IndicePagina
        voci={[
          ["perlapa", "Pubblicati e comunicati"],
          ["tipi", "Che incarichi sono"],
          ["legali", "Incarichi agli avvocati"],
          ["elenco", "Tutti gli incarichi"],
        ]}
      />

      <section className="section" id="perlapa">
        <div className="section-head">
          <h2>Pubblicati dal Comune, comunicati alla banca dati nazionale</h2>
          <p>
            Ogni incarico va fatto conoscere in due modi: pubblicato in Amministrazione trasparente, sul sito del Comune (art. 15 del
            D.Lgs. 33/2013), e comunicato al Dipartimento della funzione pubblica, che lo raccoglie nella banca dati{" "}
            <a href={incarichi.perlapa.url}>Consulenti pubblici</a> (PerlaPA, art. 53, comma 14, del D.Lgs. 165/2001). Per legge sono le
            due condizioni perché l&apos;atto sia efficace e il compenso si possa pagare.
          </p>
        </div>
        {nc && (
          <p className="callout warn">
            {numero(nc.incarichi)} incarichi iniziati tra il {nc.dal} e il {nc.al} sono nell&apos;elenco del Comune, ma su PerlaPA non risulta
            nessun incarico comunicato dal Comune in quegli anni (dati letti il {data(nc.controllatoIl)}).{" "}
            <Link href="/cosa-non-va/incarichi-non-comunicati">La domanda da fare al Comune</Link>
          </p>
        )}
        <div className="table-wrap" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th scope="col">Anno di inizio</th>
                <th scope="col" className="n">Pubblicati dal Comune</th>
                <th scope="col" className="n">Compensi previsti</th>
                <th scope="col" className="n">Comunicati a PerlaPA</th>
                <th scope="col" className="n">Autorizzazioni ai dipendenti del Comune</th>
              </tr>
            </thead>
            <tbody>
              {anni.map((r) => (
                <tr key={r.anno}>
                  <td>{r.anno}</td>
                  <td className="n">{numero(r.pubblicati)}</td>
                  <td className="n">{r.pubblicati ? euro(r.centesimi / 100) : "—"}</td>
                  <td className="n">{r.perlapa ? numero(r.perlapa.consulenti) : "non cercato"}</td>
                  <td className="n">{r.perlapa ? numero(r.perlapa.dipendentiAutorizzati) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="note">
          <li>
            Su PerlaPA cerchiamo con il codice del Comune ({incarichi.perlapa.codice}) ogni anno dal {primoPerlapa}. Il controllo si
            ripete ogni lunedì; i numeri qui sono quelli letti il {data(incarichi.perlapa.controllatoIl)}.
          </li>
          {autorizzati > 0 && (
            <li>
              Il Comune usa PerlaPA: vi ha comunicato {numero(autorizzati)} autorizzazioni a propri dipendenti per incarichi esterni. Mancano
              invece gli incarichi che conferisce lui.
            </li>
          )}
          {conferiti > 0 && (
            <li>
              Altre amministrazioni hanno comunicato {numero(conferiti)} incarichi conferiti dal Comune a loro dipendenti: quelli li
              dichiara il datore di lavoro, e non sostituiscono la comunicazione del Comune per i suoi consulenti.
            </li>
          )}
          <li>
            L&apos;anno è quello di inizio dell&apos;incarico, perché l&apos;elenco del Comune non riporta la data di conferimento: un
            incarico deciso a dicembre e iniziato a gennaio finisce nell&apos;anno dopo.
          </li>
        </ul>
        <div className="source">
          <p>
            <strong>Fonte:</strong> <a href={incarichi.perlapa.url}>{incarichi.perlapa.fonte}</a> · totali per anno di conferimento, letti il{" "}
            {data(incarichi.perlapa.controllatoIl)}
          </p>
        </div>
      </section>

      <section className="section grid-2" id="tipi">
        <div className="panel">
          <h2>Che incarichi sono</h2>
          <BarList
            label="Compensi previsti per tipo di incarico"
            items={tipi.map((t) => ({
              id: t.tipo,
              label: t.tipo,
              value: t.centesimi / 100,
              display: euroCompatto(t.centesimi / 100),
              sub: `${numero(t.n)} ${t.n === 1 ? "incarico" : "incarichi"}`,
            }))}
          />
          <p className="note">Il tipo lo ricaviamo dalla descrizione scritta dal Comune.</p>
        </div>
        <div className="panel">
          <h2>Cosa sapere</h2>
          <ul>
            <li>
              Molti incarichi sono per esperti che gestiscono progetti del PNRR e dei fondi europei: in questi casi il compenso può
              essere coperto dai fondi del progetto, come indica l&apos;atto di conferimento.
            </li>
            <li>{numero(inCorso)} incarichi risultano ancora in corso o senza data di fine.</li>
            <li>
              Il Comune non indica quanto ha già pagato: la colonna «importo liquidato» del suo elenco è sempre a zero. Il compenso qui è
              quello lordo previsto.
            </li>
            <li>
              Nomi, compensi e atti sono pubblicati dal Comune perché la legge lo chiede (art. 15 del D.Lgs. 33/2013). I codici fiscali
              non li riportiamo.
            </li>
          </ul>
          <p className="note">
            Per gli atti completi: <a href={CITTA.incarichiUrl}>Consulenti e collaboratori</a> in Amministrazione trasparente. Quello che
            manca puoi chiederlo con l&apos;<a href={CITTA.accessoCivicoUrl}>accesso civico</a>.
          </p>
        </div>
      </section>

      <Legali />

      <section className="section" id="elenco">
        <div className="section-head">
          <h2>Tutti gli incarichi</h2>
        </div>
        <TabellaCercabile
          nomeRighe={["incarico", "incarichi"]}
          nessuna="Nessun incarico trovato."
          etichettaImporto="di compensi previsti"
          segnaposto="Nome, oggetto o atto…"
          ordine={{ col: 0, dir: -1 }}
          colonne={[
            { nome: "Inizio", titolo: "Inizio" },
            { nome: "Incarico", titolo: "Incarico", larghezza: 340, principale: true },
            { nome: "Incaricato", titolo: "Incaricato", larghezza: 180 },
            { nome: "Fine", titolo: "Fine" },
            { nome: "Compenso lordo", titolo: "Compenso lordo", numerica: true },
          ]}
          filtri={[
            { chiave: "anno", titolo: "Anno", tutti: "Tutti gli anni" },
            { chiave: "tipo", titolo: "Tipo", tutti: "Tutti i tipi" },
            { chiave: "rapporto", titolo: "Rapporto", tutti: "Tutti i rapporti" },
          ]}
          righe={elenco.map((x, i) => {
            const importo = (x.compensoCentesimi ?? 0) / 100;
            return {
              id: `${x.inizio}-${i}`,
              importo,
              filtri: { anno: x.anno ? String(x.anno) : "Non indicato", tipo: x.tipo, rapporto: x.rapporto ?? "Non indicato" },
              celle: [
                { t: data(x.inizio), v: dataOrdinabile(x.inizio) },
                { t: frase(x.descrizione), nota: [x.rapporto, x.atto && `Atto: ${x.atto}`].filter(Boolean).join(" · ") || undefined },
                { t: x.nominativo },
                { t: x.fine ? data(x.fine) : "—", v: dataOrdinabile(x.fine) },
                { t: euro(importo, true), v: importo },
              ],
            };
          })}
        />
        <Fonte dataset={incarichi} />
      </section>
    </div>
  );
}

/** Incarichi ad avvocati letti nel registro degli atti, accanto a quanto risulta pubblicato. */
function Legali() {
  const r = incarichiLegali;
  const anni = legaliPerAnno(r);
  const pubblicati = legaliPubblicati(incarichi.incarichi).length;
  const cig = cigLegali(appalti.aggiudicazioni, r.dal);
  const tipi = Object.keys(ETICHETTE_CAUSA) as TipoCausa[];
  return (
    <section className="section" id="legali">
      <div className="section-head">
        <h2>Incarichi agli avvocati</h2>
        <p>
          Gli incarichi ad avvocati esterni non sono nell&apos;elenco qui sotto: li abbiamo contati uno per uno negli atti del Sindaco e della Giunta. Dal {data(r.dal)} sono{" "}
          <strong>{numero(r.atti.length)}</strong>. Tra i consulenti pubblicati ne risultano {pubblicati === 0 ? "nessuno" : numero(pubblicati)}, e nella banca dati
          ANAC, nello stesso periodo, ci sono {numero(cig.length)} CIG per servizi legali.
        </p>
      </div>
      <div className="table-wrap" tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th>Tipo di causa</th>
              {anni.map((a) => (
                <th key={a.anno} className="n">
                  {a.anno}
                  {a.mesi < 12 ? ` (da ${numero(a.mesi)} mesi)` : ""}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tipi
              .filter((t) => anni.some((a) => a.perTipo[t]))
              .map((t) => (
                <tr key={t}>
                  <td>{ETICHETTE_CAUSA[t]}</td>
                  {anni.map((a) => (
                    <td key={a.anno} className="n">
                      {numero(a.perTipo[t] ?? 0)}
                    </td>
                  ))}
                </tr>
              ))}
            <tr>
              <td>
                <strong>Totale</strong>
              </td>
              {anni.map((a) => (
                <td key={a.anno} className="n">
                  <strong>{numero(a.atti)}</strong>
                </td>
              ))}
            </tr>
          </tbody>
          <caption>
            {r.nota} Verificato il {data(r.verificatoIl)}: <a href={r.fonte.url}>{r.fonte.nome}</a>.
          </caption>
        </table>
      </div>
      <p className="note" style={{ marginTop: 8 }}>
        Le cause perse diventano spesso <Link href="/comune#debiti-fuori-bilancio">debiti fuori bilancio</Link>. Per sapere quanto costano gli avvocati si possono chiedere
        compensi e CIG con l&apos;<a href={CITTA.accessoCivicoUrl}>accesso civico</a>.
      </p>
    </section>
  );
}
