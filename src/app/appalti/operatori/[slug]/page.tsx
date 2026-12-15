import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Fonte } from "@/components/fonte";
import { Spiega } from "@/components/spiega";
import { aggiudicazioniOperatore, appalti, nomeOperatoreAppalti, numeroOperatoriAppalti, operatoriAppalti, slugAppalti } from "@/lib/dati";
import { data, euro, euroCompatto, frase, leggibile, numero } from "@/lib/format";
import { contrattoBreve, proceduraBreve } from "@/lib/procedure";
import { CITTA } from "@/lib/comune";

const perSlug = new Map([...slugAppalti].map(([nome, slug]) => [slug, nome]));

export function generateStaticParams() {
  return [...slugAppalti.values()].map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const nome = perSlug.get(slug);
  if (!nome) return {};
  return {
    title: `${leggibile(nome)}: appalti del Comune`,
    description: `Gli appalti che il Comune di ${CITTA.nome} ha aggiudicato a ${leggibile(nome)}, secondo la banca dati ANAC.`,
    // Fra gli operatori ci sono anche professionisti con nome e cognome: le schede
    // si leggono dal sito, ma non le proponiamo ai motori di ricerca.
    robots: { index: false, follow: true },
  };
}

export default function OperatorePage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<div className="wrap hero"><p className="kicker">Appalti</p></div>}>
      <Operatore params={params} />
    </Suspense>
  );
}

async function Operatore({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const nome = perSlug.get(slug);
  const o = operatoriAppalti.find((x) => x.nome === nome);
  if (!nome || !o) notFound();
  const lista = aggiudicazioniOperatore(nome);
  const date = lista.map((a) => a.data).filter((d): d is string => !!d).sort();
  const posizione = [...operatoriAppalti]
    .filter((x) => x.aggiudicazioni > 0)
    .sort((a, b) => b.importoAttribuitoCentesimi - a.importoAttribuitoCentesimi)
    .findIndex((x) => x.nome === nome) + 1;
  const condivise = lista.filter((a) => a.attribuzione !== "single-operator").length;
  const perProcedura = new Map<string, number>();
  for (const a of lista) if (a.procedura) perProcedura.set(proceduraBreve(a.procedura), (perProcedura.get(proceduraBreve(a.procedura)) ?? 0) + 1);

  return (
    <div className="wrap">
      <section className="hero">
        <p className="kicker">
          <Link href="/appalti">Appalti</Link> · Operatore economico
        </p>
        <h1>{leggibile(nome)}</h1>
        <p className="lead">
          {numero(lista.length)} {lista.length === 1 ? "aggiudicazione" : "aggiudicazioni"} dal Comune
          {date.length > 0 && (date[0] === date.at(-1) ? <> il {data(date[0])}</> : <> dal {data(date[0])} al {data(date.at(-1))}</>)}
          {o.importoAttribuitoCentesimi > 0 && (
            <>
              , per <strong>{euroCompatto(o.importoAttribuitoCentesimi / 100)}</strong>: è {posizione === 1 ? "il primo" : `il ${numero(posizione)}°`} di {numero(numeroOperatoriAppalti)} operatori per importo
            </>
          )}
          .
        </p>
      </section>

      <section className="section">
        {perProcedura.size > 0 && (
          <p>
            <strong>Come è stato scelto:</strong>{" "}
            {[...perProcedura]
              .sort((a, b) => b[1] - a[1])
              .map(([p, n]) => `${p.toLowerCase()} ${n === 1 ? "una volta" : `${numero(n)} volte`}`)
              .join(", ")}
            . <Spiega id="affidamento-diretto">Cos&apos;è l&apos;affidamento diretto?</Spiega>
          </p>
        )}
        {condivise > 0 && (
          <p className="note">
            {numero(condivise)} {condivise === 1 ? "aggiudicazione è condivisa" : "aggiudicazioni sono condivise"} con altri operatori (per esempio in
            un raggruppamento di imprese): le mostriamo qui, ma il loro importo non entra nel totale dell&apos;operatore.
          </p>
        )}
        {o.varianti.length > 0 && (
          <p className="note">Nella fonte compare anche come: {o.varianti.filter((v) => v !== nome).map(leggibile).join(", ")}.</p>
        )}
        <p className="note">
          Sono dati pubblici della banca dati ANAC. Per le persone con lo stesso nome e cognome potrebbe trattarsi di omonimi: per esserne certi
          serve il codice fiscale nell&apos;atto.
        </p>

        <div className="table-wrap" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th scope="col">Data</th>
                <th scope="col">Oggetto</th>
                <th scope="col">
                  <Spiega id="aggiudicazione">CIG</Spiega>
                </th>
                <th scope="col" className="n">
                  Importo
                </th>
              </tr>
            </thead>
            <tbody>
              {lista.map((a, i) => (
                <tr key={`${a.cig}-${a.data}-${i}`}>
                  <td>{data(a.data)}</td>
                  <td style={{ minWidth: 260 }}>
                    {a.oggetto ? frase(a.oggetto) : "Oggetto non indicato"}
                    <div className="note">
                      {a.pnrr && <span className="tag up">PNRR</span>}
                      {[a.procedura && proceduraBreve(a.procedura), a.contratto && contrattoBreve(a.contratto)].filter(Boolean).join(" · ")}
                      {a.fornitori.length > 1 &&
                        ` · con ${a.fornitori
                          .filter((f) => nomeOperatoreAppalti(f) !== nome)
                          .map((f) => leggibile(nomeOperatoreAppalti(f)))
                          .join(", ")}`}
                    </div>
                  </td>
                  <td>
                    <a href={`https://dati.anticorruzione.it/superset/dashboard/dettaglio_cig/?cig=${a.cig}&standalone=2`}>{a.cig}</a>
                  </td>
                  <td className="n">{euro((a.importoCentesimi ?? 0) / 100, true)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          <Link href="/appalti">← Tutti gli appalti del Comune</Link>
        </p>
        <Fonte dataset={appalti} />
      </section>
    </div>
  );
}
