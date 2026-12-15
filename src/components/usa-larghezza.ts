"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Larghezza reale, in pixel, dell'elemento a cui si aggancia il ref. I grafici la
 * usano come larghezza del loro viewBox: così un pixel del disegno è un pixel
 * dello schermo e le scritte hanno la stessa grandezza sul computer e sul
 * telefono, invece di rimpicciolirsi con il grafico. Prima che il browser la
 * misuri (e nella pagina generata sul server) vale `predefinita`.
 */
export function useLarghezza<T extends HTMLElement>(predefinita: number) {
  const ref = useRef<T>(null);
  const [larghezza, setLarghezza] = useState(predefinita);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const misura = () => {
      const w = Math.round(el.getBoundingClientRect().width);
      if (w > 0) setLarghezza(w);
    };
    misura();
    const ro = new ResizeObserver(misura);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, larghezza] as const;
}
