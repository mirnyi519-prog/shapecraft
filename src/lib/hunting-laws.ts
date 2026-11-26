import { createHash } from "node:crypto";
import { prisma } from "@/lib/db";
import { fetchHtml, huntingChannel } from "@/lib/hunting";
import { escapeHtml } from "@/lib/hunting-format";
import {
  LAW_GROUPS,
  LAW_WATCH,
  parseAmendingActs,
  parseAmendingAppendixUrl,
  parseAmendingChanges,
  parseArticle,
  parseDocumentLeadUrl,
  parseEditionDetail,
  parseEditionList,
  parseTitleEdition,
  ruDateKey,
  type LawAmendment,
  type LawEdition,
  type LawState,
  type LawWatch,
} from "@/lib/hunting-laws-shared";
import { ymdKey } from "@/lib/hunting-shared";
import { getPublicSiteUrl, sendTelegramMessage } from "@/lib/telegram";
import { moscowYmd } from "@/lib/timezone";

/** Сколько последних редакций держим и показываем по закону с обзором изменений. */
const EDITIONS_KEPT = 6;
/** Подробности «что изменилось» — только для свежих редакций каждого закона. */
const DETAILED_EDITIONS = 3;
/** Страниц «что изменилось» за один проход — КонсультантПлюс не стоит дёргать пачкой. */
const DETAILS_PER_RUN = 8;
const REQUEST_PAUSE_MS = 700;
const CHANGES_IN_MESSAGE = 6;

const pause = () => new Promise((resolve) => setTimeout(resolve, REQUEST_PAUSE_MS));

type StoredData = { editions?: LawEdition[]; amendments?: LawAmendment[] };

function parseData(value: string): StoredData {
  try {
    return value ? (JSON.parse(value) as StoredData) : {};
  } catch {
    return {};
  }
}

function sha(value: string): string {
  return createHash("sha1").update(value).digest("hex");
}

type Collected = {
  edition: string;
  data: StoredData;
  hash: string;
  /** Что сообщить в группу, если документ уже отслеживался. */
  fresh: { editions?: LawEdition[]; amendment?: LawAmendment | null; edition?: string };
};

async function collectOverview(
  url: string,
  stored: StoredData | null,
  budget: { details: number },
): Promise<Collected> {
  const list = parseEditionList(await fetchHtml(url)).slice(0, EDITIONS_KEPT);
  if (list.length === 0) {
    throw new Error("список редакций не найден");
  }
  const known = new Map((stored?.editions ?? []).map((edition) => [edition.url, edition]));
  const editions: LawEdition[] = [];
  for (const edition of list) {
    const previous = known.get(edition.url);
    if (previous?.basis || previous?.changes.length) {
      editions.push({ ...edition, basis: previous.basis, changes: previous.changes });
      continue;
    }
    const isFresh = Boolean(stored && !known.has(edition.url));
    // Новые редакции — всегда с подробностями; старые без деталей — по бюджету.
    if (isFresh || (budget.details > 0 && editions.length < DETAILED_EDITIONS)) {
      if (!isFresh) {
        budget.details -= 1;
      }
      await pause();
      try {
        editions.push({ ...edition, ...parseEditionDetail(await fetchHtml(edition.url)) });
        continue;
      } catch {
        // страница редакции не открылась — сохраняем без подробностей, дочитаем в следующий раз
      }
    }
    editions.push(edition);
  }
  // Новые URL и те, у которых впервые появились пункты «что изменилось» (дочитали детали).
  const fresh = stored
    ? [
        ...new Map(
          editions
            .filter((edition) => {
              const previous = known.get(edition.url);
              return !previous || (edition.changes.length > 0 && previous.changes.length === 0);
            })
            .map((edition) => [edition.url, edition]),
        ).values(),
      ]
    : [];
  return {
    edition: editions[0].date,
    data: { editions },
    hash: sha(editions.map((edition) => `${edition.url}|${edition.basis}|${edition.changes.join("|")}`).join("\n")),
    fresh: { editions: fresh },
  };
}

/** У документа без «Обзора изменений» — читаем список изменяющих актов и приложение с правками. */
async function loadTitleEditionDetails(watch: LawWatch, mainHtml: string, date: string): Promise<LawEdition> {
  const empty: LawEdition = { date, inForce: null, url: watch.url, basis: "", changes: [] };
  const leadUrl = parseDocumentLeadUrl(mainHtml) ?? watch.url;
  const leadHtml = leadUrl === watch.url ? mainHtml : await fetchHtml(leadUrl);
  const act = parseAmendingActs(leadHtml).find((item) => item.date === date);
  if (!act) {
    return empty;
  }
  await pause();
  const actHtml = await fetchHtml(act.url);
  const appendixUrl = parseAmendingAppendixUrl(actHtml);
  let details = parseAmendingChanges(actHtml);
  if (appendixUrl) {
    await pause();
    try {
      const appendix = parseAmendingChanges(await fetchHtml(appendixUrl));
      details = {
        basis: appendix.basis || details.basis,
        changes: appendix.changes.length > 0 ? appendix.changes : details.changes,
        inForce: appendix.inForce ?? details.inForce,
      };
    } catch {
      // хватит текста самого приказа
    }
  }
  const basis = (details.basis || `Приказ от ${act.date} N ${act.number}`)
    .replace(/^Приказ\b/i, "Приказом")
    .replace(/^Постановление\b/i, "Постановлением");
  return { date, inForce: details.inForce, url: act.url, basis, changes: details.changes };
}

async function collectTitle(watch: LawWatch, stored: { edition: string; dataJson: string } | null): Promise<Collected> {
  const mainHtml = await fetchHtml(watch.url);
  const edition = parseTitleEdition(mainHtml);
  if (!edition) {
    throw new Error("в заголовке нет «ред. от»");
  }
  const storedData = stored ? parseData(stored.dataJson) : null;
  const previous = storedData?.editions?.find((item) => item.date === edition) ?? storedData?.editions?.[0];
  const editionChanged = Boolean(stored && stored.edition !== edition);
  let detail: LawEdition =
    previous?.date === edition && (previous.basis || previous.changes.length > 0)
      ? { ...previous, date: edition }
      : { date: edition, inForce: null, url: watch.url, basis: "", changes: [] };

  // Новая дата или старая без списка правок — дочитываем изменяющий акт.
  if (editionChanged || detail.changes.length === 0) {
    try {
      if (stored) {
        await pause();
      }
      const loaded = await loadTitleEditionDetails(watch, mainHtml, edition);
      if (loaded.basis || loaded.changes.length > 0) {
        detail = loaded;
      }
    } catch {
      // оставим то, что есть — в уведомлении будет хотя бы дата
    }
  }

  const editions = [detail, ...(storedData?.editions ?? []).filter((item) => item.date !== edition)].slice(
    0,
    EDITIONS_KEPT,
  );
  const hadChanges = (previous?.changes.length ?? 0) > 0;
  const gotDetails = detail.changes.length > 0 && !hadChanges;
  return {
    edition,
    data: { editions },
    hash: sha(`${edition}\n${detail.url}\n${detail.basis}\n${detail.changes.join("\n")}`),
    fresh:
      stored && (editionChanged || gotDetails)
        ? detail.changes.length > 0 || detail.basis
          ? { editions: [detail] }
          : { edition }
        : {},
  };
}

async function collectArticle(watch: LawWatch, stored: { hash: string } | null): Promise<Collected> {
  const { text, amendments } = parseArticle(await fetchHtml(watch.url));
  if (text.length < 200) {
    throw new Error("текст статьи не найден");
  }
  const hash = sha(text);
  return {
    edition: amendments[0]?.date ?? "",
    data: { amendments: amendments.slice(0, 5) },
    hash,
    fresh: stored && stored.hash !== hash ? { amendment: amendments[0] ?? null } : {},
  };
}

export type LawsCollectResult = { ok: boolean; checked: number; changed: string[]; errors: string[] };

let running: Promise<LawsCollectResult> | null = null;

/** Обходит КонсультантПлюс по списку законов. Первый проход только запоминает, в группу не пишет. */
export function collectLaws(): Promise<LawsCollectResult> {
  running ??= runCollect().finally(() => {
    running = null;
  });
  return running;
}

async function runCollect(): Promise<LawsCollectResult> {
  const errors: string[] = [];
  const changed: string[] = [];
  const budget = { details: DETAILS_PER_RUN };
  const now = new Date();
  let checked = 0;

  for (const watch of LAW_WATCH) {
    const stored = await prisma.huntingLaw.findUnique({ where: { key: watch.key } });
    try {
      if (checked > 0) await pause();
      const storedData = stored ? parseData(stored.dataJson) : null;
      const result =
        watch.track.kind === "overview"
          ? await collectOverview(watch.track.url, storedData, budget)
          : watch.track.kind === "title"
            ? await collectTitle(watch, stored)
            : await collectArticle(watch, stored);
      checked += 1;

      const dataJson = JSON.stringify(result.data);
      const isChanged = Boolean(stored && stored.hash !== result.hash);
      const hasFresh =
        Boolean(result.fresh.editions?.length) ||
        Boolean(result.fresh.edition) ||
        result.fresh.amendment !== undefined;
      await prisma.huntingLaw.upsert({
        where: { key: watch.key },
        create: { key: watch.key, edition: result.edition, dataJson, hash: result.hash, changedAt: now, fetchedAt: now },
        update: {
          edition: result.edition,
          dataJson,
          hash: result.hash,
          fetchedAt: now,
          ...(isChanged ? { changedAt: now } : {}),
        },
      });
      if (isChanged && hasFresh) {
        changed.push(watch.title);
        await notifyLawChange(watch, result.fresh).catch((error) => console.error("law notify", error));
      }
    } catch (error) {
      errors.push(`${watch.title}: ${error instanceof Error ? error.message : "ошибка"}`);
    }
  }
  return { ok: checked > 0, checked, changed, errors };
}

function editionHeading(edition: LawEdition): string {
  return edition.inForce
    ? `Редакция от ${edition.date} — вступает в силу с <b>${edition.inForce}</b>`
    : `Редакция от ${edition.date}`;
}

function changesLines(changes: string[]): string[] {
  const lines = changes.slice(0, CHANGES_IN_MESSAGE).map((change) => `• ${escapeHtml(change)}`);
  if (changes.length > CHANGES_IN_MESSAGE) {
    lines.push(`<i>…и ещё ${changes.length - CHANGES_IN_MESSAGE}</i>`);
  }
  return lines;
}

export type LawChange = Collected["fresh"];

async function notifyLawChange(watch: LawWatch, fresh: LawChange) {
  const channel = huntingChannel();
  if (!channel) {
    return;
  }
  const lines = [buildLawChangeHtml(watch, fresh)];
  if (channel === "ops") {
    lines.push(`Страница: ${getPublicSiteUrl()}/other/laws`);
  }
  await sendTelegramMessage(lines.join("\n"), channel, { html: true });
}

export function buildLawChangeHtml(watch: LawWatch, fresh: LawChange): string {
  const lines = ["⚖️ <b>Изменения в законодательстве</b>", `<b>${escapeHtml(watch.title)}</b>`];

  if (fresh.editions?.length) {
    for (const edition of fresh.editions) {
      lines.push("", `📌 ${editionHeading(edition)}`);
      if (edition.basis) lines.push(`<i>Внесено ${escapeHtml(edition.basis)}</i>`);
      if (edition.changes.length > 0) {
        lines.push("Что изменилось:", ...changesLines(edition.changes));
      } else {
        lines.push("Краткого списка правок на КонсультантПлюс нет — смотрите сравнение редакций.");
      }
      lines.push(
        `<a href="${escapeHtml(edition.url)}">${
          watch.track.kind === "title" ? "Изменяющий акт" : "Что изменилось — сравнение редакций"
        }</a>`,
      );
      if (watch.track.kind === "title") {
        lines.push(`<a href="${escapeHtml(watch.url)}">Текст документа</a>`);
      }
    }
  } else if (fresh.edition) {
    lines.push(
      "",
      `📌 Новая редакция от ${fresh.edition}`,
      "Список конкретных правок пока не разобран — откройте документ.",
      `<a href="${escapeHtml(watch.url)}">Текст документа</a>`,
    );
  } else {
    lines.push("", "📌 Изменился текст статьи");
    if (fresh.amendment) {
      lines.push(`<i>Последняя поправка: закон от ${fresh.amendment.date} ${escapeHtml(fresh.amendment.law)}</i>`);
    }
    lines.push(`<a href="${escapeHtml(watch.url)}">Текст статьи</a>`);
  }

  lines.push("", `ℹ️ Кратко о законах — /zakony`);
  return lines.join("\n");
}

export async function getLawStates(): Promise<Map<string, LawState>> {
  const rows = await prisma.huntingLaw.findMany();
  return new Map(
    rows.map((row) => {
      const data = parseData(row.dataJson);
      return [
        row.key,
        {
          key: row.key,
          edition: row.edition,
          editions: data.editions ?? [],
          amendments: data.amendments ?? [],
          changedAt: row.changedAt.toISOString(),
          fetchedAt: row.fetchedAt.toISOString(),
        },
      ];
    }),
  );
}

export async function getLawsLastFetch(): Promise<Date | null> {
  const latest = await prisma.huntingLaw.findFirst({ orderBy: { fetchedAt: "desc" }, select: { fetchedAt: true } });
  return latest?.fetchedAt ?? null;
}

export const LAWS_STALE_HOURS = 12;

export function isLawsStale(lastFetch: Date | null): boolean {
  return !lastFetch || Date.now() - lastFetch.getTime() > LAWS_STALE_HOURS * 3_600_000;
}

/** Редакции, которые вступают в силу в указанный день (ГГГГ-ММ-ДД). */
export function lawsInForceOn(states: Map<string, LawState>, dayKey: string) {
  return LAW_WATCH.flatMap((watch) =>
    (states.get(watch.key)?.editions ?? [])
      .filter((edition) => edition.inForce && ruDateKey(edition.inForce) === dayKey)
      .map((edition) => ({ watch, edition })),
  );
}

export function buildLawsInForceHtml(items: ReturnType<typeof lawsInForceOn>): string {
  const lines = ["⚖️ <b>Сегодня вступают в силу изменения</b>"];
  for (const { watch, edition } of items) {
    lines.push("", `<b>${escapeHtml(watch.title)}</b>`, `Редакция от ${edition.date}`);
    if (edition.basis) lines.push(`<i>Внесено ${escapeHtml(edition.basis)}</i>`);
    lines.push(...changesLines(edition.changes));
    lines.push(`<a href="${escapeHtml(edition.url)}">Что изменилось</a>`);
  }
  return lines.join("\n");
}

/** Команды бота: /zakony — обзор, остальные — по документам из LAW_WATCH. */
export const LAW_COMMANDS: { command: string; description: string }[] = [
  { command: "zakony", description: "Законы об охоте и оружии — кратко" },
  { command: "zakon_ohota", description: "Закон «Об охоте»" },
  { command: "pravila", description: "Правила охоты: документы и запреты" },
  { command: "zakon_oruzhie", description: "Закон «Об оружии»" },
  { command: "hranenie", description: "Хранение и перевозка оружия" },
  { command: "shtrafy", description: "Штрафы и ответственность" },
];

function statusLine(watch: LawWatch, state: LawState | undefined): string {
  if (!state?.edition) {
    return "редакция ещё не сверялась";
  }
  if (watch.track.kind === "article") {
    const last = state.amendments[0];
    return last ? `последняя поправка — ${last.date} ${escapeHtml(last.law)}` : "без поправок";
  }
  const pending = state.editions.find((edition) => edition.inForce && ruDateKey(edition.inForce) > todayKey());
  return pending
    ? `ред. от ${state.edition}, часть вступает в силу с ${pending.inForce}`
    : `ред. от ${state.edition}`;
}

function todayKey(): string {
  const ymd = moscowYmd();
  return ymdKey(ymd.year, ymd.month, ymd.day);
}

function lawsOverviewHtml(states: Map<string, LawState>): string {
  const lines = ["⚖️ <b>Законы для охотника</b>"];
  for (const group of LAW_GROUPS) {
    lines.push("", `${group.emoji} <b>${group.title.toUpperCase()}</b>`);
    for (const watch of LAW_WATCH.filter((item) => item.group === group.id)) {
      lines.push(`• ${escapeHtml(watch.title)} — /${watch.command}`, `   <i>${statusLine(watch, states.get(watch.key))}</i>`);
    }
  }
  lines.push(
    "",
    "Бот сверяется с КонсультантПлюс и пишет сюда о каждой новой редакции.",
    "Кратко пересказано — при расхождении верен текст закона.",
  );
  return lines.join("\n");
}

function lawDetailHtml(watch: LawWatch, state: LawState | undefined): string {
  const lines = [`<b>${escapeHtml(watch.title)}</b>`, `<i>${escapeHtml(watch.act)}</i>`, `Сейчас: ${statusLine(watch, state)}`, ""];
  lines.push(...watch.points.map((point) => `• ${escapeHtml(point)}`));
  const recent = (state?.editions ?? []).slice(0, 2);
  if (recent.length > 0) {
    lines.push("", "🆕 <b>Последние изменения</b>");
    for (const edition of recent) {
      const short = edition.basis
        .replace(/^Федеральным законом/, "закон")
        .replace(/^Федеральными законами/, "законы")
        .replace(/^актом /, "");
      const basis = edition.basis ? ` — ${escapeHtml(short)}` : "";
      lines.push(`<a href="${escapeHtml(edition.url)}">${edition.inForce ? `с ${edition.inForce}` : `ред. ${edition.date}`}</a>${basis}`);
      lines.push(...changesLines(edition.changes));
    }
  }
  lines.push(`<a href="${escapeHtml(watch.url)}">Текст на КонсультантПлюс</a>`);
  return lines.join("\n");
}

export async function buildLawsReply(command: string): Promise<string | null> {
  if (!LAW_COMMANDS.some((item) => item.command === command)) {
    return null;
  }
  const states = await getLawStates();
  if (command === "zakony") {
    return lawsOverviewHtml(states);
  }
  const acts = LAW_WATCH.filter((watch) => watch.command === command);
  return acts.map((watch) => lawDetailHtml(watch, states.get(watch.key))).join("\n\n— — —\n\n");
}
