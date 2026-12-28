import type { Metadata } from "next";
import { BarList } from "@/components/bar-list";
import { Fonte } from "@/components/fonte";
import { CITTA, costiDiscarica, differenziata, mediana, pianoRifiuti, rifiuti } from "@/lib/dati";
import { annoInCorso, cumulato, quota } from "@/lib/differenziata";
import { daCentesimi, data, euro, euroMln, nomeMese, numero, percentuale } from "@/lib/format";
import { confrontoDiscarica } from "@/lib/costi-discarica";
import { crescitaPiano } from "@/lib/piano-rifiuti";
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
  const piano = crescitaPiano(pianoRifiuti);
  const discarica = confrontoDiscarica(costiDiscarica);
  const { abituale, sostitutivo } = costiDiscarica.impianti;
  // Dati mensili della società d'ambito: solo se vanno oltre l'ultimo anno di ISPRA.
  const mesi = differenziata && differenziata.anni.at(-1)!.anno > ultimo.anno ? annoInCorso(differenziata) : null;
  const periodo = mesi ? (mesi.finoA === 1 ? `a ${nomeMese(1)}` : `da ${nomeMese(1)} a ${nomeMese(mesi.finoA)}`) : "";
  const mesiDiscarica = costiDiscarica.mesi.map((m) => m.mese);
  const periodoDiscarica = `${nomeMese(mesiDiscarica[0])}-${nomeMese(mesiDiscarica.at(-1)!)}`;
  const tonnellate = (kg: number) => numero(Math.round(kg / 1000));
  const ispraStessoAnno = mesi && rifiuti.anni.find((a) => a.anno === mesi.prima.anno);

  return (
    <div className="wrap">
      <section className="hero">
        <p className="kicker">Rifiuti</p>
        <h1>Quanto differenzia la città e quanto costa il servizio</h1>
        <p className="lead">
          Nel {ultimo.anno} a {CITTA.nome} la <Spiega id="raccolta-differenziata">raccolta differenziata</Spiega> è stata del <strong>{pc(c.differenziataPercentuale)}</strong>
          {(c.differenziataPercentuale ?? 0) >= obiettivo ? ", sopra" : ", sotto"} l&apos;<Spiega id="obiettivo-differenziata">obiettivo di legge</Spiega> del {obiettivo}%. Il servizio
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

      <section className="section" id="obiettivo-di-legge">
        <h2>Cosa chiede la legge: almeno il {obiettivo}%</h2>
        <p style={{ maxWidth: "70ch" }}>
          Il Codice dell&apos;ambiente fissa una quota minima di raccolta differenziata: almeno il {obiettivo}% del peso dei rifiuti urbani,
          da raggiungere entro il 31 dicembre 2012. Da allora è il minimo da rispettare ogni anno.
          {c.differenziataPercentuale !== null && (
            <>
              {" "}
              Nel {ultimo.anno} {CITTA.nome} era al <strong>{pc(c.differenziataPercentuale)}</strong>, {c.differenziataPercentuale >= obiettivo ? "sopra" : "sotto"} il minimo.
            </>
          )}
        </p>
        <div className="grid-3">
          <div className="panel">
            <h3>Chi resta sotto</h3>
            <p>Il Comune paga il 20% in più sul tributo regionale per i rifiuti portati in discarica, salvo alcune eccezioni.</p>
          </div>
          <div className="panel">
            <h3>Chi lo supera</h3>
            <p>Lo stesso tributo si riduce: del 30% se il Comune è sopra di meno di 10 punti, fino al 70% da 25 punti in su.</p>
          </div>
          <div className="panel">
            <h3>Quale anno conta</h3>
            <p>
              Quello prima: la percentuale del {ultimo.anno} vale per il tributo del {ultimo.anno + 1}, quella del {ultimo.anno + 1} per il{" "}
              {ultimo.anno + 2}.
            </p>
          </div>
        </div>
        <p className="note">
          <strong>Da chiedere al Comune:</strong> nel {costiDiscarica.anno} il tributo è di {euro(daCentesimi(abituale.tributoCentesimi), true)} a tonnellata (<a href="#costo-discarica">vedi i costi</a>): con quale sconto o aumento?
        </p>
        <p className="note">
          Il tributo è solo una parte del costo del servizio: la TARI non cambia in automatico della stessa percentuale. Queste sono le
          regole nazionali: non abbiamo verificato quale sconto o aumento sia stato applicato al Comune.
        </p>
        <div className="source">
          <p>
            <strong>Fonte:</strong>{" "}
            <a href="https://www.brocardi.it/codice-dell-ambiente/parte-quarta/titolo-i/capo-iii/art205.html">
              articolo 205 del decreto legislativo 152/2006
            </a>{" "}
            (testo su Brocardi.it), commi 1, 3, 3-bis, 3-ter e 3-septies · letto il {data("2026-12-28")}
          </p>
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
          {mesi.ultimo.anno === costiDiscarica.anno && mesi.finoA < costiDiscarica.datoRegione.finoAlMese && (
            <p className="note">
              La Regione, in un <a href={costiDiscarica.datoRegione.url}>{costiDiscarica.datoRegione.nome}</a>, indica il {percentuale(costiDiscarica.datoRegione.percentuale, 2)}. Non
              dice fino a quale mese: dalle tonnellate sembra fino a {nomeMese(costiDiscarica.datoRegione.finoAlMese)}.
            </p>
          )}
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

      <section className="section" id="costo-discarica">
        <h2>Quanto costa portare i rifiuti in discarica</h2>
        <p style={{ maxWidth: "70ch" }}>
          I rifiuti non differenziati vanno di norma all&apos;impianto di {abituale.nome}, che costa {euro(daCentesimi(abituale.centesimiTonnellata), true)} a
          tonnellata. Quando quell&apos;impianto non li ha potuti ricevere sono andati a {sostitutivo.nome}, a{" "}
          {euro(daCentesimi(sostitutivo.centesimiTonnellata), true)}: il {pc(discarica.rincaroPercentuale)} in più, IVA esclusa.
        </p>
        <p style={{ maxWidth: "70ch" }}>{costiDiscarica.motivo}</p>
        <div className="grid-3">
          <div className="panel figure">
            <span className="label">Pagato in tutto {costiDiscarica.anno}, {periodoDiscarica}</span>
            <span className="value">{euro(discarica.totaleCentesimi / 100)}</span>
            <span className="exact">IVA inclusa, per {numero(Math.round(discarica.tonnellate))} tonnellate</span>
          </div>
          <div className="panel figure">
            <span className="label">Pagato a {sostitutivo.nome}</span>
            <span className="value">{euro(discarica.sostitutivoCentesimi / 100)}</span>
            <span className="exact">IVA inclusa, per {numero(Math.round(discarica.sostitutivoTonnellate))} tonnellate</span>
          </div>
          <div className="panel figure">
            <span className="label">Spesa in più rispetto a {abituale.nome}</span>
            <span className="value">circa {euro(Math.round(discarica.extraCentesimi / 100000) * 1000)}</span>
            <span className="exact">IVA inclusa, a parità di tonnellate (nostro calcolo)</span>
          </div>
        </div>
        <div className="table-wrap" tabIndex={0} style={{ marginTop: "1rem" }}>
          <table>
            <thead>
              <tr>
                <th>Mese</th>
                <th className="n">{abituale.nome}, tonnellate</th>
                <th className="n">{abituale.nome}, euro</th>
                <th className="n">{sostitutivo.nome}, tonnellate</th>
                <th className="n">{sostitutivo.nome}, euro</th>
                <th>Atti</th>
              </tr>
            </thead>
            <tbody>
              {discarica.mesi.map((m) => (
                <tr key={m.mese}>
                  <td>{nomeMese(m.mese)}</td>
                  <td className="n">{numero(Math.round(m.abituale.tonnellate))}</td>
                  <td className="n">{euro(m.abituale.centesimi / 100)}</td>
                  <td className="n">{m.sostitutivo ? numero(Math.round(m.sostitutivo.tonnellate)) : "–"}</td>
                  <td className="n">{m.sostitutivo ? euro(m.sostitutivo.centesimi / 100) : "–"}</td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    {[...m.abituale.atti, ...(m.sostitutivo?.atti ?? [])].map((a, i) => (
                      <span key={a.url}>
                        {i > 0 && ", "}
                        <a href={a.url} title={`${a.nome} del ${data(a.data)}`}>
                          {a.nome.replace("Determina ", "n. ")}
                        </a>
                      </span>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
            <caption>Fatture pagate dal Comune, IVA inclusa. Le tonnellate sono calcolate da noi.</caption>
          </table>
        </div>
        <p className="note">
          {costiDiscarica.contributo.testo} <a href={costiDiscarica.contributo.url}>{costiDiscarica.contributo.nome}</a>
        </p>
        <p className="note">
          <strong>Da chiedere al Comune:</strong> chi paga la spesa in più, entrerà nella TARI, ed è stato chiesto un contributo alla Regione?
        </p>
        <div className="source">
          <p>
            <strong>Fonte:</strong> determine dei dirigenti in Amministrazione trasparente. Tariffe:{" "}
            <a href={abituale.atto.url}>{abituale.atto.nome}</a> del {data(abituale.atto.data)} ({abituale.nome}, {abituale.gestore}: {abituale.dettaglio}) e{" "}
            <a href={sostitutivo.atto.url}>{sostitutivo.atto.nome}</a> del {data(sostitutivo.atto.data)} ({sostitutivo.nome}, {sostitutivo.gestore}:{" "}
            {sostitutivo.dettaglio}) · letti a mano il {data(costiDiscarica.verificatoIl)}
          </p>
          <ul>
            {costiDiscarica.note.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="section" id="premi-regione">
        <h2>I premi della Regione per la differenziata</h2>
        <p style={{ maxWidth: "70ch" }}>
          La Regione divide dei fondi tra i Comuni che superano una soglia di raccolta differenziata. La soglia è cambiata più volte: superare il{" "}
          {obiettivo}% non è sempre bastato.
        </p>
        <div className="table-wrap" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th>Anno della raccolta</th>
                <th className="n">Differenziata</th>
                <th className="n">Soglia del premio</th>
                <th>Premio</th>
                <th>Fonte</th>
              </tr>
            </thead>
            <tbody>
              {costiDiscarica.premi.map((p) => (
                <tr key={p.anno}>
                  <td>{p.anno}</td>
                  <td className="n">{percentuale(p.percentuale, 2)}</td>
                  <td className="n">{p.soglia === null ? "–" : `${p.soglia}%`}</td>
                  <td>{p.esito === "si" ? <strong>{euro(daCentesimi(p.centesimi))}</strong> : p.esito === "no" ? "Non ottenuto" : "Non trovato"}</td>
                  <td>{p.fonte ? <a href={p.fonte.url}>{p.fonte.nome}</a> : "–"}</td>
                </tr>
              ))}
            </tbody>
            <caption>{costiDiscarica.notaPremi}</caption>
          </table>
        </div>
        <p className="note">
          <strong>Da chiedere al Comune:</strong> per gli anni senza un decreto, il premio è stato chiesto o ricevuto, e come sono stati usati i soldi
          già incassati?
        </p>
        <div className="source">
          <p>
            <strong>Fonte:</strong> decreti della Regione e atti indicati nella tabella; percentuali di ISPRA, tranne il 2020 (Kalat Ambiente) · letti a
            mano il {data(costiDiscarica.verificatoIl)}
          </p>
        </div>
      </section>

      <section className="section" id="piano-costi">
        <h2>Il piano dei costi: {euroMln(piano.euro)} nel {pianoRifiuti.annoPiano}</h2>
        <p style={{ maxWidth: "70ch" }}>
          Il piano economico finanziario (PEF) dei rifiuti, approvato dal Consiglio comunale, stabilisce i costi che la{" "}
          <Spiega id="tari">TARI</Spiega> deve coprire per intero. Per il {pianoRifiuti.annoPiano} sono <strong>{euro(piano.euro)}</strong>, contro{" "}
          {euro(piano.primaEuro)} del {pianoRifiuti.annoPiano - 1}: il {pc(piano.percentuale)} in più.
        </p>
        <p style={{ maxWidth: "70ch" }}>
          {euro(pianoRifiuti.accantonamentoEuro)} sono messi da parte per la TARI che potrebbe non essere pagata (fondo crediti di dubbia
          esigibilità). Senza questa somma l&apos;aumento sarebbe del {pc(piano.senzaAccantonamento)}. L&apos;autorità nazionale, ARERA, fissa
          un limite alla crescita annuale, qui del {pc(pianoRifiuti.limiteCrescitaPercentuale)}: il piano chiede di superarlo proprio per
          l&apos;accantonamento.
        </p>
        <div className="panel">
          <BarList
            label="Costi del servizio rifiuti previsti dal piano, anno per anno"
            items={pianoRifiuti.anni.map((a) => ({
              id: String(a.anno),
              label: a.anno > pianoRifiuti.annoPiano ? `${a.anno} (previsione)` : String(a.anno),
              value: a.euro,
              display: euro(a.euro),
              alt: a.anno !== pianoRifiuti.annoPiano,
            }))}
          />
        </div>
        <p className="note">
          <strong>Da chiedere al Comune:</strong> quanta TARI non viene pagata ogni anno, e che cosa si fa per recuperarla?
        </p>
        <p className="note">{pianoRifiuti.nota}</p>
        <div className="source">
          <p>
            <strong>Fonte:</strong> <a href={pianoRifiuti.delibera.url}>{pianoRifiuti.delibera.nome}</a> del {data(pianoRifiuti.delibera.data)} e{" "}
            <a href={pianoRifiuti.relazione.url}>{pianoRifiuti.relazione.nome}</a>, dal portale del Dipartimento delle Finanze · letti a mano
            il {data(pianoRifiuti.verificatoIl)}
          </p>
        </div>
      </section>
    </div>
  );
}
