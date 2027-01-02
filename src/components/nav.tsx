"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

type Voce = readonly [href: string, label: string];
type Gruppo = { titolo: string; voci: readonly Voce[] };

/** Voci sempre in vista. */
const PRINCIPALI: readonly Voce[] = [
  ["/", "Inizio"],
  ["/cosa-non-va", "Cosa non va"],
];

/** Voci raccolte in gruppi: a tendina sul computer, con il titolo del gruppo sul telefono. */
const GRUPPI: readonly Gruppo[] = [
  {
    titolo: "Il Comune",
    voci: [
      ["/comune", "Conti del Comune"],
      ["/appalti", "Appalti"],
      ["/incarichi", "Incarichi e consulenze"],
      ["/personale", "Personale"],
      ["/patrimonio", "Patrimonio"],
      ["/rifiuti", "Rifiuti"],
      ["/amministratori", "Chi governa"],
      ["/trasparenza", "Trasparenza"],
    ],
  },
  {
    titolo: "Soldi da fuori",
    voci: [
      ["/trasferimenti", "Stato e Regione"],
      ["/pnrr", "PNRR"],
      ["/fondi-europei", "Fondi europei"],
    ],
  },
  {
    titolo: "La città",
    voci: [
      ["/scuole", "Scuole"],
      ["/redditi", "Redditi"],
      ["/confronto", "Confronto con Comuni simili"],
      ["/mappa", "Mappa della regione"],
    ],
  },
  {
    titolo: "Info",
    voci: [
      ["/domande", "Domande frequenti"],
      ["/novita", "Cosa è cambiato"],
      ["/fonti", "Fonti e metodo"],
      ["/dati", "Scarica i dati"],
    ],
  },
];

/**
 * Menu. Sul computer: due voci in linea e quattro gruppi a tendina (pulsanti con
 * aria-expanded). Sul telefono: pulsante "Menu" che apre tutte le voci, divise per gruppo.
 * Accanto, sempre in vista, il link alla ricerca nel sito.
 */
export function Nav() {
  const path = usePathname();
  const id = useId();
  const nav = useRef<HTMLElement>(null);
  const [aperto, setAperto] = useState(false);
  const [tendina, setTendina] = useState<string | null>(null);

  // Si chiude da solo quando si cambia pagina.
  const [pathPrecedente, setPathPrecedente] = useState(path);
  if (path !== pathPrecedente) {
    setPathPrecedente(path);
    setAperto(false);
    setTendina(null);
  }

  // Esc chiude tutto; un clic fuori dal menu chiude la tendina.
  useEffect(() => {
    if (!aperto && !tendina) return;
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAperto(false);
        setTendina(null);
      }
    };
    const fuori = (e: PointerEvent) => {
      if (nav.current && !nav.current.contains(e.target as Node)) setTendina(null);
    };
    window.addEventListener("keydown", esc);
    window.addEventListener("pointerdown", fuori);
    return () => {
      window.removeEventListener("keydown", esc);
      window.removeEventListener("pointerdown", fuori);
    };
  }, [aperto, tendina]);

  const attivo = (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));

  return (
    <>
      <Link className="cerca-link" href="/cerca" aria-current={attivo("/cerca") ? "page" : undefined}>
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
          <circle cx="10.5" cy="10.5" r="6.5" />
          <path d="M15.5 15.5 21 21" />
        </svg>
        <span className="cerca-testo">Cerca</span>
      </Link>
      <button type="button" className="menu-button" aria-expanded={aperto} aria-controls={id} onClick={() => setAperto((v) => !v)}>
        <span className="menu-icon" aria-hidden="true">
          <i />
        </span>
        <span className="menu-label">Menu</span>
      </button>
      <nav ref={nav} id={id} className={`nav${aperto ? " open" : ""}`} aria-label="Sezioni">
        {PRINCIPALI.map(([href, label]) => (
          <Link key={href} href={href} aria-current={attivo(href) ? "page" : undefined}>
            {label}
          </Link>
        ))}
        {GRUPPI.map((g) => {
          const idGruppo = `${id}-${g.titolo.replace(/\W+/g, "-")}`;
          const dentro = g.voci.some(([href]) => attivo(href));
          const espanso = tendina === g.titolo;
          return (
            <div key={g.titolo} className="nav-gruppo">
              <button
                type="button"
                className={`nav-tendina${dentro ? " dentro" : ""}`}
                aria-expanded={espanso}
                aria-controls={idGruppo}
                onClick={() => setTendina(espanso ? null : g.titolo)}
              >
                {g.titolo}
                <span className="nav-freccia" aria-hidden="true" />
              </button>
              <span className="nav-titolo" aria-hidden="true">
                {g.titolo}
              </span>
              <ul id={idGruppo} className={`nav-sotto${espanso ? " aperta" : ""}`} aria-label={g.titolo}>
                {g.voci.map(([href, label]) => (
                  <li key={href}>
                    <Link href={href} aria-current={attivo(href) ? "page" : undefined}>
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </nav>
    </>
  );
}
