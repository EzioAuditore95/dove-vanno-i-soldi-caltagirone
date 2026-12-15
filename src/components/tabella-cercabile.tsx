"use client";

import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { euro, numero } from "@/lib/format";
import { filtraRighe, indirizzoDaStato, opzioniFiltro, statoDaIndirizzo, testoRiga, type Ordine, type Riga, type StatoTabella } from "@/lib/tabella";

export type Colonna = { titolo: ReactNode; /** Testo del titolo per i lettori di schermo e i pulsanti di ordinamento. */ nome: string; numerica?: boolean; larghezza?: number; /** Sul telefono è il titolo della scheda (senza: la prima colonna). */ principale?: boolean };
export type Filtro = { chiave: string; titolo: string; tutti: string };
/** Per le tabelle molto lunghe: la pagina passa solo le prime righe, il resto si scarica da `url` dopo l'apertura. */
export type Tutte = { url: string; n: number; somma: number; opzioni: Record<string, { valore: string; n: number }[]> };

const PASSO = 25;

/**
 * Tabella con ricerca, filtri a tendina, ordinamento per colonna e righe a pagine
 * di 25. Le righe arrivano già formattate dalla pagina (vedi lib/tabella.ts).
 * Ricerca, filtri e ordine finiscono nell'indirizzo, così si possono condividere.
 * Sul telefono le righe diventano schede (ogni cella con il nome della sua colonna),
 * i filtri stanno dietro il pulsante "Filtri e ordine" e l'ordine si sceglie da un menu.
 * Con `tutte` la pagina contiene solo le prime righe: le altre si scaricano subito
 * dopo l'apertura, così la pagina resta leggera.
 */
export function TabellaCercabile({
  colonne,
  righe,
  tutte,
  filtri = [],
  ordine: ordinePredefinito = null,
  nomeRighe,
  nessuna,
  etichettaImporto,
  segnaposto,
}: {
  colonne: Colonna[];
  righe: Riga[];
  tutte?: Tutte;
  filtri?: Filtro[];
  ordine?: Ordine | null;
  /** Singolare e plurale: ["progetto", "progetti"]. */
  nomeRighe: [string, string];
  /** Frase quando la ricerca non trova niente: "Nessun progetto trovato." */
  nessuna: string;
  /** Cosa somma il riepilogo: "attribuiti alla città". Senza, il riepilogo non mostra la somma. */
  etichettaImporto?: string;
  segnaposto: string;
}) {
  const id = useId();
  const vuoto: StatoTabella = { q: "", filtri: {}, ordine: ordinePredefinito };
  const [stato, setStato] = useState<StatoTabella>(vuoto);
  const [mostrate, setMostrate] = useState(PASSO);
  const letto = useRef(false);
  const [scaricate, setScaricate] = useState<Riga[] | null>(null);
  const [errore, setErrore] = useState(false);
  const [filtriAperti, setFiltriAperti] = useState(false);

  // Tabelle lunghe: scarica tutte le righe appena la pagina è aperta.
  useEffect(() => {
    if (!tutte) return;
    let annullato = false;
    fetch(tutte.url)
      .then((r) => (r.ok ? (r.json() as Promise<Riga[]>) : Promise.reject(new Error(String(r.status)))))
      .then((r) => !annullato && setScaricate(r))
      .catch(() => !annullato && setErrore(true));
    return () => {
      annullato = true;
    };
  }, [tutte]);

  /** Tutte le righe, se le abbiamo; altrimenti solo quelle arrivate con la pagina. */
  const complete = !tutte || scaricate !== null;
  const base = scaricate ?? righe;
  const testi = useMemo(() => base.map(testoRiga), [base]);
  const trovate = useMemo(() => filtraRighe(base, stato, testi), [base, stato, testi]);
  const opzioni = useMemo(
    () => tutte?.opzioni ?? Object.fromEntries(filtri.map((f) => [f.chiave, opzioniFiltro(righe, f.chiave)])),
    [tutte, filtri, righe],
  );
  const totale = complete ? base.length : tutte!.n;
  const somma = complete ? trovate.reduce((s, r) => s + (r.importo ?? 0), 0) : tutte!.somma;

  // All'apertura legge ricerca, filtri e ordine dall'indirizzo; poi ve li riscrive.
  useEffect(() => {
    if (!letto.current) {
      letto.current = true;
      const daUrl = statoDaIndirizzo(window.location.search, filtri.map((f) => f.chiave));
      // eslint-disable-next-line react-hooks/set-state-in-effect -- l'indirizzo si legge solo nel browser, dopo il primo disegno
      if (Object.keys(daUrl).length) setStato((s) => ({ ...s, ...daUrl }));
      return;
    }
    const q = indirizzoDaStato(stato, ordinePredefinito);
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${q}${window.location.hash}`);
  }, [stato, filtri, ordinePredefinito]);

  const aggiorna = (s: Partial<StatoTabella>) => {
    setStato((v) => ({ ...v, ...s }));
    setMostrate(PASSO);
  };
  const ordina = (col: number) => {
    const o = stato.ordine;
    const dir: 1 | -1 = o?.col === col ? (o.dir === 1 ? -1 : 1) : colonne[col].numerica ? -1 : 1;
    aggiorna({ ordine: { col, dir } });
  };
  const filtrato = stato.q.trim() !== "" || Object.values(stato.filtri).some(Boolean);
  const filtriAttivi = Object.values(stato.filtri).filter(Boolean).length;
  const principale = Math.max(0, colonne.findIndex((c) => c.principale));
  const valoreOrdine = stato.ordine ? `${stato.ordine.col}-${stato.ordine.dir === 1 ? "asc" : "desc"}` : "";
  // Finché mancano righe, una ricerca sulle sole prime righe sarebbe fuorviante: non si mostra niente.
  const visibili = complete || !filtrato ? trovate.slice(0, mostrate) : [];
  const [uno, tanti] = nomeRighe;

  return (
    <div className="tabella-cercabile">
      <div className="tc-strumenti" role="search">
        <div className="field tc-cerca">
          <label htmlFor={`${id}-q`}>Cerca</label>
          <input
            id={`${id}-q`}
            className="input"
            type="search"
            value={stato.q}
            placeholder={segnaposto}
            onChange={(e) => aggiorna({ q: e.target.value })}
            autoComplete="off"
          />
        </div>
        <button
          type="button"
          className="tc-mostra-filtri"
          aria-expanded={filtriAperti}
          aria-controls={`${id}-filtri`}
          onClick={() => setFiltriAperti((v) => !v)}
        >
          Filtri e ordine
          {filtriAttivi > 0 && <span className="tc-attivi">{filtriAttivi} attivi</span>}
          <span className="nav-freccia" aria-hidden="true" />
        </button>
        <div id={`${id}-filtri`} className={`tc-filtri${filtriAperti ? " aperti" : ""}`}>
        {filtri.map((f) => (
          <div key={f.chiave} className="field">
            <label htmlFor={`${id}-${f.chiave}`}>{f.titolo}</label>
            <select
              id={`${id}-${f.chiave}`}
              className="input"
              value={stato.filtri[f.chiave] ?? ""}
              onChange={(e) => aggiorna({ filtri: { ...stato.filtri, [f.chiave]: e.target.value } })}
            >
              <option value="">{f.tutti}</option>
              {opzioni[f.chiave].map((o) => (
                <option key={o.valore} value={o.valore}>
                  {o.valore} ({numero(o.n)})
                </option>
              ))}
            </select>
          </div>
        ))}
        {/* Sul telefono i titoli delle colonne non si vedono: l'ordine si sceglie da qui. */}
        <div className="field tc-ordine">
          <label htmlFor={`${id}-ordine`}>Ordina per</label>
          <select
            id={`${id}-ordine`}
            className="input"
            value={valoreOrdine}
            onChange={(e) => {
              const m = /^(\d+)-(asc|desc)$/.exec(e.target.value);
              aggiorna({ ordine: m ? { col: Number(m[1]), dir: m[2] === "asc" ? 1 : -1 } : null });
            }}
          >
            {!ordinePredefinito && <option value="">Come arrivano dalla fonte</option>}
            {colonne.flatMap((c, i) => {
              // Le date hanno un valore numerico per ordinare ma non sono colonne numeriche.
              const data = !c.numerica && righe.some((r) => typeof r.celle[i]?.v === "number");
              const [giu, su] = c.numerica ? ["dal più alto", "dal più basso"] : data ? ["dal più recente", "dal più vecchio"] : ["dalla Z alla A", "dalla A alla Z"];
              const voci = [
                <option key={`${i}-desc`} value={`${i}-desc`}>
                  {c.nome}: {giu}
                </option>,
                <option key={`${i}-asc`} value={`${i}-asc`}>
                  {c.nome}: {su}
                </option>,
              ];
              return c.numerica || data ? voci : voci.reverse();
            })}
          </select>
        </div>
        </div>
      </div>

      <p className="tc-conteggio" aria-live="polite">
        {!complete && filtrato ? (
          errore ? (
            <>Non riesco a scaricare l&apos;elenco completo: ricarica la pagina per riprovare.</>
          ) : (
            <>Sto scaricando l&apos;elenco completo…</>
          )
        ) : trovate.length === 0 ? (
          <>{nessuna}</>
        ) : (
          <>
            <strong>
              {numero(complete ? trovate.length : totale)} {(complete ? trovate.length : totale) === 1 ? uno : tanti}
            </strong>
            {filtrato && <> su {numero(totale)}</>}
            {etichettaImporto && <> · {euro(somma)} {etichettaImporto}</>}
          </>
        )}
        {filtrato && (
          <>
            {" "}
            <button type="button" className="tc-azzera" onClick={() => aggiorna({ q: "", filtri: {} })}>
              Azzera la ricerca
            </button>
          </>
        )}
      </p>

      <div className="table-wrap" tabIndex={0}>
        <table className="tc-tabella">
          <thead>
            <tr>
              {colonne.map((c, i) => {
                const attiva = stato.ordine?.col === i;
                const dir = attiva ? (stato.ordine!.dir === 1 ? "ascending" : "descending") : undefined;
                return (
                  <th key={c.nome} className={c.numerica ? "n" : undefined} aria-sort={dir ?? "none"} scope="col">
                    {/* Un titolo con dentro una spiegazione (un pulsante) non può stare dentro il pulsante che ordina. */}
                    {typeof c.titolo === "string" ? (
                      <button type="button" className="tc-ordina" onClick={() => ordina(i)} aria-label={`${c.nome}: ordina`}>
                        {c.titolo}
                        <span className="tc-freccia" aria-hidden="true">
                          {attiva ? (stato.ordine!.dir === 1 ? "▲" : "▼") : "↕"}
                        </span>
                      </button>
                    ) : (
                      <span className="tc-titolo">
                        {c.titolo}
                        <button type="button" className="tc-ordina" onClick={() => ordina(i)} aria-label={`${c.nome}: ordina`}>
                          <span className="tc-freccia" aria-hidden="true">
                            {attiva ? (stato.ordine!.dir === 1 ? "▲" : "▼") : "↕"}
                          </span>
                        </button>
                      </span>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {visibili.map((r) => (
              <tr key={r.id} className={r.me ? "me" : undefined}>
                {r.celle.map((c, i) => (
                  <td
                    key={i}
                    className={[colonne[i].numerica && "n", i === principale && "tc-principale"].filter(Boolean).join(" ") || undefined}
                    data-label={colonne[i].nome}
                    style={colonne[i].larghezza ? ({ "--larghezza": `${colonne[i].larghezza}px` } as CSSProperties) : undefined}
                  >
                    <div className="tc-cella">
                      {c.href ? <a href={c.href}>{c.t}</a> : c.t}
                      {(c.nota || c.tag || c.extra) && (
                        <div className="note">
                          {c.tag && <span className="tag up">{c.tag}</span>}
                          {c.nota}
                          {c.extra && (
                            <>
                              {c.nota ? " · " : ""}
                              <a href={c.extra.href}>{c.extra.t}</a>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {!complete && (
        <p className="tc-altre note">{errore ? "Non riesco a scaricare l'elenco completo: ricarica la pagina per riprovare." : "Sto scaricando l'elenco completo…"}</p>
      )}
      {complete && trovate.length > mostrate && (
        <p className="tc-altre">
          <button type="button" className="tc-pulsante" onClick={() => setMostrate((n) => n + PASSO)}>
            Mostra altri {numero(Math.min(PASSO, trovate.length - mostrate))}
          </button>
          <button type="button" className="tc-pulsante tc-secondario" onClick={() => setMostrate(trovate.length)}>
            Mostra tutti ({numero(trovate.length)})
          </button>
        </p>
      )}
    </div>
  );
}
