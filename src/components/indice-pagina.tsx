/**
 * "In questa pagina": i titoli delle sezioni di una pagina lunga, come link alle
 * loro ancore. Le voci le passa la pagina, con le stesse condizioni con cui
 * mostra le sezioni; ogni id deve esistere (lo controlla `npm run controlla:sito`).
 */
export function IndicePagina({ voci }: { voci: readonly (readonly [id: string, titolo: string] | false | null | undefined)[] }) {
  const presenti = voci.filter((v): v is readonly [string, string] => Boolean(v));
  if (presenti.length < 2) return null;
  return (
    <nav className="indice-pagina" aria-label="In questa pagina">
      <p className="indice-titolo">In questa pagina</p>
      <ul>
        {presenti.map(([id, titolo]) => (
          <li key={id}>
            <a href={`#${id}`}>{titolo}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
