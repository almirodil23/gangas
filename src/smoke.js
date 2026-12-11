import {chromium} from 'playwright';
import {search,detail} from './scrape.js';
import {candidate,assessText} from './rules.js';

const item={id:'olympus-mju-i',name:'Olympus mju I',maxPrice:75};
const queries=['olympus mju 1','olympus mju i'];
const browser=await chromium.launch({headless:true,args:['--disable-dev-shm-usage']});
let urls=[];
try {
  for (const q of queries) {
    try {const found=await search(browser,'wallapop',q);console.log(`Búsqueda ${q}: ${found.length} enlaces`);urls.push(...found);} catch(e) {console.error(`Búsqueda ${q}: ${e.message}`);}
  }
  urls=[...new Set(urls)].slice(0,12);
  let matches=[];
  for (const url of urls) {
    try {
      const listing=await detail(browser,'wallapop',url);
      console.log(JSON.stringify({title:listing.title,price:listing.price,descriptionLength:listing.description.length,photos:listing.images.length,url}));
      if (candidate(item,listing)) matches.push({listing,text:assessText(listing)});
    } catch(e) {console.error(`Detalle ${url}: ${e.message}`);}
  }
  console.log(`Candidatos por debajo de 75 €: ${matches.length}`);
  const first=matches.find(x=>x.text.status!=='reject');
  const message=first
    ? `🧪 Prueba del rastreador (anuncio sin revisión visual)\n${first.listing.title}\n${first.listing.price} €\n${first.text.reason}\n${first.listing.url}`
    : `🧪 Prueba del rastreador: conexión con Whapi. La búsqueda pública de Olympus mju I <75 € ha encontrado ${urls.length} enlaces y ${matches.length} candidatos por precio. No es una alerta de compra.`;
  if (!process.env.WHAPI_TOKEN || !process.env.WHAPI_TO) {
    console.log('Envío omitido: faltan WHAPI_TOKEN o WHAPI_TO en Actions Secrets');
  } else {
    const response=await fetch('https://gate.whapi.cloud/messages/text',{
      method:'POST',headers:{authorization:`Bearer ${process.env.WHAPI_TOKEN}`,'content-type':'application/json'},
      body:JSON.stringify({to:process.env.WHAPI_TO,body:message}),signal:AbortSignal.timeout(20000)
    });
    if (!response.ok) throw new Error(`Whapi HTTP ${response.status}: ${(await response.text()).slice(0,180)}`);
    console.log('Whapi aceptó el mensaje de prueba; confirmar recepción en el grupo');
  }
  if (!urls.length) process.exitCode=1;
} finally {await browser.close();}
