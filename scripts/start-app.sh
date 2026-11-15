#!/usr/bin/env bash
# Ambiente local: levanta cnsv-kiosco en WSL sobre una copia limpia de la base.
# Lo ejecuta Playwright desde Windows (webServer). La plantilla no se modifica.
set -Eeuo pipefail

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BINARIO="$RAIZ/local/cnsv-kiosco"
PLANTILLA="$RAIZ/local/database.db"
EJECUCION="$RAIZ/.run"

[[ -f "$BINARIO" ]] || { echo "falta local/cnsv-kiosco (binario de Linux)" >&2; exit 1; }
[[ -f "$PLANTILLA" ]] || { echo "falta local/database.db (base plantilla)" >&2; exit 1; }
chmod +x "$BINARIO"

rm -rf "$EJECUCION"
mkdir -p "$EJECUCION"
cp "$PLANTILLA" "$EJECUCION/database.db"

# exec keeps this PID: tests read the app's memory from /proc/<pid>.
echo $$ >"$EJECUCION/app.pid"
# The log is checked at the end of the run (src/global-teardown.ts).
exec >"$EJECUCION/app.log" 2>&1
exec env \
    KIOSCO_DATABASE_PATH="$EJECUCION/database.db" \
    KIOSCO_BACKUP_DIR="$EJECUCION/backups" \
    KIOSCO_SERVER_ADDRESS="127.0.0.1:3299" \
    RUST_LOG=warn \
    "$BINARIO"
