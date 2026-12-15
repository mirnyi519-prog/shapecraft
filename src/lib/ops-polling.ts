import { handleOpsUpdate, type OpsUpdate } from "@/lib/ops-review-bot";
import { getTelegramChannelConfig, telegramPost } from "@/lib/telegram";

/**
 * Long polling служебного бота: кнопки модерации отзывов в группе.
 */
const POLL_TIMEOUT_S = 50;
const RETRY_PAUSE_MS = 3_000;
const ALLOWED_UPDATES = ["callback_query"];

const state = globalThis as typeof globalThis & { __opsPolling?: boolean };

type Update = { update_id: number } & OpsUpdate;

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function startOpsPolling() {
  const { token } = getTelegramChannelConfig("ops");
  if (!token || state.__opsPolling) {
    return;
  }
  state.__opsPolling = true;
  void pollLoop(token);
}

async function pollLoop(token: string) {
  let offset: number | undefined;
  let webhookRemoved = false;
  for (;;) {
    if (!webhookRemoved) {
      const removed = await telegramPost(token, "deleteWebhook", {
        drop_pending_updates: false,
      });
      if (!removed.ok) {
        console.error("ops polling: deleteWebhook", removed.error);
        await pause(RETRY_PAUSE_MS);
        continue;
      }
      webhookRemoved = true;
      console.info("ops polling: ready (review moderation callbacks)");
    }

    const batch = await telegramPost<Update[]>(
      token,
      "getUpdates",
      {
        offset,
        timeout: POLL_TIMEOUT_S,
        allowed_updates: ALLOWED_UPDATES,
      },
      (POLL_TIMEOUT_S + 15) * 1000,
    );
    if (!batch.ok) {
      if (batch.status === 409) {
        webhookRemoved = false;
      }
      console.error("ops polling: getUpdates", batch.error);
      await pause(RETRY_PAUSE_MS);
      continue;
    }
    for (const update of batch.result ?? []) {
      offset = update.update_id + 1;
      void handleOpsUpdate(update).catch((error) =>
        console.error("ops review callback", error),
      );
    }
  }
}
