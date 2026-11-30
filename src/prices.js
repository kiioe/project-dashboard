// Prices learned from the organisation's own cost items (agreed 29 Nov 2026).
// Typing a new item's name suggests past items with a matching name: supplier and the latest unit cost,
// with "last used <date>". Suggestions only come from projects in the same currency.
// "Raise all saved prices by __%" (Settings) is stored in price_raises; each raise made after an item's
// price was last used is applied on top of it (rounded to the penny). Saved items never change.

const keyOf = (text) => String(text || '').trim().toLowerCase().replace(/\s+/g, ' ');

// One entry per item name and currency: the most recently entered price.
export function buildPriceBook(costItems, projects, raises = []) {
  const currencyOf = new Map(projects.map(p => [p.id, p.currency]));
  const latest = new Map();
  for (const item of costItems) {
    const currency = currencyOf.get(item.project_id);
    const key = keyOf(item.description);
    if (!currency || !key) continue;
    const id = `${currency}|${key}`;
    const prev = latest.get(id);
    const when = item.created_at || '';
    if (!prev || when > prev.lastUsed || (when === prev.lastUsed && item.id > prev.itemId)) {
      latest.set(id, { id, key, currency, itemId: item.id, description: item.description.trim().replace(/\s+/g, ' '), supplier: item.supplier || '', basePrice: Number(item.unit_cost), lastUsed: when });
    }
  }
  return [...latest.values()].map(e => ({ ...e, unitCost: raisedPrice(e.basePrice, e.lastUsed, raises) }));
}

// The latest price with every raise made since it was last used.
export function raisedPrice(price, lastUsed, raises) {
  let pence = Math.round(price * 100);
  for (const r of raises) {
    if (r.raised_at > lastUsed) pence = Math.round(pence * (1 + Number(r.percent) / 100));
  }
  return pence / 100;
}

// Up to `limit` suggestions for what's been typed: names starting with it first, then names containing it.
export function suggestPrices(book, text, currency, limit = 5) {
  const typed = keyOf(text);
  if (typed.length < 2) return [];
  return book
    .filter(e => e.currency === currency && e.key.includes(typed))
    .sort((a, b) => (b.key.startsWith(typed) - a.key.startsWith(typed)) || (b.lastUsed > a.lastUsed ? 1 : b.lastUsed < a.lastUsed ? -1 : 0))
    .slice(0, limit);
}
