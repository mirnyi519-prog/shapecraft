"use client";

import { useEffect, useState } from "react";
import { ModalCloseButton } from "@/components/modal-close-button";
import { Button } from "@/components/ui";
import { useScrollLock } from "@/hooks/use-scroll-lock";
import { formatDate } from "@/lib/calculations";
import {
  starsLabel,
  type PublicReview,
  type ReviewSummary,
} from "@/lib/reviews";

const PREVIEW_COUNT = 2;

/** Сводка и тексты одобренных отзывов прямо в карточке товара. */
export function ProductReviewsSummary({
  productId,
  refreshKey = 0,
  onWrite,
}: {
  productId: string;
  refreshKey?: number;
  onWrite: () => void;
}) {
  const [reviews, setReviews] = useState<PublicReview[]>([]);
  const [summary, setSummary] = useState<ReviewSummary>({ count: 0, average: null });
  const [loading, setLoading] = useState(true);
  const [listOpen, setListOpen] = useState(false);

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

  const hasReviews = summary.count > 0 && summary.average != null;
  const preview = reviews.slice(0, PREVIEW_COUNT);
  const hiddenCount = Math.max(0, reviews.length - preview.length);

  return (
    <>
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          {hasReviews ? (
            <p className="inline-flex items-center gap-1.5 font-medium text-[#8a6800]">
              <span aria-hidden>{starsLabel(Math.round(summary.average!))}</span>
              <span>{summary.average!.toFixed(1)}</span>
              <span className="font-normal text-[var(--muted)]">
                · {summary.count} {reviewWord(summary.count)}
              </span>
            </p>
          ) : (
            <span className="text-[var(--muted)]">
              {loading ? "Отзывы…" : "Отзывов пока нет"}
            </span>
          )}
          <button
            type="button"
            onClick={onWrite}
            className="font-medium text-[var(--text)] underline-offset-2 hover:underline"
          >
            Оставить отзыв
          </button>
        </div>

        {preview.length > 0 ? (
          <div className="space-y-2">
            {preview.map((review) => (
              <ReviewCard key={review.id} review={review} />
            ))}
            {hiddenCount > 0 ? (
              <button
                type="button"
                onClick={() => setListOpen(true)}
                className="text-sm font-medium text-[var(--brand)] hover:underline"
              >
                Все {summary.count} {reviewWord(summary.count)}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      <ReviewsListModal
        open={listOpen}
        onClose={() => setListOpen(false)}
        reviews={reviews}
        summary={summary}
        onWrite={() => {
          setListOpen(false);
          onWrite();
        }}
      />
    </>
  );
}

function ReviewCard({ review }: { review: PublicReview }) {
  return (
    <article className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[#8a6800]" aria-label={`${review.rating} из 5`}>
          {starsLabel(review.rating)}
        </span>
        <span className="text-xs text-[var(--muted)]">
          {formatDate(review.createdAt)}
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
    </article>
  );
}

function ReviewsListModal({
  open,
  onClose,
  reviews,
  summary,
  onWrite,
}: {
  open: boolean;
  onClose: () => void;
  reviews: PublicReview[];
  summary: ReviewSummary;
  onWrite: () => void;
}) {
  useScrollLock(open);

  useEffect(() => {
    if (!open) {
      return;
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="safe-overlay fixed inset-0 z-[60] flex items-end justify-center overscroll-none bg-black/50 p-3 sm:items-center sm:p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="reviews-list-title"
        className="flex max-h-[min(80vh,100dvh)] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-white shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] px-4 py-3">
          <div>
            <h2 id="reviews-list-title" className="text-lg font-semibold">
              Отзывы
            </h2>
            {summary.average != null ? (
              <p className="mt-0.5 text-sm text-[var(--muted)]">
                {summary.average.toFixed(1)} · {starsLabel(Math.round(summary.average))} ·{" "}
                {summary.count} {reviewWord(summary.count)}
              </p>
            ) : null}
          </div>
          <ModalCloseButton onClick={onClose} />
        </div>
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-3">
          {reviews.map((review) => (
            <ReviewCard key={review.id} review={review} />
          ))}
        </div>
        <div className="border-t border-[var(--border)] p-3">
          <Button type="button" className="min-h-11 w-full" onClick={onWrite}>
            Оставить отзыв
          </Button>
        </div>
      </div>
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
