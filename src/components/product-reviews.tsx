"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui";
import { formatDateTime } from "@/lib/calculations";
import {
  starsLabel,
  type PublicReview,
  type ReviewSummary,
} from "@/lib/reviews";

export function ProductReviews({
  productId,
  onWrite,
  refreshKey = 0,
}: {
  productId: string;
  onWrite: () => void;
  refreshKey?: number;
}) {
  const [reviews, setReviews] = useState<PublicReview[]>([]);
  const [summary, setSummary] = useState<ReviewSummary>({ count: 0, average: null });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    void fetch(`/api/reviews?productId=${encodeURIComponent(productId)}`)
      .then(async (response) => {
        const data = (await response.json().catch(() => null)) as {
          reviews?: PublicReview[];
          summary?: ReviewSummary;
        } | null;
        if (cancelled || !response.ok || !data) {
          return;
        }
        setReviews(data.reviews ?? []);
        setSummary(data.summary ?? { count: 0, average: null });
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [productId, refreshKey]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
            Отзывы
          </h3>
          {summary.count > 0 && summary.average != null ? (
            <p className="mt-1 text-sm">
              <span className="font-semibold text-[var(--brand)]">
                {summary.average.toFixed(1)}
              </span>
              <span className="text-[var(--muted)]">
                {" "}
                · {starsLabel(Math.round(summary.average))} · {summary.count}{" "}
                {reviewWord(summary.count)}
              </span>
            </p>
          ) : (
            <p className="mt-1 text-sm text-[var(--muted)]">
              {loading ? "Загрузка…" : "Пока нет отзывов — будьте первым"}
            </p>
          )}
        </div>
        <Button type="button" variant="secondary" className="!px-3 !py-2" onClick={onWrite}>
          Оставить отзыв
        </Button>
      </div>

      {reviews.length > 0 ? (
        <ul className="space-y-3">
          {reviews.map((review) => (
            <li
              key={review.id}
              className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[var(--brand)]" aria-label={`${review.rating} из 5`}>
                  {starsLabel(review.rating)}
                </span>
                <span className="text-xs text-[var(--muted)]">
                  {formatDateTime(review.createdAt)}
                </span>
              </div>
              {review.name ? (
                <p className="mt-1 text-sm font-medium">{review.name}</p>
              ) : null}
              {review.comment ? (
                <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed">
                  {review.comment}
                </p>
              ) : (
                <p className="mt-1 text-sm text-[var(--muted)]">Без комментария</p>
              )}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function reviewWord(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return "отзыв";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "отзыва";
  return "отзывов";
}
