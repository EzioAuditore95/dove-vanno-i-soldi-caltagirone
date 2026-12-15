"use client";

import { useLarghezza } from "@/components/usa-larghezza";
import { ValoriGrafico } from "@/components/valori-grafico";
import { data, euroMln, nomeMese } from "@/lib/format";

type Serie = { anno: number; mesiCentesimi: number[]; pubblicato?: string | null };

/** Incassi cumulati mese per mese: anno in corso contro l'anno prima, due linee. Disegnato alla larghezza reale (useLarghezza). */
export function CumulatoMesi({ corrente, precedente, label }: { corrente: Serie; precedente: Serie; label: string }) {
  const cum = (s: Serie) => s.mesiCentesimi.reduce<number[]>((acc, v) => [...acc, (acc.at(-1) ?? 0) + v / 100], []);
  const a = cum(corrente);
  const b = cum(precedente);
  const [ref, W] = useLarghezza<HTMLElement>(640);
  const stretto = W < 480;
  const H = stretto ? 220 : 240;
  const m = { t: 16, r: stretto ? 48 : 92, b: 30, l: 80 };
  const maxY = niceMax(Math.max(...a, ...b));
  const sx = (mese: number) => m.l + ((mese - 1) / 11) * (W - m.l - m.r);
  const sy = (y: number) => H - m.b - (y / maxY) * (H - m.t - m.b);
  const path = (v: number[]) => v.map((y, i) => `${i ? "L" : "M"}${sx(i + 1).toFixed(1)},${sy(y).toFixed(1)}`).join(" ");
  const ticks = [0, maxY / 2, maxY];
  const allo = a.length;
  const pari = b[allo - 1];

  return (
    <figure ref={ref} style={{ margin: 0 }}>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
        {ticks.map((t) => (
          <g key={t}>
            <line className="grid" x1={m.l} x2={W - m.r} y1={sy(t)} y2={sy(t)} />
            <text x={m.l - 8} y={sy(t) + 4} textAnchor="end">
              {euroMln(t)}
            </text>
          </g>
        ))}
        {(stretto ? [1, 4, 8, 12] : [1, 3, 6, 9, 12]).map((mese) => (
          <text key={mese} x={sx(mese)} y={H - 8} textAnchor="middle">
            {nomeMese(mese).slice(0, 3)}
          </text>
        ))}
        <path d={path(b)} fill="none" stroke="var(--muted)" strokeWidth={2} strokeDasharray="5 4" />
        <text x={sx(b.length) + 8} y={sy(b.at(-1)!) + 4}>
          {precedente.anno}
        </text>
        <path className="line" d={path(a)} />
        <circle className="dot" cx={sx(allo)} cy={sy(a.at(-1)!)} r={5} />
        <text className="label" x={sx(allo) + 9} y={sy(a.at(-1)!) + (Math.abs(sy(a.at(-1)!) - sy(b.at(-1)!)) < 16 ? 18 : 4)}>
          {corrente.anno}
        </text>
      </svg>
      <figcaption className="chart-tip">
        {corrente.pubblicato ? `Dati pubblicati il ${data(corrente.pubblicato)}` : `Fino a ${nomeMese(allo)} ${corrente.anno}`}: <strong>{euroMln(a.at(-1)!)}</strong> da
        gennaio. Nel {precedente.anno}, da gennaio a {nomeMese(allo)}: {euroMln(pari)}.
      </figcaption>
      <ValoriGrafico
        titolo={label}
        colonne={["Mese", `Da gennaio ${corrente.anno}`, `Da gennaio ${precedente.anno}`]}
        righe={b.map((v, i) => [nomeMese(i + 1), a[i] === undefined ? "—" : euroMln(a[i]), euroMln(v)])}
      />
    </figure>
  );
}

function niceMax(v: number): number {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return step * p;
}
