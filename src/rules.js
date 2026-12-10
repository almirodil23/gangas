export function normalize(value = '') {
  return String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

export function candidate(item, listing) {
  const title = normalize(listing.title);
  const combined = normalize(`${listing.title} ${listing.description || ''}`);
  if (!Number.isFinite(listing.price) || listing.price >= item.maxPrice || listing.price <= 0) return false;
  if (item.id === 'olympus-mju-i') {
    if (/\b(zoom|digital|digitale|mju\s*(ii|2|iii|3|iv|4)|stylus\s*(epic|zoom))\b/.test(combined)) return false;
    return /\b(mju|mu|stylus)\b/.test(title) && /\b(olympus|mju|stylus)\b/.test(combined);
  }
  return true;
}

const damage = /\b(no\s+(?:funciona|enciende|dispara|revela|avanza|va|works?|working)|sin\s+(?:probar|testear|comprobar)|para\s+(?:reparar|piezas)|averiad[ao]|rot[ao]|defectuos[ao]|estropead[ao]|broken|faulty|not\s+(?:working|tested)|untested|doesn.t\s+work|defaut|ne\s+fonctionne\s+pas|flash\s+(?:roto|no\s+funciona)|lente\s+(?:rota|rayada)|objetivo\s+(?:roto|rayado)|hongos|fungus|pilas?\s+sulfatad[ao]|corrosion)\b/;

export function assessText(listing) {
  const text = normalize(`${listing.title}. ${listing.description || ''}`);
  if (!listing.description || listing.description.length < 20) return {status:'review',reason:'Descripción insuficiente para confirmar funcionamiento'};
  if (damage.test(text)) return {status:'reject',reason:'La descripción menciona avería, defecto o falta de pruebas'};
  if (!/\b(funciona|funcionando|probada|probado|tested|working|works|fonctionne|perfecto\s+estado|buen\s+estado)\b/.test(text)) {
    return {status:'review',reason:'No confirma que funcione'};
  }
  return {status:'pass',reason:'El vendedor afirma que funciona; comprobación pendiente'};
}

export function priceFromText(text) {
  const m = String(text || '').replace(/\s/g,'').match(/(?:^|[^\d])(?:€)?(\d{1,5}(?:[.,]\d{1,2})?)\s*€/);
  return m ? Number(m[1].replace(',','.')) : null;
}
