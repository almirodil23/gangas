import {priceFromText} from './rules.js';

const platforms = {
  wallapop: (q,maxPrice) => `https://es.wallapop.com/search?max_sale_price=${encodeURIComponent(maxPrice)}&keywords=${encodeURIComponent(q)}&order_by=newest`,
  vinted: (q,maxPrice) => `https://www.vinted.es/catalog?search_text=${encodeURIComponent(q)}&price_to=${encodeURIComponent(maxPrice)}&order=newest_first`,
  ebay: (q,maxPrice) => `https://www.ebay.es/sch/i.html?_nkw=${encodeURIComponent(q)}&_udhi=${encodeURIComponent(maxPrice)}&_sop=10&LH_BIN=1`,
};
const allowed = {wallapop:['es.wallapop.com'],vinted:['www.vinted.es'],ebay:['www.ebay.es']};
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

export function unavailableVintedItem({availability = '', title = ''}) {
  return /(?:SoldOut|OutOfStock|Discontinued)/i.test(String(availability)) ||
    /^(?:¡?eliminado!?|artículo (?:eliminado|vendido))$/i.test(String(title).trim());
}

export async function search(browser, platform, query, maxPrice = 75) {
  const page = await browser.newPage();
  try {
    for (let attempt=1; attempt<=2; attempt++) {
      try {
        const response = await page.goto(platforms[platform](query,maxPrice), {waitUntil:'domcontentloaded',timeout:45000});
        if (!response || response.status() >= 400) throw new Error(`${platform}: HTTP ${response?.status() ?? 'sin respuesta'}`);
        break;
      } catch (error) {
        if (attempt === 2) throw error;
        await page.waitForTimeout(3000);
      }
    }
    await page.waitForTimeout(4500);
    const links = await page.locator('a[href]').evaluateAll((anchors, p) => {
      const rx = p === 'vinted' ? /\/items\/\d+/ : p === 'ebay' ? /\/itm\/(?:[^/]+\/)?\d+/ : /\/item\/[^/?]+-\d+/;
      return [...new Set(anchors.map(a => a.href).filter(h => rx.test(new URL(h).pathname)))].slice(0,20);
    }, platform);
    if (!links.length) throw new Error(`${platform}: no se encontraron anuncios (revisar estructura, bloqueo o resultados)`);
    return links.filter(h => allowed[platform].includes(new URL(h).hostname));
  } finally { await page.close(); }
}

export async function detail(browser, platform, url) {
  if (!allowed[platform].includes(new URL(url).hostname)) throw new Error('Dominio inesperado');
  const page = await browser.newPage();
  try {
    const response = await page.goto(url,{waitUntil:'domcontentloaded',timeout:45000});
    if (!response || response.status() >= 400) throw new Error(`Anuncio HTTP ${response?.status() ?? 'sin respuesta'}`);
    await page.waitForTimeout(1200);
    const fields = await page.evaluate(() => {
      const next = document.querySelector('#__NEXT_DATA__');
      if (next && location.hostname.endsWith('wallapop.com')) {
        try {
          const item = JSON.parse(next.textContent).props?.pageProps?.item;
          if (item?.title && item?.price?.cash?.amount) {
            return {
              title: item.title.original || item.title.translated || '',
              description: item.description?.original || item.description?.translated || '',
              price: item.price.cash.amount,
              images: (item.images || []).map(image => image.urls?.big || image.urls?.medium).filter(Boolean).slice(0,5)
            };
          }
        } catch { /* En caso de cambio de formato, usar metadatos de la página. */ }
      }
      const meta = (key) => document.querySelector(`meta[property="${key}"],meta[name="${key}"]`)?.content || '';
      const ld = [...document.querySelectorAll('script[type="application/ld+json"]')].flatMap(s => {try { const x=JSON.parse(s.textContent); return Array.isArray(x)?x:[x];} catch {return [];} });
      const product = ld.flatMap(x => x['@graph'] || [x]).find(x => /Product/i.test(String(x['@type'] || ''))) || {};
      const offer = Array.isArray(product.offers)?product.offers[0]:product.offers || {};
      const images = [...new Set([...(Array.isArray(product.image)?product.image:[product.image]),meta('og:image'),...Array.from(document.querySelectorAll('main img, article img')).map(i => i.currentSrc || i.src)].filter(Boolean))].slice(0,5);
      // El texto general de Vinted puede mencionar «artículo vendido» aunque
      // la ficha abierta siga disponible. Usar solo datos de esta ficha.
      const availability = String(offer.availability || meta('product:availability'));
      const title = product.name || meta('og:title') || document.querySelector('h1')?.textContent || '';
      return {title,description:product.description || meta('og:description') || meta('description') || '',price:offer.price || '',currency:offer.priceCurrency || '',availability,images};
    });
    const price = Number(String(fields.price).replace(',','.')) || (platform === 'wallapop' ? priceFromText(fields.title) || priceFromText(await page.locator('body').innerText()) : null);
    return {...fields,title:String(fields.title).trim(),description:String(fields.description).trim(),price,available:platform !== 'vinted' || !unavailableVintedItem(fields),images:fields.images.filter(u => {try {return new URL(u).protocol === 'https:';} catch{return false;}}),url,platform};
  } finally { await page.close(); await delay(1200); }
}
