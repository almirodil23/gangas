export function listingKey(platform, url) {
  const path = new URL(url).pathname;
  const id = platform === 'vinted' ? path.match(/^\/items\/(\d+)/)?.[1]
    : platform === 'ebay' ? path.match(/^\/itm\/(?:[^/]+\/)?(\d+)/)?.[1]
      : path.match(/-(\d+)\/?$/)?.[1];
  return `${platform}:${id || path}`;
}

export function wasReviewed(records, platform, url) {
  const key = listingKey(platform, url);
  if (records[key]?.reviewed || records[key]?.alerted) return true;
  // Estado creado antes de usar IDs comunes entre búsquedas solapadas.
  return Object.entries(records).some(([oldKey, value]) =>
    value.alerted && oldKey.includes(`:${platform}:`) && oldKey.match(/(\d+)\/?$/)?.[1] === key.split(':')[1]);
}
