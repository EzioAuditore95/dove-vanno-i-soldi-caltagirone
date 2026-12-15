import type { Metadata } from "next";
import { BarList } from "@/components/bar-list";
import { Fonte } from "@/components/fonte";
import { appalti, nomeOperatoreAppalti, numeroOperatoriAppalti, operatoriAppalti } from "@/lib/dati";
import { data, euro, euroCompatto, euroMln, leggibile, numero } from "@/lib/format";
import { CITTA } from "@/lib/comune";
import { Spiega } from "@/components/spiega";
import { TabellaCercabile } from "@/components/tabella-cercabile";
import { dataOrdinabile } from "@/lib/tabella";

export const metadata: Metadata = {
  title: "Appalti del Comune",
  description: `A chi il Comune di ${CITTA.nome} ha affidato lavori, servizi e forniture: aggiudicazioni ANAC con importi e operatori.`,
};

export default function AppaltiPage() {
  const r = appalti.riepilogo;
  const totale = Number(r.awardValue);
  const top = operatoriAppalti
    .filter((f) => f.importoAttribuitoCentesimi > 0)
    .sort((a, b) => b.importoAttribuitoCentesimi - a.importoAttribuitoCentesimi)
    .slice(0, 12);
  const perCount = [...operatoriAppalti].sort((a, b) => b.aggiudicazioni - a.aggiudicazioni || b.importoAttribuitoCentesimi - a.importoAttribuitoCentesimi).slice(0, 8);
  const uniti = operatoriAppalti.filter((o) => o.righe > 1).length;

  return (
    <div className="wrap">
      <section className="hero">
        <p className="kicker">Appalti</p>
        <h1>A chi affida lavori e servizi il Comune</h1>
        <p className="lead">
          {numero(r.awardCount)} <Spiega id="aggiudicazione">aggiudicazioni</Spiega> per <strong>{euroCompatto(totale)}</strong> a {numero(numeroOperatoriAppalti)} operatori diversi,
          secondo la banca dati nazionale dei contratti pubblici. L&apos;importo è quello con cui il Comune ha assegnato
          l&apos;appalto; quanto ha già pagato può essere diverso.
        </p>
      </section>

      <section className="section grid-2">
        <div className="panel">
          <h2>Gli operatori con gli importi più alti</h2>
          <BarList
            label="Operatori per importo aggiudicato"
            items={top.map((f) => ({
              id: f.nome,
              label: leggibile(f.nome),
              value: f.importoAttribuitoCentesimi / 100,
              display: euroMln(f.importoAttribuitoCentesimi / 100),
              sub: `${f.aggiudicazioni} ${f.aggiudicazioni === 1 ? "aggiudicazione" : "aggiudicazioni"}`,
            }))}
          />
          <p className="note">
            {euroCompatto(Number(r.unattributedAwardValue))} riguardano appalti divisi fra più imprese o con imprese non identificate:
            li contiamo nel totale, ma non li attribuiamo ai singoli operatori.
          </p>
          {uniti > 0 && (
            <p className="note">
              Nella fonte {numero(uniti)} {uniti === 1 ? "operatore compare" : "operatori compaiono"} su più righe, con codici diversi o con
              il nome scritto in modo diverso (per esempio con o senza la forma societaria): qui le righe con lo stesso nome sono unite.
              Per le persone con lo stesso nome e cognome potrebbe trattarsi di omonimi: per esserne certi serve il codice fiscale nell&apos;atto.
            </p>
          )}
        </div>
        <div className="panel">
          <h2>Gli operatori con più aggiudicazioni</h2>
          <BarList
            label="Operatori per numero di aggiudicazioni"
            items={perCount.map((f) => ({ id: f.nome, label: leggibile(f.nome), value: f.aggiudicazioni, display: numero(f.aggiudicazioni), alt: true }))}
          />
          <p className="callout">La classifica mostra chi ha ricevuto più appalti. Per capire un caso apri il <Spiega id="aggiudicazione">CIG</Spiega> e leggi l&apos;atto.</p>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Tutte le aggiudicazioni</h2>
          <p>Dalla più recente: tocca il titolo di una colonna per cambiare ordine. Il <Spiega id="aggiudicazione">CIG</Spiega> è il codice identificativo della gara: aprendolo trovi oggetto e procedura sul portale ANAC.</p>
        </div>
        <TabellaCercabile
          nomeRighe={["aggiudicazione", "aggiudicazioni"]}
          nessuna="Nessuna aggiudicazione trovata."
          etichettaImporto="aggiudicati"
          segnaposto="Nome dell'operatore o CIG…"
          ordine={{ col: 0, dir: -1 }}
          colonne={[
            { nome: "Data", titolo: "Data" },
            { nome: "CIG", titolo: <Spiega id="aggiudicazione">CIG</Spiega> },
            { nome: "Aggiudicatario", titolo: "Aggiudicatario", larghezza: 220 },
            { nome: "Importo", titolo: "Importo", numerica: true },
          ]}
          filtri={[
            { chiave: "anno", titolo: "Anno", tutti: "Tutti gli anni" },
            { chiave: "operatori", titolo: "Operatori", tutti: "Tutte le aggiudicazioni" },
          ]}
          righe={appalti.aggiudicazioni.map((a, i) => {
            const importo = (a.importoCentesimi ?? 0) / 100;
            return {
              id: `${a.cig}-${a.data}-${i}`,
              importo,
              filtri: {
                anno: a.data?.slice(0, 4) ?? "Non indicato",
                operatori: a.attribuzione === "single-operator" ? "Un solo operatore" : a.attribuzione === "multi-operator" ? "Più operatori" : "Non identificato",
              },
              celle: [
                { t: data(a.data), v: dataOrdinabile(a.data) },
                { t: a.cig, href: `https://dati.anticorruzione.it/superset/dashboard/dettaglio_cig/?cig=${a.cig}&standalone=2` },
                { t: a.fornitori.map((n) => leggibile(nomeOperatoreAppalti(n))).join(" · ") },
                { t: euro(importo, true), v: importo },
              ],
            };
          })}
        />
        <Fonte dataset={appalti} />
      </section>
    </div>
  );
}
