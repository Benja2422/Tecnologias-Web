#!/usr/bin/env bash
# Actualiza la API en la Raspberry Pi: baja los cambios de GitHub, publica y reinicia el servicio.
# Uso (desde la raíz del repositorio en la Pi):  bash backend/deploy/actualizar.sh
set -euo pipefail

REPO="$(cd "$(dirname "$0")/../.." && pwd)"
DESTINO="$HOME/api"

cd "$REPO"
git pull

cd "$REPO/backend"
if [ ! -f appsettings.json ]; then
  echo "Falta backend/appsettings.json: cópialo desde appsettings.Example.json y completa los datos." >&2
  exit 1
fi

dotnet publish -c Release -o "$DESTINO"
sudo systemctl restart todomart-api
sleep 3
systemctl --no-pager --lines=5 status todomart-api
curl -s http://localhost:5000/api/health && echo
