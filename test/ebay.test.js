import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {searchEbay,detailEbay,summaryListing,ebayMarketplaces,marketForCycle} from '../src/ebay.js';
import {listingKey} from '../src/state.js';

const credentials={clientId:'client',clientSecret:'secret'};

test('interpreta una ficha eBay con URL estable para evitar revisiones repetidas',()=>{
  const listing=summaryListing({itemId:'v1|267871423285|0',title:'Olympus mju II',price:{value:'65.00',currency:'EUR'},image:{imageUrl:'https://i.ebayimg.com/a.jpg'}});
  assert.equal(listing.url,'https://www.ebay.es/itm/267871423285');
  assert.equal(listingKey('ebay',listing.url),'ebay:267871423285');
  assert.equal(listing.price,65);
  const german=summaryListing({itemId:'v1|267871423285|0',title:'Olympus mju II',price:{value:'65.00',currency:'EUR'}},'EBAY_DE');
  assert.equal(german.url,'https://www.ebay.de/itm/267871423285');
  assert.equal(listingKey('ebay',german.url),listingKey('ebay',listing.url));
  assert.equal(ebayMarketplaces({EBAY_MARKETPLACES:'EBAY_ES,EBAY_DE'}).length,2);
});
test('alterna España y mercados europeos sin sobrepasar las consultas previstas',()=>{
  const markets=ebayMarketplaces();
  assert.deepEqual(Array.from({length:16},(_,index)=>marketForCycle(markets,index)),
    ['EBAY_ES','EBAY_DE','EBAY_ES','EBAY_FR','EBAY_ES','EBAY_IT','EBAY_ES','EBAY_NL','EBAY_ES','EBAY_BE','EBAY_ES','EBAY_IE','EBAY_ES','EBAY_AT','EBAY_ES','EBAY_DE']);
  // 24 búsquedas y como máximo 8 detalles por ciclo, cada diez minutos.
  assert.ok((24+8)*144 <= 5000);
});

test('busca en España con precio EUR y lee descripción y fotos sin abrir la web',async()=>{
  const original=globalThis.fetch;
  const calls=[];
  globalThis.fetch=async (url,options)=>{
    calls.push({url:String(url),options});
    if (String(url).endsWith('/oauth2/token')) return Response.json({access_token:'test-token',expires_in:7200});
    if (String(url).includes('/item_summary/search')) return Response.json({itemSummaries:[
      {itemId:'v1|267871423285|0',legacyItemId:'267871423285',title:'Olympus mju II',price:{value:'65.00',currency:'EUR'},conditionId:'7000'}
    ]});
    return Response.json({title:'Olympus mju II',description:'<p>Probada y funciona &amp; flash correcto</p>',price:{value:'65.00',currency:'EUR'},image:{imageUrl:'https://i.ebayimg.com/a.jpg'},additionalImages:[{imageUrl:'https://i.ebayimg.com/b.jpg'}]});
  };
  try {
    const results=await searchEbay('olympus mju ii',75,credentials);
    assert.equal(results.length,1);
    assert.equal(results[0].conditionId,'7000');
    const query=new URL(calls[1].url);
    assert.equal(query.searchParams.get('filter'),'price:[0..75],priceCurrency:EUR,deliveryCountry:ES');
    assert.equal(query.searchParams.get('sort'),'newlyListed');
    assert.equal(calls[1].options.headers['x-ebay-c-marketplace-id'],'EBAY_ES');
    const detail=await detailEbay(results[0],credentials);
    assert.match(detail.description,/Probada y funciona & flash correcto/);
    assert.equal(detail.images.length,2);
    assert.equal(calls.length,3); // Reutiliza el token de aplicación.
    const german=await searchEbay('olympus mju ii',75,credentials,'EBAY_DE');
    await detailEbay(german[0],credentials);
    assert.equal(calls[3].options.headers['x-ebay-c-marketplace-id'],'EBAY_DE');
    assert.equal(calls[4].options.headers['x-ebay-c-marketplace-id'],'EBAY_DE');
  } finally {globalThis.fetch=original;}
});
