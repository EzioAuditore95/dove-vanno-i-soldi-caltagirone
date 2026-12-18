import { voceConfrontata } from "@/lib/controlli-conti";
import { voci } from "@/lib/dati";
import { euro, nomeMese, percentualeConSegno } from "@/lib/format";

/** Una voce SIOPE del Comune anno per anno, per abitante, contro la mediana dei Comuni di confronto. */
export function VoceConfrontata({ codice }: { codice: string }) {
  const righe = voceConfrontata(voci.anni, codice);
  const parziale = voci.anni.find((a) => !a.completo);
  if (righe.length === 0) return null;
  return (
    <div className="table-wrap" tabIndex={0}>
      <table>
        <caption>{voci.vociConfronto[codice]} · pagamenti SIOPE</caption>
        <thead>
          <tr>
            <th scope="col">Anno</th>
            <th scope="col" className="n">Pagato dal Comune</th>
            <th scope="col" className="n">Per abitante</th>
            <th scope="col" className="n">Mediana dei Comuni di confronto</th>
            <th scope="col" className="n">Scarto</th>
          </tr>
        </thead>
        <tbody>
          {righe.map((r) => (
            <tr key={r.anno}>
              <td>
                {r.anno}
                {!r.completo && parziale && ` (fino a ${nomeMese(parziale.ultimoMese)})`}
              </td>
              <td className="n">{euro(r.euro)}</td>
              <td className="n">{euro(r.perAbitante, true)}</td>
              <td className="n">{euro(r.mediana, true)}</td>
              <td className="n">{percentualeConSegno(r.scarto)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
