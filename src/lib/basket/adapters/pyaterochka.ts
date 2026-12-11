import { readFile } from "node:fs/promises";
import type { BasketConfig, OfferPrice, SearchHit } from "@/lib/basket/types";

const CATALOG = "https://5d.5ka.ru/api";
const SITE = "https://5ka.ru";

type RawProduct = {
  plu?: number | string;
  id?: number | string;
  name?: string;
  image_links?: { small?: string[]; normal?: string[] };
  image?: string;
  prices?: {
    regular?: number;
    discount?: number;
    discount_type?: string;
    card_price?: number;
  };
  price_reg_min?: number;
  price_promo_min?: number;
  price?: number;
  regular_price?: number;
  promo_price?: number;
  available_status?: string;
  is_available?: boolean;
  stock_limit?: number;
  uom?: string;
  property_clarification?: string;
};

function asRub(value: unknown): number | null {
  if (value == null || value === "") {
    return null;
  }
  const num = Number(value);
  if (!Number.isFinite(num)) {
    return null;
  }
  // Иногда приходит в копейках (> 1000 и целое)
  if (Number.isInteger(num) && Math.abs(num) >= 1000) {
    return num / 100;
  }
  return Math.round(num * 100) / 100;
}

function detectPriceType(raw: RawProduct): OfferPrice["priceType"] {
  const prices = raw.prices;
  if (prices?.discount_type?.toLowerCase().includes("card")) {
    return "card";
  }
  if (prices?.card_price != null && prices.card_price < (prices.regular ?? Infinity)) {
    return "card";
  }
  if (
    prices?.discount != null &&
    prices.regular != null &&
    prices.discount < prices.regular
  ) {
    return "promo";
  }
  if (
    raw.promo_price != null &&
    raw.regular_price != null &&
    raw.promo_price < raw.regular_price
  ) {
    return "promo";
  }
  if (
    raw.price_promo_min != null &&
    raw.price_reg_min != null &&
    raw.price_promo_min < raw.price_reg_min
  ) {
    return "promo";
  }
  return "regular";
}

function extractPrice(raw: RawProduct): {
  price: number | null;
  priceRegular: number | null;
  priceType: OfferPrice["priceType"];
} {
  const regular =
    asRub(raw.prices?.regular) ??
    asRub(raw.regular_price) ??
    asRub(raw.price_reg_min) ??
    asRub(raw.price);
  const discount =
    asRub(raw.prices?.card_price) ??
    asRub(raw.prices?.discount) ??
    asRub(raw.promo_price) ??
    asRub(raw.price_promo_min);
  const priceType = detectPriceType(raw);
  if (discount != null && regular != null && discount < regular) {
    return { price: discount, priceRegular: regular, priceType };
  }
  if (discount != null && regular == null) {
    return { price: discount, priceRegular: null, priceType };
  }
  return { price: regular, priceRegular: regular, priceType: "regular" };
}

function productUrl(plu: string): string {
  return `https://5ka.ru/product/${plu}`;
}

function toHit(raw: RawProduct): SearchHit | null {
  const id = String(raw.plu ?? raw.id ?? "");
  if (!id) {
    return null;
  }
  const { price, priceRegular, priceType } = extractPrice(raw);
  const inStock =
    raw.is_available ??
    (raw.available_status
      ? !/out|not|нет|закончил/i.test(raw.available_status)
      : null);
  return {
    network: "pyaterochka",
    id,
    name: raw.name ?? `PLU ${id}`,
    price,
    priceRegular,
    priceType,
    inStock,
    url: productUrl(id),
    imageUrl:
      raw.image_links?.small?.[0] ??
      raw.image_links?.normal?.[0] ??
      raw.image ??
      null,
    package: raw.property_clarification ?? raw.uom ?? null,
  };
}

function toOffer(raw: RawProduct | null, error: string | null = null): OfferPrice {
  const now = new Date().toISOString();
  if (!raw || error) {
    return {
      network: "pyaterochka",
      price: null,
      priceRegular: null,
      priceType: null,
      inStock: null,
      stock: null,
      productName: raw?.name ?? null,
      url: raw?.plu ? productUrl(String(raw.plu)) : null,
      fetchedAt: now,
      error,
    };
  }
  const { price, priceRegular, priceType } = extractPrice(raw);
  const plu = String(raw.plu ?? raw.id ?? "");
  return {
    network: "pyaterochka",
    price,
    priceRegular,
    priceType,
    inStock:
      raw.is_available ??
      (raw.available_status
        ? !/out|not|нет|закончил/i.test(raw.available_status)
        : null),
    stock: raw.stock_limit ?? null,
    productName: raw.name ?? null,
    url: plu ? productUrl(plu) : null,
    fetchedAt: now,
    error: null,
  };
}

async function loadCookieHeader(): Promise<string> {
  const inline = process.env.PYATEROCHKA_COOKIE?.trim();
  if (inline) {
    return inline;
  }
  const filePath = process.env.PYATEROCHKA_COOKIES_FILE?.trim();
  if (!filePath) {
    return "";
  }
  const raw = await readFile(filePath, "utf8");
  const trimmed = raw.trim();
  if (!trimmed) {
    return "";
  }
  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    const parsed = JSON.parse(trimmed) as
      | Array<{ name: string; value: string }>
      | { cookies?: Array<{ name: string; value: string }> };
    const list = Array.isArray(parsed) ? parsed : (parsed.cookies ?? []);
    return list.map((row) => `${row.name}=${row.value}`).join("; ");
  }
  return trimmed.replace(/\r?\n/g, "; ");
}

function browserHeaders(cookie: string): HeadersInit {
  const headers: Record<string, string> = {
    Accept: "application/json, text/plain, */*",
    "Accept-Language": "ru-RU,ru;q=0.9",
    Origin: SITE,
    Referer: `${SITE}/`,
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "x-platform": "webapp",
    "x-device-id": process.env.PYATEROCHKA_DEVICE_ID?.trim() || "shapecraft-basket",
    "x-app-version": "1.0.0",
  };
  if (cookie) {
    headers.Cookie = cookie;
  }
  return headers;
}

async function pyGet(url: string): Promise<{ ok: boolean; status: number; json: unknown; text: string }> {
  const cookie = await loadCookieHeader();
  const response = await fetch(url, {
    headers: browserHeaders(cookie),
    redirect: "follow",
  });
  const text = await response.text();
  let json: unknown = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { ok: response.ok, status: response.status, json, text };
}

function antibotMessage(status: number, text: string): string {
  if (status === 403 || /servicepipe|проблем/i.test(text)) {
    return (
      "Пятёрочка блокирует запрос (антибот). " +
      "Задайте PYATEROCHKA_COOKIE или PYATEROCHKA_COOKIES_FILE в .env сервера " +
      "и повторите обновление."
    );
  }
  return `Пятёрочка API HTTP ${status}`;
}

export async function resolvePyaterochkaStore(
  config: BasketConfig["pyaterochka"],
): Promise<{ sapCode: string; label: string; address: string }> {
  if (config.sapCode?.trim()) {
    return {
      sapCode: config.sapCode.trim(),
      label: config.label,
      address: config.address,
    };
  }

  const url = `${CATALOG}/orders/v1/orders/stores/?lon=${config.lon}&lat=${config.lat}`;
  const response = await pyGet(url);
  if (!response.ok || !response.json) {
    throw new Error(
      antibotMessage(response.status, response.text) +
        " Либо укажите sapCode вручную в настройках модуля.",
    );
  }

  const data = response.json as {
    selectedStore?: { sapCode?: string; address?: string; name?: string };
    stores?: Array<{ sapCode?: string; address?: string }>;
  };
  const selected = data.selectedStore ?? data.stores?.[0];
  if (!selected?.sapCode) {
    throw new Error(
      "Не удалось определить sapCode Пятёрочки. Укажите его вручную в настройках.",
    );
  }
  return {
    sapCode: selected.sapCode,
    label: `Пятёрочка · ${selected.address ?? config.address}`,
    address: selected.address ?? config.address,
  };
}

export async function searchPyaterochkaProducts(
  query: string,
  sapCode: string,
  limit = 12,
): Promise<SearchHit[]> {
  const url =
    `${CATALOG}/catalog/v3/stores/${encodeURIComponent(sapCode)}/search` +
    `?mode=store&include_restrict=true&q=${encodeURIComponent(query)}&limit=${limit}`;
  const response = await pyGet(url);
  if (!response.ok || !response.json) {
    throw new Error(antibotMessage(response.status, response.text));
  }

  const data = response.json as {
    products?: RawProduct[];
    items?: RawProduct[];
    results?: Array<{ products?: RawProduct[] }>;
  };
  const products =
    data.products ??
    data.items ??
    data.results?.flatMap((row) => row.products ?? []) ??
    [];
  return products.map(toHit).filter((hit): hit is SearchHit => Boolean(hit));
}

export async function fetchPyaterochkaProductPrice(
  plu: string,
  sapCode: string,
): Promise<OfferPrice> {
  try {
    const url =
      `${CATALOG}/catalog/v2/stores/${encodeURIComponent(sapCode)}/products/${encodeURIComponent(plu)}` +
      `?mode=store&include_restrict=true`;
    const response = await pyGet(url);
    if (!response.ok || !response.json) {
      return toOffer(null, antibotMessage(response.status, response.text));
    }
    const raw = response.json as RawProduct;
    if (!raw?.plu && !raw?.name) {
      return toOffer(null, "Товар не найден в этом магазине Пятёрочки");
    }
    return toOffer(raw);
  } catch (error) {
    return toOffer(
      null,
      error instanceof Error ? error.message : "Ошибка запроса к Пятёрочке",
    );
  }
}
