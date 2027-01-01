import { barcodeMatches } from "./barcodes";
import { supportsExpiry } from "./fabric";
import type { Item } from "./domain";
import { ovenToday } from "./oven-dates";

export function filterPantryStock<T extends Item>(
  items: T[],
  search: string,
  filter: string,
  settings: Item | undefined,
  needsReview: (item: T) => boolean,
) {
  const today = ovenToday(settings);
  const next = new Date(Date.parse(today) + 7 * 86400000)
    .toISOString()
    .slice(0, 10);
  let exact = new Set<string>();
  if (search.trim()) {
    try {
      exact = new Set(
        barcodeMatches(items, search).map((match) => match.item.id),
      );
    } catch {
      /* Text search still applies. */
    }
  }
  const matching = items.filter(
    (item) =>
      exact.has(item.id) ||
      [
        item.name,
        item.brand,
        item.category,
        item.vendor,
        item.barcode,
        item.sku,
        item.color,
        item.pattern,
        item.collection,
        item.pieceId,
        item.storageLocation,
        ...(item.purchaseOffers || []).map((offer: Item) => offer.barcode),
      ].some((value) =>
        String(value || "")
          .toLowerCase()
          .includes(search.toLowerCase()),
      ),
  );
  const type = {
    "Craft materials": "material",
    Ingredients: "ingredient",
    Packaging: "packaging",
    Supplies: "supply",
  }[filter];
  return matching.filter((item) => {
    if (type) return item.usedAs === type;
    if (filter === "Low stock")
      return item.trackInventory !== false && item.quantity <= item.threshold;
    if (filter === "Needs review") return needsReview(item);
    if (filter === "Expiring soon")
      return (
        supportsExpiry(item) &&
        item.expires &&
        item.expires >= today &&
        item.expires <= next
      );
    if (filter === "Expired")
      return supportsExpiry(item) && item.expires && item.expires < today;
    return true;
  });
}
