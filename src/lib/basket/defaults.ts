import type { BasketConfig, BasketItem } from "@/lib/basket/types";

/** Адреса зафиксированы в handoff; storeId Ленты резолвится по каталогу. */
export const DEFAULT_BASKET_CONFIG: BasketConfig = {
  lenta: {
    address:
      "деревня Папино, 93, Жуковский муниципальный округ, Калужская область",
    lat: 55.20875,
    lon: 36.94696,
    storeId: 3197,
    channel: "locc",
    label: "Лента · дер. Папино, д.93",
  },
  pyaterochka: {
    address:
      "Московская улица, 70, деревня Орехово, Жуковский муниципальный округ, Калужская область",
    lat: 55.1811768,
    lon: 36.9616334,
    sapCode: null,
    label: "Пятёрочка · Орехово, Московская 70",
  },
};

/** Стартовая корзина: привязки Ленты уже есть; PLU Пятёрочки — через помощник в UI. */
export function defaultBasketItems(now = new Date().toISOString()): BasketItem[] {
  const rows: Array<{
    name: string;
    qty: number;
    unit: string;
    lenta: { id: string; name: string };
  }> = [
    {
      name: "Молоко пастеризованное 2,5% ~900 мл",
      qty: 1,
      unit: "шт",
      lenta: {
        id: "80424",
        name: "Молоко пастеризованное ПРОСТОКВАШИНО 2,5%, без змж, 930мл",
      },
    },
    {
      name: "Батон нарезной ~400 г",
      qty: 1,
      unit: "шт",
      lenta: {
        id: "490219",
        name: "Батон ЛЕНТА нарезной, в нарезке, 400г",
      },
    },
    {
      name: "Яйцо куриное СО, 10 шт",
      qty: 1,
      unit: "уп",
      lenta: {
        id: "674564",
        name: "Яйцо куриное 365 ДНЕЙ СО, 10шт",
      },
    },
    {
      name: "Масло сливочное 82% ~180 г",
      qty: 1,
      unit: "шт",
      lenta: {
        id: "193753",
        name: "Масло сливочное ПРОСТОКВАШИНО 82% высший сорт, без змж, 180г",
      },
    },
    {
      name: "Сахар белый 1 кг",
      qty: 1,
      unit: "шт",
      lenta: { id: "6128", name: "Сахар, 1кг" },
    },
    {
      name: "Гречка ядрица ~900 г",
      qty: 1,
      unit: "шт",
      lenta: {
        id: "41254",
        name: "Крупа гречневая АГРО-АЛЬЯНС Экстра Элитная высший сорт, 900г",
      },
    },
    {
      name: "Макароны спагетти ~450 г",
      qty: 1,
      unit: "шт",
      lenta: {
        id: "688121",
        name: "Макароны ЛЕНТА Спагетти группа А, высший сорт, 450г",
      },
    },
    {
      name: "Чай чёрный 100 пак.",
      qty: 1,
      unit: "шт",
      lenta: {
        id: "142213",
        name: "Чай черный GREENFIELD Golden Ceylon Цейлонский, 100пак",
      },
    },
    {
      name: "Кофе молотый ~250 г",
      qty: 1,
      unit: "шт",
      lenta: {
        id: "13780",
        name: "Кофе молотый ЖОКЕЙ По-Восточному натуральный жареный, 250г",
      },
    },
    {
      name: "Вода питьевая негазированная 5 л",
      qty: 1,
      unit: "шт",
      lenta: {
        id: "167676",
        name: "Вода питьевая 365 ДНЕЙ очищенная негазированная, 5л",
      },
    },
  ];

  return rows.map((row, index) => ({
    id: `seed-${index + 1}`,
    name: row.name,
    qty: row.qty,
    unit: row.unit,
    notes: "",
    lenta: {
      id: row.lenta.id,
      name: row.lenta.name,
      url: `https://lenta.com/product/${row.lenta.id}/`,
    },
    pyaterochka: null,
    createdAt: now,
    updatedAt: now,
  }));
}
