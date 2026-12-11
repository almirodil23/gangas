"""Compara la búsqueda pública de Wallapop con la prueba del servidor."""
import os
import re
import time
import undetected_chromedriver as uc

URL = "https://es.wallapop.com/search?max_sale_price=75&keywords=olympus%20mju%20ii&order_by=most_relevance"

driver = uc.Chrome(headless=False, version_main=int(os.environ.get("UC_CHROME_MAJOR", "158")))
try:
    driver.set_page_load_timeout(30)
    driver.get(URL)
    time.sleep(8)
    html = driver.page_source
    links = set(re.findall(r'href=["\']([^"\']*/item/[^"\']+)["\']', html, re.I))
    print("URL:", driver.current_url)
    print("Título:", driver.title)
    print("Tamaño HTML:", len(html), "Enlaces de anuncios:", len(links))
    print("Primeros enlaces:", sorted(links)[:3])
finally:
    driver.quit()
