#!/usr/bin/env bash
set -euo pipefail
nordvpn status | grep -q '^Status: Connected' || { echo 'VPN not connected; skipping'; exit 0; }
node --version
workdir=$(mktemp -d)
trap 'rm -rf "$workdir"' EXIT
cd "$workdir"
npm install --silent --no-audit --no-fund playwright@1.65.2
cat > probe.mjs <<'JS'
import {chromium} from 'playwright';
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome-stable',headless:false,args:['--disable-dev-shm-usage']});
const page=await browser.newPage();
try {
  await page.goto('https://es.wallapop.com/',{waitUntil:'domcontentloaded',timeout:45000});
  console.log('PW home title:',await page.title());
  const response=await page.goto('https://es.wallapop.com/search?max_sale_price=75&keywords=olympus%20mju%20ii&order_by=most_relevance',{waitUntil:'domcontentloaded',timeout:45000});
  await page.waitForTimeout(5000);
  console.log('PW search status:',response.status(),'title:',await page.title());
  console.log('PW item links:',await page.locator('a[href*="/item/"]').count());
} finally {await browser.close();}
JS
chown -R nobody:nogroup "$workdir"
timeout --kill-after=5s 90s runuser -u nobody -- env HOME="$workdir" xvfb-run -a node probe.mjs
