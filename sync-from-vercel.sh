#!/usr/bin/env bash
# Sincroniza en tiempo real mapa-visual-switch-laboratorios.json desde Vercel hacia /var/www/html/switch
# Uso: ./sync-from-vercel.sh        (bucle continuo cada 5s)
#      ./sync-from-vercel.sh --once (una sola vez, ideal para cron)

API_URL="${API_URL:-https://mapa-switch-laboratorios.vercel.app/api/state}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TARGET_JSON="${TARGET_JSON:-$SCRIPT_DIR/js/mapa-visual-switch-laboratorios.json}"
INTERVAL="${INTERVAL:-5}"
ONCE="${1:-}"

LAST_HASH=""
if [ -f "$TARGET_JSON" ]; then
  LAST_HASH="$(sha256sum "$TARGET_JSON" | awk '{print $1}')"
fi

echo "[SYNC] Origen: $API_URL"
echo "[SYNC] Destino: $TARGET_JSON (cada ${INTERVAL}s)"

sync_once() {
  local ts tmp_raw tmp_json new_hash
  ts="$(date +%s%3N 2>/dev/null || date +%s)"
  tmp_raw="$(mktemp)"
  tmp_json="${TARGET_JSON}.tmp"

  if curl -fsSL --max-time 15 -H "Cache-Control: no-cache" "${API_URL}?t=${ts}" -o "$tmp_raw"; then
    if command -v jq >/dev/null 2>&1; then
      if jq -e '(.data // .) | (.ports | type == "array" and length == 52)' "$tmp_raw" >/dev/null 2>&1; then
        jq '(.data // .)' "$tmp_raw" > "$tmp_json"
      else
        rm -f "$tmp_raw" "$tmp_json"
        return 1
      fi
    elif command -v python3 >/dev/null 2>&1; then
      python3 - "$tmp_raw" "$tmp_json" <<'PY'
import json, sys
with open(sys.argv[1], "r", encoding="utf-8") as f:
    raw = json.load(f)
data = raw.get("data", raw) if isinstance(raw, dict) else raw
assert isinstance(data, dict) and isinstance(data.get("ports"), list) and len(data["ports"]) == 52
with open(sys.argv[2], "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, indent=2)
    f.write("\n")
PY
    else
      echo "[$(date +%H:%M:%S)] Se requiere jq o python3 para extraer el JSON." >&2
      rm -f "$tmp_raw"
      return 1
    fi

    new_hash="$(sha256sum "$tmp_json" | awk '{print $1}')"
    if [ "$new_hash" != "$LAST_HASH" ]; then
      mv -f "$tmp_json" "$TARGET_JSON"
      LAST_HASH="$new_hash"
      echo "[$(date +%H:%M:%S)] Actualizado -> $TARGET_JSON"
    else
      rm -f "$tmp_json"
    fi
  else
    echo "[$(date +%H:%M:%S)] Error al consultar $API_URL" >&2
  fi
  rm -f "$tmp_raw"
}

while true; do
  sync_once
  [ "$ONCE" = "--once" ] && break
  sleep "$INTERVAL"
done
