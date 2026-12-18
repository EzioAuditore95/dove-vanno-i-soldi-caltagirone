import type { Metadata } from "next";
import { BarList } from "@/components/bar-list";
import { Fonte } from "@/components/fonte";
import { isEnteCitta, patrimonio } from "@/lib/dati";
import { leggibile, numero } from "@/lib/format";
import { CITTA } from "@/lib/comune";
import { Spiega } from "@/components/spiega";
import { terreniNonUtilizzati } from "@/lib/patrimonio";

export const metadata: Metadata = {
  title: "Immobili pubblici",
  description: `Gli immobili pubblici a ${CITTA.nome} dichiarati al censimento del MEF, compresi quelli non utilizzati.`,
};

const ettari = (mq: number) => `${numero(Math.round(mq / 10_000))} ettari`;
const mq = (n: number | null) => (n === null ? "superficie non dichiarata" : `${numero(Math.round(n))} m²`);

export default function PatrimonioPage() {
  const fermi = patrimonio.fabbricatiFermi;
  const fermiComune = fermi.filter((f) => isEnteCitta(f.ente));
  const nonUsati = fermiComune.filter((f) => f.utilizzo !== "In ristrutturazione/manutenzione");
  const totNonUsati = nonUsati.reduce((a, f) => a + (f.fabbricati ?? 0), 0);

  const terreni = terreniNonUtilizzati(patrimonio.beni, isEnteCitta);
  const totTerreni = terreni.reduce((a, t) => a + t.superficieMq, 0);
  const perEnte = Object.values(
    patrimonio.beni.reduce<Record<string, { ente: string; beni: number; mq: number }>>((acc, b) => {
      acc[b.ente] ??= { ente: b.ente, beni: 0, mq: 0 };
      acc[b.ente].beni += b.beni ?? 0;
      acc[b.ente].mq += b.superficieMq ?? 0;
      return acc;
    }, {}),
  ).sort((a, b) => b.beni - a.beni);

  return (
    <div className="wrap">
      <section className="hero">
        <p className="kicker">Il patrimonio</p>
        <h1>Immobili pubblici in città</h1>
        <p className="lead">
          Il Comune ha dichiarato <strong>{numero(totNonUsati)} fabbricati non utilizzati o inutilizzabili</strong> a {CITTA.nome}{" "}
          nel <Spiega id="censimento-immobili">censimento 2023</Spiega> del Ministero dell&apos;Economia, più altri in ristrutturazione. Un immobile pubblico vuoto costa
          manutenzione e non produce servizi né affitti: qui sotto trovi quali sono.
        </p>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Fabbricati fermi</h2>
          <p>Stato d&apos;uso dichiarato dall&apos;ente proprietario.</p>
        </div>
        <div className="table-wrap" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th>Proprietario</th>
                <th>Tipo di bene</th>
                <th>Stato</th>
                <th className="n">Fabbricati</th>
                <th className="n">Superficie</th>
              </tr>
            </thead>
            <tbody>
              {fermi.map((f, i) => (
                <tr key={i}>
                  <td>{leggibile(f.ente)}</td>
                  <td>{f.tipologiaBene}</td>
                  <td>{f.utilizzo}</td>
                  <td className="n">{numero(f.fabbricati)}</td>
                  <td className="n">{mq(f.superficieMq)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {terreni.length > 0 && (
        <section className="section" id="terreni">
          <div className="section-head">
            <h2>Terreni del Comune non utilizzati</h2>
            <p>
              Oltre ai fabbricati, il Comune ha dichiarato <strong>{ettari(totTerreni)}</strong> di terreni non utilizzati e non dati a terzi, cioè circa{" "}
              {numero(Math.round(totTerreni / 1_000_000))} km². Pascoli, boschi e terreni agricoli possono essere dati in affitto o in concessione: per un Comune in
              dissesto sono entrate possibili, oltre che una cura del territorio.
            </p>
          </div>
          <div className="table-wrap" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th>Tipo di bene</th>
                  <th className="n">Beni</th>
                  <th className="n">Superficie</th>
                </tr>
              </thead>
              <tbody>
                {terreni.map((t) => (
                  <tr key={t.tipologiaBene}>
                    <td>{t.tipologiaBene}</td>
                    <td className="n">{numero(t.beni)}</td>
                    <td className="n">{ettari(t.superficieMq)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="note">Domanda per il Comune: c&apos;è un piano per affittare, concedere o valorizzare questi terreni?</p>
        </section>
      )}

      <section className="section">
        <div className="panel">
          <h2>Chi possiede immobili pubblici a {CITTA.nome}</h2>
          <BarList
            label="Beni per ente proprietario"
            items={perEnte.map((e) => ({ id: e.ente, label: leggibile(e.ente), value: e.beni, display: `${numero(e.beni)} beni`, sub: mq(e.mq), alt: isEnteCitta(e.ente) }))}
          />
          <p className="note">Comprende abitazioni, uffici, aree e terreni dichiarati da ciascun ente. Il Comune ha la barra grigio-blu.</p>
        </div>
        <Fonte dataset={patrimonio} />
      </section>
    </div>
  );
}
