import type { Metadata } from "next";
import Link from "next/link";
import registro from "@/data/caltagirone/registro/novita.json";
import { data } from "@/lib/format";

export const metadata: Metadata = {
  title: "Cosa è cambiato",
  description: "Ogni settimana il sito riscarica i dati ufficiali: qui trovi cosa è cambiato, in parole semplici, con il feed RSS.",
  alternates: { types: { "application/rss+xml": "/novita/feed.xml" } },
};

export default function NovitaPage() {
  return (
    <div className="wrap">
      <section className="hero">
        <p className="kicker">Novità</p>
        <h1>Cosa è cambiato nei dati</h1>
        <p className="lead">
          Ogni lunedì il sito riscarica i dati ufficiali e li confronta con quelli della settimana prima. Qui trovi cosa è cambiato:
          incassi e pagamenti, debiti, progetti, appalti, punti critici nuovi o spariti. Per riceverlo puoi seguire il{" "}
          <a href="/novita/feed.xml">feed RSS</a>.
        </p>
      </section>

      <section className="section">
        {registro.voci.length === 0 ? (
          <p>Nessun cambiamento registrato finora.</p>
        ) : (
          registro.voci.map((v) => (
            <article key={v.data} className="panel" style={{ marginBottom: 16 }}>
              <h2 id={v.data}>{data(v.data)}</h2>
              <ul>
                {v.cambiamenti.map((c) => (
                  <li key={c.testo}>
                    <span className="tag">{c.area}</span> {c.testo} <Link href={c.link}>Vedi →</Link>
                  </li>
                ))}
              </ul>
            </article>
          ))
        )}
        <p className="note">
          Il registro è generato in automatico confrontando i file dei dati di una settimana con quelli della precedente; quando una
          fonte non risponde restano i dati della settimana prima e non risulta nessun cambiamento.
        </p>
      </section>
    </div>
  );
}
