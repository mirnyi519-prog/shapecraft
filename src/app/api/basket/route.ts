import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { basketError } from "@/lib/basket/api";
import { upsertBasketItem } from "@/lib/basket/compare";
import { getBasketState, saveBasketConfig } from "@/lib/basket/store";
import type { BasketConfig } from "@/lib/basket/types";

export async function GET() {
  try {
    await requireAdmin();
    return NextResponse.json(await getBasketState());
  } catch (error) {
    return basketError(error, "Не удалось загрузить корзину");
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin();
    const body = (await request.json().catch(() => null)) as {
      action?: string;
      name?: string;
      qty?: number;
      unit?: string;
      notes?: string;
      config?: BasketConfig;
      sapCode?: string;
    } | null;

    if (body?.action === "config" && body.config) {
      const saved = await saveBasketConfig(body.config);
      return NextResponse.json({ config: saved, state: await getBasketState() });
    }

    if (body?.action === "sapCode") {
      const state = await getBasketState();
      state.config.pyaterochka.sapCode = (body.sapCode ?? "").trim() || null;
      await saveBasketConfig(state.config);
      return NextResponse.json({ state: await getBasketState() });
    }

    const items = await upsertBasketItem({
      name: body?.name ?? "",
      qty: body?.qty,
      unit: body?.unit,
      notes: body?.notes,
    });
    return NextResponse.json({ items, state: await getBasketState() });
  } catch (error) {
    return basketError(error, "Не удалось сохранить");
  }
}
