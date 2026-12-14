import {chromium} from 'playwright';
import {readFile} from 'node:fs/promises';
import {search, detail} from '../src/scrape.js';
import {candidate, assessText} from '../src/rules.js';
import {listingKey, wasReviewed} from '../src/state.js';

const state=JSON.parse(await readFile(new URL('../data/state.json',import.meta.url),'utf8'));
const item={id:'olympus-mju-i',maxPrice:75};
const browser=await chromium.launch({headless:false,args:['--disable-dev-shm-usage']});
const context=await browser.newContext({locale:'es-ES'});
try {
  for (const platform of ['wallapop','vinted']) {
    if (platform==='wallapop') {
      for (const order of ['most_relevance','most_recent','']) {
        const probe=await context.newPage();
        const failures=[];
        probe.on('response',response=>{if(response.status()>=400 && failures.length<15) failures.push({status:response.status(),url:response.url().split('?')[0]});});
        try {
          const target=`https://es.wallapop.com/search?max_sale_price=75&keywords=olympus+mju+ii${order ? `&order_by=${order}` : ''}`;
          const response=await probe.goto(target,{waitUntil:'domcontentloaded',timeout:45000});
          await probe.waitForTimeout(6000);
          console.log('WALLAPOP ORDER',order || '(none)',response?.status(),await probe.title(),await probe.locator('a[href*="/item/"]').count(),(await probe.locator('body').innerText()).slice(-400).replace(/\s+/g,' '));
          console.log('WALLAPOP NETWORK',JSON.stringify(failures));
        } catch (error) {console.log('WALLAPOP ORDER ERROR',order,error.message);}
        finally {await probe.close();}
      }
    }
    const url=platform==='wallapop'
      ? 'https://es.wallapop.com/search?max_sale_price=75&keywords=olympus%20mju%201&order_by=newest'
      : 'https://www.vinted.es/catalog?search_text=olympus%20mju%201&price_to=75&order=newest_first';
    const page=await context.newPage();
    try {
      const response=await page.goto(url,{waitUntil:'domcontentloaded',timeout:45000});
      await page.waitForTimeout(6000);
      console.log(platform,'HTTP',response?.status(),'URL',page.url(),'TITLE',await page.title());
      const info=await page.evaluate(() => ({
        itemLinks:[...document.querySelectorAll('a[href]')].map(a=>a.getAttribute('href')).filter(h=>h.includes('/item')||h.includes('/items')).slice(0,8),
        excerpt:document.body.innerText.slice(0,400).replace(/\s+/g,' ')
      }));
      console.log(platform,'PAGE',JSON.stringify(info));
    } finally {await page.close();}
    try {
      const links=await search(context,platform,'olympus mju 1',75);
      console.log(platform,'LINKS',links.length,'REVIEWED',links.filter(url=>wasReviewed(state,platform,url)).length);
      for (const link of links.slice(0,3)) {
        const listing=await detail(context,platform,link);
        console.log(platform,'SAMPLE',JSON.stringify({key:listingKey(platform,link),title:listing.title,price:listing.price,description:listing.description.slice(0,120),images:listing.images.length,candidate:candidate(item,listing),text:assessText(listing).status}));
      }
    } catch (error) {console.log(platform,'ERROR',error.message);}
  }
} finally {await browser.close();}
