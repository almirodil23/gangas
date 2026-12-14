import {chromium} from 'playwright';
import {readFile} from 'node:fs/promises';
import {search} from '../src/scrape.js';
import {wasReviewed} from '../src/state.js';

const state=JSON.parse(await readFile(new URL('../data/state.json',import.meta.url),'utf8'));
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
          console.log('WALLAPOP ORDER',order || '(none)',response?.status(),await probe.title(),await probe.locator('a[href*="/item/"]').count());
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
      console.log(platform,'LINK COUNT',await page.locator('a[href*="/item/"] , a[href*="/items/"]').count());
    } finally {await page.close();}
    try {
      const links=await search(context,platform,'olympus mju 1',75);
      console.log(platform,'LINKS',links.length,'REVIEWED',links.filter(url=>wasReviewed(state,platform,url)).length);
    } catch (error) {console.log(platform,'ERROR',error.message);}
  }
} finally {await browser.close();}
