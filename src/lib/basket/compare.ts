import {
  fetchLentaProductPrice,
  resolveLentaStore,
  searchLentaProducts,
} from "@/lib/basket/adapters/lenta";
import {
  fetchPyaterochkaProductPrice,
  resolvePyaterochkaStore,
  searchPyaterochkaProducts,
} from "@/lib/basket/adapters/pyaterochka";
import {
  getBasketConfig,
  getBasketItems,
  newId,
  saveBasketConfig,
  saveBasketItems,
  saveComparison,
} from "@/lib/basket/store";
import type {
  BasketComparison,
  BasketItem,
  ComparisonTotals,
  ItemComparison,
  NetworkId,
  OfferPrice,
  SearchHit,
  StoreBinding,
} from "@/lib/basket/types";

function lineTotal(price: number | null, qty: number): number | null {
  if (price == null) {
    return null;
  }
  return Math.round(price * qty * 100) / 100;
}

function pickCheaper(
  lenta: number | null,
  pyaterochka: number | null,
): NetworkId | "tie" | "none" {
  if (lenta == null && pyaterochka == null) {
    return "none";
  }
  if (lenta == null) {
    return "pyaterochka";
  }
  if (pyaterochka == null) {
    return "lenta";
  }
  if (Math.abs(lenta - pyaterochka) < 0.005) {
    return "tie";
  }
  return lenta < pyaterochka ? "lenta" : "pyaterochka";
}

function buildTotals(items: ItemComparison[]): ComparisonTotals {
  let lentaSum = 0;
  let pySum = 0;
  let minSum = 0;
  let lentaOk = 0;
  let pyOk = 0;
  let minOk = 0;
  let matchedCount = 0;
  let missingBindings = 0;
  let missingPrices = 0;

  for (const row of items) {
    if (!row.matched) {
      missingBindings += 1;
    } else {
      matchedCount += 1;
    }
    if (row.lineLenta != null) {
      lentaSum += row.lineLenta;
      lentaOk += 1;
    }
    if (row.linePyaterochka != null) {
      pySum += row.linePyaterochka;
      pyOk += 1;
    }
    if (row.lineMin != null) {
      minSum += row.lineMin;
      minOk += 1;
    } else if (row.matched) {
      missingPrices += 1;
    }
  }

  return {
    lenta: lentaOk ? Math.round(lentaSum * 100) / 100 : null,
    pyaterochka: pyOk ? Math.round(pySum * 100) / 100 : null,
    splitMin: minOk ? Math.round(minSum * 100) / 100 : null,
    cheaperBasket: pickCheaper(
      lentaOk ? lentaSum : null,
      pyOk ? pySum : null,
    ),
    matchedCount,
    missingBindings,
    missingPrices,
  };
}

function compareItem(
  item: BasketItem,
  lenta: OfferPrice | null,
  pyaterochka: OfferPrice | null,
): ItemComparison {
  const matched = Boolean(item.lenta?.id && item.pyaterochka?.id);
  const lineLenta = lineTotal(lenta?.price ?? null, item.qty);
  const linePyaterochka = lineTotal(pyaterochka?.price ?? null, item.qty);
  const cheaper = pickCheaper(lineLenta, linePyaterochka);
  let lineMin: number | null = null;
  let delta: number | null = null;
  if (lineLenta != null && linePyaterochka != null) {
    lineMin = Math.min(lineLenta, linePyaterochka);
    delta = Math.round((lineLenta - linePyaterochka) * 100) / 100;
  } else if (lineLenta != null) {
    lineMin = lineLenta;
  } else if (linePyaterochka != null) {
    lineMin = linePyaterochka;
  }

  return {
    itemId: item.id,
    name: item.name,
    qty: item.qty,
    unit: item.unit,
    matched,
    lenta,
    pyaterochka,
    cheaper,
    delta,
    lineLenta,
    linePyaterochka,
    lineMin,
  };
}

export async function resolveAndPersistStores(): Promise<{
  config: Awaited<ReturnType<typeof getBasketConfig>>;
  warnings: string[];
}> {
  const config = await getBasketConfig();
  const warnings: string[] = [];

  try {
    const lenta = await resolveLentaStore(config.lenta);
    config.lenta.storeId = lenta.storeId;
    config.lenta.label = lenta.label;
    if (lenta.address) {
      config.lenta.address = config.lenta.address || lenta.address;
    }
  } catch (error) {
    warnings.push(error instanceof Error ? error.message : "Лента: магазин не найден");
  }

  try {
    const five = await resolvePyaterochkaStore(config.pyaterochka);
    config.pyaterochka.sapCode = five.sapCode;
    config.pyaterochka.label = five.label;
  } catch (error) {
    warnings.push(
      error instanceof Error ? error.message : "Пятёрочка: магазин не найден",
    );
  }

  await saveBasketConfig(config);
  return { config, warnings };
}

export async function searchBothNetworks(query: string): Promise<{
  lenta: SearchHit[];
  pyaterochka: SearchHit[];
  warnings: string[];
}> {
  const { config, warnings } = await resolveAndPersistStores();
  const lenta: SearchHit[] = [];
  const pyaterochka: SearchHit[] = [];

  if (config.lenta.storeId) {
    try {
      lenta.push(
        ...(await searchLentaProducts(
          query,
          config.lenta.storeId,
          config.lenta.channel,
        )),
      );
    } catch (error) {
      warnings.push(
        error instanceof Error ? error.message : "Поиск в Ленте не удался",
      );
    }
  }

  if (config.pyaterochka.sapCode) {
    try {
      pyaterochka.push(
        ...(await searchPyaterochkaProducts(query, config.pyaterochka.sapCode)),
      );
    } catch (error) {
      warnings.push(
        error instanceof Error ? error.message : "Поиск в Пятёрочке не удался",
      );
    }
  } else {
    warnings.push(
      "Для поиска в Пятёрочке нужен sapCode магазина (кнопка «Определить магазины» или поле в настройках).",
    );
  }

  return { lenta, pyaterochka, warnings };
}

export async function refreshBasketComparison(): Promise<BasketComparison> {
  const { config, warnings } = await resolveAndPersistStores();
  const items = await getBasketItems();
  const rows: ItemComparison[] = [];

  for (const item of items) {
    let lenta: OfferPrice | null = null;
    let pyaterochka: OfferPrice | null = null;

    if (item.lenta?.id && config.lenta.storeId) {
      lenta = await fetchLentaProductPrice(
        item.lenta.id,
        config.lenta.storeId,
        config.lenta.channel,
      );
      if (lenta.error) {
        warnings.push(`${item.name} · Лента: ${lenta.error}`);
      }
    } else if (!item.lenta?.id) {
      // нет привязки — не сравниваем
    } else {
      lenta = {
        network: "lenta",
        price: null,
        priceRegular: null,
        priceType: null,
        inStock: null,
        stock: null,
        productName: null,
        url: null,
        fetchedAt: new Date().toISOString(),
        error: "Не задан storeId Ленты",
      };
    }

    if (item.pyaterochka?.id && config.pyaterochka.sapCode) {
      pyaterochka = await fetchPyaterochkaProductPrice(
        item.pyaterochka.id,
        config.pyaterochka.sapCode,
      );
      if (pyaterochka.error) {
        warnings.push(`${item.name} · Пятёрочка: ${pyaterochka.error}`);
      }
    } else if (item.pyaterochka?.id && !config.pyaterochka.sapCode) {
      pyaterochka = {
        network: "pyaterochka",
        price: null,
        priceRegular: null,
        priceType: null,
        inStock: null,
        stock: null,
        productName: null,
        url: null,
        fetchedAt: new Date().toISOString(),
        error: "Не задан sapCode Пятёрочки",
      };
    }

    rows.push(compareItem(item, lenta, pyaterochka));
  }

  const comparison: BasketComparison = {
    id: newId("cmp"),
    createdAt: new Date().toISOString(),
    stores: {
      lenta: {
        storeId: config.lenta.storeId,
        address: config.lenta.address,
        label: config.lenta.label,
      },
      pyaterochka: {
        sapCode: config.pyaterochka.sapCode,
        address: config.pyaterochka.address,
        label: config.pyaterochka.label,
      },
    },
    items: rows,
    totals: buildTotals(rows),
    warnings: [...new Set(warnings)],
  };

  return saveComparison(comparison);
}

export async function upsertBasketItem(input: {
  id?: string;
  name: string;
  qty?: number;
  unit?: string;
  notes?: string;
  lenta?: StoreBinding | null;
  pyaterochka?: StoreBinding | null;
}): Promise<BasketItem[]> {
  const items = await getBasketItems();
  const now = new Date().toISOString();
  const name = input.name.trim();
  if (!name) {
    throw new Error("Укажите название позиции");
  }
  const qty = Math.max(0.001, Number(input.qty ?? 1) || 1);

  if (input.id) {
    const index = items.findIndex((row) => row.id === input.id);
    if (index < 0) {
      throw new Error("Позиция не найдена");
    }
    items[index] = {
      ...items[index],
      name,
      qty,
      unit: (input.unit ?? items[index].unit).trim() || "шт",
      notes: input.notes ?? items[index].notes,
      lenta: input.lenta === undefined ? items[index].lenta : input.lenta,
      pyaterochka:
        input.pyaterochka === undefined
          ? items[index].pyaterochka
          : input.pyaterochka,
      updatedAt: now,
    };
  } else {
    items.push({
      id: newId("item"),
      name,
      qty,
      unit: (input.unit ?? "шт").trim() || "шт",
      notes: input.notes ?? "",
      lenta: input.lenta ?? null,
      pyaterochka: input.pyaterochka ?? null,
      createdAt: now,
      updatedAt: now,
    });
  }

  return saveBasketItems(items);
}

export async function deleteBasketItem(id: string): Promise<BasketItem[]> {
  const items = await getBasketItems();
  return saveBasketItems(items.filter((row) => row.id !== id));
}

export async function bindBasketItem(
  id: string,
  network: NetworkId,
  binding: StoreBinding | null,
): Promise<BasketItem[]> {
  const items = await getBasketItems();
  const index = items.findIndex((row) => row.id === id);
  if (index < 0) {
    throw new Error("Позиция не найдена");
  }
  items[index] = {
    ...items[index],
    lenta: network === "lenta" ? binding : items[index].lenta,
    pyaterochka: network === "pyaterochka" ? binding : items[index].pyaterochka,
    updatedAt: new Date().toISOString(),
  };
  return saveBasketItems(items);
}

export async function updateSapCode(sapCode: string): Promise<void> {
  const config = await getBasketConfig();
  config.pyaterochka.sapCode = sapCode.trim() || null;
  await saveBasketConfig(config);
}
