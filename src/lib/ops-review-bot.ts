import { prisma } from "@/lib/db";
import { callTelegramApi } from "@/lib/telegram";

type CallbackQuery = {
  id: string;
  data?: string;
  from?: { id?: number; first_name?: string; username?: string };
  message?: {
    message_id?: number;
    chat?: { id?: number };
    text?: string;
  };
};

export type OpsUpdate = {
  callback_query?: CallbackQuery;
};

const DONE_MARKUP = {
  inline_keyboard: [] as Array<Array<{ text: string; callback_data: string }>>,
};

function who(query: CallbackQuery): string {
  const name = query.from?.first_name?.trim();
  const username = query.from?.username?.trim();
  if (name && username) {
    return `${name} (@${username})`;
  }
  return name || (username ? `@${username}` : "из группы");
}

async function answer(queryId: string, text: string, showAlert = false) {
  await callTelegramApi("ops", "answerCallbackQuery", {
    callback_query_id: queryId,
    text: text.slice(0, 200),
    show_alert: showAlert,
  });
}

async function markMessage(
  query: CallbackQuery,
  statusLine: string,
) {
  const chatId = query.message?.chat?.id;
  const messageId = query.message?.message_id;
  const original = query.message?.text?.trim() ?? "";
  if (chatId == null || messageId == null) {
    return;
  }

  const nextText = original.includes("\n———\n")
    ? `${original.split("\n———\n")[0].trimEnd()}\n———\n${statusLine}`
    : `${original}\n———\n${statusLine}`;

  await callTelegramApi("ops", "editMessageText", {
    chat_id: chatId,
    message_id: messageId,
    text: nextText.slice(0, 4000),
    disable_web_page_preview: true,
    reply_markup: DONE_MARKUP,
  });
}

/** Кнопки под отзывом: rv:ok:{id} — на витрину, rv:no:{id} — скрыть. */
export async function handleOpsUpdate(update: OpsUpdate): Promise<void> {
  const query = update.callback_query;
  if (!query?.id || !query.data) {
    return;
  }

  const match = /^rv:(ok|no):([a-z0-9_-]+)$/i.exec(query.data.trim());
  if (!match) {
    return;
  }

  const action = match[1].toLowerCase() as "ok" | "no";
  const reviewId = match[2];
  const status = action === "ok" ? "approved" : "rejected";
  const actor = who(query);

  const review = await prisma.productReview.findUnique({
    where: { id: reviewId },
    select: { id: true, status: true, product: { select: { name: true } } },
  });

  if (!review) {
    await answer(query.id, "Отзыв уже удалён", true);
    await markMessage(query, `⚠️ Отзыв не найден · ${actor}`);
    return;
  }

  if (review.status === status) {
    await answer(
      query.id,
      status === "approved" ? "Уже на витрине" : "Уже скрыт",
    );
    await markMessage(
      query,
      status === "approved"
        ? `✅ На витрине · ${actor}`
        : `🙈 Скрыт · ${actor}`,
    );
    return;
  }

  await prisma.productReview.update({
    where: { id: review.id },
    data: { status, moderatedAt: new Date() },
  });

  if (status === "approved") {
    await answer(query.id, "Опубликовано на витрине");
    await markMessage(query, `✅ На витрине · ${actor}`);
  } else {
    await answer(query.id, "Скрыто с витрины");
    await markMessage(query, `🙈 Скрыт · ${actor}`);
  }
}
