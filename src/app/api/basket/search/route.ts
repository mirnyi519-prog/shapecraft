import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { basketError } from "@/lib/basket/api";
import { searchBothNetworks } from "@/lib/basket/compare";

export async function POST(request: Request) {
  try {
    await requireAdmin();
    const body = (await request.json().catch(() => null)) as { query?: string } | null;
    const query = (body?.query ?? "").trim();
    if (query.length < 2) {
      return NextResponse.json({ error: "Введите запрос (минимум 2 символа)" }, { status: 400 });
    }
    const result = await searchBothNetworks(query);
    return NextResponse.json(result);
  } catch (error) {
    return basketError(error, "Поиск не удался");
  }
}
