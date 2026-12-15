"use client";

import { useEffect, useState } from "react";

/**
 * Pulsante "Torna su" in basso a destra: compare dopo due schermate di lettura.
 * Riporta in cima e sposta il fuoco sul contenuto, così anche chi usa la tastiera
 * o un lettore di schermo riparte dall'inizio della pagina. Nascosto, è
 * invisibile anche alla tastiera e ai lettori di schermo (visibility: hidden).
 */
export function TornaSu() {
  const [visibile, setVisibile] = useState(false);
  useEffect(() => {
    const controlla = () => setVisibile(window.scrollY > window.innerHeight * 2);
    controlla();
    window.addEventListener("scroll", controlla, { passive: true });
    return () => window.removeEventListener("scroll", controlla);
  }, []);
  return (
    <button
      type="button"
      className={`torna-su${visibile ? " visibile" : ""}`}
      onClick={() => {
        const ridotto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: 0, behavior: ridotto ? "auto" : "smooth" });
        document.getElementById("contenuto")?.focus({ preventScroll: true });
      }}
    >
      <span aria-hidden="true">↑</span>
      <span className="torna-su-testo">Torna su</span>
    </button>
  );
}
