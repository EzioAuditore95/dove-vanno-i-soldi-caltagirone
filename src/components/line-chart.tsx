"use client";

import { useState } from "react";
import { useLarghezza } from "@/components/usa-larghezza";
import { ValoriGrafico } from "@/components/valori-grafico";
import { numero } from "@/lib/format";

type Punto = { x: number; y: number; display: string };

/**
 * Serie singola nel tempo: linea da 2px, area leggera, etichetta sull'ultimo punto, tooltip al passaggio.
 * Il disegno usa la larghezza reale del grafico (useLarghezza): sul telefono le scritte restano leggibili,
 * gli anni sull'asse si diradano e l'etichetta finale va sopra il punto invece che a destra.
 */
/** Con `valori` (vero se non detto) sotto il grafico c'è la tabella dei valori: falso se la pagina ne ha già una. */
export function LineChart({ punti, label, unita = "numero", valori = true }: { punti: Punto[]; label: string; unita?: "euro" | "numero"; valori?: boolean }) {
  const formatTick = (n: number) => (unita === "euro" ? `${numero(Math.round(n))} €` : numero(Math.round(n)));
  const [attivo, setAttivo] = useState<number | null>(null);
  const [ref, W] = useLarghezza<HTMLElement>(640);
  const stretto = W < 480;
  const H = stretto ? 220 : 240;
  const m = { t: stretto ? 30 : 16, r: stretto ? 16 : 120, b: 30, l: 56 };
  const xs = punti.map((p) => p.x);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const maxY = niceMax(Math.max(...punti.map((p) => p.y)));
  const sx = (x: number) => m.l + ((x - minX) / Math.max(1, maxX - minX)) * (W - m.l - m.r);
  const sy = (y: number) => H - m.b - (y / maxY) * (H - m.t - m.b);
  const ticks = [0, maxY / 2, maxY];
  const path = punti.map((p, i) => `${i ? "L" : "M"}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join(" ");
  const area = `${path} L${sx(maxX)},${sy(0)} L${sx(minX)},${sy(0)} Z`;
  const ultimo = punti.at(-1)!;
  // Sul telefono l'etichetta finale sta sopra il punto, o sotto se la linea arriva dall'alto.
  const daSopra = punti.length > 1 && sy(punti.at(-2)!.y) < sy(ultimo.y);
  const sel = attivo === null ? null : punti[attivo];
  const passo = (W - m.l - m.r) / Math.max(1, punti.length - 1);
  // Un anno ogni quanti punti, perché le etichette sull'asse non si tocchino (circa 48 px l'una).
  const ogni = Math.max(1, Math.ceil(48 / passo));

  return (
    <figure ref={ref} style={{ margin: 0 }}>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} onPointerLeave={() => setAttivo(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line className="grid" x1={m.l} x2={W - m.r} y1={sy(t)} y2={sy(t)} />
            <text x={m.l - 8} y={sy(t) + 4} textAnchor="end">
              {formatTick(t)}
            </text>
          </g>
        ))}
        {punti.map((p, i) =>
          i === punti.length - 1 || (i % ogni === 0 && punti.length - 1 - i >= ogni) ? (
            <text key={p.x} x={sx(p.x)} y={H - 8} textAnchor="middle">
              {p.x}
            </text>
          ) : null,
        )}
        <path className="area" d={area} />
        <path className="line" d={path} />
        <circle className="dot" cx={sx(ultimo.x)} cy={sy(ultimo.y)} r={5} />
        <text
          className="label"
          x={stretto ? sx(ultimo.x) : sx(ultimo.x) + 9}
          y={stretto ? sy(ultimo.y) + (daSopra ? 24 : -12) : sy(ultimo.y) + 5}
          textAnchor={stretto ? "end" : "start"}
        >
          {ultimo.display}
        </text>
        {sel && (
          <>
            <line className="grid" x1={sx(sel.x)} x2={sx(sel.x)} y1={m.t} y2={H - m.b} style={{ stroke: "var(--muted)" }} />
            <circle className="dot" cx={sx(sel.x)} cy={sy(sel.y)} r={5} />
          </>
        )}
        {punti.map((p, i) => (
          <rect
            key={p.x}
            x={sx(p.x) - passo / 2}
            y={m.t}
            width={passo}
            height={H - m.t - m.b}
            fill="transparent"
            onPointerEnter={() => setAttivo(i)}
            onPointerDown={() => setAttivo(i)}
          />
        ))}
      </svg>
      <figcaption className="chart-tip" aria-live="polite">
        {sel ? (
          <>
            <strong>{sel.x}</strong>: {sel.display}
          </>
        ) : (
          "Passa sul grafico (o toccalo) per vedere ogni anno."
        )}
      </figcaption>
      {valori && <ValoriGrafico titolo={label} colonne={["Anno", "Valore"]} righe={punti.map((p) => [p.x, p.display])} />}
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
