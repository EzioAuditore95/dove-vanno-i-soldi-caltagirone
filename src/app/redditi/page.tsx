import type { Metadata } from "next";
import { BarList } from "@/components/bar-list";
import { Fonte } from "@/components/fonte";
import { FASCE_REDDITO, FONTI_REDDITO, irpef, redditoMedio } from "@/lib/dati";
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
    </div>
  );
}
