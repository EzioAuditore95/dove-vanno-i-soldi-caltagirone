#!/usr/bin/env bash
# Scarica dal repository DoveVannoINostriSoldi SOLO i file che servono a
# scripts/estrai-dati.mjs (poche centinaia di MB invece dell'intero repository).
#
# Uso: bash scripts/scarica-upstream.sh            → .cache/upstream
#      UPSTREAM_DIR=/altra/cartella bash scripts/scarica-upstream.sh
set -euo pipefail

# Su Windows (Git Bash) i percorsi che iniziano con "/" verrebbero convertiti
# in percorsi di Windows: qui sono pattern di git, vanno lasciati come sono.
export MSYS_NO_PATHCONV=1

REPO="https://github.com/Italian-Builders-Org/DoveVannoINostriSoldi.git"
DEST="${UPSTREAM_DIR:-.cache/upstream}"
G="/src/data/generated"

# Il profilo ANAC del Comune sta nello shard che prende il nome dai primi due
# caratteri dello SHA-256 del codice IPA (vedi estrai-dati.mjs).
IPA="$(node -e 'process.stdout.write(require("./scripts/comune.config.json").citta.ipa)')"
SHARD="$(node -e 'process.stdout.write(require("node:crypto").createHash("sha256").update(process.argv[1]).digest("hex").slice(0, 2))' "$IPA")"

rm -rf "$DEST"
git clone --quiet --depth 1 --filter=blob:none --no-checkout "$REPO" "$DEST"
git -C "$DEST" sparse-checkout set --no-cone \
  "$G/siope-municipal-detail*.json" \
  "$G/siope-municipal-receipts-detail-*.json" \
  "$G/mef-irpef-[0-9]*.json" \
  "$G/integrated/catalog.json" \
  "$G/integrated/rows/pnrr-progetti.part-*" \
  "$G/integrated/rows/rgs-conto-annuale-occupazione-ente-*.part-*" \
  "$G/integrated/rows/rgs-conto-annuale-costo-*.part-*" \
  "$G/integrated/rows/mef-patrimonio-beni-*.part-*" \
  "$G/integrated/rows/mef-patrimonio-fabbricati-fermi-*.part-*" \
  "$G/integrated/rows/mim-scuole-statali-comuni.part-*" \
  "$G/anac-entity-procurement-page/meta.json" \
  "$G/anac-entity-procurement-page/entities/$SHARD.jsonl.gz"
git -C "$DEST" checkout --quiet

echo "Repository originale @ $(git -C "$DEST" rev-parse --short=12 HEAD) in $DEST ($(du -sh "$DEST" | cut -f1)), shard ANAC $SHARD"
