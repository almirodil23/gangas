#!/usr/bin/env bash
set -u
tmpdir=$(mktemp -d)
trap 'rm -rf "$tmpdir"' EXIT
chown nobody:nogroup "$tmpdir"
url='https://es.wallapop.com/search?max_sale_price=75&keywords=olympus%20mju%20ii&order_by=most_relevance'
google-chrome-stable --version
timeout 45s runuser -u nobody -- env HOME="$tmpdir" google-chrome-stable \
  --headless=new --disable-gpu --disable-dev-shm-usage --no-first-run \
  --user-data-dir="$tmpdir/profile" --dump-dom "$url" \
  > "$tmpdir/page.html" 2> "$tmpdir/browser.log"
result=$?
python3 - "$tmpdir/page.html" "$tmpdir/browser.log" "$result" <<'PY'
import re,sys,html
page=open(sys.argv[1],errors='replace').read()
log=open(sys.argv[2],errors='replace').read()
title=re.search(r'<title[^>]*>(.*?)</title>',page,re.I|re.S)
links=set(re.findall(r'href=["\']([^"\']*/item/[^"\']+)["\']',page,re.I))
print('Chrome exit:',sys.argv[3])
print('Page title:',html.unescape(title.group(1).strip())[:180] if title else '(missing)')
print('DOM bytes:',len(page),'item links:',len(links))
print('Blocked words:',[w for w in ('Access Denied','Forbidden','captcha','robot') if w.lower() in page.lower()][:4])
print('Browser error sample:',log[-300:] if sys.argv[3]!='0' else '(none)')
PY
