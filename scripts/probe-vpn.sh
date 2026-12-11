#!/usr/bin/env bash
set -euo pipefail
workdir=$(mktemp -d)
cleanup() {
  nordvpn disconnect >/dev/null 2>&1 || true
  if nordvpn status 2>/dev/null | grep -q '^Status: Disconnected'; then
    systemctl stop gangas-vpn-rollback.timer >/dev/null 2>&1 || true
  fi
  rm -rf "$workdir"
}
trap cleanup EXIT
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
    driver.get(url)
    time.sleep(4)
    clicked=False
    for frame in driver.find_elements('tag name','iframe'):
        driver.switch_to.frame(frame)
        for button in driver.find_elements('tag name','button'):
            if 'accept' in button.text.lower() or 'aceptar' in button.text.lower():
                try:
                    button.click()
                    clicked=True
                    break
                except Exception:
                    pass
        driver.switch_to.default_content()
        if clicked: break
    print('VPN cookie consent clicked:',clicked,flush=True)
    if clicked:
        time.sleep(2)
        driver.refresh()
        time.sleep(5)
    html=driver.page_source
    links=set(re.findall(r'href="([^"]*/item/[^"]+)"',html,re.I))
    print('VPN UC title:',driver.title[:160],flush=True)
    print('VPN UC DOM bytes:',len(html),'item links:',len(links),flush=True)
    print('VPN UC URL:',driver.current_url,flush=True)
    print('VPN UC body:',driver.find_element('tag name','body').text[:400].replace('\\n',' '),flush=True)
except Exception as error:
    print('VPN UC error:',type(error).__name__,str(error)[:250],flush=True)
finally:
    if driver: driver.quit()
PY
chown -R nobody:nogroup "$workdir"
systemd-run --unit=gangas-vpn-rollback --on-active=120s "$(command -v nordvpn)" disconnect
systemctl is-active --quiet gangas-vpn-rollback.timer
timeout 30s nordvpn connect Spain
printf 'VPN egress IP: '
curl -4 -fsS --max-time 10 https://api.ipify.org
echo
printf 'VPN Wallapop status: '
curl -4 -L -sS -o /dev/null -w '%{http_code}\n' --max-time 15 'https://es.wallapop.com/search?max_sale_price=75&keywords=olympus%20mju%20ii&order_by=most_relevance'
timeout --kill-after=5s 65s runuser -u nobody -- env HOME="$workdir" xvfb-run -a "$workdir/venv/bin/python" "$workdir/probe.py"
