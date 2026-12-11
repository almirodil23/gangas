import {chromium} from 'playwright';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {candidate,assessText} from './rules.js';
import {search,detail} from './scrape.js';
import {inspectImages} from './vision.js';

const config = JSON.parse(await readFile(new URL('../config/items.json',import.meta.url),'utf8'));
const storePath = new URL('../data/state.json',import.meta.url);
const dryRun = process.env.DRY_RUN !== 'false';
const interval = Math.max(15,Number(process.env.INTERVAL_MINUTES || 30));
const platforms = (process.env.PLATFORMS || 'wallapop').split(',').map(p=>p.trim()).filter(p=>['wallapop','vinted'].includes(p));
const selectedIds = new Set((process.env.ITEM_IDS || '').split(',').map(id=>id.trim()).filter(Boolean));
const items = selectedIds.size ? config.filter(item=>selectedIds.has(item.id)) : config;
const alertLimit = Math.max(1,Number(process.env.ALERT_LIMIT || 3));
let running = false;

async function state() {try {return JSON.parse(await readFile(storePath,'utf8'));} catch (e) {if (e.code==='ENOENT') return {}; throw e;}}
async function save(s) {await mkdir(new URL('../data/',import.meta.url),{recursive:true}); await writeFile(storePath,JSON.stringify(s,null,2));}
async function notify(listing,item,text,vision) {
  const body = `🔎 ${item.name}\n${listing.price} € (límite: <${item.maxPrice} €) · ${listing.platform}\n${text.reason}\nFotos: ${vision.reason}\n${listing.url}`;
  if (dryRun) {console.log('[DRY RUN]',body);return;}
  if (!process.env.WHAPI_TOKEN || !process.env.WHAPI_TO) throw new Error('Faltan WHAPI_TOKEN o WHAPI_TO');
  const response = await fetch('https://gate.whapi.cloud/messages/text',{method:'POST',headers:{authorization:`Bearer ${process.env.WHAPI_TOKEN}`,'content-type':'application/json'},body:JSON.stringify({to:process.env.WHAPI_TO,body}),signal:AbortSignal.timeout(20000)});
  if (!response.ok) throw new Error(`Whapi HTTP ${response.status}: ${(await response.text()).slice(0,200)}`);
}

async function cycle() {
  if (running) return;
  running=true;
  let browser;
  try {
    const previous = await state();
    const seen = new Set();
    let sent = 0;
    browser = await chromium.launch({headless:false,args:['--disable-dev-shm-usage']});
    const context = await browser.newContext({locale:'es-ES'});
    if (platforms.includes('wallapop')) {
      for (let attempt=1; attempt<=3; attempt++) {
        const page = await context.newPage();
        try {
          const response = await page.goto('https://es.wallapop.com/', {waitUntil:'domcontentloaded',timeout:45000});
          if (!response || response.status() >= 400) throw new Error(`Portada Wallapop HTTP ${response?.status() ?? 'sin respuesta'}; comprueba NordVPN`);
          await page.waitForTimeout(3000);
          break;
        } catch (error) {
          if (attempt === 3) throw error;
          console.warn(`Portada Wallapop, intento ${attempt}: ${error.message}`);
          await page.waitForTimeout(3000);
        } finally {await page.close();}
      }
    }
    for (const item of items) for (const platform of platforms) for (const query of item.queries) {
      let links;
      try {links = await search(context,platform,query,item.maxPrice);} catch(e) {console.error(e.message);continue;}
      console.log(`${item.id} ${platform} «${query}»: ${links.length} anuncios encontrados`);
      for (const url of links) {
        const key = `${item.id}:${platform}:${new URL(url).pathname}`;
        if (seen.has(key)) continue;
        seen.add(key);
        try {
          const listing = await detail(context,platform,url);
          if (previous[key]?.alerted && listing.price >= previous[key].price) continue;
          if (!candidate(item,listing)) continue;
          const text = assessText(listing);
          console.log(`Candidato «${listing.title}» ${listing.price} €: ${url} · texto ${text.status}`);
          if (text.status === 'reject') continue;
          const vision = await inspectImages(listing,{url:process.env.OLLAMA_URL,model:process.env.OLLAMA_MODEL,label:item.name});
          // La inspección visual solo descarta daños visibles; no certifica funcionamiento.
          if (vision.verdict !== 'ok') {console.log(`Revisión visual pendiente: ${url}: ${vision.reason}`);continue;}
          await notify(listing,item,text,vision);
          if (!dryRun) {previous[key]={price:listing.price,alerted:true,at:new Date().toISOString()};await save(previous);}
          if (!dryRun && ++sent >= alertLimit) return;
        } catch(e) {console.error(`${platform} ${url}: ${e.message}`);}
      }
    }
  } finally {await browser?.close();running=false;}
}

await cycle().catch(e=>console.error('Ciclo:',e));
if (process.env.ONCE !== 'true') setInterval(()=>cycle().catch(e=>console.error('Ciclo:',e)),interval*60_000);
