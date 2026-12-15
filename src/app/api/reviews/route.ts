import { NextRequest, NextResponse } from "next/server";
import { isAdmin, requireSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getClientIp } from "@/lib/visits";
import { isIpBlocked } from "@/lib/access-control";
import { rateLimit } from "@/lib/rate-limit";
import {
  logSecurityEvent,
  SECURITY_EVENT_TYPES,
  tooManyRequests,
} from "@/lib/security";
import {
  mapPublicReview,
  mapReviewRow,
  summarizeRatings,
} from "@/lib/reviews";
import { notifyTelegramReview } from "@/lib/telegram";

type ReviewBody = {
  productId?: string;
  rating?: number | string;
  comment?: string;
  name?: string;
  contact?: string;
  website?: string;
};

function trimOptional(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  return trimmed.slice(0, maxLength);
}

function parseRating(value: unknown): number | null {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(num) || num < 1 || num > 5) {
    return null;
  }
  return num;
}

/** Публично: одобренные отзывы товара. Админ без productId — все на модерацию. */
export async function GET(request: NextRequest) {
  try {
    const productId = request.nextUrl.searchParams.get("productId")?.trim();

    if (productId) {
      const rows = await prisma.productReview.findMany({
        where: { productId, status: "approved" },
        orderBy: { createdAt: "desc" },
        take: 50,
      });
      const summary = summarizeRatings(rows.map((row) => row.rating));
      return NextResponse.json({
        reviews: rows.map(mapPublicReview),
        summary,
      });
    }

    const session = await requireSession();
    if (!isAdmin(session.role)) {
      return NextResponse.json({ error: "Недостаточно прав" }, { status: 403 });
    }

    const reviews = await prisma.productReview.findMany({
      orderBy: { createdAt: "desc" },
      include: { product: { select: { id: true, name: true } } },
    });
    const pendingCount = reviews.filter((row) => row.status === "pending").length;

    return NextResponse.json({
      reviews: reviews.map(mapReviewRow),
      pendingCount,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Не авторизован" }, { status: 401 });
    }
    return NextResponse.json({ error: "Ошибка загрузки" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);

    if (await isIpBlocked(ip)) {
      return NextResponse.json({ error: "Доступ запрещён" }, { status: 403 });
    }

    const limited = rateLimit({
      key: `review:${ip}`,
      limit: 8,
      windowMs: 15 * 60 * 1000,
    });

    if (!limited.ok) {
      void logSecurityEvent({
        type: SECURITY_EVENT_TYPES.RATE_LIMIT,
        ipAddress: ip,
        path: "/api/reviews",
        detail: "Лимит отзывов",
      });
      return tooManyRequests(
        limited.retryAfterSec,
        "Слишком много отзывов. Подождите немного.",
      );
    }

    const body = (await request.json()) as ReviewBody;

    if (trimOptional(body.website, 100)) {
      return NextResponse.json({ ok: true, id: "ok" });
    }

    const productId =
      typeof body.productId === "string" ? body.productId.trim() : "";
    if (!productId) {
      return NextResponse.json({ error: "Не указан товар" }, { status: 400 });
    }

    const rating = parseRating(body.rating);
    if (rating == null) {
      return NextResponse.json(
        { error: "Поставьте оценку от 1 до 5" },
        { status: 400 },
      );
    }

    const comment = trimOptional(body.comment, 2000) ?? "";
    const name = trimOptional(body.name, 100);
    const contact = trimOptional(body.contact, 200);

    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { id: true, name: true, active: true },
    });
    if (!product || !product.active) {
      return NextResponse.json({ error: "Товар не найден" }, { status: 400 });
    }

    const created = await prisma.productReview.create({
      data: {
        productId: product.id,
        rating,
        comment,
        name,
        contact,
        ipAddress: ip,
        status: "pending",
      },
    });

    notifyTelegramReview({
      reviewId: created.id,
      rating,
      comment,
      name,
      contact,
      productName: product.name,
      ipAddress: ip,
    });

    return NextResponse.json({ ok: true, id: created.id });
  } catch {
    return NextResponse.json({ error: "Не удалось отправить отзыв" }, { status: 500 });
  }
}
