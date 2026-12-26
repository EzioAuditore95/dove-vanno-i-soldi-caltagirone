import { euroMln } from "@/lib/format";

type Nastro = { id: string; nome: string; valore: number; alt?: boolean };

const W = 1000;
const H = 420;
const NODO = 14;
const SPAZIO = 10;
const SINISTRA = 250;
const DESTRA = W - 250;

/** Impila i nastri di un lato: posizione sul bordo esterno (con spazi) e sul nodo centrale (senza). */
function impila(nastri: Nastro[], scala: number) {
  const alti = nastri.map((n) => n.valore * scala);
  const pieno = alti.reduce((a, b) => a + b, 0);
  let fuori = (H - pieno - SPAZIO * (nastri.length - 1)) / 2;
  let dentro = (H - pieno) / 2;
  return nastri.map((n, i) => {
    const r = { ...n, h: alti[i], fuori, dentro };
    fuori += alti[i] + SPAZIO;
    dentro += alti[i];
    return r;
  });
}

/**
 * Da chi arrivano i soldi (a sinistra) e a chi vanno (a destra), con nastri larghi
 * quanto l'importo. È un disegno d'insieme per schermi larghi: gli importi esatti
 * stanno negli elenchi accanto, quindi per chi usa un lettore di schermo è nascosto.
 */
export function FlussoSoldi({ entrano, escono, centro }: { entrano: Nastro[]; escono: Nastro[]; centro: string }) {
  const tot = (n: Nastro[]) => n.reduce((a, x) => a + x.valore, 0);
  const righe = Math.max(entrano.length, escono.length);
  const scala = (H - SPAZIO * (righe - 1) - 8) / Math.max(tot(entrano), tot(escono));
  const sx = impila(entrano, scala);
  const dx = impila(escono, scala);
  const mezzo = W / 2;
  const nastro = (x1: number, y1: number, x2: number, y2: number, h: number) => {
    const m = (x1 + x2) / 2;
    return `M${x1},${y1} C${m},${y1} ${m},${y2} ${x2},${y2} L${x2},${y2 + h} C${m},${y2 + h} ${m},${y1 + h} ${x1},${y1 + h} Z`;
  };
  const altoCentro = Math.max(tot(entrano), tot(escono)) * scala;
  return (
    <svg className="flusso" viewBox={`0 0 ${W} ${H + 28}`} aria-hidden="true">
      <text className="flusso-titolo" x={mezzo} y={14} textAnchor="middle">
        {centro}
      </text>
      <g transform="translate(0 24)">
        {sx.map((n) => (
          <g key={n.id}>
            <path className={`flusso-nastro${n.alt ? " alt" : ""}`} d={nastro(SINISTRA + NODO, n.fuori, mezzo - NODO / 2, n.dentro, n.h)} />
            <rect className={`flusso-nodo${n.alt ? " alt" : ""}`} x={SINISTRA} y={n.fuori} width={NODO} height={n.h} />
            <text x={SINISTRA - 10} y={n.fuori + n.h / 2 + 5} textAnchor="end">
              {n.nome} <tspan className="v">{euroMln(n.valore)}</tspan>
            </text>
          </g>
        ))}
        {dx.map((n) => (
          <g key={n.id}>
            <path className={`flusso-nastro${n.alt ? " alt" : ""}`} d={nastro(mezzo + NODO / 2, n.dentro, DESTRA - NODO, n.fuori, n.h)} />
            <rect className={`flusso-nodo${n.alt ? " alt" : ""}`} x={DESTRA - NODO} y={n.fuori} width={NODO} height={n.h} />
            <text x={DESTRA + 10} y={n.fuori + n.h / 2 + 5}>
              <tspan className="v">{euroMln(n.valore)}</tspan> {n.nome}
            </text>
          </g>
        ))}
        <rect className="flusso-centro" x={mezzo - NODO / 2} y={(H - altoCentro) / 2} width={NODO} height={altoCentro} rx={3} />
      </g>
    </svg>
  );
}
