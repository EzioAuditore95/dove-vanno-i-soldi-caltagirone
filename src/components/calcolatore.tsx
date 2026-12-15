"use client";

import { useEffect, useId, useState } from "react";
import { BarList } from "@/components/bar-list";
import { TARI_DISPONIBILE, stimaImposte, stimaImu, stimaTari, type TipoImmobile, type TipoReddito } from "@/lib/calcolatore";
import { calcoloDaIndirizzo, indirizzoCalcolo } from "@/lib/calcolo-condiviso";
import { euro } from "@/lib/format";
import { ADDIZIONALE_COMUNALE, ADDIZIONALE_COMUNALE_DESCRIZIONE, ADDIZIONALE_REGIONALE_DESCRIZIONE, ANNO_FISCALE } from "@/lib/regole-fiscali";
import { CITTA } from "@/lib/comune";
import { Spiega } from "@/components/spiega";

type Quota = { id: string; voce: string; quota: number };

const TIPI: [TipoReddito, string][] = [
  ["dipendente", "Dipendente"],
  ["pensionato", "Pensionato"],
  ["autonomo", "Autonomo / altro"],
];

const IMMOBILI: [TipoImmobile, string][] = [
  ["seconda-casa", "Seconda casa o casa affittata"],
  ["comodato", "Casa data in uso gratuito a figli o genitori"],
  ["principale-lusso", "Abitazione principale di lusso (A/1, A/8, A/9)"],
];

const formatoImporto = (n: number) => new Intl.NumberFormat("it-IT", { useGrouping: "always", maximumFractionDigits: 2 }).format(n);

function leggiImporto(s: string): number {
  // Accetta "22.500", "22500", "22 500" e "22500,50".
  const pulito = s.replace(/[\s.€]/g, "").replace(",", ".");
  const n = Number(pulito);
  return Number.isFinite(n) && n > 0 ? Math.min(n, 10_000_000) : 0;
}

export function Calcolatore({ redditoIniziale, quoteComune, annoScontrino }: { redditoIniziale: number; quoteComune: Quota[]; annoScontrino: number }) {
  const id = useId();
  const [testo, setTesto] = useState(formatoImporto(redditoIniziale));
  const [tipo, setTipo] = useState<TipoReddito>("dipendente");
  const [mq, setMq] = useState("");
  const [persone, setPersone] = useState(2);
  const [rendita, setRendita] = useState("");
  const [immobile, setImmobile] = useState<TipoImmobile>("seconda-casa");

  const [copiato, setCopiato] = useState(false);

  // Un link condiviso (/?reddito=…&tipo=…#tu) riempie il calcolatore con i suoi valori.
  useEffect(() => {
    const c = calcoloDaIndirizzo(window.location.search);
    /* eslint-disable react-hooks/set-state-in-effect -- l'indirizzo si legge solo nel browser, dopo il primo disegno */
    if (c.reddito !== undefined) setTesto(formatoImporto(c.reddito));
    if (c.tipo) setTipo(c.tipo);
    if (c.mq !== undefined) setMq(formatoImporto(c.mq));
    if (c.persone !== undefined) setPersone(c.persone);
    if (c.rendita !== undefined) setRendita(formatoImporto(c.rendita));
    if (c.immobile) setImmobile(c.immobile);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const reddito = leggiImporto(testo);
  const s = stimaImposte({ reddito, tipo });
  const tari = stimaTari({ mq: leggiImporto(mq), persone });
  const imu = stimaImu({ rendita: leggiImporto(rendita), tipo: immobile });
  const conCasa = tari.totale > 0 || imu > 0;

  // I totali mostrati sono somme di parti arrotondate: le cifre a schermo tornano sempre.
  const r = Math.round;
  const totaleReddito = r(s.stato) + r(s.regione) + r(s.comune);
  const alComune = r(s.comune) + r(tari.tari) + r(imu);
  // TEFA va alla Città metropolitana, le componenti ARERA a un fondo nazionale: non al Comune.
  const altriEnti = r(tari.tefa) + r(tari.arera);
  const totale = totaleReddito + r(tari.tari) + r(tari.tefa) + r(tari.arera) + r(imu);
  // L'addizionale e l'IMU entrano nel bilancio generale; la TARI paga il servizio rifiuti.
  const generale = s.comune + imu;

  const condividi = async () => {
    const url = `${window.location.origin}/${indirizzoCalcolo({ reddito, tipo, mq: leggiImporto(mq), persone, rendita: leggiImporto(rendita), immobile })}`;
    const testoCondiviso = `Con ${euro(reddito)} di reddito verso ogni anno circa ${euro(totale)}, di cui ${euro(alComune)} al Comune di ${CITTA.nome}. Fai il calcolo anche tu:`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Quanto versi, e a chi?", text: testoCondiviso, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopiato(true);
      setTimeout(() => setCopiato(false), 3000);
    } catch (e) {
      // Chi chiude la finestra di condivisione non ha sbagliato niente.
      if (e instanceof DOMException && e.name === "AbortError") return;
      window.prompt("Copia il link al calcolo:", url);
    }
  };

  return (
    <div className="calc">
      <form className="calc-form" onSubmit={(e) => e.preventDefault()}>
        <div className="field">
          <label htmlFor={`${id}-reddito`}>Il tuo reddito imponibile annuo</label>
          <input
            id={`${id}-reddito`}
            className="input"
            inputMode="decimal"
            autoComplete="off"
            value={testo}
            onChange={(e) => setTesto(e.target.value)}
            aria-describedby={`${id}-hint`}
          />
          <span id={`${id}-hint`} className="hint">
            È il lordo meno i contributi: lo trovi nella Certificazione Unica (<Spiega id="reddito-imponibile">cos&apos;è</Spiega>). Parte dal reddito medio di chi vive a {CITTA.nome}.
          </span>
        </div>
        <fieldset className="field" style={{ border: 0, margin: 0, padding: 0 }}>
          <legend>Che tipo di reddito è?</legend>
          <div className="segmented">
            {TIPI.map(([value, label]) => (
              <label key={value}>
                <input type="radio" name={`${id}-tipo`} value={value} checked={tipo === value} onChange={() => setTipo(value)} />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </form>

      <details className="more casa" open={conCasa || undefined}>
        <summary>{TARI_DISPONIBILE ? "Hai una casa? Aggiungi TARI e IMU" : "Hai un'altra casa? Aggiungi l'IMU"}</summary>
        <div className="calc-form">
          {TARI_DISPONIBILE && (
          <>
          <div className="field">
            <label htmlFor={`${id}-mq`}>Metri quadri della casa in cui vivi</label>
            <input id={`${id}-mq`} className="input" inputMode="decimal" autoComplete="off" placeholder="es. 80" value={mq} onChange={(e) => setMq(e.target.value)} />
            <span className="hint">Superficie calpestabile, per la TARI (rifiuti).</span>
          </div>
          <div className="field">
            <label htmlFor={`${id}-persone`}>Persone in famiglia</label>
            <select id={`${id}-persone`} className="input" value={persone} onChange={(e) => setPersone(Number(e.target.value))}>
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {n === 6 ? "6 o più" : n}
                </option>
              ))}
            </select>
          </div>
          </>
          )}
          <div className="field">
            <label htmlFor={`${id}-rendita`}>Rendita catastale di un&apos;altra casa</label>
            <input id={`${id}-rendita`} className="input" inputMode="decimal" autoComplete="off" placeholder="es. 500" value={rendita} onChange={(e) => setRendita(e.target.value)} />
            <span className="hint">Per l&apos;IMU: la trovi nella visura catastale. La prima casa (non di lusso) non paga.</span>
          </div>
          <div className="field">
            <label htmlFor={`${id}-immobile`}>Che casa è?</label>
            <select id={`${id}-immobile`} className="input" value={immobile} onChange={(e) => setImmobile(e.target.value as TipoImmobile)}>
              {IMMOBILI.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </div>
        </div>
      </details>

      <div className="calc-result" aria-live="polite">
        <p className="calc-total">
          Ogni anno versi, in stima, circa
          <strong className="num">{euro(totale)}</strong>
          {conCasa ? "fra imposte sul reddito e tributi sulla casa, così divisi:" : "di imposte sul reddito, così divise:"}
        </p>
        <BarList
          label="Divisione delle imposte"
          max={Math.max(s.stato, s.regione, alComune, 1)}
          items={[
            { id: "stato", label: "Allo Stato · IRPEF", value: s.stato, display: euro(s.stato), sub: `IRPEF lorda ${euro(s.irpefLorda)} meno ${euro(Math.min(s.detrazioni, s.irpefLorda))} di detrazioni` },
            { id: "regione", label: "Alla Regione Siciliana · addizionale regionale", value: s.regione, display: euro(s.regione), sub: ADDIZIONALE_REGIONALE_DESCRIZIONE },
            {
              id: "comune",
              label: conCasa ? `Al Comune di ${CITTA.nome} · addizionale, TARI e IMU` : `Al Comune di ${CITTA.nome} · addizionale comunale`,
              value: alComune,
              display: euro(alComune),
              alt: true,
              sub: conCasa
                ? `Addizionale ${euro(s.comune)} · TARI ${euro(tari.tari)} · IMU ${euro(imu)}`
                : ADDIZIONALE_COMUNALE_DESCRIZIONE,
            },
            ...(altriEnti > 0
              ? [
                  {
                    id: "tefa",
                    label: "Alla Città metropolitana e al fondo nazionale ARERA",
                    value: altriEnti,
                    display: euro(altriEnti),
                    sub: `TEFA ${euro(tari.tefa)} (5% della TARI) · componenti ARERA ${euro(tari.arera, true)}, nella stessa bolletta`,
                  },
                ]
              : []),
          ]}
        />

        {tari.totale > 0 && (
          <p className="callout">
            La tua bolletta TARI stimata è di <strong>{euro(tari.totale, true)}</strong> l&apos;anno: {euro(tari.tari, true)} di tariffa comunale,{" "}
            {euro(tari.tefa, true)} di TEFA e {euro(tari.arera, true)} di componenti nazionali ARERA. Con la TARI il Comune copre solo il servizio rifiuti.
          </p>
        )}

        {generale > 0 ? (
          <details className="more" open>
            <summary>Segui i tuoi {euro(generale)} al bilancio del Comune</summary>
            <div>
              <p className="note">
                Il Comune mette {imu > 0 ? "addizionale e IMU" : "l'addizionale"} nel bilancio insieme agli altri tributi e può usarli per qualsiasi
                spesa. Se li dividessimo come i pagamenti del Comune nel {annoScontrino}, andrebbero così:
              </p>
              <BarList
                label="I tuoi soldi al Comune, divisi come la spesa comunale"
                items={quoteComune.map((q) => ({ id: q.id, label: q.voce, value: generale * q.quota, display: euro(generale * q.quota), alt: true }))}
              />
            </div>
          </details>
        ) : (
          <p className="callout">
            Con questo reddito non paghi l&apos;addizionale comunale:{" "}
            {ADDIZIONALE_COMUNALE.esenzioneFino > 0 ? `sei sotto la soglia di esenzione di ${euro(ADDIZIONALE_COMUNALE.esenzioneFino)} oppure ` : ""}non devi IRPEF dopo le
            detrazioni.
          </p>
        )}

        {reddito > 0 && (
          <div className="calc-condividi">
            <button type="button" className="tc-pulsante tc-secondario" onClick={condividi}>
              {copiato ? "Link copiato ✓" : "Condividi questo calcolo"}
            </button>
            <span className="note" aria-live="polite">
              Il link contiene i valori che hai scritto, compreso il reddito: chi lo apre vede lo stesso calcolo.
            </span>
          </div>
        )}

        <p className="note">
          Stima indicativa con le regole {ANNO_FISCALE}: <Spiega id="irpef">scaglioni IRPEF, detrazioni</Spiega> per tipo di reddito, aliquote di Regione Siciliana e Comune
          {TARI_DISPONIBILE ? ", tariffe TARI" : ""} e aliquote IMU deliberate.{!TARI_DISPONIBILE && " La TARI non è ancora stimata: le tariffe del Comune non sono pubblicate sul portale delle Finanze."} Non considera familiari a carico, spese detraibili, oneri deducibili, riduzioni TARI (ISEE, compostaggio, disabilità) né
          altri immobili.
          {tipo === "dipendente" && reddito > 0 && reddito <= 20000 &&
            " Se sei un dipendente e guadagni fino a 20.000 €, ricevi anche un bonus in busta paga (dal 4,8% al 7,1% del reddito da lavoro) che qui non togliamo."}{" "}
          <a href="/fonti#calcolatore">Regole e fonti</a>.
        </p>
      </div>
    </div>
  );
}
