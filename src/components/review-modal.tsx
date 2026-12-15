"use client";

import { useEffect, useState } from "react";
import { ModalCloseButton } from "@/components/modal-close-button";
import { Button, Input, Textarea } from "@/components/ui";
import { useScrollLock } from "@/hooks/use-scroll-lock";

type ReviewModalProps = {
  open: boolean;
  onClose: () => void;
  productId: string;
  productName: string;
  onSubmitted?: () => void;
};

export function ReviewModal({
  open,
  onClose,
  productId,
  productName,
  onSubmitted,
}: ReviewModalProps) {
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [comment, setComment] = useState("");
  const [rating, setRating] = useState(5);
  const [website, setWebsite] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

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

  useEffect(() => {
    if (!open) {
      setName("");
      setContact("");
      setComment("");
      setRating(5);
      setWebsite("");
      setError("");
      setSent(false);
    }
  }, [open, productId]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");

    const response = await fetch("/api/reviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId,
        rating,
        comment,
        name,
        contact,
        website,
      }),
    });

    if (!response.ok) {
      const data = (await response.json()) as { error?: string };
      setError(data.error ?? "Не удалось отправить");
      setLoading(false);
      return;
    }

    setSent(true);
    setLoading(false);
    onSubmitted?.();
  }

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
        aria-labelledby="review-dialog-title"
        className="flex max-h-[min(90vh,100dvh)] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-white shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-[var(--border)] bg-white/95 px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur sm:px-5">
          <h2 id="review-dialog-title" className="min-w-0 pr-2 text-xl font-semibold">
            {sent ? "Спасибо за отзыв!" : "Оценка и отзыв"}
          </h2>
          <ModalCloseButton onClick={onClose} />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-5">
          {sent ? (
            <div className="space-y-4">
              <p className="text-[var(--muted)]">
                Отзыв отправлен на проверку. После одобрения он появится на карточке
                товара.
              </p>
              <Button type="button" className="min-h-11" onClick={onClose}>
                Готово
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="relative space-y-4">
              <p className="rounded-xl bg-[var(--brand-soft)] px-4 py-3 text-sm">
                Товар: <span className="font-medium">{productName}</span>
              </p>

              <div
                aria-hidden="true"
                className="absolute -left-[9999px] h-0 w-0 overflow-hidden opacity-0"
              >
                <label>
                  Сайт
                  <input
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={website}
                    onChange={(event) => setWebsite(event.target.value)}
                  />
                </label>
              </div>

              <fieldset>
                <legend className="mb-2 text-sm font-medium">Оценка</legend>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Оценка">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={rating === value}
                      aria-label={`${value} из 5`}
                      onClick={() => setRating(value)}
                      className={`min-h-11 min-w-11 rounded-xl border px-3 text-lg transition ${
                        rating >= value
                          ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand-dark)]"
                          : "border-[var(--border)] bg-white text-[var(--muted)]"
                      }`}
                    >
                      ★
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-sm text-[var(--muted)]">{rating} из 5</p>
              </fieldset>

              <Textarea
                label="Комментарий"
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                placeholder="Необязательно — можно оставить только оценку"
              />
              <Input
                label="Ваше имя"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Необязательно"
              />
              <Input
                label="Как связаться"
                value={contact}
                onChange={(event) => setContact(event.target.value)}
                placeholder="Необязательно"
              />

              {error ? <p className="text-sm text-red-600">{error}</p> : null}

              <div className="flex flex-col gap-2 sm:flex-row">
                <Button type="submit" disabled={loading} className="min-h-11 flex-1">
                  {loading ? "Отправка..." : "Отправить"}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  className="min-h-11 flex-1"
                  onClick={onClose}
                >
                  Отмена
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
