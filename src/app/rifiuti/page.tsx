import type { Metadata } from "next";
import { BarList } from "@/components/bar-list";
import { Fonte } from "@/components/fonte";
import { CITTA, differenziata, mediana, rifiuti } from "@/lib/dati";
import { annoInCorso, cumulato, quota } from "@/lib/differenziata";
import { euro, nomeMese, numero, percentuale } from "@/lib/format";
import { Spiega } from "@/components/spiega";

const pc = (n: number | null) => (n === null ? numero(null) : percentuale(n, 1));

export const metadata: Metadata = {
  title: "Rifiuti",
  description: `Raccolta differenziata, rifiuti prodotti e costo del servizio per abitante a ${CITTA.nome}, a confronto con i Comuni simili (dati ISPRA), e la differenziata mese per mese.`,
};

export default function RifiutiPage() {
  const ultimo = rifiuti.anni.at(-1)!;
  const c = ultimo.citta;
  const tutti = [c, ...ultimo.confronto];
  const obiettivo = rifiuti.obiettivoDifferenziata;
  const conCosto = ultimo.confronto.filter((e) => e.costoAbitante !== null);
  const medCosto = mediana(conCosto.map((e) => e.costoAbitante!));
  const medKg = mediana(ultimo.confronto.map((e) => e.kgAbitante ?? 0));
  const medRd = mediana(ultimo.confronto.map((e) => e.differenziataPercentuale ?? 0));
  const nome = (e: { nome: string }) => (e.nome === c.nome ? <strong>{e.nome}</strong> : e.nome);
  const voci = Object.entries(rifiuti.vociCosto);
  // Dati mensili della società d'ambito: solo se vanno oltre l'ultimo anno di ISPRA.
  const mesi = differenziata && differenziata.anni.at(-1)!.anno > ultimo.anno ? annoInCorso(differenziata) : null;
  const periodo = mesi ? (mesi.finoA === 1 ? `a ${nomeMese(1)}` : `da ${nomeMese(1)} a ${nomeMese(mesi.finoA)}`) : "";
  const tonnellate = (kg: number) => numero(Math.round(kg / 1000));
  const ispraStessoAnno = mesi && rifiuti.anni.find((a) => a.anno === mesi.prima.anno);

  return (
    <div className="wrap">
      <section className="hero">
        <p className="kicker">Rifiuti</p>
        <h1>Quanto differenzia la città e quanto costa il servizio</h1>
        <p className="lead">
          Nel {ultimo.anno} a {CITTA.nome} la <Spiega id="raccolta-differenziata">raccolta differenziata</Spiega> è stata del <strong>{pc(c.differenziataPercentuale)}</strong>
          {(c.differenziataPercentuale ?? 0) >= obiettivo ? ", sopra" : ", sotto"} l&apos;obiettivo di legge del {obiettivo}%. Il servizio
          è costato {euro(c.costoAbitante)} per abitante: è la cifra che famiglie e imprese pagano, divisa tra loro, con la <Spiega id="tari">TARI</Spiega>.
          {mesi && (
            <>
              {" "}
              Nel {mesi.ultimo.anno}, {periodo}, la differenziata è al <a href="#mese-per-mese">{pc(quota(mesi.citta))}</a> (dati provvisori).
            </>
          )}
        </p>
      </section>

      <div className="grid-3">
        <div className="panel figure">
          <span className="label">Raccolta differenziata {ultimo.anno}</span>
          <span className="value">{pc(c.differenziataPercentuale)}</span>
          <span className="exact"><Spiega id="mediana">mediana</Spiega> dei Comuni simili {pc(medRd)} · obiettivo {obiettivo}%</span>
        </div>
        <div className="panel figure">
          <span className="label">Rifiuti prodotti {ultimo.anno}</span>
          <span className="value">{numero(c.kgAbitante)} kg</span>
          <span className="exact">
            per abitante · {numero(Math.round(c.totaleTonnellate))} tonnellate in tutto · mediana {numero(medKg)} kg
          </span>
        </div>
        <div className="panel figure">
          <span className="label">Costo del servizio {ultimo.anno}</span>
          <span className="value">{euro(c.costoAbitante)}</span>
          <span className="exact">
            per abitante · mediana di {conCosto.length} Comuni simili {euro(medCosto)}
          </span>
        </div>
      </div>

      <section className="section grid-2">
        <div className="panel">
          <h2>Raccolta differenziata, {ultimo.anno}</h2>
          <p className="note">La tacca segna l&apos;obiettivo di legge del {obiettivo}%.</p>
          <BarList
            label={`Raccolta differenziata nel ${ultimo.anno}, ${CITTA.nome} e Comuni di confronto`}
            max={100}
            items={[...tutti]
              .sort((a, b) => (b.differenziataPercentuale ?? 0) - (a.differenziataPercentuale ?? 0))
              .map((e) => ({
                id: e.istat,
                label: nome(e),
                value: e.differenziataPercentuale ?? 0,
                display: pc(e.differenziataPercentuale),
                sub: `${numero(e.kgAbitante)} kg di rifiuti per abitante`,
                ref: obiettivo,
                alt: e.nome !== c.nome,
              }))}
          />
        </div>
        <div className="panel">
          <h2>Costo per abitante, {ultimo.anno}</h2>
          <p className="note">Solo i Comuni che hanno dichiarato i <Spiega id="costo-rifiuti">costi</Spiega> a ISPRA per quell&apos;anno.</p>
          <BarList
            label={`Costo del servizio rifiuti per abitante nel ${ultimo.anno}`}
            items={tutti
              .filter((e) => e.costoAbitante !== null)
              .sort((a, b) => a.costoAbitante! - b.costoAbitante!)
              .map((e) => ({ id: e.istat, label: nome(e), value: e.costoAbitante!, display: euro(e.costoAbitante), alt: e.nome !== c.nome }))}
          />
        </div>
      </section>

      {mesi && differenziata && (
        <section className="section" id="mese-per-mese">
          <h2>La differenziata nel {mesi.ultimo.anno}, mese per mese</h2>
          <p className="note">
            ISPRA pubblica i dati di un anno solo alla fine dell&apos;anno dopo. Per il {mesi.ultimo.anno} usiamo quelli provvisori della
            società che organizza il servizio nella zona ({differenziata.fonte.ente}).
            {ispraStessoAnno && (
              <>
                {" "}
                Per il {mesi.prima.anno} questa fonte dà {pc(quota(cumulato(mesi.prima, 12)))}, ISPRA {pc(ispraStessoAnno.citta.differenziataPercentuale)}.
              </>
            )}
          </p>
          <div className="grid-3">
            <div className="panel figure">
              <span className="label">Differenziata {mesi.ultimo.anno}, {periodo}</span>
              <span className="value">{pc(quota(mesi.citta))}</span>
              <span className="exact">
                stessi mesi del {mesi.prima.anno}: {pc(quota(mesi.cittaPrima))} · obiettivo di legge {obiettivo}%
              </span>
            </div>
            <div className="panel figure">
              <span className="label">Rifiuti raccolti {mesi.ultimo.anno}, {periodo}</span>
              <span className="value">{tonnellate(mesi.citta.totaleKg)} t</span>
              <span className="exact">
                stessi mesi del {mesi.prima.anno}: {tonnellate(mesi.cittaPrima.totaleKg)} tonnellate
              </span>
            </div>
            <div className="panel figure">
              <span className="label">Tutta la zona {mesi.ultimo.anno}, {periodo}</span>
              <span className="value">{pc(quota(mesi.zona))}</span>
              <span className="exact">{differenziata.comuniZona} Comuni, {CITTA.nome} compresa</span>
            </div>
          </div>
          <div className="panel" style={{ marginTop: "1rem" }}>
            <p className="note">La tacca segna l&apos;obiettivo di legge del {obiettivo}%, che vale sull&apos;anno intero e non sul singolo mese.</p>
            <BarList
              label={`Raccolta differenziata a ${CITTA.nome} nel ${mesi.ultimo.anno}, mese per mese`}
              max={100}
              items={mesi.ultimo.mesi.map((m) => {
                const prima = mesi.prima.mesi.find((x) => x.mese === m.mese);
                return {
                  id: String(m.mese),
                  label: `${nomeMese(m.mese)} ${mesi.ultimo.anno}`,
                  value: quota(m.citta),
                  display: pc(quota(m.citta)),
                  sub: `${tonnellate(m.citta.totaleKg)} tonnellate di rifiuti${prima ? ` · ${nomeMese(m.mese)} ${mesi.prima.anno}: ${pc(quota(prima.citta))} su ${tonnellate(prima.citta.totaleKg)}` : ""}`,
                  ref: obiettivo,
                };
              })}
            />
          </div>
          <Fonte dataset={differenziata} />
        </section>
      )}

      <section className="section">
        <h2>Dove vanno i soldi del servizio</h2>
        <p className="note">Le voci del <Spiega id="costo-rifiuti">costo del servizio</Spiega> dichiarate a ISPRA.</p>
        <div className="table-wrap" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th>Voce (euro per abitante)</th>
                {rifiuti.anni.map((a) => (
                  <th key={a.anno} className="n">
                    {a.anno}
                  </th>
                ))}
                <th className="n">Comuni simili {ultimo.anno}</th>
              </tr>
            </thead>
            <tbody>
              {voci.map(([k, label]) => (
                <tr key={k}>
                  <td>{label}</td>
                  {rifiuti.anni.map((a) => (
                    <td key={a.anno} className="n">
                      {euro(a.citta.costi?.[k] ?? null, true)}
                    </td>
                  ))}
                  <td className="n">{euro(mediana(conCosto.map((e) => e.costi?.[k] ?? 0)), true)}</td>
                </tr>
              ))}
              <tr>
                <td>
                  <strong>Totale</strong>
                </td>
                {rifiuti.anni.map((a) => (
                  <td key={a.anno} className="n">
                    <strong>{euro(a.citta.costoAbitante, true)}</strong>
                  </td>
                ))}
                <td className="n">{euro(medCosto, true)}</td>
              </tr>
              <tr>
                <td>Raccolta differenziata</td>
                {rifiuti.anni.map((a) => (
                  <td key={a.anno} className="n">
                    {pc(a.citta.differenziataPercentuale)}
                  </td>
                ))}
                <td className="n">{pc(medRd)}</td>
              </tr>
            </tbody>
            <caption>
              Comuni simili: mediana di {conCosto.map((e) => e.nome).join(", ")}. Una voce vuota vuol dire che il Comune non l&apos;ha
              dichiarata separatamente.
            </caption>
          </table>
        </div>
        <Fonte dataset={rifiuti} />
      </section>
    </div>
  );
}
