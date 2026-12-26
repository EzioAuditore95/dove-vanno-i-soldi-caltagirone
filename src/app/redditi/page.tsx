import type { Metadata } from "next";
import { BarList } from "@/components/bar-list";
import { Fonte } from "@/components/fonte";
import { LineChart } from "@/components/line-chart";
import { fasceEta } from "@/lib/eta";
import { eta, FASCE_REDDITO, FONTI_REDDITO, irpef, redditoMedio } from "@/lib/dati";
import { euro, euroCompatto, numero, percentuale } from "@/lib/format";
import { CITTA } from "@/lib/comune";
import { Spiega } from "@/components/spiega";

export const metadata: Metadata = {
  title: `Redditi ${CITTA.deiAbitanti}`,
  description: `Quanto dichiarano e quanta IRPEF pagano i contribuenti di ${CITTA.nome}, confrontati con ${CITTA.regione} e Italia.`,
};

export default function RedditiPage() {
  const c = irpef.citta;
  const m = c.misure;
  const medio = redditoMedio(c);
  const regione = redditoMedio(irpef.regione);
  const italia = redditoMedio(irpef.italia);
  const totaleFasce = FASCE_REDDITO.reduce((a, [k]) => a + m[k].frequenza, 0);
  const sotto15 = (m.comprehensiveIncome0To10000.frequenza + m.comprehensiveIncome10000To15000.frequenza + m.nonPositiveComprehensiveIncome.frequenza) / totaleFasce;

  return (
    <div className="wrap">
      <section className="hero">
        <p className="kicker">I cittadini</p>
        <h1>Quanto dichiarano {CITTA.iAbitanti}</h1>
        <p className="lead">
          Nel {irpef.annoImposta} a {CITTA.nome} {numero(c.contribuenti)} <Spiega id="redditi-dichiarati">contribuenti</Spiega> hanno dichiarato in media{" "}
          <strong>{euro(medio)}</strong> di reddito, contro {euro(regione)} in {CITTA.regione} e {euro(italia)} in Italia. Più di{" "}
          {percentuale(Math.floor(sotto15 * 100))} dichiara meno di 15.000 € l&apos;anno.
        </p>
      </section>

      <div className="grid-3">
        <div className="panel figure">
          <span className="label"><Spiega id="redditi-dichiarati">IRPEF netta</Spiega> dichiarata (allo Stato)</span>
          <span className="value">{euroCompatto(m.netTaxDeclared.centesimi / 100)}</span>
          <span className="exact">da {numero(m.netTaxDeclared.frequenza)} contribuenti</span>
        </div>
        <div className="panel figure">
          <span className="label"><Spiega id="addizionali">Addizionale regionale</Spiega> dovuta</span>
          <span className="value">{euroCompatto(m.regionalSurtaxDue.centesimi / 100)}</span>
          <span className="exact">alla Regione Siciliana</span>
        </div>
        <div className="panel figure">
          <span className="label"><Spiega id="addizionali">Addizionale comunale</Spiega> dovuta</span>
          <span className="value">{euroCompatto(m.municipalSurtaxDue.centesimi / 100)}</span>
          <span className="exact">al Comune di {CITTA.nome}</span>
        </div>
      </div>

      <section className="section grid-2">
        <div className="panel">
          <h2>Reddito medio a confronto</h2>
          <BarList
            label="Reddito medio dichiarato"
            items={[
              { id: "cmare", label: CITTA.nome, value: medio, display: euro(medio), alt: true },
              { id: "regione", label: CITTA.regione, value: regione, display: euro(regione) },
              { id: "italia", label: "Italia", value: italia, display: euro(italia) },
            ]}
          />
          <p className="note">Reddito complessivo medio di chi lo dichiara, in euro all&apos;anno, prima delle imposte.</p>
        </div>
        <div className="panel">
          <h2>Quanti contribuenti per fascia</h2>
          <BarList
            label="Contribuenti per fascia di reddito"
            items={FASCE_REDDITO.map(([k, label]) => ({ id: k, label, value: m[k].frequenza, display: `${numero(m[k].frequenza)} · ${percentuale((m[k].frequenza / totaleFasce) * 100, 1)}` }))}
          />
        </div>
      </section>

      <section className="section">
        <div className="panel">
          <h2>Da dove viene il reddito</h2>
          <BarList
            label="Reddito dichiarato per tipo"
            items={FONTI_REDDITO.map(([k, label]) => ({
              id: k,
              label,
              value: Math.max(0, m[k].centesimi / 100),
              display: euroCompatto(m[k].centesimi / 100),
              sub: `${numero(m[k].frequenza)} dichiarazioni`,
            }))}
          />
        </div>
        <Fonte dataset={irpef} />
      </section>

      <Eta />
    </div>
  );
}

/** L'età di chi vive in città: spiega una parte dei bisogni e della spesa. */
function Eta() {
  const i = eta.anni.length - 1;
  const oggi = fasceEta(eta.citta, i);
  const allora = fasceEta(eta.citta, 0);
  const primo = eta.anni[0];
  const ultimo = eta.anni[i];
  const enti = [eta.citta, ...eta.confronto].sort((a, b) => b.vecchiaia[i] - a.vecchiaia[i]);
  return (
    <section className="section" id="eta">
      <div className="section-head">
        <h2>L&apos;età della popolazione</h2>
        <p>
          Alla fine del {ultimo} a {CITTA.nome} c&apos;erano <strong>{numero(Math.round(eta.citta.vecchiaia[i]))} persone di 65 anni e più ogni 100 ragazzi</strong> fino a 14 anni. Nel {primo} erano{" "}
          {numero(Math.round(eta.citta.vecchiaia[0]))}. È l&apos;<Spiega id="indice-vecchiaia">indice di vecchiaia</Spiega>: aiuta a capire di quali servizi c&apos;è più bisogno.
        </p>
      </div>
      <div className="grid-2">
        <div className="panel">
          <p className="panel-title">Anziani ogni 100 ragazzi, {primo}-{ultimo}</p>
          <LineChart
            label={`Indice di vecchiaia a ${CITTA.nome} dal ${primo} al ${ultimo}`}
            punti={eta.anni.map((a, k) => ({ x: a, y: eta.citta.vecchiaia[k], display: `${numero(Math.round(eta.citta.vecchiaia[k]))} ogni 100` }))}
          />
          <p className="panel-title" style={{ marginTop: 28 }}>Ogni 100 abitanti, {ultimo}</p>
          <BarList
            label={`Abitanti per fascia di età, ${ultimo}`}
            max={100}
            items={(
              [
                ["ragazzi", "Fino a 14 anni"],
                ["adulti", "Da 15 a 64 anni"],
                ["anziani", "65 anni e più"],
              ] as const
            ).map(([k, nome]) => ({ id: k, label: nome, value: oggi[k], display: numero(Math.round(oggi[k])), sub: `nel ${primo}: ${numero(Math.round(allora[k]))}` }))}
          />
        </div>
        <div className="panel">
          <p className="panel-title">Il confronto, {ultimo}</p>
          <BarList
            label={`Indice di vecchiaia nei Comuni di confronto, ${ultimo}`}
            items={[
              ...enti.map((e) => ({
                id: e.istat,
                label: e.istat === CITTA.istat ? <strong>{e.nome}</strong> : e.nome,
                value: e.vecchiaia[i],
                display: numero(Math.round(e.vecchiaia[i])),
                alt: e.istat !== CITTA.istat,
              })),
              { id: "regione", label: `Comune mediano, ${CITTA.regione}`, value: eta.regione.vecchiaia[i], display: numero(Math.round(eta.regione.vecchiaia[i])), alt: true },
              { id: "italia", label: "Comune mediano, Italia", value: eta.italia.vecchiaia[i], display: numero(Math.round(eta.italia.vecchiaia[i])), alt: true },
            ]}
          />
        </div>
      </div>
      <Fonte dataset={eta} />
    </section>
  );
}
