/** Segno del sito: un fiore a quattro petali, come le piastrelle di maiolica di Caltagirone, con una moneta al centro. Disegno originale, non è lo stemma del Comune. */
export function Marchio({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <rect width="32" height="32" rx="9" fill="#ffffff" />
      <g fill="#a30b08">
        <circle cx="16" cy="9.8" r="5.2" />
        <circle cx="16" cy="22.2" r="5.2" />
        <circle cx="9.8" cy="16" r="5.2" />
        <circle cx="22.2" cy="16" r="5.2" />
      </g>
      <circle cx="16" cy="16" r="3.3" fill="#ffffff" />
      <g fill="#a30b08" opacity=".55">
        <circle cx="6" cy="6" r="1.7" />
        <circle cx="26" cy="6" r="1.7" />
        <circle cx="6" cy="26" r="1.7" />
        <circle cx="26" cy="26" r="1.7" />
      </g>
    </svg>
  );
}
