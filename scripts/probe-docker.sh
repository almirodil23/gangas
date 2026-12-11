#!/usr/bin/env bash
set -euo pipefail
nordvpn status | grep '^Status:'
docker run --rm --pull=missing curlimages/curl:latest -4 -fsS --max-time 15 https://api.ipify.org
echo
docker run --rm --pull=missing curlimages/curl:latest -4 -L -sS -o /dev/null -w 'Docker bridge Wallapop HTTP %{http_code}\n' --max-time 20 'https://es.wallapop.com/search?max_sale_price=75&keywords=olympus%20mju%20ii&order_by=most_relevance'
