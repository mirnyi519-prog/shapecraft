import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { ReviewsManager } from "@/components/reviews-manager";
import { getSession, isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { mapReviewRow } from "@/lib/reviews";

export default async function ReviewsPage() {
  const session = await getSession();
  if (!session) {
    return null;
  }
  if (!isAdmin(session.role)) {
    redirect("/dashboard");
  }

  const reviews = await prisma.productReview.findMany({
    orderBy: { createdAt: "desc" },
    include: { product: { select: { id: true, name: true } } },
  });
  const pendingCount = reviews.filter((row) => row.status === "pending").length;

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Отзывы</h1>
          <p className="text-[var(--muted)]">
            Оценки и комментарии с карточек товаров. На витрину попадают только
            одобренные.
          </p>
        </div>
        <ReviewsManager
          initialReviews={reviews.map(mapReviewRow)}
          initialPendingCount={pendingCount}
        />
      </div>
    </AppShell>
  );
}
