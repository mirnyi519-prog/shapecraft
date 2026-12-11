export type PriceKind = "card" | "promo" | "regular";

export type NetworkId = "lenta" | "pyaterochka";

export type StoreBinding = {
  id: string;
  name: string;
  url?: string;
  imageUrl?: string;
};

export type BasketItem = {
  id: string;
  name: string;
  qty: number;
  unit: string;
  notes: string;
  lenta: StoreBinding | null;
  pyaterochka: StoreBinding | null;
  createdAt: string;
  updatedAt: string;
};

export type OfferPrice = {
  network: NetworkId;
  price: number | null;
  priceRegular: number | null;
  priceType: PriceKind | null;
  inStock: boolean | null;
  stock: number | null;
  productName: string | null;
  url: string | null;
  fetchedAt: string;
  error: string | null;
};

export type ItemComparison = {
  itemId: string;
  name: string;
  qty: number;
  unit: string;
  matched: boolean;
  lenta: OfferPrice | null;
  pyaterochka: OfferPrice | null;
  cheaper: NetworkId | "tie" | "none";
  delta: number | null;
  lineLenta: number | null;
  linePyaterochka: number | null;
  lineMin: number | null;
};

export type ComparisonTotals = {
  lenta: number | null;
  pyaterochka: number | null;
  splitMin: number | null;
  cheaperBasket: NetworkId | "tie" | "none";
  matchedCount: number;
  missingBindings: number;
  missingPrices: number;
};

export type BasketComparison = {
  id: string;
  createdAt: string;
  stores: {
    lenta: { storeId: number | null; address: string; label: string };
    pyaterochka: { sapCode: string | null; address: string; label: string };
  };
  items: ItemComparison[];
  totals: ComparisonTotals;
  warnings: string[];
};

export type ComparisonHistoryEntry = {
  id: string;
  createdAt: string;
  totals: ComparisonTotals;
  matchedCount: number;
  itemCount: number;
};

export type BasketConfig = {
  lenta: {
    address: string;
    lat: number;
    lon: number;
    storeId: number | null;
    channel: "lo" | "locc";
    label: string;
  };
  pyaterochka: {
    address: string;
    lat: number;
    lon: number;
    sapCode: string | null;
    label: string;
  };
};

export type SearchHit = {
  network: NetworkId;
  id: string;
  name: string;
  price: number | null;
  priceRegular: number | null;
  priceType: PriceKind | null;
  inStock: boolean | null;
  url: string | null;
  imageUrl: string | null;
  package?: string | null;
};

export type BasketState = {
  config: BasketConfig;
  items: BasketItem[];
  lastComparison: BasketComparison | null;
  history: ComparisonHistoryEntry[];
};

export function formatBasketRub(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) {
    return "—";
  }
  return new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}
