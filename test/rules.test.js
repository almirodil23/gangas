import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {candidate,matchingItem,assessText,priceFromText} from '../src/rules.js';
const config=JSON.parse(readFileSync(new URL('../config/items.json',import.meta.url)));
const item={id:'olympus-mju-i',maxPrice:75};
test('cámara correcta bajo 75 euros',()=>assert.equal(candidate(item,{title:'Olympus MJU 1 analógica',description:'35mm f/3.5',price:69}),true));
test('límite estricto y modelos distintos',()=>{
  assert.equal(candidate(item,{title:'Olympus MJU 1',description:'',price:75}),false);
  assert.equal(candidate(item,{title:'Olympus mju II',description:'',price:30}),false);
  assert.equal(candidate(item,{title:'Olympus mju Zoom',description:'',price:30}),false);
});
test('descarta anuncio no probado',()=>assert.equal(assessText({title:'Olympus MJU',description:'Cámara sin probar desde hace muchos años'}).status,'reject'));
test('descarta afirmaciones de funcionamiento incierto',()=>{
  assert.equal(assessText({title:'Olympus MJU',description:'No sé si funciona, no la he usado'}).status,'reject');
  assert.equal(assessText({title:'Pioneer CDJ-350',description:'Desconozco si funciona correctamente'}).status,'reject');
});
test('no certifica funcionamiento con descripción escasa',()=>assert.equal(assessText({title:'Olympus MJU',description:'Bonita'}).status,'review'));
test('no envía por fotos un anuncio que no confirma funcionamiento',()=>{
  assert.equal(assessText({title:'Olympus Mju 1',description:'Bonita cámara analógica con funda y batería'}).status,'review');
  assert.equal(assessText({title:'Pioneer CDJ-350',description:'Equipo en buen estado estético, ver fotos'}).status,'review');
  assert.equal(assessText({title:'Xone 92',description:'Funciona pero tiene un fallo en un fader'}).status,'reject');
  assert.equal(assessText({title:'Olympus mju II',description:'Testata e funzionante, completa di custodia'}).status,'pass');
  assert.equal(assessText({title:'Olympus mju II',description:'Non funzionante, solo per ricambi'}).status,'reject');
  assert.equal(assessText({title:'Olympus mju II',description:'Funcioniert nicht, defekt'}).status,'reject');
});
test('precio europeo',()=>assert.equal(priceFromText('Cámara por 69,50 €'),69.5));
test('todos los artículos tienen modelo y umbral específico',()=>{
  const examples={
    'olympus-mju-i':['Olympus Mju 1',75],
    'olympus-mju-ii':['Olympus Mju II',75],
    'olympus-af-1':['Olympus AF-1',40],
    'yashica-t2':['Yashica T2',65],
    'olympus-stylus':['Olympus Stylus',65],
    'olympus-lt-zoom':['Olympus LT Zoom 105',90],
    'olympus-lt':['Olympus LT',90],
    'yashica-t3':['Yashica T3',120],
    'olympus-mju-iii':['Olympus mju III',60],
    'olympus-mju-v':['Olympus mju V',80],
    'olympus-mju-zoom':['Olympus mju Zoom 105',60],
    'yashica-t4':['Yashica T4',150],
    'delonghi-ec885':['DeLonghi Dedica Arte EC885',65],
    'pavoni-europiccola':['La Pavoni Europiccola',120],
    'ddj-flx4':['Pioneer DDJ-FLX4',180],
    'cdj-350':['Pioneer CDJ-350',150],
    'xdj-700':['Pioneer XDJ-700',450],
    'xone-22':['Allen Heath Xone:22',140],
    'xone-23':['Allen Heath Xone:23',180],
    'xone-24':['Allen Heath Xone:24',250],
    'xone-43':['Allen Heath Xone:43',400],
    'xone-92':['Allen Heath Xone:92',750],
    'xone-96':['Allen Heath Xone:96',1000]
  };
  assert.equal(config.length,Object.keys(examples).length);
  for (const entry of config) {
    const [title,limit]=examples[entry.id];
    assert.equal(entry.maxPrice,limit,entry.id);
    assert.equal(candidate(entry,{title,price:limit-1,description:'Funciona'}),true,entry.id);
    assert.equal(candidate(entry,{title,price:limit,description:'Funciona'}),false,entry.id);
  }
});
test('modelos nuevos no confunden variantes ni repuestos',()=>{
  const byId=id=>config.find(item=>item.id===id);
  const listing=(title,price=39)=>({title,price,platform:'ebay'});
  assert.equal(candidate(byId('olympus-mju-i'),listing('Olympus Stylus')),false);
  assert.equal(candidate(byId('olympus-stylus'),listing('Olympus Stylus Epic')),false);
  assert.equal(candidate(byId('olympus-lt'),listing('Olympus LT Zoom')),false);
  assert.equal(candidate(byId('olympus-lt-zoom'),listing('Olympus LT Zoom')),true);
  assert.equal(candidate(byId('olympus-mju-zoom'),listing('Olympus mju III Zoom')),false);
  assert.equal(candidate(byId('olympus-mju-iii'),listing('Olympus mju III Zoom')),true);
  assert.equal(candidate(byId('olympus-mju-v'),listing('Olympus µ[mju:]-V 35mm Zoom')),true);
  assert.equal(candidate(byId('olympus-af-1'),listing('Olympus AF-1 Twin')),false);
  assert.equal(candidate(byId('olympus-mju-iii'),listing('Olympus mju III Digital')),false);
  assert.equal(candidate(byId('delonghi-ec885'),listing('Portafiltro para DeLonghi EC885')),false);
  assert.equal(candidate(byId('pavoni-europiccola'),listing('La Pavoni Europiccola con portafiltro')),true);
  assert.equal(assessText({title:'DeLonghi EC885',description:'Funciona pero pierde agua por la base'}).status,'reject');
});
test('una búsqueda amplia evalúa el anuncio contra el modelo correcto',()=>{
  const listing={title:'Olympus LT Zoom 105',price:79};
  assert.equal(matchingItem(config,listing)?.id,'olympus-lt-zoom');
  assert.equal(matchingItem(config,{title:'Olympus mju V 35mm Zoom',price:72})?.id,'olympus-mju-v');
  assert.equal(matchingItem(config,{title:'La Pavoni Europiccola',price:119})?.id,'pavoni-europiccola');
});
test('mju I y II no se confunden con Zoom o digitales',()=>{
  const first=config.find(x=>x.id==='olympus-mju-i');
  const second=config.find(x=>x.id==='olympus-mju-ii');
  assert.equal(candidate(first,{title:'Olympus mju II',price:50}),false);
  assert.equal(candidate(second,{title:'Olympus mju I',price:50}),false);
  assert.equal(candidate(second,{title:'Olympus Mju II Zoom 80',price:50}),false);
  assert.equal(candidate(first,{title:'Olympus mju 1 digital',price:50}),false);
  assert.equal(candidate(second,{title:'Funda Olympus Mju II Limited',price:40}),false);
  assert.equal(candidate(second,{title:'Olympus mju ii: Back window replacement.',price:7.5}),false);
  assert.equal(candidate(second,{title:'Olympus mju II',price:45,available:false}),false);
  assert.equal(candidate(second,{title:'Olympus mju II',price:45,currency:'USD'}),false);
  assert.equal(candidate(second,{title:'Llavero Olympus Mju II',price:15}),false);
  assert.equal(candidate(second,{title:'Olympus mju II',url:'https://es.wallapop.com/item/llavero-olympus-mju-1229638348',price:15}),false);
});
test('descarta anuncio portugués para piezas aun sin descripción',()=>{
  assert.equal(assessText({title:'Câmara Olympus mju II para peças',description:''}).status,'reject');
});
test('descarta postales, trípodes y manuales que eBay mezcla con la cámara',()=>{
  const mju={id:'olympus-mju-ii',maxPrice:75};
  for (const title of ['Tarjeta promocional publicitaria cámara Olympus Mju-II postal vintage','Vintage Postcard Olympus Mju-II Camera','UNUSED Olympus μ Tripod for mju II','Manuel D’Utilisation Olympus MJU II Zoom']) {
    assert.equal(candidate(mju,{title,price:20}),false,title);
  }
});
test('descarta averías explícitas en otros idiomas europeos',()=>{
  for (const title of ['Olympus mju II Analogkamera Defekt','Olympus mju II Teildefekt','Olympus mju II en panne','Olympus mju II non funziona']) {
    assert.equal(assessText({title,description:'Cámara analógica con funda y batería.'}).status,'reject',title);
  }
});
test('eBay descarta condición para piezas y recambios aunque las fotos parezcan del equipo',()=>{
  const mju={id:'olympus-mju-i',maxPrice:75};
  const xone={id:'xone-92',maxPrice:750};
  assert.equal(candidate(mju,{platform:'ebay',title:'Olympus Mju 1',price:45,conditionId:'7000'}),false);
  assert.equal(assessText({title:'Olympus Mju 1',description:'Bonita cámara',conditionId:'7000'}).status,'reject');
  for (const title of ['Allen Heath Xone 92 Slave PCB | Nuevo','A&HChannel Fader + PCB Assy Xone22 003-897','Allen & Heath 004-503 - Xone 23 Crossfader']) {
    const item=title.includes('Xone22')?{id:'xone-22',maxPrice:140}:title.includes('Xone 23')?{id:'xone-23',maxPrice:180}:xone;
    assert.equal(candidate(item,{platform:'ebay',title,price:50}),false,title);
  }
});
test('descarta soportes y otros accesorios sin perder equipos con extras',()=>{
  const flx=config.find(x=>x.id==='ddj-flx4');
  assert.equal(candidate(flx,{title:'Soporte para Pioneer DDJ-FLX4',price:30}),false);
  assert.equal(candidate(flx,{title:'Pioneer DDJ-FLX4',url:'https://es.wallapop.com/item/soporte-para-pioneer-ddj-flx4-1333112515',price:30}),false);
  assert.equal(candidate(flx,{title:'DeckSaver para Pioneer DJ DDJ-FLX4',price:15}),false);
  const cdj=config.find(x=>x.id==='cdj-350');
  assert.equal(candidate(cdj,{title:'Instrucciones Pioneer CDJ-350',price:8}),false);
  assert.equal(candidate(cdj,{title:'Botones Pioneer CDJ-350: Play & Cue',price:8}),false);
  const xdj=config.find(x=>x.id==='xdj-700');
  assert.equal(candidate(xdj,{title:'Flight Case Pioneer XDJ-700',price:200}),false);
  assert.equal(candidate(xdj,{title:'Pioneer DJ XDJ-700 (dos cajas)',price:10}),false);
  assert.equal(candidate(xdj,{title:'Thon Case para Pioneer XDJ-700',price:75}),false);
  assert.equal(candidate(flx,{title:'Pioneer DDJ-FLX4 con funda',price:160}),true);
});
test('no contabiliza una pareja de reproductores como una unidad',()=>{
  for (const id of ['cdj-350','xdj-700']) {
    const entry=config.find(x=>x.id===id);
    assert.equal(candidate(entry,{title:`Pareja Pioneer ${id} 2 unidades`,price:entry.maxPrice-1,description:'Funcionan'}),false);
    assert.equal(candidate(entry,{title:`Pioneer ${id}`,price:entry.maxPrice-1,description:'Vendo dos unidades por separado'}),false);
  }
});
