/**
 * Дослать в охотничий чат уведомление о свежей редакции закона с текстом правок.
 *
 * На сервере:
 *   docker compose exec -T shapecraft npx tsx scripts/kick-law-notice.ts
 *   docker compose exec -T shapecraft npx tsx scripts/kick-law-notice.ts pravila-477
 */
import { prisma } from "../src/lib/db";
import { buildLawChangeHtml, collectLaws } from "../src/lib/hunting-laws";
import {
  LAW_WATCH,
  parseAmendingActs,
  parseAmendingAppendixUrl,
  parseAmendingChanges,
  parseDocumentLeadUrl,
  parseTitleEdition,
} from "../src/lib/hunting-laws-shared";
import { fetchHtml, huntingChannel } from "../src/lib/hunting";
import { sendTelegramMessage } from "../src/lib/telegram";

const key = process.argv[2] ?? "pravila-477";
const watch = LAW_WATCH.find((item) => item.key === key);
if (!watch) {
  console.error(`Нет закона с key=${key}`);
  process.exit(1);
}
if (watch.track.kind !== "title") {
  console.log("Для этого закона достаточно collectLaws() — запускаю сверку…");
  console.log(JSON.stringify(await collectLaws(), null, 2));
  process.exit(0);
}

const mainHtml = await fetchHtml(watch.url);
const edition = parseTitleEdition(mainHtml);
if (!edition) {
  console.error("В заголовке нет «ред. от»");
  process.exit(1);
}
const leadUrl = parseDocumentLeadUrl(mainHtml) ?? watch.url;
const leadHtml = leadUrl === watch.url ? mainHtml : await fetchHtml(leadUrl);
const act = parseAmendingActs(leadHtml).find((item) => item.date === edition);
if (!act) {
  console.error(`Не найден изменяющий акт на ${edition}`);
  process.exit(1);
}
const actHtml = await fetchHtml(act.url);
const appendixUrl = parseAmendingAppendixUrl(actHtml);
let details = parseAmendingChanges(actHtml);
if (appendixUrl) {
  const appendix = parseAmendingChanges(await fetchHtml(appendixUrl));
  details = {
    basis: appendix.basis || details.basis,
    changes: appendix.changes.length > 0 ? appendix.changes : details.changes,
    inForce: appendix.inForce ?? details.inForce,
  };
}
const basis = (details.basis || `Приказ от ${act.date} N ${act.number}`)
  .replace(/^Приказ\b/i, "Приказом")
  .replace(/^Постановление\b/i, "Постановлением");
const fresh = {
  editions: [
    {
      date: edition,
      inForce: details.inForce,
      url: act.url,
      basis,
      changes: details.changes,
    },
  ],
};

const html = buildLawChangeHtml(watch, fresh);
console.log(html.replace(/<[^>]+>/g, ""));
const channel = huntingChannel();
if (!channel) {
  console.error("Telegram канал охоты/ops не настроен");
  process.exit(1);
}
const sent = await sendTelegramMessage(html, channel, { html: true });
console.log(sent.ok ? `Отправлено в канал ${channel}` : `Не отправлено: ${sent.error}`);

await prisma.huntingLaw.upsert({
  where: { key: watch.key },
  create: {
    key: watch.key,
    edition,
    dataJson: JSON.stringify({ editions: fresh.editions }),
    hash: `kick:${edition}:${details.changes.join("|")}`,
    changedAt: new Date(),
    fetchedAt: new Date(),
  },
  update: {
    edition,
    dataJson: JSON.stringify({ editions: fresh.editions }),
    hash: `kick:${edition}:${details.changes.join("|")}`,
    changedAt: new Date(),
    fetchedAt: new Date(),
  },
});
await prisma.$disconnect();
process.exit(sent.ok ? 0 : 1);
