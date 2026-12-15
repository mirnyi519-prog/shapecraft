"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Badge, Button, Card, chromeTab } from "@/components/ui";
import { formatDateTime } from "@/lib/calculations";
import {
  reviewCardClass,
  reviewStatusLabel,
  starsLabel,
  type ReviewRow,
  type ReviewStatus,
} from "@/lib/reviews";

type FilterChip = "all" | "pending" | "approved" | "rejected";

const CHIPS: { id: FilterChip; label: string }[] = [
  { id: "all", label: "Все" },
  { id: "pending", label: "На модерации" },
  { id: "approved", label: "На витрине" },
  { id: "rejected", label: "Отклонённые" },
];

export function ReviewsManager({
  initialReviews,
  initialPendingCount,
}: {
  initialReviews: ReviewRow[];
  initialPendingCount: number;
}) {
  const router = useRouter();
  const [reviews, setReviews] = useState(initialReviews);
  const [pendingCount, setPendingCount] = useState(initialPendingCount);
  const [chip, setChip] = useState<FilterChip>("pending");
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return reviews.filter((item) => {
      if (chip !== "all" && item.status !== chip) {
        return false;
      }
      if (!normalized) {
        return true;
      }
      const haystack = [
        item.name,
        item.contact,
        item.comment,
        item.productName,
        item.ipAddress,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(normalized);
    });
  }, [reviews, chip, query]);

  async function setStatus(item: ReviewRow, status: ReviewStatus) {
    setBusyId(item.id);
    setError("");
    const response = await fetch(`/api/reviews/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (!response.ok) {
      const data = (await response.json()) as { error?: string };
      setError(data.error ?? "Ошибка обновления");
      setBusyId(null);
      return;
    }
    const updated = (await response.json()) as ReviewRow;
    setReviews((current) =>
      current.map((row) => (row.id === item.id ? updated : row)),
    );
    setPendingCount((current) => {
      let next = current;
      if (item.status === "pending") next -= 1;
      if (status === "pending") next += 1;
      return Math.max(0, next);
    });
    setBusyId(null);
    router.refresh();
  }

  async function removeItem(item: ReviewRow) {
    if (!confirm("Удалить этот отзыв?")) {
      return;
    }
    setBusyId(item.id);
    setError("");
    const response = await fetch(`/api/reviews/${item.id}`, { method: "DELETE" });
    if (!response.ok) {
      const data = (await response.json()) as { error?: string };
      setError(data.error ?? "Не удалось удалить");
      setBusyId(null);
      return;
    }
    setReviews((current) => current.filter((row) => row.id !== item.id));
    if (item.status === "pending") {
      setPendingCount((current) => Math.max(0, current - 1));
    }
    setBusyId(null);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Badge tone={pendingCount ? "warning" : "neutral"}>
          На модерации: {pendingCount}
        </Badge>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Поиск: товар, имя, текст…"
          className="min-w-[14rem] flex-1 rounded-xl border border-[var(--border)] bg-white px-4 py-2.5 text-sm outline-none ring-[var(--brand)] focus:ring-2"
        />
      </div>

      <div className="chrome-tabs on-page">
        {CHIPS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={chromeTab(chip === item.id)}
            onClick={() => setChip(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      {filtered.length === 0 ? (
        <Card>
          <p className="text-sm text-[var(--muted)]">
            {reviews.length === 0
              ? "Отзывов пока нет. Форма на карточке товара на витрине."
              : "Нет отзывов по выбранному фильтру."}
          </p>
        </Card>
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => (
            <article
              key={item.id}
              className={`rounded-2xl border p-5 shadow-sm ${reviewCardClass(item.status)}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-lg text-[var(--brand)]">
                      {starsLabel(item.rating)}
                    </span>
                    <Badge
                      tone={
                        item.status === "approved"
                          ? "success"
                          : item.status === "pending"
                            ? "warning"
                            : "neutral"
                      }
                    >
                      {reviewStatusLabel(item.status)}
                    </Badge>
                  </div>
                  <Link
                    href={`/products/${item.productId}`}
                    className="mt-2 inline-block font-semibold text-[var(--brand)] hover:underline"
                  >
                    {item.productName}
                  </Link>
                  <p className="mt-1 text-sm text-[var(--muted)]">
                    {formatDateTime(item.createdAt)}
                    {item.name ? ` · ${item.name}` : ""}
                    {item.contact ? ` · ${item.contact}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {item.status !== "approved" ? (
                    <Button
                      type="button"
                      className="!px-3 !py-2"
                      disabled={busyId === item.id}
                      onClick={() => void setStatus(item, "approved")}
                    >
                      Опубликовать
                    </Button>
                  ) : null}
                  {item.status !== "rejected" ? (
                    <Button
                      type="button"
                      variant="secondary"
                      className="!px-3 !py-2"
                      disabled={busyId === item.id}
                      onClick={() => void setStatus(item, "rejected")}
                    >
                      Отклонить
                    </Button>
                  ) : null}
                  {item.status !== "pending" ? (
                    <Button
                      type="button"
                      variant="secondary"
                      className="!px-3 !py-2"
                      disabled={busyId === item.id}
                      onClick={() => void setStatus(item, "pending")}
                    >
                      Вернуть в очередь
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    variant="danger"
                    className="!px-3 !py-2"
                    disabled={busyId === item.id}
                    onClick={() => void removeItem(item)}
                  >
                    Удалить
                  </Button>
                </div>
              </div>
              {item.comment ? (
                <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed">
                  {item.comment}
                </p>
              ) : (
                <p className="mt-3 text-sm text-[var(--muted)]">Без комментария</p>
              )}
              {item.ipAddress ? (
                <p className="mt-2 text-xs text-[var(--muted)]">IP: {item.ipAddress}</p>
              ) : null}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
