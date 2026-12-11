import type { BasketConfig, OfferPrice, SearchHit } from "@/lib/basket/types";

const LENTA_API = "https://integration.api.lenta.com";

type LentaPrices = {
  price?: number;
  priceRegular?: number;
  cost?: number;
  costRegular?: number;
  isLoyaltyCardPrice?: boolean;
  isPromoactionPrice?: boolean;
};

type LentaItem = {
  id?: number | string;
  name?: string;
  slug?: string;
  count?: number;
  storeId?: number;
  prices?: LentaPrices;
  weight?: { package?: string };
  images?: Array<{ pathPreview?: string; pathIcon?: string }>;
};

function kopecksToRub(value: number | null | undefined): number | null {
  if (value == null || !Number.isFinite(value)) {
    return null;
  }
  return Math.round(value) / 100;
}

function priceTypeOf(prices?: LentaPrices) {
  if (!prices) {
    return null;
  }
  if (prices.isLoyaltyCardPrice) {
    return "card" as const;
  }
  if (prices.isPromoactionPrice) {
    return "promo" as const;
  }
  return "regular" as const;
}

function productUrl(item: LentaItem): string | null {
  if (!item.id) {
    return null;
  }
  if (item.slug) {
    return `https://lenta.com/product/${item.slug}-${item.id}/`;
  }
  return `https://lenta.com/product/${item.id}/`;
}

function toSearchHit(item: LentaItem): SearchHit {
  return {
    network: "lenta",
    id: String(item.id ?? ""),
    name: item.name ?? "Без названия",
    price: kopecksToRub(item.prices?.price ?? item.prices?.cost),
    priceRegular: kopecksToRub(item.prices?.priceRegular ?? item.prices?.costRegular),
    priceType: priceTypeOf(item.prices),
    inStock: item.count == null ? null : item.count > 0,
    url: productUrl(item),
    imageUrl: item.images?.[0]?.pathPreview ?? item.images?.[0]?.pathIcon ?? null,
    package: item.weight?.package ?? null,
  };
}

function toOffer(item: LentaItem | null, error: string | null = null): OfferPrice {
  const now = new Date().toISOString();
  if (!item || error) {
    return {
      network: "lenta",
      price: null,
      priceRegular: null,
      priceType: null,
      inStock: null,
      stock: null,
      productName: item?.name ?? null,
      url: item ? productUrl(item) : null,
      fetchedAt: now,
      error,
    };
  }
  return {
    network: "lenta",
    price: kopecksToRub(item.prices?.price ?? item.prices?.cost),
    priceRegular: kopecksToRub(item.prices?.priceRegular ?? item.prices?.costRegular),
    priceType: priceTypeOf(item.prices),
    inStock: item.count == null ? null : item.count > 0,
    stock: item.count ?? null,
    productName: item.name ?? null,
    url: productUrl(item),
    fetchedAt: now,
    error: null,
  };
}

async function lentaGet(url: string): Promise<unknown> {
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`Лента API ${response.status}`);
  }
  return response.json();
}

export async function resolveLentaStore(
  config: BasketConfig["lenta"],
): Promise<{ storeId: number; label: string; address: string }> {
  if (config.storeId) {
    return {
      storeId: config.storeId,
      label: config.label,
      address: config.address,
    };
  }

  const list = (await lentaGet(`${LENTA_API}/v1/stores?retailBrand=lo`)) as
    | Array<{
        id?: string | number;
        address?: string;
        cityName?: string;
        lat?: number;
        long?: number;
      }>
    | { stores?: unknown };

  const stores = Array.isArray(list) ? list : [];
  const needle = config.address.toLowerCase();
  const byAddress = stores.find((store) => {
    const hay = `${store.address ?? ""} ${store.cityName ?? ""}`.toLowerCase();
    return (
      hay.includes("папино") ||
      (needle.includes("папино") && hay.includes("93")) ||
      hay.includes(needle.slice(0, 20))
    );
  });

  if (byAddress?.id != null) {
    return {
      storeId: Number(byAddress.id),
      label: `Лента · ${byAddress.address ?? config.address}`,
      address: byAddress.address ?? config.address,
    };
  }

  throw new Error("Не удалось найти магазин Ленты по адресу Папино, 93");
}

export async function searchLentaProducts(
  query: string,
  storeId: number,
  channel: "lo" | "locc" = "locc",
  limit = 10,
): Promise<SearchHit[]> {
  const url =
    `${LENTA_API}/catalog/v1/items?stores=${storeId}` +
    `&channel=${channel}&query=${encodeURIComponent(query)}` +
    `&retailBrand=lo&limit=${limit}&offset=0`;
  const data = (await lentaGet(url)) as { items?: LentaItem[] };
  return (data.items ?? [])
    .filter((item) => item.id != null)
    .map(toSearchHit);
}

export async function fetchLentaProductPrice(
  productId: string,
  storeId: number,
  channel: "lo" | "locc" = "locc",
): Promise<OfferPrice> {
  try {
    const url =
      `${LENTA_API}/catalog/v1/items/${encodeURIComponent(productId)}` +
      `?stores=${storeId}&channel=${channel}&retailBrand=lo`;
    const data = (await lentaGet(url)) as LentaItem | { items?: LentaItem[] };
    const item = Array.isArray((data as { items?: LentaItem[] }).items)
      ? (data as { items: LentaItem[] }).items[0]
      : (data as LentaItem);
    if (!item?.id && !item?.name) {
      // fallback: search by id in listing
      const listed = (await lentaGet(
        `${LENTA_API}/catalog/v1/items?stores=${storeId}&channel=${channel}` +
          `&ids=${encodeURIComponent(productId)}&retailBrand=lo&limit=1&offset=0`,
      )) as { items?: LentaItem[] };
      const found = listed.items?.[0];
      if (!found) {
        return toOffer(null, "Товар не найден в этом магазине Ленты");
      }
      return toOffer(found);
    }
    return toOffer(item);
  } catch (error) {
    return toOffer(
      null,
      error instanceof Error ? error.message : "Ошибка запроса к Ленте",
    );
  }
}
