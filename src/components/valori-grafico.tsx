/**
 * Tabella dei valori di un grafico, chiusa sotto il grafico: la legge chi usa un
 * lettore di schermo e chi vuole copiare i numeri.
 */
export function ValoriGrafico({ titolo, colonne, righe }: { titolo: string; colonne: string[]; righe: (string | number)[][] }) {
  return (
    <details className="valori-grafico">
      <summary>Vedi i valori</summary>
      <div className="table-wrap" tabIndex={0}>
        <table>
          <caption className="sr-only">{titolo}</caption>
          <thead>
            <tr>
              {colonne.map((c, i) => (
                <th key={c} className={i > 0 ? "n" : undefined} scope="col">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {righe.map((r) => (
              <tr key={String(r[0])}>
                {r.map((v, i) =>
                  i === 0 ? (
                    <th key={i} scope="row">
                      {v}
                    </th>
                  ) : (
                    <td key={i} className="n">
                      {v}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
