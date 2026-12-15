import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { seedDemoReviews } from "@/lib/seed-demo-reviews";
import { isWorldImportAuthorized } from "@/lib/world-import-auth";

/** Разовая заливка демо-отзывов на витрину (админ или WORLD_IMPORT_SECRET). */
export async function POST(request: NextRequest) {
  try {
    if (!isWorldImportAuthorized(request)) {
      await requireAdmin();
    }

    const body = (await request.json().catch(() => null)) as { force?: boolean } | null;
    // По умолчанию force; явный false — только обновить даты уже залитых демо.
    const result = await seedDemoReviews({ force: body?.force ?? true });
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Не авторизован" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Недостаточно прав" }, { status: 403 });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Не удалось засеять отзывы" },
      { status: 500 },
    );
  }
}
