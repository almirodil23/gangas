export function normalize(value = '') {
  return String(value).replace(/[µμ]\s*\[mju:\]/gi,'mju').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

export function candidate(item, listing) {
  const title = normalize(listing.title);
  const combined = normalize(`${listing.title} ${listing.description || ''}`);
  if (!Number.isFinite(listing.price) || listing.price >= item.maxPrice || listing.price <= 0) return false;
  if (listing.available === false || listing.currency && listing.currency !== 'EUR') return false;
  if (String(listing.conditionId) === '7000' || /\b(?:for parts or not working|nur ersatzteile|pour pieces|per ricambi)\b/.test(normalize(listing.condition || ''))) return false;
  const accessory = /^(?:soporte|funda|llavero|estuche|manual|instrucciones|botones|boton|pomos|knobs?|faders?|carcasa|placa|cable|cargador|adaptador|fuente|bolsa|pegatina|repuesto|recambio|decksaver|tapa|protector|cover|flight[ -]?case|maleta|keychain|case(?:-only)?|stand-for|portafiltro|portafilter|tamper|filtro|filter|junta|gasket|piston|palanca|lever|deposito|tanque|boiler)(?:\b|-)/;
  const slug = normalize(listing.url || '').split('/item/')[1] || '';
  if (accessory.test(title) || accessory.test(slug)) return false;
  if (/\b(?:postcards?|postkart(?:e|en)|tarjetas?\s+(?:promocionales?|publicitarias?|postales?)|postal(?:es)?|werbung|advertising|promotional\s+cards?|tripods?|trepied|statifs?|manuals?|manuel\s+d.utilisation|bedienungsanleitung|notice\s+d.utilisation|display\s+stand)\b/.test(title)) return false;
  if (listing.platform === 'ebay' && /\b(?:pcb|pcba|crossfader|fader|xfader|potentiometer|poti|netzteil|power\s+supply|adapters?|adaptateurs?|chargeur|charger|cables?|kabel|cavo|cord|power\s+lead|skins?|cover|cubierta|decksa(?:ver)?|rackmount|mounting\s+kit|poster|pelicula|film\s+protect|dust\s+cover|smd\s+switch|stand|stander|ersatz|spare\s+parts?|recambio|repuesto|manual|konvolut)\b/.test(title)) return false;
  if (/\b(?:replacement|spare\s+parts?|back\s+window)\b/.test(title)) return false;
  if (/^(?:thon\s+)?case\s+para\b/.test(title) || /^(?:thon-)?case-para-/.test(slug)) return false;
  if (/\b(?:dos\s+cajas|cajas?\s+vaci[ao]s?|solo\s+cajas?|empty\s+box(?:es)?|packaging\s+only)\b/.test(title.replace(/-/g,' ')) || /(?:^|-)dos-cajas(?:-|$)/.test(slug)) return false;
  if (item.singleOnly && /\b(pareja|pair|pack|lote|duo|dos\s+unidades|two\s+units|2\s*(?:x|unidades|uds?|cdj|xdj|players?|reproductores))\b/.test(combined)) return false;
  if (item.id === 'olympus-mju-i' || item.id === 'olympus-mju-ii') {
    if (/\b(funda|llavero|estuche|manual|caja\s+vacia|correa|accesorio|carcasa|keychain|case\s+only|bag\s+only)\b/.test(title)) return false;
    if (/(?:^|[/-])(?:funda|llavero|estuche|manual|keychain|case-only)(?:[-/]|$)/.test(normalize(listing.url || ''))) return false;
    if (/\b(zoom|digital|digitale|digitales|stylus\s+zoom|mju\s*(?:iii|iv|3|4))\b/.test(title)) return false;
    if (item.id === 'olympus-mju-i') {
      return /\b(olympus|stylus|mju)\b/.test(combined) &&
        (/\bmju\s*[:\-]?\s*(?:i|1)\b/.test(title) ||
          /\bmju\b/.test(title) && /\bf\s*\/?\s*3[.,]5\b/.test(combined));
    }
    return /\bmju\s*[:\-]?\s*(?:ii|2)\b|\bstylus\s+epic\b/.test(title);
  }
  const patterns = {
    'olympus-af-1': /\bolympus\s+af\s*[-:]?\s*1\b(?!\s*(?:twin|super|mini|zoom))/,
    'yashica-t2': /\byashica\s+t\s*[-:]?\s*2\b/,
    'olympus-stylus': /\bolympus\s+stylus\b(?!\s*(?:epic|zoom|digital|\d))/,
    'olympus-lt-zoom': /\bolympus\s+lt\s*[-:]?\s*zoom\b/,
    'olympus-lt': /\bolympus\s+lt(?:\s*[-:]?\s*1)?\b(?!\s*(?:zoom|\d))/,
    'yashica-t3': /\byashica\s+t\s*[-:]?\s*3\b/,
    'olympus-mju-iii': /\b(?:olympus\s+)?mju\s*[-:]?\s*(?:iii|3)\b/,
    'olympus-mju-v': /\b(?:olympus\s+)?mju\s*[-:]?\s*(?:v|5)\b/,
    'olympus-mju-zoom': /\b(?:olympus\s+)?mju\s*[-:]?\s*zoom\b/,
    'yashica-t4': /\byashica\s+t\s*[-:]?\s*4\b/,
    'delonghi-ec885': /\b(?:de\s*'?\s*longhi\s+)?(?:dedica\s+arte\s*)?ec\s*[-:]?\s*885\b|\bde\s*'?\s*longhi\s+dedica\s+arte\b/,
    'pavoni-europiccola': /\b(?:la\s+)?pavoni\s+euro\s*piccola\b/,
    'ddj-flx4': /\b(?:ddj\s*[-:]?\s*)?flx\s*[-:]?\s*4\b/,
    'cdj-350': /\bcdj\s*[-:]?\s*350\b/,
    'xdj-700': /\bxdj\s*[-:]?\s*700\b/,
    'xone-22': /\bxone\s*[-:]?\s*22\b/,
    'xone-23': /\bxone\s*[-:]?\s*23\b/,
    'xone-24': /\bxone\s*[-:]?\s*24\b/,
    'xone-43': /\bxone\s*[-:]?\s*43\b/,
    'xone-92': /\bxone\s*[-:]?\s*92\b/,
    'xone-96': /\bxone\s*[-:]?\s*96\b/
  };
  if (/\b(?:digital|digitale|digitales|digicam)\b/.test(title) && /^(?:olympus|yashica)-/.test(item.id)) return false;
  if (item.id === 'olympus-mju-zoom' && /\bmju\s*[-:]?\s*(?:ii|iii|iv|v|2|3|4|5)\b/.test(title)) return false;
  if (/^(?:delonghi|pavoni)-/.test(item.id) && /\b(?:portafilter|portafiltro|filter\s+basket|tamper|gasket|junta|steam\s+wand|piston|repuesto|ricambi)\b/.test(title) && /\b(?:para|for|fur)\b/.test(title)) return false;
  return Boolean(patterns[item.id]?.test(title));
}

export function matchingItem(items, listing) {
  return items.find(item=>candidate(item,listing));
}

const damage = /\b(no\s+(?:funciona|enciende|dispara|revela|avanza|va|works?|working)|sin\s+(?:probar|testear|comprobar|funcionar)|(?:no\s+se|desconozco)\s+si\s+funciona|para\s+(?:reparar|piezas|pecas)|averiad[ao]|rot[ao]|defectuos[ao]|estropead[ao]|fall[ao]s?|con\s+fallos?|broken|faulty|damaged|not\s+(?:working|tested)|untested|doesn.t\s+work|for\s+parts|as\s+is|defaut|ne\s+fonctionne\s+(?:pas|plus)|non\s+fonctionnel|flash\s+(?:roto|no\s+funciona)|lente\s+(?:rota|rayada)|objetivo\s+(?:roto|rayado)|fader\s+(?:roto|no\s+funciona)|hongos|fungus|pilas?\s+sulfatad[ao]|corrosion|(?:teil)?defekt\w*|kaputt|nicht\s+(?:funktionsfahig|funktioniert|gepruft)|funktioniert\s+nicht|ungetestet|ersatzteile|reparaturbedurftig|en\s+panne|hors\s+service|ne\s+marche\s+pas|pour\s+pieces|non\s+(?:teste|funzionante)|guast[ao]|non\s+funziona|da\s+riparare|per\s+ricambi|non\s+testat[ao]|defect(?:ive)?|werkt\s+niet|niet\s+werkend|voor\s+onderdelen)\b/;

export function assessText(listing) {
  if (String(listing.conditionId) === '7000') return {status:'reject',reason:'El vendedor lo clasifica como artículo para piezas o sin funcionar'};
  const text = normalize(`${listing.title}. ${listing.description || ''}`);
  if (damage.test(text) || /\b(?:pierde\s+agua|fuga\s+de\s+agua|sin\s+presion|no\s+calienta|leak(?:s|ing|y)?|doesn.t\s+brew|undicht|perde\s+acqua)\b/.test(text)) return {status:'reject',reason:'La descripción menciona avería, defecto o falta de pruebas'};
  if (!listing.description || listing.description.length < 20) return {status:'review',reason:'Descripción insuficiente para confirmar funcionamiento'};
  if (!/\b(funciona|funcionando|probada|probado|tested|working|works|fonctionne|fonctionnel|funktioniert|getestet|gepruft|funziona|funzionante|testat[ao]|werkend)\b/.test(text)) {
    return {status:'review',reason:'No confirma que funcione'};
  }
  return {status:'pass',reason:'El vendedor afirma que funciona; comprobación pendiente'};
}

export function priceFromText(text) {
  const m = String(text || '').replace(/\s/g,'').match(/(?:^|[^\d])(?:€)?(\d{1,5}(?:[.,]\d{1,2})?)\s*€/);
  return m ? Number(m[1].replace(',','.')) : null;
}
