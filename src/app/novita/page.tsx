import type { Metadata } from "next";
import Link from "next/link";
import registro from "@/data/comune/registro/novita.json";
import registroSito from "@/data/comune/registro/novita-sito.json";
import { segnali } from "@/lib/dati";
import { data } from "@/lib/format";
import { perGiorno } from "@/lib/novita";

const giornate = perGiorno(registroSito.voci, registro.voci, segnali.map((s) => s.id));

export const metadata: Metadata = {
  title: "Cosa è cambiato",
  description: "Le novità del sito e dei dati ufficiali, giorno per giorno e in parole semplici, con il feed RSS.",
  alternates: { types: { "application/rss+xml": "/novita/feed.xml" } },
};

export default function NovitaPage() {
  return (
    <div className="wrap">
      <section className="hero">
        <p className="kicker">Novità</p>
        <h1>Cosa è cambiato</h1>
        <p className="lead">
          Qui trovi le novità del sito (pagine, funzioni, correzioni) e quelle dei dati: ogni lunedì il sito riscarica i dati ufficiali
          e li confronta con quelli della settimana prima. Per riceverle puoi seguire il <a href="/novita/feed.xml">feed RSS</a>.
        </p>
      </section>

      <section className="section">
        {giornate.length === 0 ? (
          <p>Nessun cambiamento registrato finora.</p>
        ) : (
          giornate.map((g) => (
            <article key={g.data} className="panel" style={{ marginBottom: 16 }}>
              <h2 id={g.data}>{data(g.data)}</h2>
              {g.sito.length > 0 && (
                <>
                  <h3>Nel sito</h3>
                  <ul>
                    {g.sito.map((n) => (
                      <li key={n.testo}>
                        {n.testo} {n.link && <Link href={n.link}>Vedi →</Link>}
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {g.dati.length > 0 && (
                <>
                  <h3>Nei dati</h3>
                  <ul>
                    {g.dati.map((c) => (
                      <li key={c.testo}>
                        <span className="tag">{c.area}</span> {c.testo} <Link href={c.link}>Vedi →</Link>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </article>
          ))
        )}
        <p className="note">
          Le novità del sito sono scritte a mano. Quelle dei dati nascono confrontando i file dei dati di una settimana con quelli della precedente; quando una
          fonte non risponde restano i dati della settimana prima e non risulta nessun cambiamento.
        </p>
      </section>
    </div>
  );
}
