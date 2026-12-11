import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { DEFAULT_BASKET_CONFIG, defaultBasketItems } from "@/lib/basket/defaults";
import type {
  BasketComparison,
  BasketConfig,
  BasketItem,
  BasketState,
  ComparisonHistoryEntry,
} from "@/lib/basket/types";

const HISTORY_LIMIT = 20;

function dataRoot(): string {
  if (process.env.BASKET_DATA_DIR?.trim()) {
    return process.env.BASKET_DATA_DIR.trim();
  }
  // В Docker volume монтируется в /app/data
  if (process.env.DATABASE_URL?.includes("/app/data/")) {
    return "/app/data/basket";
  }
  return path.join(process.cwd(), "data", "basket");
}

function paths() {
  const root = dataRoot();
  return {
    root,
    config: path.join(root, "config.json"),
    items: path.join(root, "items.json"),
    last: path.join(root, "last-comparison.json"),
    history: path.join(root, "history.json"),
  };
}

async function exists(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function readJson<T>(filePath: string, fallback: T): Promise<T> {
  try {
    const raw = await readFile(filePath, "utf8");
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function writeJson(filePath: string, value: unknown): Promise<void> {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

async function ensureInitialized(): Promise<void> {
  const p = paths();
  await mkdir(p.root, { recursive: true });
  if (!(await exists(p.config))) {
    await writeJson(p.config, DEFAULT_BASKET_CONFIG);
  }
  if (!(await exists(p.items))) {
    await writeJson(p.items, { items: defaultBasketItems() });
  }
  if (!(await exists(p.history))) {
    await writeJson(p.history, { entries: [] });
  }
}

export async function getBasketConfig(): Promise<BasketConfig> {
  await ensureInitialized();
  const stored = await readJson<BasketConfig>(paths().config, DEFAULT_BASKET_CONFIG);
  return {
    lenta: { ...DEFAULT_BASKET_CONFIG.lenta, ...stored.lenta },
    pyaterochka: {
      ...DEFAULT_BASKET_CONFIG.pyaterochka,
      ...stored.pyaterochka,
    },
  };
}

export async function saveBasketConfig(config: BasketConfig): Promise<BasketConfig> {
  await ensureInitialized();
  await writeJson(paths().config, config);
  return config;
}

export async function getBasketItems(): Promise<BasketItem[]> {
  await ensureInitialized();
  const data = await readJson<{ items?: BasketItem[] }>(paths().items, {
    items: defaultBasketItems(),
  });
  return Array.isArray(data.items) ? data.items : [];
}

export async function saveBasketItems(items: BasketItem[]): Promise<BasketItem[]> {
  await ensureInitialized();
  await writeJson(paths().items, { items });
  return items;
}

export async function getLastComparison(): Promise<BasketComparison | null> {
  await ensureInitialized();
  if (!(await exists(paths().last))) {
    return null;
  }
  return readJson<BasketComparison | null>(paths().last, null);
}

export async function saveComparison(
  comparison: BasketComparison,
): Promise<BasketComparison> {
  await ensureInitialized();
  await writeJson(paths().last, comparison);
  const historyFile = await readJson<{ entries?: ComparisonHistoryEntry[] }>(
    paths().history,
    { entries: [] },
  );
  const entries = [
    {
      id: comparison.id,
      createdAt: comparison.createdAt,
      totals: comparison.totals,
      matchedCount: comparison.totals.matchedCount,
      itemCount: comparison.items.length,
    },
    ...(historyFile.entries ?? []).filter((row) => row.id !== comparison.id),
  ].slice(0, HISTORY_LIMIT);
  await writeJson(paths().history, { entries });
  return comparison;
}

export async function getComparisonHistory(): Promise<ComparisonHistoryEntry[]> {
  await ensureInitialized();
  const data = await readJson<{ entries?: ComparisonHistoryEntry[] }>(
    paths().history,
    { entries: [] },
  );
  return data.entries ?? [];
}

export async function getBasketState(): Promise<BasketState> {
  const [config, items, lastComparison, history] = await Promise.all([
    getBasketConfig(),
    getBasketItems(),
    getLastComparison(),
    getComparisonHistory(),
  ]);
  return { config, items, lastComparison, history };
}

export function newId(prefix = "item"): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
