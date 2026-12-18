import {chromium} from 'playwright';

const proxy = process.env.WALLAPOP_PROXY;
if (!proxy?.startsWith('socks5://')) throw new Error('Configura WALLAPOP_PROXY como proxy SOCKS5');

const browser = await chromium.launch({headless:false,args:['--disable-dev-shm-usage']});
try {
  const normal = await browser.newContext({locale:'es-ES'});
  const home = await browser.newContext({locale:'es-ES',proxy:{server:proxy}});
  try {
    const directPage = await normal.newPage();
    await directPage.goto('https://api.ipify.org',{timeout:30000});
    const directIp = (await directPage.locator('body').innerText()).trim();
    const page = await home.newPage();
    await page.goto('https://api.ipify.org',{timeout:30000});
    const exitIp = (await page.locator('body').innerText()).trim();
    console.log(`Salida directa: ${directIp}; salida Android: ${exitIp}`);
    if (!/^\d{1,3}(?:\.\d{1,3}){3}$/.test(exitIp) || exitIp === directIp) throw new Error('El proxy no está usando otra salida IPv4');
    for (const order of ['most_relevance','newest']) {
      const response = await page.goto(`https://es.wallapop.com/search?max_sale_price=75&keywords=olympus+mju+ii&order_by=${order}`,{waitUntil:'domcontentloaded',timeout:45000});
      await page.waitForTimeout(6000);
      const links = await page.locator('a[href*="/item/"]').count();
      const title = await page.title();
      console.log(`Wallapop ${order}: HTTP ${response?.status()} · ${title} · ${links} enlaces`);
      if (response?.status() !== 200 || links < 1) {
        const excerpt = (await page.locator('body').innerText()).replace(/\s+/g,' ').slice(0,250);
        console.log(`Wallapop ${order}: página recibida: ${excerpt}`);
        throw new Error(`Wallapop ${order} no devolvió anuncios por la salida Android`);
      }
    }
  } finally {await home.close();await normal.close();}
} finally {await browser.close();}
