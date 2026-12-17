import {chromium} from 'playwright';
import {readFile,writeFile,mkdir,rename} from 'node:fs/promises';
import {candidate,matchingItem,assessText} from './rules.js';
import {search,detail} from './scrape.js';
import {inspectImages} from './vision.js';
import {listingKey,wasReviewed} from './state.js';
import {searchEbay,detailEbay,ebayCredentials,ebayMarketplaces,marketForCycle} from './ebay.js';
import {notify} from './notify.js';

const config = JSON.parse(await readFile(new URL('../config/items.json',import.meta.url),'utf8'));
const storePath = new URL('../data/state.json',import.meta.url);
const dryRun = process.env.DRY_RUN !== 'false';
const interval = Math.max(10,Number(process.env.INTERVAL_MINUTES || 10));
const platforms = (process.env.PLATFORMS || 'wallapop').split(',').map(p=>p.trim()).filter(p=>['wallapop','vinted','ebay'].includes(p));
const selectedIds = new Set((process.env.ITEM_IDS || '').split(',').map(id=>id.trim()).filter(Boolean));
const items = selectedIds.size ? config.filter(item=>selectedIds.has(item.id)) : config;
const alertLimit = Math.max(1,Number(process.env.ALERT_LIMIT || 3));
let running = false;
let scanIndex = 0;

async function state() {try {return JSON.parse(await readFile(storePath,'utf8'));} catch (e) {if (e.code==='ENOENT') return {}; throw e;}}
async function save(s) {await mkdir(new URL('../data/',import.meta.url),{recursive:true}); const temp=new URL('../data/state.json.tmp',import.meta.url); await writeFile(temp,JSON.stringify(s,null,2)); await rename(temp,storePath);}
function message(listing,item,text,vision) {return `🔎 ${item.name}\n${listing.price} € (límite: <${item.maxPrice} €) · ${listing.platform}\n${text.reason}\nFotos: ${vision.reason}\n${listing.url}`;}
async function cycle() {
  if (running) return;
  running=true;
  let browser;
  let context;
  let wallapopContext;
  let reviewed=0, skipped=0;
  const counts=Object.fromEntries(platforms.map(platform=>[platform,{found:0,reviewed:0,skipped:0,candidates:0,alerts:0,errors:0}]));
  try {
    const previous = await state();
    const markets = ebayMarketplaces();
    // Un mercado por ciclo: España se alterna con los otros siete para respetar la cuota diaria.
    const ebayMarkets = [marketForCycle(markets,scanIndex)];
    const offset = scanIndex++ * 8 % items.length;
    const scanItems = [...items.slice(offset),...items.slice(0,offset)];
    let ebayDetails = 0;
    const seen = new Set();
    let sent = 0;
    if (!dryRun) for (const [key, record] of Object.entries(previous)) {
      if (!record.pendingMessage || sent >= alertLimit) continue;
      try {await notify(record.pendingMessage); record.alerted=true; delete record.pendingMessage; record.sentAt=new Date().toISOString(); await save(previous); sent++;}
      catch(error) {console.error(`Aviso pendiente ${key}: ${error.message}`);}
    }
    if (platforms.some(platform => platform !== 'ebay')) browser = await chromium.launch({headless:false,args:['--disable-dev-shm-usage']});
    context = browser ? await browser.newContext({locale:'es-ES'}) : null;
    const wallapopProxy = process.env.WALLAPOP_PROXY;
    wallapopContext = context && platforms.includes('wallapop') && wallapopProxy
      ? await browser.newContext({locale:'es-ES',proxy:{server:wallapopProxy}})
      : context;
    const contextFor = platform => platform === 'wallapop' ? wallapopContext : context;
    if (platforms.includes('wallapop')) {
      for (let attempt=1; attempt<=3; attempt++) {
        const page = await wallapopContext.newPage();
        try {
          const response = await page.goto('https://es.wallapop.com/', {waitUntil:'domcontentloaded',timeout:45000});
          if (!response || response.status() >= 400) throw new Error(`Portada Wallapop HTTP ${response?.status() ?? 'sin respuesta'}`);
          await page.waitForTimeout(3000);
          break;
        } catch (error) {
          if (attempt === 3) throw error;
          console.warn(`Portada Wallapop, intento ${attempt}: ${error.message}`);
          await page.waitForTimeout(3000);
        } finally {await page.close();}
      }
    }
    for (const item of scanItems) for (const platform of platforms) for (const query of item.queries) for (const marketplace of (platform === 'ebay' ? ebayMarkets : [''])) {
      let results;
      try {results = platform === 'ebay' ? await searchEbay(query,item.maxPrice,ebayCredentials(),marketplace) : (await search(contextFor(platform),platform,query,item.maxPrice)).map(url => ({url}));}
      catch(e) {counts[platform].errors++; console.error(e.message);continue;}
      counts[platform].found+=results.length;
      console.log(`${item.id} ${platform} ${marketplace} «${query}»: ${results.length} anuncios encontrados`);
      for (const result of results) {
        const {url} = result;
        const key = listingKey(platform,url);
        // Las fichas de Vinted procesadas por el parser anterior podían estar
        // marcadas como no disponibles por texto genérico de la página.
        const old = previous[key];
        const retryOldVinted = platform === 'vinted' && old?.status === 'irrelevant' && !old.parserVersion &&
          items.some(entry=>candidate(entry,{...old,platform,available:true,currency:'EUR'}));
        if (seen.has(key) || wasReviewed(previous,platform,url) && !retryOldVinted) {skipped++;counts[platform].skipped++;continue;}
        seen.add(key);
        try {
          // La búsqueda de eBay ya trae título y precio: no pedir detalles para artículos claramente ajenos.
          const maybeMatch = platform !== 'ebay' || items.some(entry=>candidate(entry,result)) ||
            item.id === 'olympus-mju-i' && /\b(?:mju|stylus)\b/i.test(result.title);
          if (platform === 'ebay' && maybeMatch && ebayDetails >= 8) continue;
          if (platform === 'ebay' && maybeMatch) ebayDetails++;
          const listing = platform === 'ebay' ? (maybeMatch ? await detailEbay(result,ebayCredentials()) : result) : await detail(contextFor(platform),platform,url);
          const match=matchingItem(items,listing);
          const record={reviewed:true,itemId:match?.id || item.id,title:listing.title,price:listing.price,url,status:'irrelevant',at:new Date().toISOString(),...(platform === 'vinted' ? {parserVersion:2} : {})};
          previous[key]=record;
          reviewed++;
          counts[platform].reviewed++;
          if (!match) {await save(previous);continue;}
          counts[platform].candidates++;
          const text = assessText(listing);
          record.status=text.status;
          console.log(`Candidato «${listing.title}» ${listing.price} €: ${url} · texto ${text.status}`);
          if (text.status !== 'pass') {await save(previous);continue;}
          const vision = await inspectImages(listing,{apiKey:process.env.OPENAI_API_KEY,model:process.env.OPENAI_MODEL,label:match.name});
          // La inspección visual solo descarta daños visibles; no certifica funcionamiento.
          record.status=vision.verdict;
          if (vision.verdict === 'unavailable') record.reviewed=false; // Reintentar si la API o las fotos fallan.
          if (vision.verdict !== 'ok') {console.log(`Revisión visual pendiente: ${url}: ${vision.reason}`);await save(previous);continue;}
          const body=message(listing,match,text,vision);
          if (dryRun) console.log('[DRY RUN]',body);
          else {
            record.pendingMessage=body;
            if (sent < alertLimit) {
              try {await notify(body);record.alerted=true;record.sentAt=new Date().toISOString();delete record.pendingMessage;sent++;counts[platform].alerts++;console.log(`WAHA aceptó aviso: ${url}`);}
              catch(error) {console.error(`Aviso pendiente ${key}: ${error.message}`);}
            }
          }
          await save(previous);
        } catch(e) {counts[platform].errors++;console.error(`${platform} ${url}: ${e.message}`);}
      }
    }
  } finally {console.log(`Ciclo: ${reviewed} anuncios nuevos revisados, ${skipped} ya vistos omitidos; por plataforma: ${JSON.stringify(counts)}`);if (wallapopContext && wallapopContext !== context) await wallapopContext.close();await context?.close();await browser?.close();running=false;}
}

await cycle().catch(e=>console.error('Ciclo:',e));
if (process.env.ONCE !== 'true') setInterval(()=>cycle().catch(e=>console.error('Ciclo:',e)),interval*60_000);
