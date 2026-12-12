import type { MetadataRoute } from "next";
import { segnali, TUTTI_I_DATASET } from "@/lib/dati";
import { PAGINE, SITE_URL } from "@/lib/sito";

// Data dell'ultimo aggiornamento dei dati: la più recente tra quelle di generazione dei file.
const aggiornato = TUTTI_I_DATASET.map((d) => (d as { generato?: string }).generato)
  .filter((g): g is string => !!g)
  .sort()
  .at(-1);

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = aggiornato ? new Date(aggiornato) : undefined;
  return [
    ...PAGINE.map((p) => ({ url: `${SITE_URL}${p === "/" ? "" : p}`, lastModified, changeFrequency: "weekly" as const, priority: p === "/" ? 1 : 0.7 })),
    ...segnali.map((s) => ({ url: `${SITE_URL}/cosa-non-va/${s.id}`, lastModified, changeFrequency: "weekly" as const, priority: 0.5 })),
  ];
}
