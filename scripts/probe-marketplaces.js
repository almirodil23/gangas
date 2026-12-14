import {inspectImages} from '../src/vision.js';
import {chromium} from 'playwright';
const browser=await chromium.launch({headless:false,args:['--disable-dev-shm-usage']});
const context=await browser.newContext({locale:'es-ES'});
async function inspect(label,url) {
  const page=await context.newPage();
  try {
    const response=await page.goto(url,{waitUntil:'domcontentloaded',timeout:45000});
    await page.waitForTimeout(3000);
    const data=await page.evaluate(() => ({
      title:document.title,
      metas:Object.fromEntries(['og:title','og:description','og:image','product:price:amount','product:price:currency'].map(k=>[k,document.querySelector(`meta[property="${k}"]`)?.content||''])),
      links:[...new Set([...document.querySelectorAll('a[href]')].map(a=>a.href).filter(h=>h.includes('/items/')||h.includes('/itm/')))].slice(0,3),
      ld:[...document.querySelectorAll('script[type="application/ld+json"]')].map(s=>s.textContent.slice(0,1000)).slice(0,2),
      body:document.body.innerText.slice(0,600),
      images:[...document.querySelectorAll('main img, article img')].map(i=>i.currentSrc||i.src).filter(Boolean).slice(0,3)
    }));
    console.log(label,JSON.stringify({status:response?.status(),url:page.url(),...data}));
    return data;
  } catch (error) {console.log(label,'ERROR',error.message);}
  finally {await page.close();}
}
try {
  const v=await inspect('vinted search','https://www.vinted.es/catalog?search_text=olympus%20mju%20ii&price_to=75&order=newest_first');
  if (v?.links?.[0]) {
    const detail=await inspect('vinted detail',v.links[0]);
    if (detail?.images?.length) console.log('vinted photo review',JSON.stringify(await inspectImages({platform:'vinted',title:detail.metas?.['og:title'] || detail.title,images:detail.images},{apiKey:process.env.OPENAI_API_KEY,label:'Olympus mju II'})));
  }
  await inspect('ebay home','https://www.ebay.es/');
  await inspect('ebay search','https://www.ebay.es/sch/i.html?_nkw=olympus+mju+ii&_udhi=75&_sop=10&LH_BIN=1');
} finally {await browser.close();}
