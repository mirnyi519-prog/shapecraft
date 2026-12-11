import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { basketError } from "@/lib/basket/api";
import { resolveAndPersistStores } from "@/lib/basket/compare";
import { getBasketState } from "@/lib/basket/store";

export async function POST() {
  try {
    await requireAdmin();
    const { config, warnings } = await resolveAndPersistStores();
    return NextResponse.json({
      config,
      warnings,
      state: await getBasketState(),
    });
  } catch (error) {
    return basketError(error, "Не удалось определить магазины");
  }
}
