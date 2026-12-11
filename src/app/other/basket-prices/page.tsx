import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { BasketPricesPanel } from "@/components/basket-prices-panel";
import { getSession, isAdmin } from "@/lib/auth";
import { getBasketState } from "@/lib/basket/store";

export default async function BasketPricesPage() {
  const session = await getSession();
  if (!session) {
    return null;
  }
  if (!isAdmin(session.role)) {
    redirect("/dashboard");
  }

  const initial = await getBasketState();

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="space-y-3">
          <p className="text-sm font-medium uppercase tracking-wide text-[var(--muted)]">
            Иное
          </p>
          <h1 className="text-2xl font-bold">Корзина · цены</h1>
          <p className="text-[var(--muted)]">
            Сравнение стабильной продуктовой корзины между Лентой (Папино, 93) и
            Пятёрочкой (Орехово, Московская 70): цены магазина, карта/промо, наличие.
            Сначала привяжите SKU вручную, затем обновляйте цены кнопкой.
          </p>
        </div>
        <BasketPricesPanel initial={initial} />
      </div>
    </AppShell>
  );
}
