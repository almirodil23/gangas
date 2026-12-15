import {chromium} from 'playwright';
import {search, detail} from '../src/scrape.js';
import {matchingItem} from '../src/rules.js';
import {readFile} from 'node:fs/promises';

const items = JSON.parse(await readFile(new URL('../config/items.json', import.meta.url), 'utf8'));
const browser = await chromium.launch({headless:false,args:['--disable-dev-shm-usage']});
const context = await browser.newContext({locale:'es-ES'});
try {
  for (const [query, limit] of [['olympus mju ii',75],['delonghi dedica arte ec885',65]]) {
    let links;
    try {links = await search(context,'vinted',query,limit);}
    catch(error) {console.log('SEARCH_ERROR',JSON.stringify({query,error:error.message}));continue;}
    console.log('SEARCH',JSON.stringify({query,links:links.length,first:links.slice(0,5)}));
    if (query === 'olympus mju ii' && links.length) {
      const page = await context.newPage();
      try {
        await page.goto(links[0],{waitUntil:'domcontentloaded',timeout:45000});
        await page.waitForTimeout(1500);
        const evidence = await page.evaluate(() => {
          const meta = name => document.querySelector(`meta[property="${name}"],meta[name="${name}"]`)?.content || '';
          const body=document.body.innerText;
          const regex=/(?:¡eliminado!|articulo eliminado|artículo eliminado|articulo vendido|artículo vendido)/ig;
          const hits=[...body.slice(0,1200).matchAll(regex)].map(m=>({match:m[0],position:m.index,context:body.slice(Math.max(0,m.index-80),m.index+100)}));
          return {ogTitle:meta('og:title'),productPrice:meta('product:price:amount'),productCurrency:meta('product:price:currency'),jsonLd:[...document.querySelectorAll('script[type="application/ld+json"]')].map(e=>e.textContent.slice(0,900)).slice(0,2),visibleText:body.slice(0,1000),hits};
        });
        console.log('RAW_FIRST_DETAIL',JSON.stringify(evidence));
      } finally {await page.close();}
    }
    for (const url of links.slice(0,5)) {
      try {
        const listing = await detail(context,'vinted',url);
        console.log('DETAIL',JSON.stringify({url,title:listing.title,price:listing.price,currency:listing.currency,available:listing.available,descriptionLength:listing.description.length,images:listing.images.length,match:matchingItem(items,listing)?.id || null}));
      } catch(error) {console.log('DETAIL_ERROR',JSON.stringify({url,error:error.message}));}
    }
  }
} finally {await browser.close();}
