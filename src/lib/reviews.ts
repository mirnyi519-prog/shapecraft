export type ReviewStatus = "pending" | "approved" | "rejected";

export type ReviewRow = {
  id: string;
  productId: string;
  productName: string;
  rating: number;
  comment: string;
  name: string | null;
  contact: string | null;
  ipAddress: string | null;
  status: ReviewStatus;
  createdAt: string;
  moderatedAt: string | null;
};

export type PublicReview = {
  id: string;
  rating: number;
  comment: string;
  name: string | null;
  createdAt: string;
};

export type ReviewSummary = {
  count: number;
  average: number | null;
};

type ReviewRecord = {
  id: string;
  productId: string;
  rating: number;
  comment: string;
  name: string | null;
  contact: string | null;
  ipAddress: string | null;
  status: string;
  createdAt: Date;
  moderatedAt: Date | null;
  product: { id: string; name: string };
};

export function parseReviewStatus(value: string): ReviewStatus {
  if (value === "approved" || value === "rejected" || value === "pending") {
    return value;
  }
  return "pending";
}

export function mapReviewRow(item: ReviewRecord): ReviewRow {
  return {
    id: item.id,
    productId: item.productId,
    productName: item.product.name,
    rating: item.rating,
    comment: item.comment,
    name: item.name,
    contact: item.contact,
    ipAddress: item.ipAddress,
    status: parseReviewStatus(item.status),
    createdAt: item.createdAt.toISOString(),
    moderatedAt: item.moderatedAt?.toISOString() ?? null,
  };
}

export function mapPublicReview(item: {
  id: string;
  rating: number;
  comment: string;
  name: string | null;
  createdAt: Date;
}): PublicReview {
  return {
    id: item.id,
    rating: item.rating,
    comment: item.comment,
    name: item.name,
    createdAt: item.createdAt.toISOString(),
  };
}

export function reviewCardClass(status: ReviewStatus): string {
  if (status === "pending") {
    return "border-[var(--brand)] bg-[var(--brand-soft)]/40";
  }
  if (status === "rejected") {
    return "border-[var(--border)] bg-[var(--bg)] opacity-80";
  }
  return "border-[var(--border)] bg-white";
}

export function reviewStatusLabel(status: ReviewStatus): string {
  if (status === "approved") return "На витрине";
  if (status === "rejected") return "Отклонён";
  return "На модерации";
}

export function starsLabel(rating: number): string {
  const safe = Math.min(5, Math.max(1, Math.round(rating)));
  return "★".repeat(safe) + "☆".repeat(5 - safe);
}

export function summarizeRatings(
  ratings: number[],
): ReviewSummary {
  if (ratings.length === 0) {
    return { count: 0, average: null };
  }
  const sum = ratings.reduce((acc, value) => acc + value, 0);
  return {
    count: ratings.length,
    average: Math.round((sum / ratings.length) * 10) / 10,
  };
}
