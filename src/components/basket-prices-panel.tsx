"use client";

import { useMemo, useState } from "react";
import { Badge, Button, Card, Input } from "@/components/ui";
import {
  formatBasketRub,
  type BasketComparison,
  type BasketConfig,
  type BasketState,
  type ComparisonHistoryEntry,
  type NetworkId,
  type SearchHit,
  type StoreBinding,
} from "@/lib/basket/types";
import { formatDateTime } from "@/lib/calculations";

type Props = {
  initial: BasketState;
};

function priceTypeLabel(value: string | null | undefined): string {
  if (value === "card") return "карта";
  if (value === "promo") return "акция";
  if (value === "regular") return "обычная";
  return "—";
}

function cheaperLabel(value: string): string {
  if (value === "lenta") return "Лента";
  if (value === "pyaterochka") return "Пятёрочка";
  if (value === "tie") return "равно";
  return "—";
}

async function readJson<T>(response: Response): Promise<T & { error?: string }> {
  return (await response.json().catch(() => ({ error: "Пустой ответ" }))) as T & {
    error?: string;
  };
}

export function BasketPricesPanel({ initial }: Props) {
  const [state, setState] = useState(initial);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [newName, setNewName] = useState("");
  const [sapCodeDraft, setSapCodeDraft] = useState(
    initial.config.pyaterochka.sapCode ?? "",
  );
  const [matchItemId, setMatchItemId] = useState<string | null>(null);
  const [matchQuery, setMatchQuery] = useState("");
  const [manualLentaId, setManualLentaId] = useState("");
  const [manualLentaName, setManualLentaName] = useState("");
  const [manualPyId, setManualPyId] = useState("");
  const [manualPyName, setManualPyName] = useState("");
  const [hits, setHits] = useState<{ lenta: SearchHit[]; pyaterochka: SearchHit[] }>({
    lenta: [],
    pyaterochka: [],
  });
  const [searchWarnings, setSearchWarnings] = useState<string[]>([]);

  const comparison = state.lastComparison;
  const matchItem = useMemo(
    () => state.items.find((row) => row.id === matchItemId) ?? null,
    [matchItemId, state.items],
  );

  function applyState(next: BasketState) {
    setState(next);
    setSapCodeDraft(next.config.pyaterochka.sapCode ?? "");
  }

  async function run(label: string, work: () => Promise<void>) {
    setBusy(label);
    setError("");
    try {
      await work();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка");
    } finally {
      setBusy("");
    }
  }

  async function refreshPrices() {
    await run("refresh", async () => {
      const response = await fetch("/api/basket/refresh", { method: "POST" });
      const data = await readJson<{ state?: BasketState; comparison?: BasketComparison }>(
        response,
      );
      if (!response.ok || !data.state) {
        throw new Error(data.error ?? "Не удалось обновить цены");
      }
      applyState(data.state);
    });
  }

  async function resolveStores() {
    await run("resolve", async () => {
      const response = await fetch("/api/basket/resolve-stores", { method: "POST" });
      const data = await readJson<{ state?: BasketState; warnings?: string[] }>(response);
      if (!response.ok || !data.state) {
        throw new Error(data.error ?? "Не удалось определить магазины");
      }
      applyState(data.state);
      if (data.warnings?.length) {
        setError(data.warnings.join(" · "));
      }
    });
  }

  async function saveSapCode() {
    await run("sap", async () => {
      const response = await fetch("/api/basket", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "sapCode", sapCode: sapCodeDraft }),
      });
      const data = await readJson<{ state?: BasketState }>(response);
      if (!response.ok || !data.state) {
        throw new Error(data.error ?? "Не удалось сохранить sapCode");
      }
      applyState(data.state);
    });
  }

  async function addItem() {
    await run("add", async () => {
      const response = await fetch("/api/basket", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newName, qty: 1, unit: "шт" }),
      });
      const data = await readJson<{ state?: BasketState }>(response);
      if (!response.ok || !data.state) {
        throw new Error(data.error ?? "Не удалось добавить");
      }
      setNewName("");
      applyState(data.state);
    });
  }

  async function removeItem(id: string) {
    await run("delete", async () => {
      const response = await fetch(`/api/basket/items/${id}`, { method: "DELETE" });
      const data = await readJson<{ state?: BasketState }>(response);
      if (!response.ok || !data.state) {
        throw new Error(data.error ?? "Не удалось удалить");
      }
      if (matchItemId === id) {
        setMatchItemId(null);
      }
      applyState(data.state);
    });
  }

  async function searchForMatch() {
    await run("search", async () => {
      const response = await fetch("/api/basket/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: matchQuery || matchItem?.name || "" }),
      });
      const data = await readJson<{
        lenta?: SearchHit[];
        pyaterochka?: SearchHit[];
        warnings?: string[];
      }>(response);
      if (!response.ok) {
        throw new Error(data.error ?? "Поиск не удался");
      }
      setHits({
        lenta: data.lenta ?? [],
        pyaterochka: data.pyaterochka ?? [],
      });
      setSearchWarnings(data.warnings ?? []);
    });
  }

  async function bindHit(network: NetworkId, hit: SearchHit) {
    if (!matchItemId) {
      return;
    }
    if (!hit.id.trim()) {
      setError("Укажите id / PLU");
      return;
    }
    const binding: StoreBinding = {
      id: hit.id.trim(),
      name: hit.name.trim() || hit.id.trim(),
      url: hit.url ?? undefined,
      imageUrl: hit.imageUrl ?? undefined,
    };
    await run("bind", async () => {
      const response = await fetch(`/api/basket/items/${matchItemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "bind", network, binding }),
      });
      const data = await readJson<{ state?: BasketState }>(response);
      if (!response.ok || !data.state) {
        throw new Error(data.error ?? "Не удалось привязать");
      }
      applyState(data.state);
    });
  }

  return (
    <div className="space-y-6">
      <Card title="Магазины">
        <div className="grid gap-4 lg:grid-cols-2">
          <StoreBlock
            title="Лента"
            config={state.config}
            side="lenta"
          />
          <div className="space-y-3">
            <StoreBlock
              title="Пятёрочка"
              config={state.config}
              side="pyaterochka"
            />
            <div className="flex flex-wrap items-end gap-3">
              <div className="min-w-[12rem] flex-1">
                <Input
                  label="sapCode Пятёрочки"
                  value={sapCodeDraft}
                  onChange={(event) => setSapCodeDraft(event.target.value)}
                  placeholder="например 35XY"
                />
              </div>
              <Button
                variant="secondary"
                disabled={Boolean(busy)}
                onClick={() => void saveSapCode()}
              >
                Сохранить
              </Button>
            </div>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button disabled={Boolean(busy)} onClick={() => void resolveStores()}>
            {busy === "resolve" ? "Определяю…" : "Определить магазины"}
          </Button>
          <Button disabled={Boolean(busy)} onClick={() => void refreshPrices()}>
            {busy === "refresh" ? "Обновляю…" : "Обновить цены"}
          </Button>
        </div>
        <p className="mt-3 text-sm text-[var(--muted)]">
          Цены Ленты — официальный Integration API, точка Папино 93. Пятёрочка —
          неофициальный каталог 5d.5ka.ru; при 403 нужен cookie в{" "}
          <code className="rounded bg-[var(--bg)] px-1">PYATEROCHKA_COOKIE</code> или{" "}
          <code className="rounded bg-[var(--bg)] px-1">PYATEROCHKA_COOKIES_FILE</code>.
        </p>
      </Card>

      {error ? (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {error}
        </div>
      ) : null}

      {comparison ? <TotalsCard comparison={comparison} /> : null}

      <Card
        title="Позиции корзины"
        action={
          <span className="text-sm text-[var(--muted)]">{state.items.length} шт.</span>
        }
      >
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <div className="min-w-[16rem] flex-1">
            <Input
              label="Новая позиция"
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              placeholder="Например: творог 5% 200 г"
            />
          </div>
          <Button
            disabled={Boolean(busy) || !newName.trim()}
            onClick={() => void addItem()}
          >
            Добавить
          </Button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[56rem] border-collapse text-sm">
            <thead>
              <tr className="text-left">
                <th className="border-b border-[var(--border)] py-2 pr-3 font-semibold">
                  Позиция
                </th>
                <th className="border-b border-[var(--border)] px-3 py-2 font-semibold">
                  Лента
                </th>
                <th className="border-b border-[var(--border)] px-3 py-2 font-semibold">
                  Пятёрочка
                </th>
                <th className="border-b border-[var(--border)] px-3 py-2 font-semibold">
                  Где дешевле
                </th>
                <th className="border-b border-[var(--border)] px-3 py-2 font-semibold">
                  Действия
                </th>
              </tr>
            </thead>
            <tbody>
              {state.items.map((item) => {
                const row = comparison?.items.find((entry) => entry.itemId === item.id);
                return (
                  <tr key={item.id} className="align-top">
                    <td className="border-b border-[var(--border)] py-3 pr-3">
                      <div className="font-medium">{item.name}</div>
                      <div className="text-xs text-[var(--muted)]">
                        {item.qty} {item.unit}
                      </div>
                    </td>
                    <td className="border-b border-[var(--border)] px-3 py-3">
                      <BindingCell binding={item.lenta} offer={row?.lenta ?? null} />
                    </td>
                    <td className="border-b border-[var(--border)] px-3 py-3">
                      <BindingCell
                        binding={item.pyaterochka}
                        offer={row?.pyaterochka ?? null}
                      />
                    </td>
                    <td className="border-b border-[var(--border)] px-3 py-3">
                      {row?.matched ? (
                        <div className="space-y-1">
                          <Badge
                            tone={
                              row.cheaper === "tie"
                                ? "neutral"
                                : row.cheaper === "none"
                                  ? "warning"
                                  : "success"
                            }
                          >
                            {cheaperLabel(row.cheaper)}
                          </Badge>
                          {row.delta != null ? (
                            <div className="text-xs text-[var(--muted)]">
                              Δ {formatBasketRub(Math.abs(row.delta))}
                            </div>
                          ) : null}
                        </div>
                      ) : (
                        <Badge tone="warning">нет пары</Badge>
                      )}
                    </td>
                    <td className="border-b border-[var(--border)] px-3 py-3">
                      <div className="flex flex-col gap-2">
                        <Button
                          variant="secondary"
                          className="!px-3 !py-1.5"
                          onClick={() => {
                            setMatchItemId(item.id);
                            setMatchQuery(item.name);
                            setManualLentaId(item.lenta?.id ?? "");
                            setManualLentaName(item.lenta?.name ?? item.name);
                            setManualPyId(item.pyaterochka?.id ?? "");
                            setManualPyName(item.pyaterochka?.name ?? item.name);
                            setHits({ lenta: [], pyaterochka: [] });
                            setSearchWarnings([]);
                          }}
                        >
                          Привязать
                        </Button>
                        <Button
                          variant="danger"
                          className="!px-3 !py-1.5"
                          disabled={Boolean(busy)}
                          onClick={() => void removeItem(item.id)}
                        >
                          Удалить
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {matchItem ? (
        <Card
          title={`Привязка · ${matchItem.name}`}
          action={
            <Button variant="secondary" onClick={() => setMatchItemId(null)}>
              Закрыть
            </Button>
          }
        >
          <div className="mb-4 flex flex-wrap items-end gap-3">
            <div className="min-w-[16rem] flex-1">
              <Input
                label="Поиск в обеих сетях"
                value={matchQuery}
                onChange={(event) => setMatchQuery(event.target.value)}
              />
            </div>
            <Button disabled={Boolean(busy)} onClick={() => void searchForMatch()}>
              {busy === "search" ? "Ищу…" : "Найти"}
            </Button>
          </div>
          {searchWarnings.length ? (
            <p className="mb-3 text-sm text-amber-800">{searchWarnings.join(" · ")}</p>
          ) : null}
          <div className="mb-4 grid gap-4 lg:grid-cols-2">
            <ManualBind
              title="Лента · id вручную"
              idValue={manualLentaId}
              nameValue={manualLentaName}
              onId={setManualLentaId}
              onName={setManualLentaName}
              disabled={Boolean(busy)}
              onSave={() =>
                void bindHit("lenta", {
                  network: "lenta",
                  id: manualLentaId.trim(),
                  name: manualLentaName.trim() || matchItem.name,
                  price: null,
                  priceRegular: null,
                  priceType: null,
                  inStock: null,
                  url: manualLentaId.trim()
                    ? `https://lenta.com/product/${manualLentaId.trim()}/`
                    : null,
                  imageUrl: null,
                })
              }
            />
            <ManualBind
              title="Пятёрочка · PLU вручную"
              idValue={manualPyId}
              nameValue={manualPyName}
              onId={setManualPyId}
              onName={setManualPyName}
              disabled={Boolean(busy)}
              onSave={() =>
                void bindHit("pyaterochka", {
                  network: "pyaterochka",
                  id: manualPyId.trim(),
                  name: manualPyName.trim() || matchItem.name,
                  price: null,
                  priceRegular: null,
                  priceType: null,
                  inStock: null,
                  url: manualPyId.trim()
                    ? `https://5ka.ru/product/${manualPyId.trim()}`
                    : null,
                  imageUrl: null,
                })
              }
            />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <HitList
              title="Лента · поиск"
              hits={hits.lenta}
              currentId={matchItem.lenta?.id}
              onPick={(hit) => void bindHit("lenta", hit)}
            />
            <HitList
              title="Пятёрочка · поиск"
              hits={hits.pyaterochka}
              currentId={matchItem.pyaterochka?.id}
              onPick={(hit) => void bindHit("pyaterochka", hit)}
            />
          </div>
        </Card>
      ) : null}

      {comparison?.warnings?.length ? (
        <Card title="Предупреждения последнего обновления">
          <ul className="list-disc space-y-1 pl-5 text-sm text-[var(--muted)]">
            {comparison.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </Card>
      ) : null}

      <HistoryCard history={state.history} />
    </div>
  );
}

function StoreBlock({
  title,
  config,
  side,
}: {
  title: string;
  config: BasketConfig;
  side: "lenta" | "pyaterochka";
}) {
  const store = config[side];
  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4">
      <div className="font-semibold">{title}</div>
      <div className="mt-1 text-sm">{store.label}</div>
      <div className="mt-2 text-xs text-[var(--muted)]">{store.address}</div>
      <div className="mt-3 text-sm">
        {side === "lenta" ? (
          <>
            storeId:{" "}
            <span className="font-medium">
              {config.lenta.storeId ?? "не задан"}
            </span>
            {" · "}
            канал: {config.lenta.channel}
          </>
        ) : (
          <>
            sapCode:{" "}
            <span className="font-medium">
              {config.pyaterochka.sapCode ?? "не задан"}
            </span>
          </>
        )}
      </div>
    </div>
  );
}

function BindingCell({
  binding,
  offer,
}: {
  binding: StoreBinding | null;
  offer: BasketComparison["items"][number]["lenta"];
}) {
  if (!binding) {
    return <span className="text-[var(--muted)]">не привязано</span>;
  }
  return (
    <div className="space-y-1">
      <div className="font-medium">{formatBasketRub(offer?.price ?? null)}</div>
      <div className="text-xs text-[var(--muted)]">
        {priceTypeLabel(offer?.priceType)}
        {offer?.inStock === false ? " · нет в наличии" : ""}
        {offer?.error ? ` · ${offer.error}` : ""}
      </div>
      <div className="text-xs text-[var(--muted)] line-clamp-2" title={binding.name}>
        {binding.name}
      </div>
      {binding.url ? (
        <a
          href={binding.url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs font-medium text-[var(--brand)] hover:underline"
        >
          карточка ↗
        </a>
      ) : null}
    </div>
  );
}

function TotalsCard({ comparison }: { comparison: BasketComparison }) {
  const { totals } = comparison;
  return (
    <Card title="Итог сравнения">
      <div className="grid gap-4 sm:grid-cols-3">
        <Total
          label="Всё в Ленте"
          value={formatBasketRub(totals.lenta)}
          active={totals.cheaperBasket === "lenta"}
        />
        <Total
          label="Всё в Пятёрочке"
          value={formatBasketRub(totals.pyaterochka)}
          active={totals.cheaperBasket === "pyaterochka"}
        />
        <Total
          label="Разнести по минимумам"
          value={formatBasketRub(totals.splitMin)}
          active
        />
      </div>
      <div className="mt-3 flex flex-wrap gap-2 text-sm text-[var(--muted)]">
        <span>Обновлено: {formatDateTime(comparison.createdAt)}</span>
        <span>·</span>
        <span>пар: {totals.matchedCount}</span>
        <span>·</span>
        <span>без привязки: {totals.missingBindings}</span>
        {totals.missingPrices ? (
          <>
            <span>·</span>
            <span>без цены: {totals.missingPrices}</span>
          </>
        ) : null}
      </div>
    </Card>
  );
}

function Total({
  label,
  value,
  active,
}: {
  label: string;
  value: string;
  active?: boolean;
}) {
  return (
    <div
      className={`rounded-xl border p-4 ${
        active
          ? "border-[var(--brand)] bg-[var(--brand-soft)]"
          : "border-[var(--border)] bg-white"
      }`}
    >
      <div className="text-sm text-[var(--muted)]">{label}</div>
      <div className="mt-1 text-2xl font-bold">{value}</div>
    </div>
  );
}

function ManualBind({
  title,
  idValue,
  nameValue,
  onId,
  onName,
  onSave,
  disabled,
}: {
  title: string;
  idValue: string;
  nameValue: string;
  onId: (value: string) => void;
  onName: (value: string) => void;
  onSave: () => void;
  disabled?: boolean;
}) {
  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4">
      <div className="mb-3 font-semibold">{title}</div>
      <div className="space-y-3">
        <Input label="id / PLU" value={idValue} onChange={(event) => onId(event.target.value)} />
        <Input
          label="Название в сети"
          value={nameValue}
          onChange={(event) => onName(event.target.value)}
        />
        <Button disabled={disabled || !idValue.trim()} onClick={onSave}>
          Сохранить привязку
        </Button>
      </div>
    </div>
  );
}

function HitList({
  title,
  hits,
  currentId,
  onPick,
}: {
  title: string;
  hits: SearchHit[];
  currentId?: string;
  onPick: (hit: SearchHit) => void;
}) {
  return (
    <div>
      <div className="mb-2 font-semibold">{title}</div>
      {hits.length === 0 ? (
        <p className="text-sm text-[var(--muted)]">Нет результатов — выполните поиск.</p>
      ) : (
        <div className="space-y-2">
          {hits.map((hit) => (
            <button
              key={`${hit.network}-${hit.id}`}
              type="button"
              onClick={() => onPick(hit)}
              className={`w-full rounded-xl border px-3 py-2 text-left text-sm transition hover:border-[var(--brand)] ${
                currentId === hit.id
                  ? "border-[var(--brand)] bg-[var(--brand-soft)]"
                  : "border-[var(--border)] bg-white"
              }`}
            >
              <div className="font-medium">{hit.name}</div>
              <div className="mt-1 text-xs text-[var(--muted)]">
                id {hit.id}
                {hit.package ? ` · ${hit.package}` : ""}
                {" · "}
                {formatBasketRub(hit.price)}
                {hit.priceType ? ` (${priceTypeLabel(hit.priceType)})` : ""}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function HistoryCard({ history }: { history: ComparisonHistoryEntry[] }) {
  if (!history.length) {
    return null;
  }
  return (
    <Card title="Краткая история">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[40rem] border-collapse text-sm">
          <thead>
            <tr className="text-left">
              <th className="border-b border-[var(--border)] py-2 pr-3 font-semibold">
                Когда
              </th>
              <th className="border-b border-[var(--border)] px-3 py-2 font-semibold">
                Лента
              </th>
              <th className="border-b border-[var(--border)] px-3 py-2 font-semibold">
                Пятёрочка
              </th>
              <th className="border-b border-[var(--border)] px-3 py-2 font-semibold">
                Минимумы
              </th>
              <th className="border-b border-[var(--border)] px-3 py-2 font-semibold">
                Пары
              </th>
            </tr>
          </thead>
          <tbody>
            {history.map((row) => (
              <tr key={row.id}>
                <td className="border-b border-[var(--border)] py-2 pr-3 whitespace-nowrap">
                  {formatDateTime(row.createdAt)}
                </td>
                <td className="border-b border-[var(--border)] px-3 py-2">
                  {formatBasketRub(row.totals.lenta)}
                </td>
                <td className="border-b border-[var(--border)] px-3 py-2">
                  {formatBasketRub(row.totals.pyaterochka)}
                </td>
                <td className="border-b border-[var(--border)] px-3 py-2">
                  {formatBasketRub(row.totals.splitMin)}
                </td>
                <td className="border-b border-[var(--border)] px-3 py-2">
                  {row.matchedCount}/{row.itemCount}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
