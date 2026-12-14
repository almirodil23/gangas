import os
import re
import subprocess
import time

import undetected_chromedriver as uc

os.environ.setdefault('DISPLAY', ':2')
version = subprocess.check_output(['google-chrome-stable', '--version'], text=True)
major = int(re.search(r'\b(\d+)\.', version).group(1))
options = uc.ChromeOptions()
options.add_argument('--no-sandbox')
options.add_argument('--disable-dev-shm-usage')
driver = uc.Chrome(options=options, version_main=major, headless=False, no_sandbox=True)
try:
    driver.get('https://es.wallapop.com/search?max_sale_price=75&keywords=olympus+mju+ii&order_by=most_relevance')
    time.sleep(8)
    print('HOST UC', driver.title, driver.current_url,
          len(driver.find_elements('css selector', 'a[href*="/item/"]')), flush=True)
finally:
    driver.quit()
