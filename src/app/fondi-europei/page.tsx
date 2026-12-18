import type { Metadata } from "next";
import { BarList } from "@/components/bar-list";
import { Fonte } from "@/components/fonte";
import { opencoesione, type ProgettoCoesione } from "@/lib/dati";
import { data, euro, euroMln, leggibile, numero, percentuale } from "@/lib/format";
import { CITTA } from "@/lib/comune";
import { Spiega } from "@/components/spiega";
import { IndicePagina } from "@/components/indice-pagina";
import { TabellaCercabile } from "@/components/tabella-cercabile";
import { anteprimaFondi } from "@/lib/righe-fondi";
import { inScadenza, REGOLE_COESIONE, vecchiCicli } from "@/lib/coesione";

export const metadata: Metadata = {
  title: "Fondi europei e di coesione",
  description:
    `I progetti finanziati a ${CITTA.nome} con fondi europei (FESR, FSE) e nazionali per la coesione (FSC, POC, PAC): soldi assegnati, soldi spesi e progetti fermi.`,
};

const fin = (p: ProgettoCoesione) => (p.finanziamentoCentesimi ?? 0) / 100;
const pag = (p: ProgettoCoesione) => (p.pagamentiCentesimi ?? 0) / 100;

function raggruppa(lista: ProgettoCoesione[], chiave: (p: ProgettoCoesione) => string) {
  const m = new Map<string, { nome: string; n: number; fin: number; pag: number }>();
  for (const p of lista) {
    const k = chiave(p);
    const g = m.get(k) ?? { nome: k, n: 0, fin: 0, pag: 0 };
    g.n += 1;
    g.fin += fin(p);
    g.pag += pag(p);
    m.set(k, g);
  }
  return [...m.values()].sort((a, b) => b.fin - a.fin);
}

export default function FondiEuropeiPage() {
  const tutti = opencoesione.progetti;
  // I totali della città usano solo i progetti localizzati unicamente qui:
  // OpenCoesione non divide gli importi dei progetti su più Comuni.
  const qui = tutti.filter((p) => p.comuni === 1);
  const altrove = tutti.filter((p) => p.comuni > 1);
  const totFin = qui.reduce((a, p) => a + fin(p), 0);
  const totPag = qui.reduce((a, p) => a + pag(p), 0);
  const comune = qui.filter((p) => p.delComune);
  const ritardo = qui.filter((p) => p.stato === "In corso" && p.finePrevista && p.finePrevista < opencoesione.dataDati);
  const perStato = raggruppa(qui, (p) => p.stato ?? "Non indicato");
  const perTema = raggruppa(qui, (p) => p.tema ?? "Non indicato").slice(0, 10);
  const anteprima = anteprimaFondi();
  const scadenza = inScadenza(tutti, opencoesione.dataDati);
  const vecchi = vecchiCicli(tutti);
  const perCiclo = raggruppa(qui, (p) => p.ciclo || "Non indicato").sort((a, b) => a.nome.localeCompare(b.nome));

  return (
    <div className="wrap">
      <section className="hero">
        <p className="kicker">Soldi che arrivano da fuori</p>
        <h1>Fondi europei e di coesione</h1>
        <p className="lead">
          {numero(qui.length)} progetti finanziati con le <Spiega id="coesione">politiche di coesione</Spiega> (fondi europei e nazionali) riguardano solo{" "}
          {CITTA.nome}: <strong>{euroMln(totFin)}</strong> assegnati, di cui <strong>{euroMln(totPag)}</strong> già pagati (
          {percentuale((totPag / totFin) * 100)}). Altri {numero(altrove.length)} progetti coinvolgono anche altri Comuni.
        </p>
      </section>

      <div className="grid-3">
        <div className="panel figure">
          <span className="label">Assegnati a progetti solo in città</span>
          <span className="value">{euroMln(totFin)}</span>
          <span className="exact">{euro(totFin)}</span>
        </div>
        <div className="panel figure">
          <span className="label">Già pagati</span>
          <span className="value">{euroMln(totPag)}</span>
          <span className="exact">{percentuale((totPag / totFin) * 100)} dell&apos;assegnato</span>
        </div>
        <div className="panel figure">
          <span className="label">Progetti del Comune</span>
          <span className="value">{numero(comune.length)}</span>
          <span className="exact">
            {euroMln(comune.reduce((a, p) => a + fin(p), 0))} assegnati, {euroMln(comune.reduce((a, p) => a + pag(p), 0))} pagati
          </span>
        </div>
      </div>

      <IndicePagina
        voci={[
          ["riepilogo", "Per stato e ciclo"],
          ...(scadenza.progetti.length > 0 ? [["in-scadenza", "In scadenza"] as [string, string]] : []),
          ...(vecchi.progetti.length > 0 ? [["vecchi-cicli", "Vecchi cicli ancora aperti"] as [string, string]] : []),
          ["temi", "Per tema"],
          ["elenco", "Tutti i progetti"],
        ]}
      />

      <section className="section grid-2" id="riepilogo">
        <div className="panel">
          <h2>Assegnato e pagato, per stato</h2>
          <BarList
            label="Finanziamento per stato del progetto"
            items={perStato.map((g) => ({ id: g.nome, label: `${g.nome} · ${numero(g.n)} progetti`, value: g.fin, display: euroMln(g.fin), sub: `pagati ${euroMln(g.pag)}` }))}
          />
          {ritardo.length > 0 && (
            <p className="callout warn">
              Per OpenCoesione {numero(ritardo.length)} progetti sono ancora in corso dopo la fine prevista ({euroMln(ritardo.reduce((a, p) => a + fin(p), 0))}).
              Alcuni dovevano finire anni fa: o i lavori sono fermi, o chi li gestisce non ha aggiornato i dati.
            </p>
          )}
        </div>
        <div className="panel">
          <h2>Per ciclo di programmazione</h2>
          <p className="note">I fondi di <Spiega id="coesione">coesione</Spiega> si programmano per periodi di sette anni.</p>
          <BarList
            label="Finanziamento per ciclo"
            items={perCiclo.map((g) => ({ id: g.nome, label: g.nome, value: g.fin, display: euroMln(g.fin), sub: `${numero(g.n)} progetti · pagati ${euroMln(g.pag)}` }))}
          />
          <p className="note">Ogni ciclo dura sette anni, ma gli enti possono pagare i progetti anche dopo.</p>
        </div>
      </section>

      {scadenza.progetti.length > 0 && (
        <section className="section" id="in-scadenza">
          <div className="section-head">
            <h2>Progetti del Comune in scadenza e quasi senza pagamenti</h2>
            <p>
              {numero(scadenza.progetti.length)} progetti del Comune hanno la fine prevista entro il {data(scadenza.limite)} ({REGOLE_COESIONE.mesiScadenza} mesi dalla data
              dei dati) e al {data(opencoesione.dataDati)} erano pagati per meno del {REGOLE_COESIONE.quotaPagata}%: {euroMln(scadenza.finanziamento)} assegnati,{" "}
              {euro(scadenza.pagato)} pagati. Se un progetto non si chiude in tempo il finanziamento può essere revocato; può anche darsi che i pagamenti ci
              siano e non siano ancora registrati.
            </p>
          </div>
          <div className="table-wrap" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th>Progetto</th>
                  <th>Fondo</th>
                  <th>Stato</th>
                  <th>Fine prevista</th>
                  <th className="n">Assegnato</th>
                  <th className="n">Pagato</th>
                </tr>
              </thead>
              <tbody>
                {scadenza.progetti.map((p) => (
                  <tr key={p.codice}>
                    <td>{p.link ? <a href={p.link}>{leggibile(p.titolo)}</a> : leggibile(p.titolo)}</td>
                    <td>{p.fondo ?? ""}</td>
                    <td>{p.stato}</td>
                    <td>{p.finePrevista ? data(p.finePrevista) : "non indicata"}</td>
                    <td className="n">{euro(fin(p))}</td>
                    <td className="n">{euro(pag(p))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="note">Domanda per il Comune: questi progetti si chiudono in tempo? Se no, è stata chiesta una proroga o i fondi vanno persi?</p>
        </section>
      )}

      {vecchi.progetti.length > 0 && (
        <section className="section" id="vecchi-cicli">
          <div className="section-head">
            <h2>Progetti dei vecchi cicli ancora aperti</h2>
            <p>
              {numero(vecchi.progetti.length)} progetti del Comune finanziati nei cicli {REGOLE_COESIONE.cicliChiusi.join(" e ")}, chiusi da anni, risultano ancora in
              corso o non avviati: {euroMln(vecchi.finanziamento)} assegnati, {euroMln(vecchi.finanziamento - vecchi.pagato)} non pagati. Dovrebbero essere conclusi o
              revocati: spesso è solo un dato non aggiornato nel sistema di monitoraggio.
            </p>
          </div>
          <div className="table-wrap" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th>Progetto</th>
                  <th>Ciclo</th>
                  <th>Stato</th>
                  <th>Fine prevista</th>
                  <th className="n">Assegnato</th>
                  <th className="n">Pagato</th>
                </tr>
              </thead>
              <tbody>
                {vecchi.progetti.map((p) => (
                  <tr key={p.codice}>
                    <td>{p.link ? <a href={p.link}>{leggibile(p.titolo)}</a> : leggibile(p.titolo)}</td>
                    <td>{p.ciclo}</td>
                    <td>{p.stato}</td>
                    <td>{p.finePrevista ? data(p.finePrevista) : "non indicata"}</td>
                    <td className="n">{euro(fin(p))}</td>
                    <td className="n">{euro(pag(p))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="note">Domanda per il Comune: questi progetti sono conclusi, revocati o fermi? Chi deve aggiornare i dati?</p>
        </section>
      )}

      <section className="section" id="temi">
        <div className="panel">
          <h2>Per tema</h2>
          <BarList
            label="Finanziamento per tema"
            items={perTema.map((g) => ({ id: g.nome, label: g.nome, value: g.fin, display: euroMln(g.fin), sub: `${numero(g.n)} progetti · pagati ${euroMln(g.pag)}` }))}
          />
        </div>
      </section>

      <section className="section" id="elenco">
        <div className="section-head">
          <h2>Tutti i progetti</h2>
          <p>
            Le righe in rosa, con l&apos;etichetta <span className="tag up">Comune</span>, sono i progetti che il Comune di{" "}
            {CITTA.nome} gestisce direttamente: ne risponde l&apos;amministrazione comunale. Gli altri li gestiscono Regione, ASL,
            scuole, imprese private e altri enti.
          </p>
          <p>
            Per i {numero(altrove.length)} progetti che coinvolgono anche altri Comuni l&apos;importo è quello dell&apos;intero progetto:
            per questo non entra nella somma qui sotto. Il titolo porta alla scheda del progetto su{" "}
            <a href={opencoesione.fonte.url}>OpenCoesione</a>.
          </p>
        </div>
        <TabellaCercabile
          nomeRighe={["progetto", "progetti"]}
          nessuna="Nessun progetto trovato."
          etichettaImporto="assegnati ai progetti solo in città"
          segnaposto="Parole del titolo, ente, fondo…"
          ordine={{ col: 2, dir: -1 }}
          colonne={[
            { nome: "Progetto", titolo: "Progetto", larghezza: 260 },
            { nome: "Chi lo gestisce", titolo: <Spiega id="soggetto-attuatore">Chi lo gestisce</Spiega>, larghezza: 160 },
            { nome: "Assegnato", titolo: "Assegnato", numerica: true },
            { nome: "Pagato", titolo: "Pagato", numerica: true },
            { nome: "Stato", titolo: "Stato" },
            { nome: "Fine prevista", titolo: "Fine prevista" },
          ]}
          filtri={[
            { chiave: "dove", titolo: "Dove", tutti: "Tutti i progetti" },
            { chiave: "gestione", titolo: "Chi lo gestisce", tutti: "Tutti gli enti" },
            { chiave: "stato", titolo: "Stato", tutti: "Tutti" },
            { chiave: "tema", titolo: "Tema", tutti: "Tutti i temi" },
            { chiave: "ciclo", titolo: "Ciclo", tutti: "Tutti i cicli" },
          ]}
          righe={anteprima.righe}
          tutte={{ url: "/fondi-europei/progetti.json", n: anteprima.n, somma: anteprima.somma, opzioni: anteprima.opzioni }}
        />
        <Fonte dataset={opencoesione} />
      </section>
    </div>
  );
}
