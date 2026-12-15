import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { mapReviewRow, parseReviewStatus } from "@/lib/reviews";

type ReviewPatchBody = {
  status?: string;
};

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const body = (await request.json()) as ReviewPatchBody;
    const status = parseReviewStatus(body.status ?? "");

    if (body.status !== "approved" && body.status !== "rejected" && body.status !== "pending") {
      return NextResponse.json(
        { error: "Статус: pending, approved или rejected" },
        { status: 400 },
      );
    }

    const updated = await prisma.productReview.update({
      where: { id },
      data: {
        status,
        moderatedAt: status === "pending" ? null : new Date(),
      },
      include: { product: { select: { id: true, name: true } } },
    });

    return NextResponse.json(mapReviewRow(updated));
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Не авторизован" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Недостаточно прав" }, { status: 403 });
    }
    return NextResponse.json({ error: "Отзыв не найден" }, { status: 404 });
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    await prisma.productReview.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Не авторизован" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Недостаточно прав" }, { status: 403 });
    }
    return NextResponse.json({ error: "Отзыв не найден" }, { status: 404 });
  }
}
