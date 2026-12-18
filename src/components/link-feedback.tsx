"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

function LinkConPagina() {
  const pagina = usePathname();
  const href = pagina && pagina !== "/feedback" ? `/feedback?pagina=${encodeURIComponent(pagina)}` : "/feedback";
  return <Link href={href}>Scrivici</Link>;
}

/** Link al modulo «Scrivici» che porta con sé la pagina da cui si parte. */
export function LinkFeedback() {
  return (
    <Suspense fallback={<Link href="/feedback">Scrivici</Link>}>
      <LinkConPagina />
    </Suspense>
  );
}
