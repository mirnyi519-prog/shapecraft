import { prisma } from "@/lib/db";

/** Маркер демо-отзывов — повторный запуск их пересоздаёт. */
export const DEMO_REVIEW_IP = "seed-demo";

const NAMES = ["Марина", "Артём", "Ольга", "Денис", "Катя", "Игорь"] as const;

type ReviewDraft = { rating: 4 | 5; comment: string; name: string | null };

/** 12 сувениров с витрины, 1–9 коротких положительных отзывов (только 4–5★). */
const PRODUCTS: Array<{ match: string; reviews: ReviewDraft[] }> = [
  {
    match: "Холодильник кликер",
    reviews: [
      { rating: 5, comment: "Кликает так, что успокоился за минуту. Беру ещё!", name: "Марина" },
      { rating: 5, comment: "Милый и крепкий, детям сразу понравился.", name: "Артём" },
      { rating: 4, comment: "Звук приятный, размер как раз в руку.", name: null },
    ],
  },
  {
    match: "Кликер Чипсы",
    reviews: [
      { rating: 5, comment: "Выглядит вкусно, кликает идеально 😄", name: "Ольга" },
      { rating: 5, comment: "Лучший антистресс на столе у монитора.", name: "Денис" },
    ],
  },
  {
    match: "Брелок Олененок",
    reviews: [
      { rating: 5, comment: "Оленёнок очаровательный, на ключах смотрится огонь.", name: "Катя" },
      { rating: 5, comment: "Качество печати супер, без заусенцев.", name: "Игорь" },
      { rating: 4, comment: "Милый сувенир, забрал в пекарне без проблем.", name: "Марина" },
      { rating: 5, comment: "Подарил подруге — она в восторге.", name: null },
    ],
  },
  {
    match: "Кликер Яичница",
    reviews: [
      { rating: 5, comment: "Яичница кликает громче будильника 🍳", name: "Артём" },
      { rating: 4, comment: "Смешно и качественно сделано.", name: "Ольга" },
      { rating: 5, comment: "Берёшь в руки — и настроение сразу лучше.", name: null },
    ],
  },
  {
    match: "Кот кликер",
    reviews: [
      { rating: 5, comment: "Кот кликер — любовь с первого клика.", name: "Денис" },
      { rating: 5, comment: "Сидит на столе и спасает от нервов.", name: "Катя" },
      { rating: 5, comment: "Плотный, приятный, не скрипит.", name: "Игорь" },
      { rating: 4, comment: "Милашка. Заказываю ещё цвета.", name: "Марина" },
      { rating: 5, comment: "Друзья уже спрашивают, где взял.", name: null },
    ],
  },
  {
    match: "Пельмень кликер",
    reviews: [
      { rating: 5, comment: "Пельмень кликает — душа русской кухни жива!", name: "Артём" },
      { rating: 5, comment: "Гениально и очень приятно в руке.", name: "Ольга" },
      { rating: 4, comment: "Топ подарок коллеге на день рождения.", name: null },
    ],
  },
  {
    match: "Hello Kitty радужная",
    reviews: [
      { rating: 5, comment: "Радуга просто огонь, дочка не выпускает.", name: "Катя" },
      { rating: 5, comment: "Цвета яркие, сборка аккуратная.", name: "Денис" },
      { rating: 5, comment: "Стоило каждой копейки.", name: "Игорь" },
      { rating: 4, comment: "Красивая, лёгкая, без запаха пластика.", name: "Марина" },
      { rating: 5, comment: "Уже хвастаюсь в чатике мам.", name: "Ольга" },
      { rating: 5, comment: "Печать ровная, шарниры ходят мягко.", name: null },
    ],
  },
  {
    match: "Дракон",
    reviews: [
      { rating: 5, comment: "Дракон солидный, стоит как статуэтка.", name: "Игорь" },
      { rating: 4, comment: "Крутая детализация для такой цены.", name: "Артём" },
    ],
  },
  {
    match: "Сердечко-кликер",
    reviews: [
      { rating: 5, comment: "Маленькое сердечко — большой антистресс.", name: "Марина" },
      { rating: 5, comment: "Классный комплимент к букету.", name: "Катя" },
      { rating: 4, comment: "Кликает мягко, лежит удобно.", name: null },
      { rating: 5, comment: "Купил жене — улыбка на весь вечер.", name: "Денис" },
    ],
  },
  {
    match: "Чужой (Ксеноморф)",
    reviews: [
      { rating: 5, comment: "Ксеноморф жуткий и кайфовый одновременно.", name: "Артём" },
      { rating: 5, comment: "Шарниры живые, поза любая.", name: "Игорь" },
      { rating: 5, comment: "Для фаната Чужого — must have.", name: "Денис" },
      { rating: 4, comment: "Печать чистая, цвет глубокий.", name: "Ольга" },
      { rating: 5, comment: "Стоит на полке и пугает гостей 😈", name: null },
      { rating: 5, comment: "За такую цену — космос.", name: "Катя" },
      { rating: 4, comment: "Взял в пекарне за минуту. Удобно!", name: "Марина" },
    ],
  },
  {
    match: "Ночная фурия",
    reviews: [
      { rating: 5, comment: "Как из мультика — крылья двигаются, кайф.", name: "Ольга" },
      { rating: 5, comment: "Ребёнку подарок зашёл на ура.", name: "Игорь" },
      { rating: 4, comment: "Крепкий брелок, на сумке держится.", name: null },
      { rating: 5, comment: "Очень милая фурия, спасибо ShapeCraft!", name: "Катя" },
      { rating: 5, comment: "Качество выше ожиданий.", name: "Денис" },
    ],
  },
  {
    match: "Котенок солнечный",
    reviews: [
      { rating: 5, comment: "Солнечный котёнок греет душу каждый день.", name: "Марина" },
      { rating: 5, comment: "Шарнирный и такой уютный!", name: "Артём" },
      { rating: 4, comment: "Милота максимум, рекомендую.", name: "Ольга" },
      { rating: 5, comment: "Беру второго — другому ребёнку.", name: "Катя" },
      { rating: 5, comment: "Печать аккуратная, без облоя.", name: "Игорь" },
      { rating: 5, comment: "Лучший маленький сувенир из всех.", name: "Денис" },
      { rating: 4, comment: "Лёгкий, яркий, в руке приятный.", name: null },
      { rating: 5, comment: "Уже все спрашивают ссылку на сайт.", name: null },
      { rating: 5, comment: "Забрал в тот же день — сервис огонь.", name: "Марина" },
    ],
  },
];

/** Разнести по ~4 месяцам: разные дни и часы, без «все в одну минуту». */
function reviewStamp(productIndex: number, reviewIndex: number, totalForProduct: number): Date {
  // шаг по «глобальному» порядковому номеру отзыва
  const ordinal = productIndex * 11 + reviewIndex * 3 + (productIndex % 5);
  const dayOffset = 4 + ordinal * 2 + (reviewIndex * 5) % 7; // ~4…90+ дней назад
  const hour = 10 + ((productIndex * 3 + reviewIndex * 5) % 11); // 10–20
  const minute = (productIndex * 17 + reviewIndex * 13) % 60;
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - dayOffset);
  date.setHours(hour, minute, (reviewIndex * 7) % 50, 0);
  // чуть разъехать внутри одного товара
  date.setMinutes(date.getMinutes() + reviewIndex * 11 + totalForProduct);
  return date;
}

async function findSouvenir(match: string) {
  const exact = await prisma.product.findFirst({
    where: { active: true, catalogLine: "souvenir", name: match },
    select: { id: true, name: true },
  });
  if (exact) {
    return exact;
  }

  // «Дракон» не должен цеплять «Дракон шарнирный» / «Дракончик…»
  if (match === "Дракон") {
    return null;
  }

  return prisma.product.findFirst({
    where: {
      active: true,
      catalogLine: "souvenir",
      name: { contains: match },
    },
    select: { id: true, name: true },
  });
}

export async function seedDemoReviews(options?: {
  force?: boolean;
}): Promise<{
  productsHit: number;
  reviewsCreated: number;
  missing: string[];
  names: string[];
  skipped?: boolean;
}> {
  const existing = await prisma.productReview.count({
    where: { ipAddress: DEMO_REVIEW_IP },
  });

  // Уже залиты — только разнести даты (без пересоздания текстов).
  if (existing > 0 && !options?.force) {
    const rows = await prisma.productReview.findMany({
      where: { ipAddress: DEMO_REVIEW_IP },
      select: { id: true, productId: true },
      orderBy: { id: "asc" },
    });
    const byProduct = new Map<string, string[]>();
    for (const row of rows) {
      const list = byProduct.get(row.productId) ?? [];
      list.push(row.id);
      byProduct.set(row.productId, list);
    }
    let productIndex = 0;
    for (const ids of byProduct.values()) {
      for (const [i, id] of ids.entries()) {
        const createdAt = reviewStamp(productIndex, i, ids.length);
        const moderatedAt = new Date(
          createdAt.getTime() + (2 + (i % 5)) * 60 * 60 * 1000,
        );
        await prisma.productReview.update({
          where: { id },
          data: { createdAt, moderatedAt },
        });
      }
      productIndex += 1;
    }
    return {
      productsHit: byProduct.size,
      reviewsCreated: rows.length,
      missing: [],
      names: [...NAMES],
      skipped: true,
    };
  }

  await prisma.productReview.deleteMany({ where: { ipAddress: DEMO_REVIEW_IP } });

  const missing: string[] = [];
  let productsHit = 0;
  let reviewsCreated = 0;
  const namesUsed = new Set<string>();

  for (const [index, item] of PRODUCTS.entries()) {
    const product = await findSouvenir(item.match);
    if (!product) {
      missing.push(item.match);
      continue;
    }

    productsHit += 1;
    for (const [i, review] of item.reviews.entries()) {
      if (review.name) {
        namesUsed.add(review.name);
      }
      const createdAt = reviewStamp(index, i, item.reviews.length);
      const moderatedAt = new Date(createdAt.getTime() + (2 + (i % 5)) * 60 * 60 * 1000);
      await prisma.productReview.create({
        data: {
          productId: product.id,
          rating: review.rating,
          comment: review.comment,
          name: review.name,
          status: "approved",
          ipAddress: DEMO_REVIEW_IP,
          createdAt,
          moderatedAt,
        },
      });
      reviewsCreated += 1;
    }
  }

  return {
    productsHit,
    reviewsCreated,
    missing,
    names: [...namesUsed],
  };
}
