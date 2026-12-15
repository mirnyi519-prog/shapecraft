import { prisma } from "@/lib/db";
import { getTopSoldProducts } from "@/lib/sales-stats";
import type { CatalogCategory } from "@/lib/categories";
import type { CatalogLine } from "@/lib/catalog-line";
import type { ZeroStockMode } from "@/lib/buy-intent";
import { parseZeroStockMode } from "@/lib/buy-intent";
import { resolveProductImageList } from "@/lib/product-images";
import { reservedQuantityByProduct } from "@/lib/free-stock";
import { heldQuantityByProduct } from "@/lib/product-holds";

export const catalogProductSelect = {
  id: true,
  name: true,
  description: true,
  imageUrl: true,
  listPrice: true,
  stock: true,
  catalogLine: true,
  zeroStockMode: true,
  weightGrams: true,
  widthMm: true,
  heightMm: true,
  depthMm: true,
  createdAt: true,
  viewCount: true,
  images: {
    orderBy: { sortOrder: "asc" as const },
    select: { url: true, sortOrder: true },
  },
  categories: {
    include: {
      category: {
        select: { id: true, name: true, slug: true, active: true, sortOrder: true },
      },
    },
  },
} as const;

export type CatalogProduct = {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  imageUrls: string[];
  listPrice: number | null;
  stock: number;
  /** Свободно на витрине: склад минус активные брони. */
  availableStock: number;
  catalogLine?: string;
  zeroStockMode: ZeroStockMode;
  weightGrams: number | null;
  widthMm: number | null;
  heightMm: number | null;
  depthMm: number | null;
  createdAt?: string;
  viewCount?: number;
  costPrice?: number;
  /** Средняя оценка по одобренным отзывам; null — отзывов нет. */
  ratingAverage?: number | null;
  ratingCount?: number;
  categories: CatalogCategory[];
};

type DbProduct = {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  listPrice: number | null;
  stock: number;
  catalogLine: string;
  zeroStockMode: string;
  weightGrams: number | null;
  widthMm: number | null;
  heightMm: number | null;
  depthMm: number | null;
  createdAt: Date;
  viewCount: number;
  images?: { url: string; sortOrder: number }[];
  categories: {
    category: {
      id: string;
      name: string;
      slug: string;
      active: boolean;
      sortOrder: number;
    };
  }[];
};

/** Активные товары направления, кроме скрытых при нулевом остатке. */
function storefrontWhere(catalogLine?: CatalogLine) {
  return {
    active: true as const,
    ...(catalogLine ? { catalogLine } : {}),
    NOT: {
      AND: [{ stock: { lte: 0 } }, { zeroStockMode: "hide" }],
    },
  };
}

function mapProduct(product: DbProduct): CatalogProduct {
  const imageUrls = resolveProductImageList(product);
  return {
    id: product.id,
    name: product.name,
    description: product.description,
    imageUrl: imageUrls[0] ?? product.imageUrl,
    imageUrls,
    listPrice: product.listPrice,
    stock: product.stock,
    availableStock: product.stock,
    catalogLine: product.catalogLine,
    zeroStockMode: parseZeroStockMode(product.zeroStockMode),
    weightGrams: product.weightGrams,
    widthMm: product.widthMm,
    heightMm: product.heightMm,
    depthMm: product.depthMm,
    createdAt: product.createdAt?.toISOString(),
    viewCount: product.viewCount,
    ratingAverage: null,
    ratingCount: 0,
    categories: product.categories
      .map((item) => item.category)
      .filter((category) => category.active)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, "ru"))
      .map((category) => ({
        id: category.id,
        name: category.name,
        slug: category.slug,
      })),
  };
}

export function availableStockOf(product: {
  stock: number;
  availableStock?: number;
}): number {
  const value = product.availableStock ?? product.stock;
  return Math.max(0, value);
}

/** На складе есть, но всё занято бронью. */
export function isFullyHeld(product: {
  stock: number;
  availableStock?: number;
}): boolean {
  return product.stock > 0 && availableStockOf(product) === 0;
}

export function stockBadgeLabel(product: {
  stock: number;
  availableStock?: number;
  zeroStockMode?: ZeroStockMode | string;
}): string {
  const free = availableStockOf(product);
  if (free > 0) {
    return `${free} шт`;
  }
  if (isFullyHeld(product)) {
    return "В брони";
  }
  const mode = parseZeroStockMode(product.zeroStockMode);
  if (mode === "soon") {
    return "Скоро";
  }
  return "Нет в наличии";
}

export function stockBadgeShort(product: {
  stock: number;
  availableStock?: number;
  zeroStockMode?: ZeroStockMode | string;
}): string {
  const free = availableStockOf(product);
  if (free > 0) {
    return `${free} шт`;
  }
  if (isFullyHeld(product)) {
    return "В брони";
  }
  const mode = parseZeroStockMode(product.zeroStockMode);
  return mode === "soon" ? "Скоро" : "Нет";
}

/** Текст основной кнопки в карточке товара на витрине. */
export function storefrontCtaLabel(product: {
  stock: number;
  availableStock?: number;
  zeroStockMode?: ZeroStockMode | string;
}): string {
  if (availableStockOf(product) > 0) {
    return "Купить";
  }
  if (isFullyHeld(product)) {
    return "В брони";
  }
  const mode = parseZeroStockMode(product.zeroStockMode);
  return mode === "soon" ? "Предзаказ" : "Уточнить";
}

async function withAvailableStock(
  products: CatalogProduct[],
): Promise<CatalogProduct[]> {
  const ids = products.map((item) => item.id);
  const [held, reserved, ratings] = await Promise.all([
    heldQuantityByProduct(ids),
    reservedQuantityByProduct(ids),
    ids.length === 0
      ? Promise.resolve([])
      : prisma.productReview.groupBy({
          by: ["productId"],
          where: { productId: { in: ids }, status: "approved" },
          _avg: { rating: true },
          _count: { _all: true },
        }),
  ]);
  const ratingMap = new Map(
    ratings.map((row) => [
      row.productId,
      {
        average:
          row._avg.rating != null
            ? Math.round(row._avg.rating * 10) / 10
            : null,
        count: row._count._all,
      },
    ]),
  );
  return products.map((product) => {
    const rating = ratingMap.get(product.id);
    return {
      ...product,
      availableStock: Math.max(
        0,
        product.stock - (held.get(product.id) ?? 0) - (reserved.get(product.id) ?? 0),
      ),
      ratingAverage: rating?.average ?? null,
      ratingCount: rating?.count ?? 0,
    };
  });
}

export async function getActiveCatalogProducts(
  catalogLine?: CatalogLine,
): Promise<CatalogProduct[]> {
  const products = await prisma.product.findMany({
    where: storefrontWhere(catalogLine),
    orderBy: [{ stock: "desc" }, { name: "asc" }],
    select: catalogProductSelect,
  });

  return withAvailableStock(products.map(mapProduct));
}

export async function getNewCatalogProducts(
  limit = 6,
  catalogLine?: CatalogLine,
): Promise<CatalogProduct[]> {
  const products = await prisma.product.findMany({
    where: storefrontWhere(catalogLine),
    orderBy: { createdAt: "desc" },
    take: limit,
    select: catalogProductSelect,
  });

  return withAvailableStock(products.map(mapProduct));
}

export async function getPopularCatalogProducts(
  limit = 6,
  catalogLine?: CatalogLine,
  excludeProductIds: string[] = [],
): Promise<CatalogProduct[]> {
  const excludeSet = new Set(excludeProductIds);
  const topSold = await getTopSoldProducts(limit + excludeSet.size);
  const soldIds = topSold
    .map((item) => item.productId)
    .filter((id) => !excludeSet.has(id));

  const soldProducts =
    soldIds.length > 0
      ? await prisma.product.findMany({
          where: {
            id: { in: soldIds },
            ...storefrontWhere(catalogLine),
          },
          select: catalogProductSelect,
        })
      : [];

  const soldMap = new Map(soldProducts.map((item) => [item.id, mapProduct(item)]));
  const ordered = soldIds
    .map((id) => soldMap.get(id))
    .filter((item): item is CatalogProduct => Boolean(item));

  if (ordered.length >= limit) {
    return withAvailableStock(ordered.slice(0, limit));
  }

  const excludeIds = [...excludeSet, ...ordered.map((item) => item.id)];
  const byViews = await prisma.product.findMany({
    where: {
      ...storefrontWhere(catalogLine),
      id: { notIn: excludeIds },
    },
    orderBy: [{ viewCount: "desc" }, { name: "asc" }],
    take: limit - ordered.length,
    select: catalogProductSelect,
  });

  return withAvailableStock([...ordered, ...byViews.map(mapProduct)]);
}
