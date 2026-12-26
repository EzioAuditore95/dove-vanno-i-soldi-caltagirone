import type { Metadata } from "next";
import Link from "next/link";
import { BarList } from "@/components/bar-list";
import { Fonte } from "@/components/fonte";
import { CITTA, importoGruppo, irpef, pagamenti, redditoMedio, siope, siopeAnno, titolo, totaleProprio, ultimoAnnoSiope, ultimoAnnoVoci, voci } from "@/lib/dati";
import { euro, numero } from "@/lib/format";
import { Spiega } from "@/components/spiega";

export const metadata: Metadata = {
  title: "Confronto con i Comuni simili della regione",
  description: `Il Comune di ${CITTA.nome} confrontato con ${CITTA.confronto} Comuni della regione di dimensione simile: spesa, tributi, debiti e redditi, per abitante.`,
};

export default function ConfrontoPage() {
  const anno = ultimoAnnoSiope;
  const pag = siopeAnno("pagamenti", anno);
  const inc = siopeAnno("incassi", anno);
  const annoVoci = ultimoAnnoVoci;
  const ultimoDebito = pagamenti.comuni.find((c) => c.ipa === CITTA.ipa)!.debito.filter((d) => d.completo).at(-1)!;
  const debitoDi = (nome: string) => pagamenti.comuni.find((c) => c.nome === nome)?.debito.find((d) => d.periodo === ultimoDebito.periodo)?.centesimi ?? null;

  const righe = [
    { nome: CITTA.nome, me: true, p: pag.citta, i: inc.citta, v: annoVoci.citta, irpef: irpef.citta },
    ...pag.confronto.map((p) => ({
      nome: p.nome,
      me: false,
      p,
      i: inc.confronto.find((x) => x.nome === p.nome)!,
      v: annoVoci.confronto.find((x) => x.nome === p.nome)!,
      irpef: irpef.confronto[pag.confronto.indexOf(p)],
    })),
  ].map((r) => ({
    nome: r.nome,
    me: r.me,
    abitanti: r.p.popolazione,
    spesaAb: totaleProprio(r.p, "pagamenti") / r.p.popolazione,
    correnteAb: titolo(r.p, "1") / r.p.popolazione,
    tributiAb: titolo(r.i, "1") / r.i.popolazione,
    personaleAb: importoGruppo(r.v, "personale") / r.v.popolazione,
    beniServiziAb: importoGruppo(r.v, "beni-servizi") / r.v.popolazione,
    debitoAb: (() => {
      const c = debitoDi(r.nome);
      return c === null ? null : c / 100 / r.p.popolazione;
    })(),
    reddito: redditoMedio(r.irpef),
  }));

  const perSpesa = [...righe].sort((a, b) => b.correnteAb - a.correnteAb);
  const popolazioni = pag.confronto.map((c) => c.popolazione);
  const popMin = Math.floor(Math.min(...popolazioni) / 1000);
  const popMax = Math.ceil(Math.max(...popolazioni) / 1000);

  return (
    <div className="wrap">
      <section className="hero">
        <p className="kicker">Confronto</p>
        <h1>{CITTA.nome} e i Comuni simili della regione</h1>
        <p className="lead">
          {numero(CITTA.confronto)} Comuni della regione {CITTA.regione} tra {numero(popMin)} e {numero(popMax)} mila abitanti. Tutti i
          valori sono per abitante, così puoi confrontare città grandi e piccole. Per vedere tutta la regione c&apos;è la <Link href="/mappa">mappa dei Comuni</Link>.
        </p>
      </section>

      <section className="section">
        <div className="panel">
          <h2>Spesa corrente per abitante, {anno}</h2>
          <p className="note">Stipendi, servizi, acquisti e contributi pagati nell&apos;anno, diviso per gli abitanti.</p>
          <BarList
            label={`Spesa corrente per abitante ${anno}`}
            items={perSpesa.map((r) => ({ id: r.nome, label: r.me ? <strong>{r.nome}</strong> : r.nome, value: r.correnteAb, display: euro(r.correnteAb), alt: r.me }))}
          />
        </div>
      </section>

      <section className="section">
        <div className="table-wrap" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th>Comune</th>
                <th className="n">Abitanti</th>
                <th className="n">Pagamenti propri / ab. {anno}</th>
                <th className="n">Tributi incassati / ab. {anno}</th>
                <th className="n">Personale / ab. {annoVoci.anno}</th>
                <th className="n">Beni e servizi / ab. {annoVoci.anno}</th>
                <th className="n">Debito scaduto / ab. {ultimoDebito.periodo}</th>
                <th className="n">Reddito medio {irpef.annoImposta}</th>
              </tr>
            </thead>
            <tbody>
              {righe.map((r) => (
                <tr key={r.nome} className={r.me ? "me" : undefined}>
                  <td>{r.nome}</td>
                  <td className="n">{numero(r.abitanti)}</td>
                  <td className="n">{euro(r.spesaAb)}</td>
                  <td className="n">{euro(r.tributiAb)}</td>
                  <td className="n">{euro(r.personaleAb)}</td>
                  <td className="n">{euro(r.beniServiziAb)}</td>
                  <td className="n">{r.debitoAb === null ? "Non disponibile" : euro(r.debitoAb)}</td>
                  <td className="n">{euro(r.reddito)}</td>
                </tr>
              ))}
            </tbody>
            <caption>
              Personale e beni e servizi: pagamenti di <Spiega id="cassa">cassa</Spiega> <Spiega id="siope">SIOPE</Spiega> per <Spiega id="voce-economica">voce economica</Spiega>. <Spiega id="debito-scaduto">Debito scaduto</Spiega>: fatture scadute e non pagate
              comunicate alla Piattaforma dei crediti commerciali. Per la Sicilia non esiste il confronto OpenCivitas con il{" "}
              <Spiega id="fabbisogno-standard">fabbisogno standard</Spiega>.
            </caption>
          </table>
        </div>
        <Fonte dataset={siope} avvertenze={false} />
        <Fonte dataset={voci} avvertenze={false} />
        <Fonte dataset={pagamenti} avvertenze={false} />
        <Fonte dataset={irpef} avvertenze={false} />
      </section>
    </div>
  );
}
