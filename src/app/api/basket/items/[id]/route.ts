import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { basketError } from "@/lib/basket/api";
import { bindBasketItem, deleteBasketItem, upsertBasketItem } from "@/lib/basket/compare";
import { getBasketState } from "@/lib/basket/store";
import type { NetworkId, StoreBinding } from "@/lib/basket/types";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const body = (await request.json().catch(() => null)) as {
      action?: string;
      name?: string;
      qty?: number;
      unit?: string;
      notes?: string;
      network?: NetworkId;
      binding?: StoreBinding | null;
      lenta?: StoreBinding | null;
      pyaterochka?: StoreBinding | null;
    } | null;

    if (body?.action === "bind" && body.network) {
      const items = await bindBasketItem(id, body.network, body.binding ?? null);
      return NextResponse.json({ items, state: await getBasketState() });
    }

    const items = await upsertBasketItem({
      id,
      name: body?.name ?? "",
      qty: body?.qty,
      unit: body?.unit,
      notes: body?.notes,
      lenta: body?.lenta,
      pyaterochka: body?.pyaterochka,
    });
    return NextResponse.json({ items, state: await getBasketState() });
  } catch (error) {
    return basketError(error, "Не удалось обновить позицию");
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const items = await deleteBasketItem(id);
    return NextResponse.json({ items, state: await getBasketState() });
  } catch (error) {
    return basketError(error, "Не удалось удалить позицию");
  }
}
