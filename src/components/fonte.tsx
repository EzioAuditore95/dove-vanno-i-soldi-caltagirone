import { fermoDal, type Dataset } from "@/lib/dati";
import Link from "next/link";
import { data } from "@/lib/format";
import { Spiega } from "@/components/spiega";

/** Blocco "da dove viene questo numero", da mettere sotto ogni dato. */
export function Fonte({ dataset, avvertenze = true }: { dataset: Dataset; avvertenze?: boolean }) {
  const { fonte } = dataset;
  const fermo = fermoDal(dataset);
  return (
    <div className="source">
      <p>
        <strong>Fonte:</strong> <a href={fonte.url}>{fonte.ente}</a> · {fonte.periodo} · <Spiega id="licenze">licenza</Spiega> {fonte.licenza}
        {dataset.generato && <> · dati cambiati l&apos;ultima volta il {data(dataset.generato)}</>}
      </p>
      {fermo && (
        <p className="source-fermo">
          Dal {data(fermo)} questa fonte non risponde all&apos;aggiornamento automatico: restano i dati precedenti.{" "}
          <Link href="/fonti#stato">Stato delle fonti</Link>
        </p>
      )}
      {avvertenze && dataset.avvertenze.length > 0 && (
        <ul>
          {dataset.avvertenze.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
