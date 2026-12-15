// Header di sicurezza: presenti su tutte le pagine e senza eccezioni pericolose in produzione.
import assert from "node:assert/strict";
import { test } from "node:test";

test("header di sicurezza su tutte le pagine", async () => {
  const { default: config, CSP } = await import("../next.config.ts");
  const regole = await config.headers();
  const tutte = regole.find((r) => r.source === "/:path*");
  assert.ok(tutte, "manca la regola per tutte le pagine");
  const chiavi = tutte.headers.map((h) => h.key);
  for (const k of ["Content-Security-Policy", "Strict-Transport-Security", "X-Content-Type-Options", "X-Frame-Options", "Referrer-Policy", "Permissions-Policy"]) {
    assert.ok(chiavi.includes(k), k);
  }
  assert.match(CSP, /default-src 'self'/);
  assert.match(CSP, /frame-ancestors 'none'/);
  assert.match(CSP, /object-src 'none'/);
  assert.equal(config.poweredByHeader, false);
});

test("in produzione niente unsafe-eval", async () => {
  if (process.env.NODE_ENV === "development") return;
  const { CSP } = await import("../next.config.ts");
  assert.doesNotMatch(CSP, /unsafe-eval/);
});
