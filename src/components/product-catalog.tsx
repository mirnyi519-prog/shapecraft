"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { BuyIntentModal } from "@/components/buy-intent-modal";
import { PrintOrderModal } from "@/components/print-order-modal";
import { FeedbackModal } from "@/components/feedback-modal";
import { ModalCloseButton } from "@/components/modal-close-button";
import { ProductGallery } from "@/components/product-gallery";
import { ProductPhoto } from "@/components/product-photo";
import { ProductReviewsSummary } from "@/components/product-reviews";
import { ProductSpecsBlock } from "@/components/product-specs-block";
import { ReviewModal } from "@/components/review-modal";
import { Badge, Button, Card, chromeTab } from "@/components/ui";
import { useScrollLock } from "@/hooks/use-scroll-lock";
import { formatRub } from "@/lib/calculations";
import type { CatalogCategory } from "@/lib/categories";
import type { CatalogProduct } from "@/lib/catalog-product";
import {
  availableStockOf,
  isFullyHeld,
  stockBadgeLabel,
  stockBadgeShort,
  storefrontCtaLabel,
} from "@/lib/catalog-product";
import { hasListPrice } from "@/lib/pricing";
import { formatDimensions, hasProductSpecs } from "@/lib/product-specs";

export type { CatalogProduct };

type CatalogSort = "default" | "price-asc" | "price-desc" | "stock";

const CATALOG_SORT_OPTIONS: { value: CatalogSort; label: string }[] = [
  { value: "default", label: "По умолчанию" },
  { value: "price-asc", label: "Дешевле" },
  { value: "price-desc", label: "Дороже" },
  { value: "stock", label: "По наличию" },
];

function sortCatalogProducts(
  list: CatalogProduct[],
  sort: CatalogSort,
): CatalogProduct[] {
  if (sort === "default") {
    return list;
  }

  const ranked = [...list];
  ranked.sort((a, b) => {
    if (sort === "stock") {
      const aFree = availableStockOf(a);
      const bFree = availableStockOf(b);
      if (aFree !== bFree) {
        return bFree - aFree;
      }
      return a.name.localeCompare(b.name, "ru");
    }

    const aPriced = hasListPrice(a.listPrice);
    const bPriced = hasListPrice(b.listPrice);
    if (aPriced !== bPriced) {
      return aPriced ? -1 : 1;
    }
    if (!aPriced) {
      return a.name.localeCompare(b.name, "ru");
    }
    const diff = (a.listPrice as number) - (b.listPrice as number);
    if (diff !== 0) {
      return sort === "price-asc" ? diff : -diff;
    }
    return a.name.localeCompare(b.name, "ru");
  });
  return ranked;
}

function syncProductQuery(productId: string | null) {
  if (typeof window === "undefined") {
    return;
  }
  const url = new URL(window.location.href);
  if (productId) {
    url.searchParams.set("p", productId);
  } else {
    url.searchParams.delete("p");
  }
  const next = `${url.pathname}${url.search}${url.hash}`;
  window.history.replaceState(null, "", next);
}

function findCatalogProduct(
  productId: string,
  lists: CatalogProduct[][],
): CatalogProduct | null {
  for (const list of lists) {
    const found = list.find((item) => item.id === productId);
    if (found) {
      return found;
    }
  }
  return null;
}

function ProductCard({
  product,
  showCost,
  compact = false,
  onSelect,
}: {
  product: CatalogProduct;
  showCost: boolean;
  compact?: boolean;
  onSelect: (product: CatalogProduct) => void;
}) {
  const cardPriced = hasListPrice(product.listPrice);
  const dimensions = formatDimensions(product);

  return (
    <button
      type="button"
      onClick={() => onSelect(product)}
      className={`group text-left ${compact ? "w-[16rem] shrink-0 sm:w-[18rem]" : "w-full"}`}
    >
      <article
        className={`overflow-hidden rounded-3xl transition ${
          cardPriced
            ? "bg-transparent"
            : "ring-2 ring-red-300/80 ring-offset-2 ring-offset-transparent"
        }`}
      >
        <div className="relative">
          <ProductPhoto
            src={product.imageUrl}
            alt={product.name}
            variant="card"
            frameClassName={
              compact
                ? "aspect-[4/3] h-auto min-h-36 rounded-3xl"
                : "aspect-[4/3] h-auto min-h-48 rounded-3xl sm:min-h-52"
            }
            className="transition duration-300 group-hover:scale-[1.01]"
          />
          {product.ratingAverage != null && (product.ratingCount ?? 0) > 0 ? (
            <span className="absolute left-3 top-3 z-20 drop-shadow-md">
              <Badge tone="neutral">
                ★ {product.ratingAverage.toFixed(1)}
              </Badge>
            </span>
          ) : null}
          <span className="absolute right-3 top-3 z-20 drop-shadow-md">
            <Badge
              tone={
                availableStockOf(product) === 0
                  ? isFullyHeld(product) || product.zeroStockMode !== "soon"
                    ? "warning"
                    : "neutral"
                  : availableStockOf(product) <= 2
                    ? "neutral"
                    : "success"
              }
            >
              {stockBadgeShort(product)}
            </Badge>
          </span>
        </div>
        <div className="space-y-1.5 px-1 pt-3">
          <h2
            className={`font-semibold leading-snug tracking-tight ${
              compact ? "text-base" : "text-lg"
            }`}
          >
            {product.name}
          </h2>
          {dimensions ? (
            <p className={`text-[var(--muted)] ${compact ? "text-xs" : "text-sm"}`}>
              {dimensions}
            </p>
          ) : null}
          {!compact && product.categories.length > 0 ? (
            <p className="truncate text-xs text-[var(--muted)]">
              {product.categories.map((category) => category.name).join(" · ")}
            </p>
          ) : null}
          {cardPriced ? (
            <p
              className={`font-bold text-[var(--brand)] ${
                compact ? "text-lg" : "text-xl"
              }`}
            >
              {formatRub(product.listPrice as number)}
            </p>
          ) : (
            <p className="text-sm font-semibold text-red-700">Цена уточняется</p>
          )}
          {showCost && product.costPrice !== undefined ? (
            <p className="text-sm text-[var(--muted)]">
              Себестоимость {formatRub(product.costPrice)}
            </p>
          ) : null}
        </div>
      </article>
    </button>
  );
}

function HighlightStrip({
  title,
  badge,
  products,
  showCost,
  onSelect,
}: {
  title: string;
  badge: string;
  products: CatalogProduct[];
  showCost: boolean;
  onSelect: (product: CatalogProduct) => void;
}) {
  if (products.length === 0) {
    return null;
  }

  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2">
        <h2 className="text-lg font-semibold">{title}</h2>
        <Badge tone="warning">{badge}</Badge>
      </div>
      <div className="flex gap-3 overflow-x-auto pb-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {products.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            showCost={showCost}
            compact
            onSelect={onSelect}
          />
        ))}
      </div>
    </section>
  );
}

export function ProductCatalog({
  products,
  categories = [],
  newProducts = [],
  popularProducts = [],
  showCost = false,
  catalogLineLabel = "Сувениры",
  initialProductId = null,
}: {
  products: CatalogProduct[];
  categories?: CatalogCategory[];
  newProducts?: CatalogProduct[];
  popularProducts?: CatalogProduct[];
  showCost?: boolean;
  catalogLineLabel?: string;
  initialProductId?: string | null;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<CatalogProduct | null>(null);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewsRefreshKey, setReviewsRefreshKey] = useState(0);
  const [buyOpen, setBuyOpen] = useState(false);
  const [printOpen, setPrintOpen] = useState(false);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [sort, setSort] = useState<CatalogSort>("default");
  const [linkCopied, setLinkCopied] = useState(false);

  useScrollLock(
    Boolean(selected) || buyOpen || printOpen || feedbackOpen || reviewOpen,
  );

  useEffect(() => {
    if (!selected) {
      return;
    }
    const fresh = findCatalogProduct(selected.id, [
      products,
      newProducts,
      popularProducts,
    ]);
    if (fresh && fresh.availableStock !== selected.availableStock) {
      setSelected(fresh);
    }
  }, [products, newProducts, popularProducts, selected]);

  function openProduct(product: CatalogProduct) {
    setFeedbackOpen(false);
    setReviewOpen(false);
    setBuyOpen(false);
    setPrintOpen(false);
    setLinkCopied(false);
    setSelected(product);
    syncProductQuery(product.id);
  }

  function closeProduct() {
    setFeedbackOpen(false);
    setReviewOpen(false);
    setBuyOpen(false);
    setPrintOpen(false);
    setLinkCopied(false);
    setSelected(null);
    syncProductQuery(null);
  }

  async function handleBuyClick() {
    if (!selected) {
      return;
    }
    setBuyOpen(true);
    try {
      await fetch(`/api/products/${selected.id}/buy-click`, { method: "POST" });
    } catch {
      // клик всё равно открыл модалку; пуш не критичен для UX
    }
  }

  async function handleCopyLink() {
    if (!selected || typeof window === "undefined") {
      return;
    }
    const url = new URL(window.location.href);
    url.searchParams.set("p", selected.id);
    try {
      await navigator.clipboard.writeText(url.toString());
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 2000);
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    if (!initialProductId) {
      return;
    }
    const found = findCatalogProduct(initialProductId, [
      products,
      newProducts,
      popularProducts,
    ]);
    if (found) {
      setSelected(found);
      syncProductQuery(found.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- открытие только по ?p= при загрузке
  }, [initialProductId]);

  useEffect(() => {
    if (!selected) {
      return;
    }

    function onKeyDown(event: KeyboardEvent) {
      if (
        event.key === "Escape" &&
        !feedbackOpen &&
        !reviewOpen &&
        !buyOpen &&
        !printOpen
      ) {
        closeProduct();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selected, feedbackOpen, reviewOpen, buyOpen, printOpen]);

  useEffect(() => {
    if (!selected) {
      return;
    }
    void fetch(`/api/products/${selected.id}/view`, { method: "POST" }).catch(
      () => {},
    );
  }, [selected?.id]);

  const highlightIds = useMemo(() => {
    const ids = new Set<string>();
    for (const product of newProducts) {
      ids.add(product.id);
    }
    for (const product of popularProducts) {
      ids.add(product.id);
    }
    return ids;
  }, [newProducts, popularProducts]);

  const filteredProducts = useMemo(() => {
    let list = products;
    if (categoryId) {
      list = list.filter((product) =>
        product.categories.some((category) => category.id === categoryId),
      );
    } else if (highlightIds.size > 0) {
      list = list.filter((product) => !highlightIds.has(product.id));
    }
    return sortCatalogProducts(list, sort);
  }, [products, categoryId, highlightIds, sort]);

  const priced = selected ? hasListPrice(selected.listPrice) : false;
  const inStock = selected ? availableStockOf(selected) > 0 : false;
  const ctaLabel = !selected
    ? "Купить"
    : inStock
      ? storefrontCtaLabel(selected)
      : "Заказать";
  const hasHighlights =
    !categoryId && (newProducts.length > 0 || popularProducts.length > 0);

  if (products.length === 0 && !hasHighlights) {
    return (
      <Card>
        <p className="text-[var(--muted)]">
          Каталог «{catalogLineLabel}» пока пуст — скоро появятся новые позиции.
        </p>
      </Card>
    );
  }

  return (
    <>
      {categories.length > 0 ? (
        <div className="mb-4 chrome-tabs on-page">
          <button
            type="button"
            onClick={() => setCategoryId(null)}
            className={chromeTab(categoryId === null)}
          >
            Все
          </button>
          {categories.map((category) => {
            const active = categoryId === category.id;
            return (
              <button
                key={category.id}
                type="button"
                onClick={() => setCategoryId(category.id)}
                className={chromeTab(active)}
              >
                {category.name}
              </button>
            );
          })}
        </div>
      ) : null}

      {hasHighlights ? (
        <div className="mb-8 space-y-6">
          <HighlightStrip
            title="Новинки"
            badge="новое"
            products={newProducts}
            showCost={showCost}
            onSelect={openProduct}
          />
          <HighlightStrip
            title="Популярное"
            badge="хит"
            products={popularProducts}
            showCost={showCost}
            onSelect={openProduct}
          />
        </div>
      ) : null}

      {categoryId || filteredProducts.length > 0 ? (
        <>
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-lg font-semibold">
              {categoryId
                ? (categories.find((item) => item.id === categoryId)?.name ??
                  "Раздел")
                : `Все · ${catalogLineLabel}`}
            </h2>
            <label className="flex items-center gap-2 text-sm text-[var(--muted)]">
              <span className="shrink-0">Сортировка</span>
              <select
                value={sort}
                onChange={(event) =>
                  setSort(event.target.value as CatalogSort)
                }
                className="min-h-10 rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm font-medium text-[var(--text)] outline-none transition focus:border-[var(--brand)]"
              >
                {CATALOG_SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {filteredProducts.length > 0 ? (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 sm:gap-7 xl:grid-cols-3">
              {filteredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  showCost={showCost}
                  onSelect={openProduct}
                />
              ))}
            </div>
          ) : (
            <Card>
              <p className="text-[var(--muted)]">
                {categoryId
                  ? "В этом разделе пока нет позиций."
                  : "Все позиции уже показаны в блоках выше."}
              </p>
            </Card>
          )}
        </>
      ) : null}

      {selected ? (
        <div
          className="safe-overlay fixed inset-0 z-50 flex items-end justify-center overscroll-none bg-black/55 p-0 sm:items-center sm:p-4"
          onClick={closeProduct}
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="product-dialog-title"
            className="product-dialog-sheet flex max-h-[min(96vh,100dvh)] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border-0 bg-white shadow-2xl sm:rounded-3xl sm:border sm:border-[var(--border)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="product-dialog-photo relative shrink-0">
              <ProductGallery
                images={
                  selected.imageUrls?.length
                    ? selected.imageUrls
                    : selected.imageUrl
                      ? [selected.imageUrl]
                      : []
                }
                alt={selected.name}
                frameClassName="aspect-[5/4] h-auto min-h-48 rounded-none sm:aspect-square sm:min-h-0 sm:rounded-2xl"
              />
              <div className="absolute right-3 top-3 z-20 sm:right-2 sm:top-2">
                <ModalCloseButton onClick={closeProduct} />
              </div>
            </div>

            <div className="flex min-h-0 min-w-0 flex-1 flex-col">
              <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto overscroll-contain px-4 py-3 sm:overflow-hidden sm:px-5 sm:py-4">
                <div>
                  <h2
                    id="product-dialog-title"
                    className="text-xl font-bold tracking-tight sm:text-2xl"
                  >
                    {selected.name}
                  </h2>
                  {selected.categories.length > 0 ? (
                    <p className="mt-1 line-clamp-1 text-sm text-[var(--muted)]">
                      {selected.categories
                        .map((category) => category.name)
                        .join(" · ")}
                    </p>
                  ) : null}
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {priced ? (
                      <p className="text-xl font-bold text-[var(--brand)] sm:text-2xl">
                        {formatRub(selected.listPrice as number)}
                      </p>
                    ) : (
                      <p className="text-base font-semibold text-red-700">
                        Цена уточняется
                      </p>
                    )}
                    <Badge
                      tone={
                        availableStockOf(selected) === 0
                          ? isFullyHeld(selected) || selected.zeroStockMode !== "soon"
                            ? "warning"
                            : "neutral"
                          : availableStockOf(selected) <= 2
                            ? "neutral"
                            : "success"
                      }
                    >
                      {stockBadgeLabel(selected)}
                    </Badge>
                  </div>
                </div>

                <ProductReviewsSummary
                  productId={selected.id}
                  refreshKey={reviewsRefreshKey}
                  onWrite={() => setReviewOpen(true)}
                />

                {selected.description ? (
                  <p className="line-clamp-3 whitespace-pre-wrap text-sm leading-snug text-[var(--text)] sm:line-clamp-4">
                    {selected.description}
                  </p>
                ) : null}

                {hasProductSpecs(selected) ? (
                  <ProductSpecsBlock product={selected} compact />
                ) : null}
              </div>

              <div className="shrink-0 space-y-2 border-t border-[var(--border)] bg-white/95 p-3 backdrop-blur sm:p-4">
                <Button
                  type="button"
                  className="min-h-11 w-full text-base sm:min-h-12"
                  onClick={() => {
                    if (inStock) {
                      void handleBuyClick();
                      return;
                    }
                    setPrintOpen(true);
                  }}
                >
                  {ctaLabel}
                </Button>
                <div className="grid grid-cols-3 gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    className="min-h-10 !px-2 text-sm sm:min-h-11"
                    onClick={() => void handleCopyLink()}
                  >
                    {linkCopied ? "Скопировано" : "Ссылка"}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    className="min-h-10 !px-2 text-sm sm:min-h-11"
                    onClick={() => setReviewOpen(true)}
                  >
                    Отзыв
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    className="min-h-10 !px-2 text-sm sm:min-h-11"
                    onClick={() => setFeedbackOpen(true)}
                  >
                    Написать
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      <FeedbackModal
        open={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
        productId={selected?.id}
        productName={selected?.name}
      />

      {selected ? (
        <ReviewModal
          open={reviewOpen}
          onClose={() => setReviewOpen(false)}
          productId={selected.id}
          productName={selected.name}
          onSubmitted={() => setReviewsRefreshKey((value) => value + 1)}
        />
      ) : null}

      <PrintOrderModal
        open={printOpen}
        source="catalog"
        title={selected?.name ?? ""}
        priceNote={
          selected && priced ? formatRub(selected.listPrice as number) : null
        }
        productId={selected?.id}
        onClose={() => setPrintOpen(false)}
      />

      <BuyIntentModal
        open={buyOpen}
        productId={selected?.id}
        productName={selected?.name}
        canReserve={selected ? availableStockOf(selected) > 0 : false}
        title={ctaLabel}
        onClose={() => setBuyOpen(false)}
        onReserved={() => router.refresh()}
      />
    </>
  );
}
