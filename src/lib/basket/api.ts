import { NextResponse } from "next/server";

export function basketAuthError(error: unknown) {
  if (error instanceof Error && error.message === "UNAUTHORIZED") {
    return NextResponse.json({ error: "Не авторизован" }, { status: 401 });
  }
  if (error instanceof Error && error.message === "FORBIDDEN") {
    return NextResponse.json({ error: "Только для админа" }, { status: 403 });
  }
  return null;
}

export function basketError(error: unknown, fallback: string) {
  const auth = basketAuthError(error);
  if (auth) {
    return auth;
  }
  const message = error instanceof Error ? error.message : fallback;
  return NextResponse.json({ error: message }, { status: 500 });
}
