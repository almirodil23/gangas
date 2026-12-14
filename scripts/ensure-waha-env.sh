#!/bin/sh
set -eu
cd /opt/gangas-bot
umask 077
mkdir -p data
if [ ! -f data/waha.env ]; then
  key=$(openssl rand -hex 32)
  password=$(openssl rand -hex 24)
  cat > data/waha.env <<CONFIG
WAHA_API_KEY=$key
WAHA_API_KEY_PLAIN=$key
WAHA_DASHBOARD_USERNAME=admin
WAHA_DASHBOARD_PASSWORD=$password
WHATSAPP_DEFAULT_ENGINE=GOWS
WHATSAPP_SWAGGER_ENABLED=false
WAHA_PRINT_QR=false
CONFIG
fi
chmod 600 data/waha.env
