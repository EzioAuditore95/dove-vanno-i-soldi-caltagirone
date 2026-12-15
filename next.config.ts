import type { NextConfig } from "next";

// Header di sicurezza per tutte le pagine. Il sito non carica nulla da altri
// domini (i caratteri sono serviti da Next.js stesso), quindi la Content Security
// Policy ammette solo il sito. 'unsafe-inline' serve agli script e agli stili che
// Next.js scrive nella pagina: con le pagine statiche e il prerendering parziale
// non si possono usare i nonce (node_modules/next/dist/docs/01-app/02-guides/content-security-policy.md).
// In sviluppo React chiede anche 'unsafe-eval'.
const sviluppo = process.env.NODE_ENV === "development";

export const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${sviluppo ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "upgrade-insecure-requests",
].join("; ");

export const HEADER_SICUREZZA = [
  { key: "Content-Security-Policy", value: CSP },
  { key: "Strict-Transport-Security", value: "max-age=63072000" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: HEADER_SICUREZZA }];
  },
};

export default nextConfig;
