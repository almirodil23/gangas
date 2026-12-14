import {chromium} from 'playwright';

const browser=await chromium.launch({headless:false,args:['--disable-dev-shm-usage']});
const context=await browser.newContext({locale:'es-ES'});
const targets=[
  ['vinted','https://www.vinted.es/catalog?search_text=olympus%20mju%20ii&price_to=75&order=newest_first'],
  ['ebay','https://www.ebay.es/sch/i.html?_nkw=olympus+mju+ii&_udhi=75&_sop=10']
];
try {
  for (const [platform,url] of targets) {
    const page=await context.newPage();
    try {
      const response=await page.goto(url,{waitUntil:'domcontentloaded',timeout:45000});
      await page.waitForTimeout(5000);
      const data=await page.evaluate(() => ({
        title:document.title,
        links:[...new Set([...document.querySelectorAll('a[href]')].map(a=>a.href).filter(h=>h.includes('/items/')||h.includes('/itm/')))].slice(0,7),
        ld:[...document.querySelectorAll('script[type="application/ld+json"]')].map(s=>s.textContent.slice(0,500)).slice(0,2),
        body:document.body.innerText.slice(0,350)
      }));
      console.log(platform,JSON.stringify({status:response?.status(),url:page.url(),...data}));
    } catch (error) {console.log(platform,'ERROR',error.message);}
    finally {await page.close();}
  }
} finally {await browser.close();}
