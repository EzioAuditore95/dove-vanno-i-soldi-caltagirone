"use client";

import { useId, useMemo, useRef, useState, type PointerEvent } from "react";
import { classe, formatta, legenda, medianaRegione, posizione, soglie, type ComuneMappa, type Confini, type Indicatore } from "@/lib/mappa";
import { numero } from "@/lib/format";

/**
 * Mappa dei Comuni della regione colorata per un indicatore. Un clic o un tocco su
 * un Comune (o il menu a tendina, che serve anche a chi usa la tastiera) lo mette a
 * confronto con la città del sito su tutti gli indicatori.
 */
export function MappaComuni({ indicatori, comuni, confini, citta, regione }: { indicatori: Indicatore[]; comuni: ComuneMappa[]; confini: Confini; citta: string; regione: string }) {
  const id = useId();
  const [scelto, setScelto] = useState(indicatori[0].id);
  const [altro, setAltro] = useState("");
  const [sotto, setSotto] = useState<{ istat: string; x: number; y: number } | null>(null);
  const riquadro = useRef<HTMLDivElement>(null);

  const ind = indicatori.find((i) => i.id === scelto)!;
  const perIstat = useMemo(() => new Map(comuni.map((c) => [c.istat, c])), [comuni]);
  const mia = perIstat.get(citta)!;
  const confronto = altro ? perIstat.get(altro) : undefined;
  const limiti = useMemo(() => soglie(comuni, ind.id), [comuni, ind.id]);
  const voci = useMemo(() => legenda(ind, comuni), [ind, comuni]);
  const pos = ind.unita === "stato" ? null : posizione(comuni, ind.id, mia.valori[ind.id]);
  const indicato = sotto && perIstat.get(sotto.istat);

  const suMossa = (e: PointerEvent<SVGSVGElement>) => {
    const istat = (e.target as Element).getAttribute("data-istat");
    const r = riquadro.current?.getBoundingClientRect();
    if (e.pointerType === "touch" || !istat || !r) return setSotto(null);
    setSotto({ istat, x: Math.min(Math.max(e.clientX - r.left, 90), r.width - 90), y: e.clientY - r.top });
  };
  const scegli = (istat: string | null) => {
    if (istat) setAltro(istat === citta || istat === altro ? "" : istat);
  };

  return (
    <>
      <div className="mappa-comandi">
        <div className="field">
          <label htmlFor={`${id}-ind`}>Cosa mostrare</label>
          <select id={`${id}-ind`} className="input" value={scelto} onChange={(e) => setScelto(e.target.value)}>
            {indicatori.map((i) => (
              <option key={i.id} value={i.id}>
                {i.nome}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor={`${id}-com`}>Confronta {mia.nome} con</label>
          <select id={`${id}-com`} className="input" value={altro} onChange={(e) => setAltro(e.target.value)}>
            <option value="">Scegli un Comune, o toccalo sulla mappa</option>
            {comuni
              .filter((c) => c.istat !== citta)
              .map((c) => (
                <option key={c.istat} value={c.istat}>
                  {c.nome} ({c.provincia})
                </option>
              ))}
          </select>
        </div>
      </div>

      <div className="mappa-griglia">
        <div className="panel">
          <h2 className="mappa-titolo">
            {ind.nome}, {ind.anno}
          </h2>
          <p className="note">{ind.spiegazione}</p>
          <div className="mappa-disegno" ref={riquadro}>
            <svg
              viewBox={`-6 -6 ${confini.larghezza + 12} ${confini.altezza + 12}`}
              role="img"
              aria-label={`Mappa dei Comuni, ${regione}: ${ind.nome}, ${ind.anno}. I valori di ogni Comune si leggono scegliendolo nel menu qui sopra.`}
              onPointerMove={suMossa}
              onPointerLeave={() => setSotto(null)}
              onClick={(e) => scegli((e.target as Element).getAttribute("data-istat"))}
            >
              <defs>
                <pattern id={`${id}-vuoto`} width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <rect className="mappa-vuoto-fondo" width="10" height="10" />
                  <line className="mappa-vuoto-riga" x1="0" y1="0" x2="0" y2="10" />
                </pattern>
              </defs>
              {comuni.map((c) => {
                const k = classe(c.valori[ind.id], ind.unita, limiti);
                return <path key={c.istat} data-istat={c.istat} className={`mappa-comune k${k}`} d={confini.comuni[c.istat]} style={k === 0 ? { fill: `url(#${id}-vuoto)` } : undefined} />;
              })}
              <path className="mappa-province" d={confini.province} />
              {confini.riquadri.map((r) => (
                <rect key={r.x} className="mappa-riquadro" x={r.x} y={r.y} width={r.w} height={r.h} rx={6} />
              ))}
              {indicato && <path className="mappa-indicato" d={confini.comuni[indicato.istat]} />}
              {confronto && <Contorno d={confini.comuni[confronto.istat]} tipo="altro" />}
              <Contorno d={confini.comuni[citta]} tipo="citta" />
            </svg>
            {indicato && sotto && (
              <div className="mappa-tooltip" style={{ left: sotto.x, top: sotto.y }} aria-hidden="true">
                <strong>{formatta(indicato.valori[ind.id], ind.unita)}</strong>
                <span>
                  {indicato.nome} ({indicato.provincia})
                </span>
              </div>
            )}
          </div>
          <ul className="mappa-legenda" aria-label={`Colori della mappa: ${ind.nome}`}>
            {voci.map((v) => (
              <li key={v.classe}>
                <span className={`mappa-campione k${v.classe}`} aria-hidden="true" />
                {v.testo}
                <span className="muted"> · {numero(v.comuni)} Comuni</span>
              </li>
            ))}
            <li>
              <span className="mappa-campione citta" aria-hidden="true" />
              {mia.nome}
            </li>
            {confronto && (
              <li>
                <span className="mappa-campione altro" aria-hidden="true" />
                {confronto.nome}
              </li>
            )}
          </ul>
          {pos && (
            <p className="mappa-posizione">
              {mia.nome}: <strong>{formatta(mia.valori[ind.id], ind.unita)}</strong>. {numero(pos.sopra)} Comuni hanno un valore più alto e {numero(pos.sotto)} più basso, su {numero(pos.totale)} con il
              dato.
            </p>
          )}
          {ind.unita === "stato" && (
            <p className="mappa-posizione">
              {mia.nome}: <strong>{formatta(mia.valori[ind.id], ind.unita)}</strong>.
            </p>
          )}
          <p className="note">Fonte: {ind.ente}. Le linee più scure sono i confini delle province{confini.riquadri.length > 0 && "; le isole più lontane sono disegnate nei riquadri in basso"}.</p>
        </div>

        <div className="table-wrap mappa-tabella" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th scope="col">Indicatore</th>
                <th scope="col" className="n">
                  {mia.nome}
                </th>
                {confronto && (
                  <th scope="col" className="n">
                    {confronto.nome}
                  </th>
                )}
                <th scope="col" className="n">Mediana</th>
              </tr>
            </thead>
            <tbody aria-live="polite">
              <tr>
                <td>Abitanti</td>
                <td className="n">{numero(mia.abitanti)}</td>
                {confronto && <td className="n">{numero(confronto.abitanti)}</td>}
                <td className="n">{numero(Math.round(medianaAbitanti(comuni)))}</td>
              </tr>
              {indicatori.map((i) => (
                <tr key={i.id} className={i.id === ind.id ? "me" : undefined}>
                  <td>
                    {i.nome} <span className="muted">{i.anno}</span>
                  </td>
                  <td className="n">{formatta(mia.valori[i.id], i.unita)}</td>
                  {confronto && <td className="n">{formatta(confronto.valori[i.id], i.unita)}</td>}
                  <td className="n">{i.unita === "stato" ? "—" : formatta(medianaRegione(comuni, i.id), i.unita)}</td>
                </tr>
              ))}
            </tbody>
            <caption>Mediana: metà dei {numero(comuni.length)} Comuni della regione sta sopra e metà sotto.</caption>
          </table>
        </div>
      </div>
    </>
  );
}

const medianaAbitanti = (comuni: ComuneMappa[]) => {
  const v = comuni.map((c) => c.abitanti).sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
};

/** Contorno con un alone, leggibile su qualunque colore di fondo. */
function Contorno({ d, tipo }: { d: string; tipo: "citta" | "altro" }) {
  return (
    <>
      <path className="mappa-alone" d={d} />
      <path className={`mappa-contorno ${tipo}`} d={d} />
    </>
  );
}
