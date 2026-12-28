import type { Metadata } from "next";
import { BarList } from "@/components/bar-list";
import { Fonte } from "@/components/fonte";
import { appalti, isComune, linkAppalti, pnrr, statiPnrr } from "@/lib/dati";
import { progettiSenzaAppalto } from "@/lib/controlli-appalti";
import { data, euro, euroCompatto, euroMln, leggibile, numero } from "@/lib/format";
import { CITTA } from "@/lib/comune";
import { Spiega } from "@/components/spiega";
import { IndicePagina } from "@/components/indice-pagina";
import { TabellaCercabile } from "@/components/tabella-cercabile";
import { dataOrdinabile } from "@/lib/tabella";

export const metadata: Metadata = {
  title: "PNRR in città",
  description: `Tutti i progetti del Piano nazionale di ripresa e resilienza localizzati a ${CITTA.nome}, con importi, soggetti e stato.`,
};

const attribuito = (p: (typeof pnrr.progetti)[number]) => (p.finanziamentoAttribuitoCentesimi ?? 0) / 100;

export default function PnrrPage() {
  const progetti = pnrr.progetti;
  const totale = progetti.reduce((a, p) => a + attribuito(p), 0);
  const delComune = progetti.filter((p) => isComune(p.soggettoAttuatore));
  const totComune = delComune.reduce((a, p) => a + attribuito(p), 0);
  const aggiornati = delComune.some((p) => p.statoAl);
  const conclusiComune = delComune.filter((p) => p.stato === "Concluso").length;
  const conclusi = progetti.filter((p) => p.stato === "Concluso").length;
  const senzaAppalto = progettiSenzaAppalto(progetti, appalti.aggiudicazioni, isComune).sort((a, b) => attribuito(b) - attribuito(a));
  const dateAppalti = appalti.aggiudicazioni.map((a) => a.data).filter((x): x is string => !!x).sort();

  const perMissione = Object.values(
    progetti.reduce<Record<string, { nome: string; euro: number; n: number }>>((acc, p) => {
      const k = p.missioneDescrizione;
      acc[k] ??= { nome: k, euro: 0, n: 0 };
      acc[k].euro += attribuito(p);
      acc[k].n += 1;
      return acc;
    }, {}),
  ).sort((a, b) => b.euro - a.euro);

  const perSoggetto = Object.values(
    progetti.reduce<Record<string, { nome: string; euro: number; n: number }>>((acc, p) => {
      const k = p.soggettoAttuatore;
      acc[k] ??= { nome: k, euro: 0, n: 0 };
      acc[k].euro += attribuito(p);
      acc[k].n += 1;
      return acc;
    }, {}),
  )
    .sort((a, b) => b.euro - a.euro)
    .slice(0, 10);

  return (
    <div className="wrap">
      <section className="hero">
        <p className="kicker">Soldi che arrivano da fuori</p>
        <h1>Il PNRR a {CITTA.nome}</h1>
        <p className="lead">
          {numero(progetti.length)} progetti del <Spiega id="pnrr">Piano nazionale di ripresa e resilienza</Spiega> riguardano la città, per{" "}
          <strong>{euroCompatto(totale)}</strong> attribuiti a {CITTA.nome}. Il Comune ne gestisce {delComune.length}, per{" "}
          {euroCompatto(totComune)}; gli altri sono di scuole, Regione, ASL, ministeri e imprese.
        </p>
      </section>

      <div className="grid-3">
        <div className="panel figure">
          <span className="label">Finanziamento attribuito alla città</span>
          <span className="value">{euroCompatto(totale)}</span>
          <span className="exact">{euro(totale)}</span>
        </div>
        <div className="panel figure">
          <span className="label">Progetti gestiti dal Comune</span>
          <span className="value">{euroCompatto(totComune)}</span>
          <span className="exact">
            {delComune.length} progetti: {conclusiComune} conclusi e {delComune.length - conclusiComune} in corso
            {aggiornati && ` al ${data(statiPnrr.estrazione)}`}
          </span>
        </div>
        <div className="panel figure">
          <span className="label">Stato dei progetti</span>
          <span className="value">
            {conclusi} conclusi
          </span>
          <span className="exact">{progetti.length - conclusi} in corso</span>
        </div>
      </div>

      <IndicePagina
        voci={[
          ["riepilogo", "Per obiettivo e gestore"],
          ...(senzaAppalto.length > 0 ? ([["senza-appalti", "Progetti del Comune senza appalti"]] as [string, string][]) : []),
          ["elenco", "Tutti i progetti"],
        ]}
      />

      <section className="section grid-2" id="riepilogo">
        <div className="panel">
          <h2>Per obiettivo del Piano</h2>
          <p className="note">Le <Spiega id="pnrr">missioni</Spiega> del PNRR.</p>
          <BarList label="Finanziamento PNRR per missione" items={perMissione.map((m) => ({ id: m.nome, label: m.nome, value: m.euro, display: euroMln(m.euro), sub: `${m.n} ${m.n === 1 ? "progetto" : "progetti"}` }))} />
        </div>
        <div className="panel">
          <h2>Chi gestisce i progetti</h2>
          <p className="note">I <Spiega id="soggetto-attuatore">soggetti attuatori</Spiega>, cioè gli enti che realizzano i progetti e ne rispondono.</p>
          <BarList
            label="Primi dieci soggetti attuatori"
            items={perSoggetto.map((s) => ({ id: s.nome, label: leggibile(s.nome), value: s.euro, display: euroMln(s.euro), sub: `${s.n} ${s.n === 1 ? "progetto" : "progetti"}`, alt: isComune(s.nome) }))}
          />
        </div>
      </section>

      {senzaAppalto.length > 0 && (
        <section className="section" id="senza-appalti">
          <div className="section-head">
            <h2>Progetti del Comune in corso senza appalti registrati</h2>
            <p>
              {numero(senzaAppalto.length)} progetti in corso del Comune, per {euroMln(senzaAppalto.reduce((a, p) => a + attribuito(p), 0))}, non hanno nessuna
              aggiudicazione ANAC con il loro <Spiega id="cup">CUP</Spiega> tra il {data(dateAppalti[0])} e il {data(dateAppalti.at(-1))}, il periodo coperto dai dati
              degli appalti di questo sito. Può darsi che siano stati appaltati prima, o che non servano appalti (lavori con personale proprio, convenzioni,
              contributi): è una domanda da fare al Comune, non una prova di ritardo.
            </p>
          </div>
          <div className="table-wrap" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th>Progetto</th>
                  <th>CUP</th>
                  <th>Fine prevista</th>
                  <th className="n">Finanziamento</th>
                </tr>
              </thead>
              <tbody>
                {senzaAppalto.map((p) => (
                  <tr key={p.cup}>
                    <td>{leggibile(p.titolo)}</td>
                    <td>{p.cup}</td>
                    <td>{p.finePrevista}</td>
                    <td className="n">{euro(attribuito(p))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="note">Domanda per il Comune: questi progetti sono stati appaltati e conclusi, e i fondi PNRR sono stati rendicontati?</p>
        </section>
      )}

      <section className="section" id="elenco">
        <div className="section-head">
          <h2>Tutti i progetti</h2>
          <p>
            Le righe in rosa, con l&apos;etichetta <span className="tag up">Comune</span>, sono i progetti che il Comune di{" "}
            {CITTA.nome} gestisce direttamente: ne risponde l&apos;amministrazione comunale. Gli altri li gestiscono ministeri,
            Regione, scuole e altri enti.
          </p>
          <p>In ordine di importo attribuito a {CITTA.nome}: puoi cambiare ordine dai titoli delle colonne o, sul telefono, da «Filtri e ordine». Con il codice <Spiega id="cup">CUP</Spiega> ritrovi ogni progetto su OpenCUP: il titolo porta alla sua scheda.</p>
        </div>
        <TabellaCercabile
          nomeRighe={["progetto", "progetti"]}
          nessuna="Nessun progetto trovato."
          etichettaImporto={`attribuiti a ${CITTA.nome}`}
          segnaposto="Parole del titolo, ente, CUP…"
          ordine={{ col: 2, dir: -1 }}
          colonne={[
            { nome: "Progetto", titolo: "Progetto", larghezza: 260 },
            { nome: "Chi lo gestisce", titolo: <Spiega id="soggetto-attuatore">Chi lo gestisce</Spiega>, larghezza: 180 },
            { nome: `A ${CITTA.nome}`, titolo: `A ${CITTA.nome}`, numerica: true },
            { nome: "Totale progetto", titolo: "Totale progetto", numerica: true },
            { nome: "Stato", titolo: "Stato" },
            { nome: "Fine prevista", titolo: "Fine prevista" },
          ]}
          filtri={[
            { chiave: "gestione", titolo: "Chi lo gestisce", tutti: "Tutti gli enti" },
            { chiave: "missione", titolo: "Obiettivo del Piano", tutti: "Tutti gli obiettivi" },
            { chiave: "stato", titolo: "Stato", tutti: "Tutti" },
          ]}
          righe={progetti.map((p, i) => {
            const delComune = isComune(p.soggettoAttuatore);
            const fine = p.fineEffettiva ?? p.finePrevista;
            return {
              id: `${p.cup}-${i}`,
              me: delComune,
              importo: attribuito(p),
              filtri: { gestione: delComune ? "Il Comune" : "Altri enti", missione: p.missioneDescrizione, stato: p.stato },
              celle: [
                { t: leggibile(p.titolo), href: `https://www.opencup.gov.it/portale/web/opencup/home/progetto/-/cup/${p.cup}`, tag: delComune ? "Comune" : undefined, nota: `${p.submisura} · CUP ${p.cup}`, extra: linkAppalti(p.cup) },
                { t: leggibile(p.soggettoAttuatore) },
                { t: euro(attribuito(p)), v: attribuito(p) },
                {
                  t: euro((p.finanziamentoTotaleCentesimi ?? 0) / 100),
                  v: (p.finanziamentoTotaleCentesimi ?? 0) / 100,
                  nota: p.localizzazioni > 1 ? `${p.localizzazioni} Comuni` : undefined,
                },
                { t: p.stato },
                { t: data(fine), v: dataOrdinabile(fine) },
              ],
            };
          })}
        />
        {aggiornati && (
          <p className="note">
            Lo stato dei progetti del Comune è aggiornato al {data(statiPnrr.estrazione)}, letto a mano il {data(statiPnrr.verificatoIl)} nel{" "}
            <a href={statiPnrr.fonte.url}>file di Italia Domani</a> (572 MB). Per gli altri enti vale l&apos;estrazione indicata qui sotto.
          </p>
        )}
        <Fonte dataset={pnrr} />
      </section>
    </div>
  );
}
