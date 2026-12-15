import type { MetadataRoute } from "next";
import { segnali, ultimoAggiornamento } from "@/lib/dati";
import { PAGINE, SITE_URL } from "@/lib/sito";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = ultimoAggiornamento ? new Date(ultimoAggiornamento) : undefined;
  return [
    ...PAGINE.map((p) => ({ url: `${SITE_URL}${p === "/" ? "" : p}`, lastModified, changeFrequency: "weekly" as const, priority: p === "/" ? 1 : 0.7 })),
    ...segnali.map((s) => ({ url: `${SITE_URL}/cosa-non-va/${s.id}`, lastModified, changeFrequency: "weekly" as const, priority: 0.5 })),
  ];
}
