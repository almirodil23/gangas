#!/usr/bin/env bash
set -u
old=$(nordvpn status | sed -n 's/^Hostname: //p' | sed 's/\.nordvpn\.com$//')
echo "Servidor anterior: ${old:-desconocido}"
nordvpn disconnect
sleep 2
if ! nordvpn connect es342; then
  echo 'Conexión a es342 fallida; recuperando el servidor anterior'
  nordvpn connect "$old" || true
fi
new=$(nordvpn status | sed -n 's/^Hostname: //p' | sed 's/\.nordvpn\.com$//')
echo "Servidor nuevo: ${new:-desconocido}"
nordvpn status | grep '^Status:'
