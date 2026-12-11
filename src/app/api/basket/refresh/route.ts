import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { basketError } from "@/lib/basket/api";
import { refreshBasketComparison } from "@/lib/basket/compare";
import { getBasketState } from "@/lib/basket/store";

export async function POST() {
  try {
    await requireAdmin();
    const comparison = await refreshBasketComparison();
    return NextResponse.json({ comparison, state: await getBasketState() });
  } catch (error) {
    return basketError(error, "Не удалось обновить цены");
  }
}
