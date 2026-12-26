import type { Metadata } from "next";
import Link from "next/link";
import { Fonte } from "@/components/fonte";
import { MappaComuni } from "@/components/mappa-comuni";
import { Spiega } from "@/components/spiega";
import { confiniRegione, mappa } from "@/lib/dati";
import { CITTA } from "@/lib/comune";
import { numero } from "@/lib/format";

export const metadata: Metadata = {
  title: `La mappa dei Comuni, ${CITTA.regione}`,
  description: `${CITTA.nome} sulla mappa di tutti i Comuni della regione: spesa, investimenti, ritardi nei pagamenti, PNRR, rifiuti, redditi ed età.`,
};

export default function MappaPage() {
  return (
    <div className="wrap">
      <section className="hero">
        <p className="kicker">{CITTA.regione}</p>
        <h1>{CITTA.nome} sulla mappa</h1>
        <p className="lead">
          I {numero(mappa.comuni.length)} Comuni della regione, colorati secondo un indicatore alla volta. Scegli cosa guardare e tocca un Comune per confrontarlo con {CITTA.nome}.
        </p>
      </section>

      <section className="section" id="mappa">
        <MappaComuni indicatori={mappa.indicatori} comuni={mappa.comuni} confini={confiniRegione} citta={CITTA.istat} regione={CITTA.regione} />
        <p className="note">
          Un valore alto o basso non dice da solo se un Comune è gestito bene: contano la dimensione, la posizione e i servizi che offre. Per un confronto tra città simili c&apos;è la pagina{" "}
          <Link href="/confronto">Confronto con i Comuni simili</Link>. Che cos&apos;è il <Spiega id="mediana">valore mediano</Spiega>. Confini: ISTAT, 1° gennaio 2026.
        </p>
        <Fonte dataset={mappa} />
      </section>
    </div>
  );
}
