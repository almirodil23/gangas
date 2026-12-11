#!/usr/bin/env bash
set -euo pipefail
workdir=$(mktemp -d)
trap 'rm -rf "$workdir"' EXIT
nordvpn status | grep -q '^Status: Connected' || { echo 'VPN not connected; skipping'; exit 0; }
python3 -m venv "$workdir/venv"
"$workdir/venv/bin/pip" -q install --no-input --disable-pip-version-check 'setuptools>=70' 'undetected-chromedriver==3.5.5'
cat > "$workdir/probe.py" <<'PY'
import re,time
import undetected_chromedriver as uc

url='https://es.wallapop.com/search?max_sale_price=75&keywords=olympus%20mju%20ii&order_by=most_relevance'
driver=None
try:
    driver=uc.Chrome(browser_executable_path='/usr/bin/google-chrome-stable',version_main=148,headless=False,use_subprocess=False)
    driver.set_page_load_timeout(30)
    driver.get('https://es.wallapop.com/')
    time.sleep(3)
    print('UC home title:',driver.title[:160],flush=True)
    driver.get(url)
    time.sleep(6)
    source=driver.page_source
    links=set(re.findall(r'href=["\']([^"\']*/item/[^"\']+)["\']',source,re.I))
    print('UC page title:',driver.title[:160],flush=True)
    print('UC DOM bytes:',len(source),'item links:',len(links),flush=True)
    if links:
        first=sorted(links)[0]
        driver.get('https://es.wallapop.com'+first if first.startswith('/') else first)
        time.sleep(3)
        print('UC detail title:',driver.title[:160],flush=True)
        print('UC detail JSON:',bool(driver.execute_script("return document.querySelector('#__NEXT_DATA__')")),flush=True)
except Exception as error:
    print('UC diagnostic error:',type(error).__name__,str(error)[:350],flush=True)
finally:
    if driver:
        driver.quit()
PY
if ! command -v xvfb-run >/dev/null; then
    apt-get update -qq
    DEBIAN_FRONTEND=noninteractive apt-get install -y -qq xvfb xauth
fi
chown -R nobody:nogroup "$workdir"
timeout --kill-after=5s 100s runuser -u nobody -- env HOME="$workdir" xvfb-run -a "$workdir/venv/bin/python" "$workdir/probe.py"
